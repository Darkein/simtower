<script setup lang="ts">
import type { Fact } from '../rooms.ts'
import DigitText from './DigitText.vue'

/** Figures and words of a room, one per line, or two columns on the phone. */
defineProps<{ facts: Fact[] }>()
</script>

<template>
  <ul v-if="facts.length > 0" class="facts">
    <li v-for="{ label, value, word, isLoss, isWide } in facts" :key="label" :class="{ wide: isWide }"><DigitText v-if="value" :text="value" :class="{ loss: isLoss }" /><b v-else class="title">{{ word }}</b><span class="second">{{ label }}</span></li>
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
.phone li:not(.wide) { display: block; }
.phone .digits { --t: var(--n-m); }
.phone .title { display: block; font-size: var(--t-title); }
.phone li:not(.wide) .title { height: 22px; line-height: var(--lh-digits); }
.phone .second { display: block; }
.phone li:not(.wide) .second { margin-top: var(--s-hair); }
.phone .wide { grid-column: 1 / -1; margin-top: calc(-1 * var(--s-hair)); }
</style>
