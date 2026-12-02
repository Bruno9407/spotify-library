<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toMessage } from '../api/errors'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const error = ref<string | null>(null)
let started = false

onMounted(async () => {
  if (started) return // evita processamento duplo
  started = true

  const params = new URLSearchParams()
  for (const key of ['code', 'state', 'error']) {
    const value = route.query[key]
    if (typeof value === 'string') params.set(key, value)
  }

  // remove ?code&state da URL antes de qualquer outra coisa
  await router.replace({ name: 'callback' })

  try {
    const returnTo = await auth.completeLogin(params)
    await router.replace(returnTo)
  } catch (e) {
    error.value = toMessage(e)
  }
})
</script>

<template>
  <div class="center">
    <p v-if="!error" role="status">Entrando...</p>
    <template v-else>
      <p class="state state-error" role="alert">{{ error }}</p>
      <RouterLink :to="{ name: 'login' }">Voltar ao login</RouterLink>
    </template>
  </div>
</template>
