<script setup lang="ts">
import { computed } from 'vue'
import type { Album } from '../api/types'
import { albumTypeLabel, pickImage, releaseYear } from '../utils/format'
import OpenInSpotifyLink from './OpenInSpotifyLink.vue'

const props = defineProps<{ album: Album }>()
const image = computed(() => pickImage(props.album.images))
const details = computed(() =>
  [releaseYear(props.album.release_date), albumTypeLabel(props.album.album_type)]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <li class="card">
    <img v-if="image" :src="image" alt="" class="cover" loading="lazy" referrerpolicy="no-referrer" />
    <div v-else class="cover placeholder" aria-hidden="true">♪</div>
    <strong>{{ album.name }}</strong>
    <span v-if="details" class="muted">{{ details }}</span>
    <OpenInSpotifyLink
      :url="album.external_urls?.spotify"
      :aria-label="`Abrir álbum ${album.name} no Spotify`"
    />
  </li>
</template>
