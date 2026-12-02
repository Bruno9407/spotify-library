<script setup lang="ts">
import { watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import SpotifyAttribution from './components/SpotifyAttribution.vue'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

// Sessão perdida (logout ou 401 sem refresh) em página protegida -> volta ao login mantendo o deep link.
watch(
  () => auth.isAuthenticated,
  (authenticated) => {
    if (!authenticated && route.meta.requiresAuth) {
      void router.replace({ name: 'login', query: { returnTo: route.fullPath } })
    }
  },
)

function logout() {
  auth.logout()
  void router.replace({ name: 'login' })
}
</script>

<template>
  <header class="app-header">
    <RouterLink to="/" class="brand">Biblioteca Spotify</RouterLink>
    <nav v-if="auth.isAuthenticated">
      <RouterLink to="/">Início</RouterLink>
      <RouterLink to="/search">Buscar</RouterLink>
      <button type="button" @click="logout">Sair</button>
    </nav>
  </header>
  <main class="app-main">
    <RouterView />
  </main>
  <SpotifyAttribution />
</template>
