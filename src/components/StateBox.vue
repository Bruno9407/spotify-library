<script setup lang="ts">
withDefaults(
  defineProps<{
    loading?: boolean
    error?: string | null
    empty?: boolean
    emptyMessage?: string
    canRetry?: boolean
  }>(),
  { loading: false, error: null, empty: false, emptyMessage: 'Nada por aqui ainda.', canRetry: true },
)
defineEmits<{ retry: [] }>()
</script>

<template>
  <p v-if="loading" class="state" role="status">Carregando...</p>
  <div v-else-if="error" class="state state-error" role="alert">
    <p>{{ error }}</p>
    <button v-if="canRetry" type="button" @click="$emit('retry')">Tentar de novo</button>
  </div>
  <p v-else-if="empty" class="state">{{ emptyMessage }}</p>
  <slot v-else />
</template>
