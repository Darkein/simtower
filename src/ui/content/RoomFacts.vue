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
.facts { margin-top: 13px; padding-top: 14px; border-top: 1px solid var(--gold); display: grid; grid-template-columns: 1fr 1fr; gap: 13px 12px; }
.digits { --t: 27px; }
.title { display: block; height: 22px; line-height: .8; }
.second { display: block; margin-top: 3px; line-height: 1.2; }
.line { grid-column: 1 / -1; display: flex; flex-direction: row-reverse; justify-content: space-between; align-items: baseline; margin-top: -2px; }
.line .title { height: auto; line-height: 1; }
.line .second { margin: 0; }
.phone .facts { gap: 12px 10px; padding-top: 12px; }
</style>
