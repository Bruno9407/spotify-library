import { AUTHORIZE_URL, SCOPES, TOKEN_URL, getConfig } from '../config'
import { ApiError, AuthError } from '../api/errors'
import { createCodeChallenge, generateCodeVerifier, generateState } from './pkce'
import * as storage from './tokenStorage'

/** returnTo só pode ser um caminho interno: começa com "/" e não com "//" (nem barra invertida). */
export function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== 'string') return '/'
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/'
  // evita loop de redirecionamento para as rotas do próprio fluxo de login
  if (/^\/(callback|login)(\/|\?|#|$)/i.test(value)) return '/'
  return value
}

/** Incrementa a cada logout: resultados de operações iniciadas antes dele são descartados. */
let sessionEpoch = 0

export function getSessionEpoch(): number {
  return sessionEpoch
}

export function buildAuthorizeUrl(challenge: string, state: string): string {
  const { clientId, redirectUri } = getConfig()
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope: SCOPES.join(' '),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state,
  })
  return `${AUTHORIZE_URL}?${params.toString()}`
}

export async function startLogin(
  returnTo = '/',
  navigate: (url: string) => void = (url) => window.location.assign(url),
): Promise<void> {
  getConfig() // falha cedo se não houver Client ID
  const verifier = generateCodeVerifier()
  const state = generateState()
  const challenge = await createCodeChallenge(verifier)
  storage.savePending({ verifier, state, returnTo: sanitizeReturnTo(returnTo) })
  navigate(buildAuthorizeUrl(challenge, state))
}

interface TokenResponse {
  access_token?: string
  refresh_token?: string
  expires_in?: number
}

async function requestTokens(body: URLSearchParams): Promise<TokenResponse> {
  let res: Response
  try {
    res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
  } catch {
    throw new ApiError('network')
  }
  // falhas transitórias (rede/5xx/429) são retentáveis e NÃO significam sessão inválida
  if (res.status === 429) throw new ApiError('rateLimited', 429)
  if (res.status >= 500) throw new ApiError('server', res.status)
  if (!res.ok) throw new AuthError('O Spotify recusou a autenticação. Tente entrar novamente.')
  const data = (await res.json().catch(() => null)) as TokenResponse | null
  if (!data?.access_token) throw new AuthError('Resposta de autenticação inválida.')
  return data
}

function persist(data: TokenResponse, previousRefresh?: string): void {
  storage.saveTokens({
    accessToken: data.access_token as string,
    refreshToken: data.refresh_token ?? previousRefresh,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  })
}

let inflight: { key: string; promise: Promise<string> } | null = null

async function processCallback(
  code: string | null,
  state: string | null,
  error: string | null,
): Promise<string> {
  const epoch = sessionEpoch
  const pending = storage.takePending() // uso único: apaga verifier e state
  if (error) {
    throw new AuthError(
      error === 'access_denied'
        ? 'Você negou o acesso ao Spotify.'
        : 'O Spotify retornou um erro durante o login.',
    )
  }
  if (!pending || !state || state !== pending.state) {
    throw new AuthError('Falha de segurança no login (state inválido). Tente entrar novamente.')
  }
  if (!code) throw new AuthError('Código de autorização ausente.')
  const { clientId, redirectUri } = getConfig()
  const data = await requestTokens(
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: pending.verifier,
    }),
  )
  if (epoch !== sessionEpoch) throw new AuthError('Login cancelado.') // logout durante a troca
  persist(data)
  return sanitizeReturnTo(pending.returnTo)
}

/** Processa ?code&state. Chamadas repetidas com os mesmos parâmetros reutilizam o resultado. */
export function handleCallback(params: URLSearchParams): Promise<string> {
  const code = params.get('code')
  const state = params.get('state')
  const error = params.get('error')
  const key = `${code}|${state}|${error}`
  if (inflight?.key === key) return inflight.promise
  const promise = processCallback(code, state, error)
  inflight = { key, promise }
  return promise
}

export function resetCallbackCache(): void {
  inflight = null
}

export async function refreshAccessToken(): Promise<void> {
  const epoch = sessionEpoch
  const refreshToken = storage.loadTokens()?.refreshToken
  if (!refreshToken) throw new AuthError('Sessão expirada.')
  const { clientId } = getConfig()
  const data = await requestTokens(
    new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: clientId,
    }),
  )
  if (epoch !== sessionEpoch) throw new AuthError('Sessão encerrada.') // logout durante o refresh
  persist(data, refreshToken) // guarda o novo refresh_token se vier
}

export function getAccessToken(): string | null {
  return storage.loadTokens()?.accessToken ?? null
}

export function isLoggedIn(): boolean {
  return getAccessToken() !== null
}

export function logout(): void {
  sessionEpoch++
  storage.clearAll()
  resetCallbackCache()
}
