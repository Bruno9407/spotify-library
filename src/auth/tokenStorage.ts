// Tokens e dados do fluxo PKCE ficam apenas em sessionStorage (nunca em URL ou console).
// Se o sessionStorage estiver indisponível (modo restrito, cota, bloqueio), cai para memória.
const TOKENS_KEY = 'spotify.tokens'
const PENDING_KEY = 'spotify.pending'

export interface StoredTokens {
  accessToken: string
  refreshToken?: string
  expiresAt: number
}

export interface PendingAuth {
  verifier: string
  state: string
  returnTo: string
}

const memory = new Map<string, string>()

function write(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value)
    memory.delete(key)
  } catch {
    memory.set(key, value)
  }
}

function read(key: string): string | null {
  try {
    const value = sessionStorage.getItem(key)
    if (value !== null) return value
  } catch {
    // cai para memória
  }
  return memory.get(key) ?? null
}

function remove(key: string): void {
  memory.delete(key)
  try {
    sessionStorage.removeItem(key)
  } catch {
    // nada a fazer
  }
}

function readJson<T>(key: string): T | null {
  const raw = read(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function saveTokens(tokens: StoredTokens): void {
  write(TOKENS_KEY, JSON.stringify(tokens))
}

export function loadTokens(): StoredTokens | null {
  const t = readJson<StoredTokens>(TOKENS_KEY)
  return t && typeof t.accessToken === 'string' && t.accessToken ? t : null
}

export function clearTokens(): void {
  remove(TOKENS_KEY)
}

export function savePending(pending: PendingAuth): void {
  write(PENDING_KEY, JSON.stringify(pending))
}

function validPending(p: PendingAuth | null): PendingAuth | null {
  return p && p.verifier && p.state ? p : null
}

/** Lê e apaga os dados pendentes (uso único). */
export function takePending(): PendingAuth | null {
  const pending = validPending(readJson<PendingAuth>(PENDING_KEY))
  remove(PENDING_KEY)
  return pending
}

export function peekPending(): PendingAuth | null {
  return validPending(readJson<PendingAuth>(PENDING_KEY))
}

export function clearAll(): void {
  clearTokens()
  remove(PENDING_KEY)
}
