import {
  createRouter,
  createWebHistory,
  type RouteLocationNormalized,
  type RouteLocationRaw,
  type RouterHistory,
} from 'vue-router'
import { useAuthStore } from '../stores/auth'

export function authGuard(to: RouteLocationNormalized): RouteLocationRaw | true {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { returnTo: to.fullPath } }
  }
  if (to.name === 'login' && auth.isAuthenticated) return { name: 'home' }
  return true
}

export function createAppRouter(history: RouterHistory = createWebHistory()) {
  const router = createRouter({
    history,
    routes: [
      { path: '/', name: 'home', component: () => import('../views/HomeView.vue'), meta: { requiresAuth: true } },
      { path: '/search', name: 'search', component: () => import('../views/SearchView.vue'), meta: { requiresAuth: true } },
      { path: '/artist/:id', name: 'artist', component: () => import('../views/ArtistView.vue'), meta: { requiresAuth: true } },
      { path: '/track/:id', name: 'track', component: () => import('../views/TrackView.vue'), meta: { requiresAuth: true } },
      { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
      { path: '/callback', name: 'callback', component: () => import('../views/CallbackView.vue') },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue') },
    ],
  })
  router.beforeEach(authGuard)
  return router
}
