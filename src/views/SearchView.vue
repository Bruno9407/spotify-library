<script setup lang="ts">
import { computed, ref } from 'vue'
import { MIN_QUERY_LENGTH, useDebouncedSearch } from '../composables/useDebouncedSearch'
import ArtistCard from '../components/ArtistCard.vue'
import StateBox from '../components/StateBox.vue'
import TrackRow from '../components/TrackRow.vue'

const term = ref('')
const { results, error, loading, query, retry } = useDebouncedSearch(term)

const artists = computed(() => results.value?.artists?.items ?? [])
const tracks = computed(() => results.value?.tracks?.items ?? [])
const isEmpty = computed(() => results.value !== null && !artists.value.length && !tracks.value.length)
</script>

<template>
  <div>
    <h1>Buscar</h1>
    <label class="field">
      Artista ou música
      <input v-model="term" type="search" placeholder="Digite ao menos 2 caracteres" autocomplete="off" />
    </label>

    <p v-if="!query && !loading && !error" class="muted">Digite ao menos {{ MIN_QUERY_LENGTH }} caracteres para buscar.</p>
    <StateBox
      v-else
      :loading="loading"
      :error="error"
      :empty="isEmpty"
      :empty-message="`Nenhum resultado para &quot;${query}&quot;`"
      @retry="retry"
    >
      <section v-if="artists.length">
        <h2>Artistas</h2>
        <ul class="grid">
          <ArtistCard v-for="artist in artists" :key="artist.id" :artist="artist" />
        </ul>
      </section>
      <section v-if="tracks.length">
        <h2>Músicas</h2>
        <ul class="list">
          <TrackRow v-for="track in tracks" :key="track.id" :track="track" />
        </ul>
      </section>
    </StateBox>
  </div>
</template>
