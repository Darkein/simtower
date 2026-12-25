<script setup lang="ts">
import { floorName, formatFloor } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import { useShaft } from '../shafts.ts'

const { detail } = defineProps<{ detail: ShaftDetail }>()
const { floors, toggleFloor } = useShaft(() => detail)
</script>

<template>
  <div class="section">
    <p class="title">Étages desservis</p>
    <div class="floors">
      <button v-for="floor in floors" :key="floor" :aria-pressed="!detail.skippedFloors.includes(floor)" :aria-label="`Desservir ${floorName(floor).toLowerCase()}`" :data-test="`serve-${floor}`" @click="toggleFloor(floor)"><DigitText :text="formatFloor(floor)" size="s" /></button>
    </div>
  </div>
</template>

<style scoped>
.floors { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: var(--s-xs); }
.floors button { min-height: var(--target); display: grid; place-items: center; border-radius: var(--radius); box-shadow: inset 0 0 0 1.5px var(--paper-edge); }
.floors [aria-pressed='true'] { background: var(--leather) 0 0 / 256px; color: var(--ivory); }
.floors [aria-pressed='false'] .digits { text-decoration: line-through; text-decoration-thickness: 2px; }
</style>
