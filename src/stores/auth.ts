import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getMe } from '../api/spotify'
import type { UserProfile } from '../api/types'
import * as spotifyAuth from '../auth/spotifyAuth'

export const SESSION_EXPIRED_MESSAGE = 'Sessão expirada. Entre novamente.'

export const useAuthStore = defineStore('auth', () => {
  const isAuthenticated = ref(spotifyAuth.isLoggedIn())
  const profile = ref<UserProfile | null>(null)
  const notice = ref<string | null>(null)

  function login(returnTo = '/'): Promise<void> {
    notice.value = null
    return spotifyAuth.startLogin(returnTo)
  }

  async function completeLogin(params: URLSearchParams): Promise<string> {
    const returnTo = await spotifyAuth.handleCallback(params)
    isAuthenticated.value = true
    notice.value = null
    return returnTo
  }

  function logout(): void {
    spotifyAuth.logout()
    isAuthenticated.value = false
    profile.value = null
  }

  function expireSession(): void {
    logout()
    notice.value = SESSION_EXPIRED_MESSAGE
  }

  async function loadProfile(signal?: AbortSignal): Promise<UserProfile> {
    if (profile.value) return profile.value
    const data = await getMe(signal)
    profile.value = data
    return data
  }

  return { isAuthenticated, profile, notice, login, completeLogin, logout, expireSession, loadProfile }
})
