import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHttpClient } from './http'
import { ApiError } from './errors'

const SECRET = 'SECRET_TOKEN_123'

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers })
}

function setup(fetchImpl: (...args: unknown[]) => Promise<Response>) {
  const fetchMock = vi.fn(fetchImpl)
  vi.stubGlobal('fetch', fetchMock)
  let token: string | null = SECRET
  const deps = {
    getAccessToken: vi.fn(() => token),
    refreshAccessToken: vi.fn(async () => {
      token = 'NEW_TOKEN'
    }),
    onSessionExpired: vi.fn(),
  }
  return { client: createHttpClient(deps), deps, fetchMock }
}

function authHeader(call: unknown[]): string {
  return ((call[1] as RequestInit).headers as Record<string, string>).Authorization
}

beforeEach(() => vi.useRealTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('http client', () => {
  it('envia Bearer e monta a query com encodeURIComponent', async () => {
    const { client, fetchMock } = setup(async () => json({ ok: true }))
    const data = await client.get('/search', { query: { q: 'a b&c', limit: 10 } })
    expect(data).toEqual({ ok: true })
    const call = fetchMock.mock.calls[0]
    expect(call[0]).toBe('https://api.spotify.com/v1/search?q=a%20b%26c&limit=10')
    expect(authHeader(call)).toBe(`Bearer ${SECRET}`)
  })

  it('401 -> refresh uma vez e repete com o novo token', async () => {
    let n = 0
    const { client, deps, fetchMock } = setup(async () => (n++ === 0 ? json({}, 401) : json({ ok: 1 })))
    await expect(client.get('/me')).resolves.toEqual({ ok: 1 })
    expect(deps.refreshAccessToken).toHaveBeenCalledTimes(1)
    expect(authHeader(fetchMock.mock.calls[1])).toBe('Bearer NEW_TOKEN')
    expect(deps.onSessionExpired).not.toHaveBeenCalled()
  })

  it('401 persistente -> faz logout (sessão expirada) sem loop', async () => {
    const { client, deps, fetchMock } = setup(async () => json({}, 401))
    await expect(client.get('/me')).rejects.toMatchObject({ kind: 'unauthorized' })
    expect(deps.refreshAccessToken).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(deps.onSessionExpired).toHaveBeenCalledTimes(1)
  })

  it('falha no refresh -> sessão expirada', async () => {
    const { client, deps } = setup(async () => json({}, 401))
    deps.refreshAccessToken.mockRejectedValueOnce(new Error('x'))
    await expect(client.get('/me')).rejects.toBeInstanceOf(ApiError)
    expect(deps.onSessionExpired).toHaveBeenCalledTimes(1)
  })

  it('single-flight: 401 simultâneos geram um único refresh', async () => {
    const { client, deps } = setup(async (_url, init) =>
      authHeaderOf(init) === `Bearer ${SECRET}` ? json({}, 401) : json({ ok: 1 }),
    )
    const results = await Promise.all([client.get('/a'), client.get('/b'), client.get('/c')])
    expect(results).toHaveLength(3)
    expect(deps.refreshAccessToken).toHaveBeenCalledTimes(1)
  })

  it('429 respeita Retry-After e tenta de novo', async () => {
    vi.useFakeTimers()
    let n = 0
    const { client, fetchMock } = setup(async () =>
      n++ === 0 ? json({}, 429, { 'Retry-After': '2' }) : json({ ok: 1 }),
    )
    const p = client.get('/me')
    await vi.advanceTimersByTimeAsync(1900)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(200)
    await expect(p).resolves.toEqual({ ok: 1 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('429 repetido desiste após 2 tentativas', async () => {
    vi.useFakeTimers()
    const { client, fetchMock } = setup(async () => json({}, 429, { 'Retry-After': '1' }))
    const p = client.get('/me').catch((e: ApiError) => e)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await p).toMatchObject({ kind: 'rateLimited' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('429 com Retry-After enorme não espera', async () => {
    const { client, fetchMock } = setup(async () => json({}, 429, { 'Retry-After': '3600' }))
    await expect(client.get('/me')).rejects.toMatchObject({ kind: 'rateLimited' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('404 -> notFound', async () => {
    const { client } = setup(async () => json({}, 404))
    await expect(client.get('/tracks/x')).rejects.toMatchObject({ kind: 'notFound', status: 404 })
  })

  it('5xx e erro de rede -> mensagens amigáveis e retentáveis', async () => {
    const a = setup(async () => json({}, 503))
    const e1 = await a.client.get('/me').catch((e: ApiError) => e) as ApiError
    expect(e1).toMatchObject({ kind: 'server' })
    expect(e1.retryable).toBe(true)

    const b = setup(async () => {
      throw new TypeError('Failed to fetch')
    })
    const e2 = await b.client.get('/me').catch((e: ApiError) => e) as ApiError
    expect(e2).toMatchObject({ kind: 'network' })
    expect(e2.retryable).toBe(true)
  })

  it('AbortError propaga sem virar ApiError', async () => {
    const { client } = setup(async () => {
      throw new DOMException('Aborted', 'AbortError')
    })
    await expect(client.get('/me')).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('abortar durante a espera do 429 rejeita com AbortError', async () => {
    vi.useFakeTimers()
    const { client } = setup(async () => json({}, 429, { 'Retry-After': '5' }))
    const ctrl = new AbortController()
    const p = client.get('/me', { signal: ctrl.signal }).catch((e: ApiError) => e)
    await vi.advanceTimersByTimeAsync(100)
    ctrl.abort()
    expect(await p).toMatchObject({ name: 'AbortError' })
  })

  it('o token nunca aparece nas mensagens de erro', async () => {
    for (const status of [401, 403, 404, 429, 500, 400]) {
      const { client } = setup(async () => json({ token: SECRET }, status, { 'Retry-After': '999' }))
      const err = (await client.get('/me').catch((e: ApiError) => e)) as ApiError
      expect(String(err.message)).not.toContain(SECRET)
    }
  })

  it('sem token -> sessão expirada', async () => {
    const { client, deps } = setup(async () => json({}))
    deps.getAccessToken.mockReturnValue(null)
    await expect(client.get('/me')).rejects.toMatchObject({ kind: 'unauthorized' })
    expect(deps.onSessionExpired).toHaveBeenCalled()
  })
})

function authHeaderOf(init: unknown): string {
  return ((init as RequestInit).headers as Record<string, string>).Authorization
}
