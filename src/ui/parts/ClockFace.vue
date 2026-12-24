<script setup lang="ts">
import { computed } from 'vue'
import { timeOfDay } from '../../sim/time.ts'

const { tick } = defineProps<{ tick: number }>()
const hands = computed(() => {
  const time = timeOfDay(tick)
  return { '--hours': `${(time % 720) / 2}deg`, '--minutes': `${(time % 60) * 6}deg` }
})
</script>

<template>
  <svg class="clock-face" viewBox="0 0 64 64" :style="hands" aria-hidden="true">
    <use href="#object-dial" />
    <path class="hours" d="M32 17V35" />
    <path class="minutes" d="M32 9V37" />
    <circle cx="32" cy="32" r="2.6" />
  </svg>
</template>

<style scoped>
.clock-face { width: 66px; height: 66px; filter: drop-shadow(0 2px 4px #0009); }
path { stroke: #2b2118; stroke-linecap: round; transform-origin: 32px 32px; }
.hours { stroke-width: 3.4; transform: rotate(var(--hours)); }
.minutes { stroke-width: 2; transform: rotate(var(--minutes)); }
circle { fill: #8d2a34; }
</style>
