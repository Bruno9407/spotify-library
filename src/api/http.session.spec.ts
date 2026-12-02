import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHttpClient } from './http'
import { ApiError } from './errors'

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers })

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function make(refresh: () => Promise<void>, epoch = { value: 0 }) {
  const deps = {
    getAccessToken: vi.fn(() => 'tok'),
    refreshAccessToken: vi.fn(refresh),
    onSessionExpired: vi.fn(),
    getSessionEpoch: () => epoch.value,
  }
  return { client: createHttpClient(deps), deps, epoch }
}

describe('B1: 401 após logout', () => {
  it('não dispara onSessionExpired se houve logout durante a requisição', async () => {
    const { client, deps, epoch } = make(async () => {
      throw new Error('refresh falhou')
    })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        epoch.value++ // logout acontece enquanto a requisição está em voo
        return json({}, 401)
      }),
    )
    await expect(client.get('/me')).rejects.toMatchObject({ kind: 'unauthorized' })
    expect(deps.onSessionExpired).not.toHaveBeenCalled()
  })

  it('sem logout, continua disparando onSessionExpired', async () => {
    const { client, deps } = make(async () => {
      throw new Error('invalid_grant')
    })
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 401)))
    await expect(client.get('/me')).rejects.toBeInstanceOf(ApiError)
    expect(deps.onSessionExpired).toHaveBeenCalledTimes(1)
  })
})

describe('B3: refresh com falha transitória', () => {
  it.each([
    ['network', () => new ApiError('network')],
    ['server', () => new ApiError('server', 503)],
  ])('erro %s no refresh não faz logout e é retentável', async (kind, make_) => {
    const { client, deps } = make(async () => {
      throw make_()
    })
    vi.stubGlobal('fetch', vi.fn(async () => json({}, 401)))
    const err = (await client.get('/me').catch((e: ApiError) => e)) as ApiError
    expect(err.kind).toBe(kind)
    expect(err.retryable).toBe(true)
    expect(deps.onSessionExpired).not.toHaveBeenCalled()
  })
})

describe('B4: Retry-After ausente ou vazio', () => {
  it.each([[undefined], ['']])('cai em 1s (%s)', async (header) => {
    vi.useFakeTimers()
    let n = 0
    const fetchMock = vi.fn(async () =>
      n++ === 0 ? json({}, 429, header === undefined ? {} : { 'Retry-After': header }) : json({ ok: 1 }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { client } = make(async () => {})
    const p = client.get('/me')
    await vi.advanceTimersByTimeAsync(900)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(200)
    await expect(p).resolves.toEqual({ ok: 1 })
  })
})
