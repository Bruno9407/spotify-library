<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { getConfig } from '../config'
import { sanitizeReturnTo } from '../auth/spotifyAuth'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const auth = useAuthStore()
const error = ref<string | null>(null)

try {
  getConfig()
} catch (e) {
  error.value = (e as Error).message
}

async function login() {
  error.value = null
  try {
    await auth.login(sanitizeReturnTo(route.query.returnTo))
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Não foi possível iniciar o login.'
  }
}
</script>

<template>
  <div class="center">
    <h1>Minha Biblioteca Spotify</h1>
    <p class="muted">Veja seus artistas e músicas mais ouvidos e busque no catálogo.</p>
    <p v-if="auth.notice" class="state state-error" role="alert">{{ auth.notice }}</p>
    <p v-if="error" class="state state-error" role="alert">{{ error }}</p>
    <button type="button" class="primary" @click="login">Entrar com Spotify</button>
  </div>
</template>
