<script setup lang="ts">
import { computed } from 'vue'
import type { Track } from '../api/types'
import { formatDuration, pickImage } from '../utils/format'
import ArtistLinks from './ArtistLinks.vue'
import ExplicitBadge from './ExplicitBadge.vue'
import OpenInSpotifyLink from './OpenInSpotifyLink.vue'

const props = defineProps<{ track: Track; rank?: number }>()
const image = computed(() => pickImage(props.track.album?.images))
const validRank = computed(() =>
  typeof props.rank === 'number' && Number.isInteger(props.rank) && props.rank >= 1 ? props.rank : null,
)
</script>

<template>
  <li class="track-row">
    <span v-if="validRank" class="rank" :aria-label="`Posição ${validRank}`">{{ validRank }}</span>
    <img v-if="image" :src="image" :alt="track.album?.name ?? track.name" class="thumb" loading="lazy" referrerpolicy="no-referrer" />
    <div v-else class="thumb placeholder" aria-hidden="true">♪</div>
    <div class="track-info">
      <span>
        <RouterLink :to="{ name: 'track', params: { id: track.id } }">{{ track.name }}</RouterLink>
        <ExplicitBadge v-if="track.explicit === true" />
      </span>
      <ArtistLinks :artists="track.artists" class="muted" />
    </div>
    <span v-if="Number.isFinite(track.duration_ms)" class="muted">{{ formatDuration(track.duration_ms) }}</span>
    <OpenInSpotifyLink :url="track.external_urls?.spotify" :aria-label="`Abrir ${track.name} no Spotify`" />
  </li>
</template>
