<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'
import { useStatus } from '../context.ts'
import DigitText from '../parts/DigitText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { useRequests } from '../requests.ts'

const { detail } = defineProps<{ detail: ShaftDetail }>()
const status = useStatus()
const { cards, answer } = useRequests()
const incident = computed(() => {
  const request = status.value.requests.find(({ template, shaft }) => template === 'brokenCar' && shaft === detail.id)
  return request && cards.value.find(({ id }) => id === request.id)
})
</script>

<template>
  <div v-if="detail.brokenCars > 0">
    <p><ProblemSign kind="breakdown" :size="32" /><span>Une cabine est en panne.</span></p>
    <button v-if="incident?.repair" class="button urgent wide" data-test="repair" @click="answer(incident.id, true)">{{ incident.repair.label }}<DigitText :text="formatMoney(incident.repair.cost)" /></button>
    <p v-else-if="incident?.isAccepted" class="second plain">Intervention en cours.</p>
  </div>
</template>

<style scoped>
p { display: grid; grid-template-columns: 32px 1fr; gap: 12px; align-items: center; font-weight: 600; }
.plain { display: block; margin-top: 8px; }
.button { margin-top: 10px; }
</style>
