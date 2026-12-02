export type ApiErrorKind =
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'rateLimited'
  | 'network'
  | 'server'
  | 'client'

const MESSAGES: Record<ApiErrorKind, string> = {
  unauthorized: 'Sessão expirada. Entre novamente.',
  forbidden: 'Você não tem permissão para acessar este recurso.',
  notFound: 'Não encontrado.',
  rateLimited: 'Muitas requisições ao Spotify. Aguarde um instante e tente de novo.',
  network: 'Não foi possível conectar ao Spotify. Verifique sua conexão e tente de novo.',
  server: 'O Spotify está com problemas no momento. Tente de novo em instantes.',
  client: 'Não foi possível concluir a requisição.',
}

/** Mensagens são fixas: nunca incluem tokens, URLs ou corpo da resposta. */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(kind: ApiErrorKind, status?: number) {
    super(MESSAGES[kind])
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }

  get retryable(): boolean {
    return this.kind === 'network' || this.kind === 'server' || this.kind === 'rateLimited'
  }
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthError'
  }
}

export function isAbortError(e: unknown): boolean {
  return e instanceof DOMException ? e.name === 'AbortError' : (e as Error)?.name === 'AbortError'
}

export function toMessage(e: unknown): string {
  if (e instanceof ApiError || e instanceof AuthError) return e.message
  return 'Algo deu errado. Tente de novo.'
}
