<script setup lang="ts">
import { floorName, formatFloor } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import { useShaft } from '../shafts.ts'

const { detail } = defineProps<{ detail: ShaftDetail }>()
const { floors, extensions, toggleFloor, extend } = useShaft(() => detail)
</script>

<template>
  <div class="section">
    <p class="title">Étages desservis</p>
    <div class="floors">
      <button v-for="floor in floors" :key="floor" :aria-pressed="!detail.skippedFloors.includes(floor)" :aria-label="`Desservir ${floorName(floor).toLowerCase()}`" :data-test="`serve-${floor}`" @click="toggleFloor(floor)"><DigitText :text="formatFloor(floor)" :size="23" /></button>
    </div>
  </div>
  <div class="section extensions">
    <p class="title">Prolonger</p>
    <div>
      <button v-for="{ id, floor, bottom, top, refusal } in extensions" :key="id" class="button outlined" :data-test="id" :disabled="Boolean(refusal)" @click="extend(bottom, top)">Jusqu’au {{ formatFloor(floor) }}</button>
    </div>
    <p v-for="refusal in new Set(extensions.flatMap((extension) => extension.refusal ?? []))" :key="refusal" class="second">{{ refusal }}</p>
  </div>
</template>

<style scoped>
.floors { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: 4px; }
.floors button { min-height: 44px; display: grid; place-items: center; border-radius: var(--radius); box-shadow: inset 0 0 0 1.5px var(--paper-edge); }
.floors [aria-pressed='true'] { background: var(--leather) 0 0 / 256px; color: var(--ivory); }
.floors [aria-pressed='false'] .digits { text-decoration: line-through; text-decoration-thickness: 2px; }
.extensions > div { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.extensions .button { padding: 0 6px; }
.extensions > .second { margin-top: 7px; line-height: 1.2; }
</style>
