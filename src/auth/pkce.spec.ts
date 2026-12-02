import { describe, expect, it } from 'vitest'
import { createCodeChallenge, generateCodeVerifier, generateState } from './pkce'

describe('pkce', () => {
  it('gera o challenge do vetor de teste da RFC 7636', async () => {
    const challenge = await createCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')
    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
  })

  it('gera verifier válido (43-128 chars, alfabeto base64url)', () => {
    const v = generateCodeVerifier()
    expect(v.length).toBeGreaterThanOrEqual(43)
    expect(v.length).toBeLessThanOrEqual(128)
    expect(v).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('gera states únicos', () => {
    const states = new Set(Array.from({ length: 50 }, () => generateState()))
    expect(states.size).toBe(50)
  })
})
