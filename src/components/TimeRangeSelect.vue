<script setup lang="ts">
import type { TimeRange } from '../api/types'

defineProps<{ modelValue: TimeRange }>()
const emit = defineEmits<{ 'update:modelValue': [value: TimeRange] }>()

const options: { value: TimeRange; label: string }[] = [
  { value: 'short_term', label: 'Últimas 4 semanas' },
  { value: 'medium_term', label: 'Últimos 6 meses' },
  { value: 'long_term', label: 'Todo o período' },
]

function onChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLSelectElement).value as TimeRange)
}
</script>

<template>
  <label class="field">
    Período
    <select :value="modelValue" @change="onChange">
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
  </label>
</template>
