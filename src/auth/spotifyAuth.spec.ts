import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as auth from './spotifyAuth'
import * as storage from './tokenStorage'
import { AuthError } from '../api/errors'

const CLIENT_ID = 'client123'

function tokenResponse(body: object, ok = true) {
  return Promise.resolve(new Response(JSON.stringify(body), { status: ok ? 200 : 400 }))
}

beforeEach(() => {
  sessionStorage.clear()
  auth.resetCallbackCache()
  vi.stubEnv('VITE_SPOTIFY_CLIENT_ID', CLIENT_ID)
  vi.stubEnv('VITE_SPOTIFY_REDIRECT_URI', 'http://127.0.0.1:5173/callback')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('sanitizeReturnTo', () => {
  it('aceita só caminhos internos', () => {
    expect(auth.sanitizeReturnTo('/artist/1?x=2')).toBe('/artist/1?x=2')
    expect(auth.sanitizeReturnTo('//evil.com')).toBe('/')
    expect(auth.sanitizeReturnTo('https://evil.com')).toBe('/')
    expect(auth.sanitizeReturnTo('/\\evil.com')).toBe('/')
    expect(auth.sanitizeReturnTo(undefined)).toBe('/')
  })
})

describe('startLogin', () => {
  it('monta a URL de authorize com PKCE S256, state e escopos corretos', async () => {
    const navigate = vi.fn()
    await auth.startLogin('/track/9', navigate)
    const url = new URL(navigate.mock.calls[0][0])
    const p = url.searchParams
    expect(url.origin + url.pathname).toBe('https://accounts.spotify.com/authorize')
    expect(p.get('client_id')).toBe(CLIENT_ID)
    expect(p.get('response_type')).toBe('code')
    expect(p.get('redirect_uri')).toBe('http://127.0.0.1:5173/callback')
    expect(p.get('code_challenge_method')).toBe('S256')
    expect(p.get('code_challenge')).toBeTruthy()
    expect(p.get('scope')).toBe('user-top-read user-read-private')
    expect(p.get('scope')).not.toContain('user-read-email')
    expect(p.get('state')).toBe(storage.peekPending()?.state)
    expect(storage.peekPending()?.returnTo).toBe('/track/9')
  })

  it('não grava returnTo externo', async () => {
    await auth.startLogin('//evil.com', vi.fn())
    expect(storage.peekPending()?.returnTo).toBe('/')
  })
})

describe('handleCallback', () => {
  async function begin(returnTo = '/artist/1') {
    await auth.startLogin(returnTo, vi.fn())
    return storage.peekPending()!
  }

  it('rejeita state divergente e apaga dados pendentes', async () => {
    await begin()
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await expect(
      auth.handleCallback(new URLSearchParams({ code: 'c', state: 'outro' })),
    ).rejects.toBeInstanceOf(AuthError)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(storage.peekPending()).toBeNull()
  })

  it('trata error=access_denied', async () => {
    await begin()
    await expect(
      auth.handleCallback(new URLSearchParams({ error: 'access_denied', state: 'x' })),
    ).rejects.toThrow(/negou/)
    expect(storage.peekPending()).toBeNull()
  })

  it('troca o code enviando code_verifier, sem client_secret, e devolve returnTo', async () => {
    const pending = await begin('/artist/1')
    const fetchMock = vi.fn(() =>
      tokenResponse({ access_token: 'AT', refresh_token: 'RT', expires_in: 3600 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const returnTo = await auth.handleCallback(
      new URLSearchParams({ code: 'abc', state: pending.state }),
    )

    expect(returnTo).toBe('/artist/1')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://accounts.spotify.com/api/token')
    const body = init.body as URLSearchParams
    expect(body.get('grant_type')).toBe('authorization_code')
    expect(body.get('code')).toBe('abc')
    expect(body.get('code_verifier')).toBe(pending.verifier)
    expect(body.get('client_id')).toBe(CLIENT_ID)
    expect(body.has('client_secret')).toBe(false)
    expect(storage.peekPending()).toBeNull()
    expect(storage.loadTokens()?.accessToken).toBe('AT')
    expect(storage.loadTokens()?.refreshToken).toBe('RT')
  })

  it('não processa duas vezes os mesmos parâmetros', async () => {
    const pending = await begin()
    const fetchMock = vi.fn(() => tokenResponse({ access_token: 'AT', expires_in: 3600 }))
    vi.stubGlobal('fetch', fetchMock)
    const params = new URLSearchParams({ code: 'abc', state: pending.state })
    const [a, b] = await Promise.all([auth.handleCallback(params), auth.handleCallback(params)])
    expect(a).toBe(b)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('falha com mensagem genérica se a troca for recusada', async () => {
    const pending = await begin()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => tokenResponse({ error: 'invalid_grant', secret: 'zzz' }, false)),
    )
    const err = (await auth
      .handleCallback(new URLSearchParams({ code: 'abc', state: pending.state }))
      .catch((e: Error) => e)) as Error
    expect(err).toBeInstanceOf(AuthError)
    expect(err.message).not.toContain('zzz')
  })
})

describe('refreshAccessToken', () => {
  it('guarda novo refresh_token quando vier e mantém o antigo quando não vier', async () => {
    storage.saveTokens({ accessToken: 'old', refreshToken: 'R1', expiresAt: 0 })
    vi.stubGlobal(
      'fetch',
      vi.fn(() => tokenResponse({ access_token: 'new', refresh_token: 'R2', expires_in: 10 })),
    )
    await auth.refreshAccessToken()
    expect(storage.loadTokens()).toMatchObject({ accessToken: 'new', refreshToken: 'R2' })

    vi.stubGlobal('fetch', vi.fn(() => tokenResponse({ access_token: 'new2', expires_in: 10 })))
    await auth.refreshAccessToken()
    expect(storage.loadTokens()).toMatchObject({ accessToken: 'new2', refreshToken: 'R2' })
  })

  it('falha sem refresh_token', async () => {
    await expect(auth.refreshAccessToken()).rejects.toBeInstanceOf(AuthError)
  })
})

describe('logout', () => {
  it('limpa tokens e dados pendentes', () => {
    storage.saveTokens({ accessToken: 'a', expiresAt: 1 })
    storage.savePending({ verifier: 'v', state: 's', returnTo: '/' })
    auth.logout()
    expect(auth.isLoggedIn()).toBe(false)
    expect(sessionStorage.length).toBe(0)
  })
})
