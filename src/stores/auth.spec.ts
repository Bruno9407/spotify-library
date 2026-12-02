import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { useAuthStore, SESSION_EXPIRED_MESSAGE } from './auth'
import { createAppRouter } from '../router'
import { saveTokens } from '../auth/tokenStorage'

beforeEach(() => {
  sessionStorage.clear()
  setActivePinia(createPinia())
})

describe('auth store', () => {
  it('começa autenticado só se houver token na sessão', () => {
    expect(useAuthStore().isAuthenticated).toBe(false)
    saveTokens({ accessToken: 'a', expiresAt: 1 })
    setActivePinia(createPinia())
    expect(useAuthStore().isAuthenticated).toBe(true)
  })

  it('expireSession limpa tokens e define aviso', () => {
    saveTokens({ accessToken: 'a', expiresAt: 1 })
    setActivePinia(createPinia())
    const store = useAuthStore()
    store.expireSession()
    expect(store.isAuthenticated).toBe(false)
    expect(store.notice).toBe(SESSION_EXPIRED_MESSAGE)
    expect(sessionStorage.length).toBe(0)
  })

  it('logout limpa perfil e tokens', () => {
    saveTokens({ accessToken: 'a', expiresAt: 1 })
    setActivePinia(createPinia())
    const store = useAuthStore()
    store.logout()
    expect(store.isAuthenticated).toBe(false)
    expect(sessionStorage.length).toBe(0)
  })
})

describe('router guard', () => {
  it('redireciona anônimo para login preservando o deep link', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/artist/123?x=1')
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.returnTo).toBe('/artist/123?x=1')
  })

  it('permite rotas protegidas quando autenticado e redireciona /login para home', async () => {
    saveTokens({ accessToken: 'a', expiresAt: 1 })
    setActivePinia(createPinia())
    const router = createAppRouter(createMemoryHistory())
    await router.push('/track/9')
    expect(router.currentRoute.value.name).toBe('track')
    await router.push('/login')
    expect(router.currentRoute.value.name).toBe('home')
  })

  it('rota desconhecida cai em not-found sem exigir login', async () => {
    const router = createAppRouter(createMemoryHistory())
    await router.push('/qualquer/coisa')
    expect(router.currentRoute.value.name).toBe('not-found')
  })
})
