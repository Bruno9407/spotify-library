import { beforeEach, describe, expect, it } from 'vitest'
import * as storage from './tokenStorage'

beforeEach(() => sessionStorage.clear())

describe('tokenStorage', () => {
  it('salva e carrega tokens', () => {
    storage.saveTokens({ accessToken: 'a', refreshToken: 'r', expiresAt: 1 })
    expect(storage.loadTokens()).toEqual({ accessToken: 'a', refreshToken: 'r', expiresAt: 1 })
    storage.clearTokens()
    expect(storage.loadTokens()).toBeNull()
  })

  it('ignora JSON inválido', () => {
    sessionStorage.setItem('spotify.tokens', '{oops')
    expect(storage.loadTokens()).toBeNull()
  })

  it('takePending é de uso único', () => {
    storage.savePending({ verifier: 'v', state: 's', returnTo: '/' })
    expect(storage.takePending()?.state).toBe('s')
    expect(storage.takePending()).toBeNull()
  })

  it('clearAll limpa tudo', () => {
    storage.saveTokens({ accessToken: 'a', expiresAt: 1 })
    storage.savePending({ verifier: 'v', state: 's', returnTo: '/' })
    storage.clearAll()
    expect(sessionStorage.length).toBe(0)
  })
})
