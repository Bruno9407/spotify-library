import { API_BASE_URL } from '../config'
import { ApiError, isAbortError } from './errors'

export interface HttpDeps {
  getAccessToken: () => string | null
  refreshAccessToken: () => Promise<void>
  onSessionExpired: () => void
  /** Época da sessão (incrementa no logout); evita "Sessão expirada" indevido após logout. */
  getSessionEpoch?: () => number
}

export interface GetOptions {
  signal?: AbortSignal
  query?: Record<string, string | number>
}

export interface HttpClient {
  get<T>(path: string, options?: GetOptions): Promise<T>
}

const MAX_RATE_LIMIT_RETRIES = 2
const MAX_RETRY_AFTER_SECONDS = 30

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError())
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** Retry-After vem em segundos; ausente/inválido vira 1s. */
function retryAfterSeconds(res: Response): number {
  const raw = res.headers.get('Retry-After')?.trim()
  if (!raw) return 1
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : 1
}

function buildUrl(path: string, query?: GetOptions['query']): string {
  const qs = query
    ? Object.entries(query)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : ''
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ''}`
}

export function createHttpClient(deps: HttpDeps): HttpClient {
  let refreshing: Promise<void> | null = null

  // single-flight: várias requisições com 401 compartilham um único refresh
  function refreshOnce(): Promise<void> {
    refreshing ??= deps.refreshAccessToken().finally(() => {
      refreshing = null
    })
    return refreshing
  }

  function expire(startEpoch: number | undefined): never {
    // se houve logout depois do início da requisição, não reporta sessão expirada
    if (deps.getSessionEpoch?.() === startEpoch) deps.onSessionExpired()
    throw new ApiError('unauthorized', 401)
  }

  async function get<T>(path: string, options: GetOptions = {}): Promise<T> {
    const { signal, query } = options
    const url = buildUrl(path, query)
    let refreshed = false
    let rateLimitRetries = 0
    const epoch = deps.getSessionEpoch?.()

    for (;;) {
      const token = deps.getAccessToken()
      if (!token) expire(epoch)

      let res: Response
      try {
        res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal })
      } catch (e) {
        if (isAbortError(e)) throw e
        throw new ApiError('network')
      }

      if (res.ok) {
        if (res.status === 204) return undefined as T
        try {
          return (await res.json()) as T
        } catch (e) {
          if (isAbortError(e)) throw e
          throw new ApiError('server', res.status)
        }
      }

      if (res.status === 401) {
        if (refreshed) expire(epoch)
        refreshed = true
        try {
          await refreshOnce()
        } catch (e) {
          // rede/5xx/429 no endpoint de refresh: erro retentável, mantém a sessão
          if (e instanceof ApiError && e.retryable) throw e
          expire(epoch) // refresh rejeitado de fato
        }
        continue
      }

      if (res.status === 429) {
        const wait = retryAfterSeconds(res)
        if (rateLimitRetries >= MAX_RATE_LIMIT_RETRIES || wait > MAX_RETRY_AFTER_SECONDS) {
          throw new ApiError('rateLimited', 429)
        }
        rateLimitRetries++
        await sleep(wait * 1000, signal)
        continue
      }

      if (res.status === 404) throw new ApiError('notFound', 404)
      if (res.status === 403) throw new ApiError('forbidden', 403)
      if (res.status >= 500) throw new ApiError('server', res.status)
      throw new ApiError('client', res.status)
    }
  }

  return { get }
}

let current: HttpClient | null = null

export function setHttpClient(client: HttpClient | null): void {
  current = client
}

export function apiGet<T>(path: string, options?: GetOptions): Promise<T> {
  if (!current) throw new Error('Cliente HTTP não inicializado.')
  return current.get<T>(path, options)
}
