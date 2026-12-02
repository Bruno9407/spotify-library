<script setup lang="ts">
import { computed } from 'vue'
import { safeHttpsUrl } from '../utils/format'

const props = withDefaults(
  defineProps<{ url?: string | null; label?: string; ariaLabel?: string }>(),
  { url: null, label: 'Abrir no Spotify', ariaLabel: undefined },
)
const href = computed(() => safeHttpsUrl(props.url))
</script>

<template>
  <a
    v-if="href"
    :href="href"
    target="_blank"
    rel="noopener noreferrer"
    class="spotify-link"
    :aria-label="ariaLabel"
  >
    {{ label }}
  </a>
</template>
