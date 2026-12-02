export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

export interface AppConfig {
  clientId: string
  redirectUri: string
}

export const DEFAULT_REDIRECT_URI = 'http://127.0.0.1:5173/callback'
export const SCOPES = ['user-top-read', 'user-read-private']
export const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
export const TOKEN_URL = 'https://accounts.spotify.com/api/token'
export const API_BASE_URL = 'https://api.spotify.com/v1'

type Env = { VITE_SPOTIFY_CLIENT_ID?: string; VITE_SPOTIFY_REDIRECT_URI?: string }

export function getConfig(env: Env = import.meta.env): AppConfig {
  const clientId = env.VITE_SPOTIFY_CLIENT_ID?.trim()
  if (!clientId) {
    throw new ConfigError(
      'VITE_SPOTIFY_CLIENT_ID não configurado. Copie .env.example para .env e informe o Client ID do seu app Spotify.',
    )
  }
  const redirectUri = env.VITE_SPOTIFY_REDIRECT_URI?.trim() || DEFAULT_REDIRECT_URI
  return { clientId, redirectUri }
}
