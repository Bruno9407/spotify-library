<script setup lang="ts">
import { computed } from 'vue'
import type { Artist } from '../api/types'
import { pickImage } from '../utils/format'
import OpenInSpotifyLink from './OpenInSpotifyLink.vue'

const props = defineProps<{ artist: Artist; rank?: number }>()
const image = computed(() => pickImage(props.artist.images))
const validRank = computed(() =>
  typeof props.rank === 'number' && Number.isInteger(props.rank) && props.rank >= 1 ? props.rank : null,
)
</script>

<template>
  <li class="card">
    <RouterLink :to="{ name: 'artist', params: { id: artist.id } }" class="card-link">
      <img v-if="image" :src="image" :alt="artist.name" class="cover" loading="lazy" referrerpolicy="no-referrer" />
      <div v-else class="cover placeholder" aria-hidden="true">♪</div>
      <strong>
        <span v-if="validRank" class="rank" :aria-label="`Posição ${validRank}`">{{ validRank }}.</span>
        {{ artist.name }}
      </strong>
    </RouterLink>
    <OpenInSpotifyLink :url="artist.external_urls?.spotify" :aria-label="`Abrir ${artist.name} no Spotify`" />
  </li>
</template>
