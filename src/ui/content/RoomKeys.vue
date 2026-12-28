<script setup lang="ts">
import type { RoomDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import { useRoom } from '../rooms.ts'

/** The state of a room in one line of figures, then the first thing people say against it. */
const { detail, hasComplaint } = defineProps<{ detail: RoomDetail; hasComplaint: boolean }>()
const { keyFigures, complaint } = useRoom(() => detail)
</script>

<template>
  <div v-if="keyFigures.length > 0" class="room-keys" data-test="room-keys">
    <dl><div v-for="{ label, value, isLoss } in keyFigures" :key="label"><dt>{{ label }}</dt><dd><DigitText :text="value" size="m" :class="{ loss: isLoss }" /></dd></div></dl>
    <p v-if="hasComplaint && complaint" class="complaint" data-test="complaint"><b v-if="complaint.points" class="loss">{{ complaint.points }}</b> {{ complaint.text }}</p>
  </div>
</template>

<style scoped>
.room-keys { display: grid; gap: var(--s-s); }
dl { display: flex; justify-content: space-between; gap: var(--s-s); }
dl > div { display: flex; flex-direction: column-reverse; gap: var(--s-xs); }
dt { color: var(--second); font-size: var(--t-legend); line-height: var(--lh-title); white-space: nowrap; }
dd { white-space: nowrap; }
.complaint { font-size: var(--t-legend); line-height: var(--lh-label); }
</style>
