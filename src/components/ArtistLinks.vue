<script setup lang="ts">
import { computed } from 'vue'
import type { ArtistSimple } from '../api/types'

const props = defineProps<{ artists?: ArtistSimple[] | null }>()

const list = computed(() =>
  (props.artists ?? []).filter((a) => a && typeof a.name === 'string' && a.name !== ''),
)

function hasId(a: ArtistSimple): boolean {
  return typeof a.id === 'string' && a.id.trim() !== ''
}
</script>

<template>
  <span v-if="list.length" class="artist-links">
    <template v-for="(a, i) in list" :key="`${i}-${a.id}`">
      <span v-if="i > 0">, </span>
      <RouterLink v-if="hasId(a)" :to="{ name: 'artist', params: { id: a.id } }">{{ a.name }}</RouterLink>
      <span v-else>{{ a.name }}</span>
    </template>
  </span>
</template>
