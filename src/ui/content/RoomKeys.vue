<script setup lang="ts">
import type { RoomDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import { useRoom } from '../rooms.ts'

/** The state of a room in one line of figures. */
const { detail } = defineProps<{ detail: RoomDetail }>()
const { keyFigures } = useRoom(() => detail)
</script>

<template>
  <dl v-if="keyFigures.length > 0" data-test="room-keys"><div v-for="{ label, value, isLoss } in keyFigures" :key="label"><dt>{{ label }}</dt><dd><DigitText :text="value" size="m" :class="{ loss: isLoss }" /></dd></div></dl>
</template>

<style scoped>
dl { display: flex; justify-content: space-between; gap: var(--s-s); }
dl > div { display: flex; flex-direction: column-reverse; gap: var(--s-xs); }
dt { color: var(--second); font-size: var(--t-legend); line-height: var(--lh-title); white-space: nowrap; }
dd { white-space: nowrap; }
</style>
