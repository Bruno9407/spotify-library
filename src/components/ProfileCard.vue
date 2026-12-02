<script setup lang="ts">
import { computed } from 'vue'
import type { UserProfile } from '../api/types'
import { formatNumber, formatPlan, pickImage } from '../utils/format'

const props = defineProps<{ profile: UserProfile }>()
const name = computed(() => props.profile.display_name || props.profile.id)
const image = computed(() => pickImage(props.profile.images))
const plan = computed(() => formatPlan(props.profile.product))
</script>

<template>
  <section class="profile-card">
    <img v-if="image" :src="image" :alt="`Foto de ${name}`" class="avatar" referrerpolicy="no-referrer" />
    <div v-else class="avatar placeholder" aria-hidden="true">{{ name.charAt(0).toUpperCase() }}</div>
    <div>
      <h2>{{ name }}</h2>
      <p v-if="profile.followers" class="muted">{{ formatNumber(profile.followers.total) }} seguidores</p>
      <p v-if="profile.country" class="muted">País: {{ profile.country }}</p>
      <p v-if="plan" class="muted">Plano: {{ plan }}</p>
    </div>
  </section>
</template>
