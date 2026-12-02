<script setup lang="ts">
import { ref, watch } from 'vue'
import { getTopArtists, getTopTracks } from '../api/spotify'
import type { TimeRange } from '../api/types'
import { useAsync } from '../composables/useAsync'
import { useAuthStore } from '../stores/auth'
import ArtistCard from '../components/ArtistCard.vue'
import ProfileCard from '../components/ProfileCard.vue'
import StateBox from '../components/StateBox.vue'
import TimeRangeSelect from '../components/TimeRangeSelect.vue'
import TrackRow from '../components/TrackRow.vue'

const auth = useAuthStore()
const timeRange = ref<TimeRange>('medium_term')

const { data: profile, loading: profileLoading, error: profileError, run: loadProfile } = useAsync((signal) =>
  auth.loadProfile(signal),
)
const { data: artists, loading: artistsLoading, error: artistsError, run: loadArtists } = useAsync((signal) =>
  getTopArtists(timeRange.value, signal),
)
const { data: tracks, loading: tracksLoading, error: tracksError, run: loadTracks } = useAsync((signal) =>
  getTopTracks(timeRange.value, signal),
)

watch(timeRange, () => {
  void loadArtists()
  void loadTracks()
})
</script>

<template>
  <div>
    <StateBox :loading="profileLoading" :error="profileError" @retry="loadProfile">
      <ProfileCard v-if="profile" :profile="profile" />
    </StateBox>

    <TimeRangeSelect v-model="timeRange" />

    <section>
      <h2>Top artistas</h2>
      <StateBox
        :loading="artistsLoading"
        :error="artistsError"
        :empty="!artists?.items?.length"
        empty-message="Você ainda não tem artistas suficientes neste período."
        @retry="loadArtists"
      >
        <ul class="grid">
          <ArtistCard v-for="(artist, i) in artists?.items" :key="artist.id" :artist="artist" :rank="i + 1" />
        </ul>
      </StateBox>
    </section>

    <section>
      <h2>Top músicas</h2>
      <StateBox
        :loading="tracksLoading"
        :error="tracksError"
        :empty="!tracks?.items?.length"
        empty-message="Você ainda não tem músicas suficientes neste período."
        @retry="loadTracks"
      >
        <ol class="list">
          <TrackRow v-for="(track, i) in tracks?.items" :key="track.id" :track="track" :rank="i + 1" />
        </ol>
      </StateBox>
    </section>
  </div>
</template>
