<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { useRoom } from '../rooms.ts'

/** An incident to repair, then the reasons why the room is empty. The lightning is only for breakdowns. */
const { detail, isShort = false } = defineProps<{ detail: RoomDetail; isShort?: boolean }>()
const { incident, closedText, repair } = useRoom(() => detail)
/** The sign and the button are enough for a noise, which has nothing else to tell. */
const isSentenceNeeded = computed(() => !(isShort && incident.value?.sign === 'noise' && incident.value.repair))
</script>

<template>
  <div class="room-problems">
    <div v-if="incident" class="incident">
      <p v-if="isSentenceNeeded"><ProblemSign v-if="incident.sign" :kind="incident.sign" :size="32" /><span>{{ incident.sentence }}</span></p>
      <button v-if="incident.repair" class="button urgent wide" :disabled="incident.repair.isTooExpensive" data-test="repair" @click="repair"><span class="motive"><ProblemSign v-if="!isSentenceNeeded" kind="noise" />{{ incident.repair.label }}</span><DigitText :text="formatMoney(incident.repair.cost)" /></button>
      <p v-else class="second">Intervention en cours.</p>
      <p v-if="incident.repair?.isTooExpensive" class="lacking loss">Pas assez d’argent.</p>
    </div>
    <p v-if="!detail.isReachable"><AppIcon name="warning" :size="32" /><span>Personne ne peut venir ici : il manque un ascenseur ou un escalier.</span></p>
    <p v-if="closedText"><AppIcon name="closed" :size="32" /><span>{{ closedText }}</span></p>
  </div>
</template>

<style scoped>
.room-problems { display: grid; gap: 12px; }
.room-problems:empty { display: none; }
p { display: grid; grid-template-columns: 32px 1fr; gap: 12px; align-items: center; font-weight: 600; line-height: 1.25; }
p.second { display: block; margin-top: 8px; }
.lacking { display: block; margin-top: 6px; }
.motive { display: flex; align-items: center; gap: 10px; }
p + .button { margin-top: 12px; }
.phone p + .button { margin-top: 10px; }
</style>
