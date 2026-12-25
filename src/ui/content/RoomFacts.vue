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
.facts { margin-top: var(--s-m); padding-top: var(--s-l); border-top: 1px solid var(--gold); display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-m) var(--s-m); }
.digits { --t: var(--n-m); }
.title { display: block; height: 22px; line-height: var(--lh-digits); }
.second { display: block; margin-top: var(--s-hair); line-height: var(--lh-label); }
.line { grid-column: 1 / -1; display: flex; flex-direction: row-reverse; justify-content: space-between; align-items: baseline; margin-top: calc(-1 * var(--s-hair)); }
.line .title { height: auto; line-height: var(--lh-title); }
.line .second { margin: 0; }
.phone .facts { gap: var(--s-m) var(--s-s); padding-top: var(--s-m); }
</style>
