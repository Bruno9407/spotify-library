import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as auth from './spotifyAuth'
import * as storage from './tokenStorage'
import { ApiError, AuthError } from '../api/errors'

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

const ok = (body: object) => new Response(JSON.stringify(body), { status: 200 })

beforeEach(() => {
  sessionStorage.clear()
  storage.clearAll()
  auth.resetCallbackCache()
  vi.stubEnv('VITE_SPOTIFY_CLIENT_ID', 'cid')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  storage.clearAll()
})

describe('B1: logout durante operação em voo', () => {
  it('refresh em voo concluído após logout não ressuscita a sessão', async () => {
    storage.saveTokens({ accessToken: 'a', refreshToken: 'r', expiresAt: 0 })
    const d = deferred<Response>()
    vi.stubGlobal('fetch', vi.fn(() => d.promise))
    const p = auth.refreshAccessToken().catch((e) => e)
    auth.logout()
    d.resolve(ok({ access_token: 'novo', refresh_token: 'r2', expires_in: 10 }))
    expect(await p).toBeInstanceOf(AuthError)
    expect(auth.isLoggedIn()).toBe(false)
    expect(storage.loadTokens()).toBeNull()
  })

  it('troca de code em voo concluída após logout não salva tokens', async () => {
    await auth.startLogin('/', vi.fn())
    const pending = storage.peekPending()!
    const d = deferred<Response>()
    vi.stubGlobal('fetch', vi.fn(() => d.promise))
    const p = auth
      .handleCallback(new URLSearchParams({ code: 'c', state: pending.state }))
      .catch((e) => e)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    auth.logout()
    d.resolve(ok({ access_token: 'novo', expires_in: 10 }))
    expect(await p).toBeInstanceOf(AuthError)
    expect(auth.isLoggedIn()).toBe(false)
  })

  it('logout incrementa a época da sessão', () => {
    const before = auth.getSessionEpoch()
    auth.logout()
    expect(auth.getSessionEpoch()).toBe(before + 1)
  })
})

describe('B3: falhas transitórias no refresh', () => {
  beforeEach(() => storage.saveTokens({ accessToken: 'a', refreshToken: 'r', expiresAt: 0 }))

  it('erro de rede vira ApiError network e mantém os tokens', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))))
    const err = await auth.refreshAccessToken().catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err.kind).toBe('network')
    expect(storage.loadTokens()?.refreshToken).toBe('r')
  })

  it('5xx vira ApiError server e mantém os tokens', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}', { status: 503 }))))
    const err = await auth.refreshAccessToken().catch((e) => e)
    expect(err).toMatchObject({ kind: 'server' })
    expect(storage.loadTokens()?.accessToken).toBe('a')
  })

  it('400 invalid_grant continua sendo AuthError', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}', { status: 400 }))))
    await expect(auth.refreshAccessToken()).rejects.toBeInstanceOf(AuthError)
  })
})

describe('B9: sanitizeReturnTo', () => {
  it('rejeita rotas do fluxo de login', () => {
    for (const v of ['/callback', '/callback?code=1', '/login', '/login?returnTo=/', '/Login/', '/callback#x']) {
      expect(auth.sanitizeReturnTo(v)).toBe('/')
    }
    expect(auth.sanitizeReturnTo('/loginx')).toBe('/loginx')
    expect(auth.sanitizeReturnTo('/artist/1')).toBe('/artist/1')
  })
})

describe('B2: sessionStorage indisponível', () => {
  it('leituras que lançam são tratadas como deslogado, sem exceção', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(auth.isLoggedIn()).toBe(false)
    expect(storage.loadTokens()).toBeNull()
    expect(storage.peekPending()).toBeNull()
    expect(storage.takePending()).toBeNull()
  })

  it('escritas que lançam usam fallback em memória', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError')
    })
    storage.saveTokens({ accessToken: 'mem', expiresAt: 1 })
    expect(storage.loadTokens()?.accessToken).toBe('mem')
    auth.logout()
    expect(storage.loadTokens()).toBeNull()
  })

  it('removeItem que lança não quebra o logout', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('x')
    })
    expect(() => auth.logout()).not.toThrow()
  })

  it('peekPending ignora JSON inválido', () => {
    sessionStorage.setItem('spotify.pending', '{oops')
    expect(storage.peekPending()).toBeNull()
  })
})
