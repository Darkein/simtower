<script setup lang="ts">
import { computed } from 'vue'
import type { RoomDetail } from '../../worker/protocol.ts'
import AppIcon from '../parts/AppIcon.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { useRoom } from '../rooms.ts'
import RepairOffer from './RepairOffer.vue'

/** An incident to repair, then the reasons why the room is empty, then what could go better. The lightning is only for breakdowns. */
const { detail, isShort = false } = defineProps<{ detail: RoomDetail; isShort?: boolean }>()
const { incident, unreachableText, closedText, hasProblem, notes } = useRoom(() => detail)
/** The sign and the button are enough for a noise, which has nothing else to tell. */
const isSentenceNeeded = computed(() => !(isShort && incident.value?.sign === 'noise' && incident.value.repair))
const shownNotes = computed(() => (isShort ? notes.value.slice(0, hasProblem.value ? 0 : 1) : notes.value))
</script>

<template>
  <div class="room-problems">
    <div v-if="incident" class="incident">
      <p v-if="isSentenceNeeded"><ProblemSign v-if="incident.sign" :kind="incident.sign" :size="32" /><AppIcon v-else :name="incident.icon" :size="32" /><span>{{ incident.sentence }}</span></p>
      <RepairOffer :card="incident" :is-short="isShort"><ProblemSign v-if="!isSentenceNeeded" kind="noise" /></RepairOffer>
    </div>
    <p v-if="unreachableText"><AppIcon name="warning" :size="32" /><span>{{ unreachableText }}</span></p>
    <p v-if="closedText"><AppIcon name="closed" :size="32" /><span>{{ closedText }}</span></p>
    <p v-for="{ name, sign, icon, text } in shownNotes" :key="name" :data-test="`note-${name}`"><ProblemSign v-if="sign" :kind="sign" :size="32" /><AppIcon v-else :name="icon" :size="32" /><span>{{ text }}</span></p>
  </div>
</template>

<style scoped>
.room-problems { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-m); }
.room-problems:empty { display: none; }
.incident { display: grid; gap: var(--s-m); }
.phone .incident { gap: var(--s-s); }
p { display: grid; grid-template-columns: 32px 1fr; gap: var(--s-m); align-items: center; font-weight: 600; line-height: var(--lh-label); }
</style>
