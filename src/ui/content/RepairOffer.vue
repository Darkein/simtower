<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useRequests, type RequestCard } from '../requests.ts'

/** How an incident ends: a technician for free, or an urgent fix. Paying stands back once a technician takes care of it. */
const { card, isShort } = defineProps<{ card: RequestCard; isShort?: boolean }>()
const { answer } = useRequests()
/** One line on a short sheet: the red sign already says that nobody comes. */
const technician = computed(() => {
  const { state, advice } = card.technician ?? {}
  return isShort ? (advice ?? state) : [state, advice].filter(Boolean).join(' ')
})
</script>

<template>
  <div class="repair-offer">
    <p v-if="technician" class="second technician" data-test="technician"><FineText :text="technician" /></p>
    <button v-if="card.repair" class="button wide" :class="card.isPressing ? 'urgent' : 'outlined'" :disabled="card.repair.isTooExpensive" data-test="repair" @click="answer(card.id, true)"><span class="motive"><slot />{{ card.repair.label }}</span><DigitText :text="formatMoney(card.repair.cost)" /></button>
    <p v-else-if="card.isAccepted" class="second">Intervention en cours.</p>
    <p v-if="card.repair?.isTooExpensive" class="lacking loss">Pas assez d’argent.</p>
  </div>
</template>

<style scoped>
.repair-offer { display: grid; gap: var(--s-s); font-weight: 600; line-height: var(--lh-label); }
.second { font-weight: 500; }
.motive { display: flex; align-items: center; gap: var(--s-s); }
.desktop .digits { --t: var(--n-m); }
</style>
