<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getArtist, getArtistAlbums, getArtistTopTracks } from '../api/spotify'
import { useAsync } from '../composables/useAsync'
import { useAuthStore } from '../stores/auth'
import AlbumCard from '../components/AlbumCard.vue'
import OpenInSpotifyLink from '../components/OpenInSpotifyLink.vue'
import StateBox from '../components/StateBox.vue'
import TrackRow from '../components/TrackRow.vue'
import { formatNumber, pickImage } from '../utils/format'

const route = useRoute()
const auth = useAuthStore()
const id = computed(() => String(route.params.id))

const { data: artist, loading, error, notFound, run: loadArtist } = useAsync((signal) =>
  getArtist(id.value, signal),
)

// Seção opcional: se o endpoint falhar/estiver indisponível, simplesmente não aparece.
const { data: topTracks, run: loadTopTracks } = useAsync(async (signal) => {
  const profile = await auth.loadProfile(signal)
  return getArtistTopTracks(id.value, profile.country ?? 'US', signal)
})

// Seção opcional e independente: não afeta o carregamento principal.
const { data: albums, loading: albumsLoading, run: loadAlbums } = useAsync((signal) =>
  getArtistAlbums(id.value, signal),
)

watch(id, () => {
  // não mostrar dados do artista anterior
  topTracks.value = null
  albums.value = null
  void loadArtist()
  void loadTopTracks()
  void loadAlbums()
})

const image = computed(() => pickImage(artist.value?.images))
</script>

<template>
  <div>
    <StateBox :loading="loading" :error="error" :can-retry="!notFound" @retry="loadArtist">
      <article v-if="artist">
        <div class="detail-header">
          <img v-if="image" :src="image" :alt="artist.name" class="detail-cover" referrerpolicy="no-referrer" />
          <div>
            <h1>{{ artist.name }}</h1>
            <p v-if="artist.genres?.length" class="muted">{{ artist.genres.join(', ') }}</p>
            <p v-if="artist.followers" class="muted">{{ formatNumber(artist.followers.total) }} seguidores</p>
            <p v-if="typeof artist.popularity === 'number'" class="muted">Popularidade: {{ artist.popularity }}/100</p>
            <OpenInSpotifyLink :url="artist.external_urls?.spotify" :aria-label="`Abrir ${artist.name} no Spotify`" />
          </div>
        </div>

        <section v-if="topTracks?.length">
          <h2>Músicas mais populares</h2>
          <ol class="list">
            <TrackRow v-for="track in topTracks" :key="track.id" :track="track" />
          </ol>
        </section>

        <section v-if="albumsLoading || albums?.length">
          <h2>Álbuns e singles</h2>
          <p v-if="albumsLoading" role="status">Carregando álbuns...</p>
          <ul v-else class="grid">
            <AlbumCard v-for="album in albums" :key="album.id" :album="album" />
          </ul>
        </section>
      </article>
    </StateBox>
  </div>
</template>
