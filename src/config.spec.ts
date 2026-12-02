import { describe, expect, it } from 'vitest'
import { ConfigError, DEFAULT_REDIRECT_URI, getConfig } from './config'

describe('getConfig', () => {
  it('falha com mensagem clara sem Client ID', () => {
    expect(() => getConfig({})).toThrow(ConfigError)
    expect(() => getConfig({ VITE_SPOTIFY_CLIENT_ID: '  ' })).toThrow(/VITE_SPOTIFY_CLIENT_ID/)
  })

  it('usa o redirect padrão quando não informado', () => {
    expect(getConfig({ VITE_SPOTIFY_CLIENT_ID: 'abc' })).toEqual({
      clientId: 'abc',
      redirectUri: DEFAULT_REDIRECT_URI,
    })
  })

  it('usa o redirect configurado', () => {
    const cfg = getConfig({ VITE_SPOTIFY_CLIENT_ID: 'abc', VITE_SPOTIFY_REDIRECT_URI: 'http://x/cb' })
    expect(cfg.redirectUri).toBe('http://x/cb')
  })
})
