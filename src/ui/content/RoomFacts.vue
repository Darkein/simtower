<script setup lang="ts">
import type { RoomDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import { useRoom } from '../rooms.ts'

const { detail } = defineProps<{ detail: RoomDetail }>()
const { facts } = useRoom(() => detail)
</script>

<template>
  <ul v-if="facts.length > 0" class="facts">
    <li v-for="{ label, value, word } in facts" :key="label" :class="{ line: label === 'Propreté' }"><DigitText v-if="value" :text="value" /><b v-else class="title">{{ word }}</b><span class="second">{{ label }}</span></li>
  </ul>
</template>

<style scoped>
.facts { margin-top: var(--s-s); border-top: 1px solid var(--gold); }
li { display: flex; flex-direction: row-reverse; justify-content: space-between; align-items: baseline; }
.title { font-size: var(--t-title-xs); line-height: var(--lh-title); }
.second { line-height: var(--lh-label); }
.desktop li { align-items: center; min-height: var(--h-line); }
.desktop li + li { border-top: 1px solid var(--paper-line); }
.phone .facts { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-m) var(--s-s); margin-top: var(--s-m); padding-top: var(--s-m); }
.phone li:not(.line) { display: block; }
.phone .digits { --t: var(--n-m); }
.phone .title { display: block; font-size: var(--t-title); }
.phone li:not(.line) .title { height: 22px; line-height: var(--lh-digits); }
.phone .second { display: block; }
.phone li:not(.line) .second { margin-top: var(--s-hair); }
.phone .line { grid-column: 1 / -1; margin-top: calc(-1 * var(--s-hair)); }
</style>
