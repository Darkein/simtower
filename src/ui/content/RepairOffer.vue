<script setup lang="ts">
import { computed } from 'vue'
import FineText from '../parts/FineText.vue'
import type { RequestCard } from '../requests.ts'
import ContractorOffer from './ContractorOffer.vue'

/** How an incident ends: somebody of the tower, who costs nothing more, or a contractor. */
const { card, isShort } = defineProps<{ card: RequestCard; isShort?: boolean }>()
/** One line on a short sheet: the red sign already says that nobody comes. */
const help = computed(() => {
  const { state, advice } = card.help ?? {}
  return isShort ? (advice ?? state) : [state, advice].filter(Boolean).join(' ')
})
</script>

<template>
  <div v-if="help || card.contractor" class="repair-offer">
    <p v-if="help" class="technician" data-test="technician"><FineText :text="help" /></p>
    <ContractorOffer v-if="card.contractor" :contractor="card.contractor.view" :target="card.contractor.target" :is-pressing="card.isPressing" :is-short="isShort" />
  </div>
</template>

<style scoped>
.repair-offer { display: grid; gap: var(--s-s); line-height: var(--lh-label); }
.technician { font-weight: 600; }
</style>
