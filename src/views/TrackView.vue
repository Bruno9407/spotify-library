<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getTrack } from '../api/spotify'
import { useAsync } from '../composables/useAsync'
import ArtistLinks from '../components/ArtistLinks.vue'
import ExplicitBadge from '../components/ExplicitBadge.vue'
import OpenInSpotifyLink from '../components/OpenInSpotifyLink.vue'
import StateBox from '../components/StateBox.vue'
import {
  albumTypeLabel,
  formatDuration,
  formatReleaseDate,
  formatTrackPosition,
  pickImage,
} from '../utils/format'

const route = useRoute()
const id = computed(() => String(route.params.id))

const { data: track, loading, error, notFound, run } = useAsync((signal) => getTrack(id.value, signal))
watch(id, () => void run())

const image = computed(() => pickImage(track.value?.album?.images))
const releaseDate = computed(() => formatReleaseDate(track.value?.album?.release_date))
const albumType = computed(() => albumTypeLabel(track.value?.album?.album_type))
const position = computed(() =>
  formatTrackPosition(track.value?.track_number, track.value?.album?.total_tracks),
)
const popularity = computed(() => {
  const p = track.value?.popularity
  return typeof p === 'number' && Number.isFinite(p) ? p : null
})
const isrc = computed(() => {
  const value = track.value?.external_ids?.isrc
  return typeof value === 'string' && /^[A-Za-z0-9-]{8,15}$/.test(value) ? value : null
})
</script>

<template>
  <div>
    <StateBox :loading="loading" :error="error" :can-retry="!notFound" @retry="run">
      <article v-if="track">
        <div class="detail-header">
          <img
            v-if="image"
            :src="image"
            :alt="track.album?.name ?? track.name"
            class="detail-cover"
            referrerpolicy="no-referrer"
          />
          <div>
            <h1>
              {{ track.name }}
              <ExplicitBadge v-if="track.explicit === true" />
            </h1>
            <p v-if="track.artists?.length" class="muted">
              <ArtistLinks :artists="track.artists" />
            </p>
            <p v-if="track.album?.name" class="muted">Álbum: {{ track.album.name }}</p>
            <p v-if="releaseDate" class="muted">Lançamento: {{ releaseDate }}</p>
            <p v-if="albumType" class="muted">Tipo: {{ albumType }}</p>
            <p v-if="position" class="muted">{{ position }}</p>
            <p v-if="Number.isFinite(track.duration_ms)" class="muted">Duração: {{ formatDuration(track.duration_ms) }}</p>
            <p v-if="popularity !== null" class="muted">Popularidade: {{ popularity }}/100</p>
            <p v-if="isrc" class="muted">ISRC: {{ isrc }}</p>
            <p>
              <OpenInSpotifyLink
                :url="track.external_urls?.spotify"
                :aria-label="`Abrir ${track.name} no Spotify`"
              />
            </p>
            <p v-if="track.album?.external_urls?.spotify">
              <OpenInSpotifyLink
                :url="track.album.external_urls.spotify"
                label="Abrir álbum no Spotify"
                :aria-label="`Abrir álbum ${track.album.name} no Spotify`"
              />
            </p>
          </div>
        </div>
      </article>
    </StateBox>
  </div>
</template>
