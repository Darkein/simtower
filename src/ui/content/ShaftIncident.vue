<script setup lang="ts">
import { computed } from 'vue'
import type { ShaftDetail } from '../../worker/protocol.ts'
import { useStatus } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { useRequests } from '../requests.ts'
import RepairOffer from './RepairOffer.vue'

const { detail } = defineProps<{ detail: ShaftDetail; isShort?: boolean }>()
const status = useStatus()
const { cards } = useRequests()
const incident = computed(() => {
  const request = status.value.requests.find(({ template, shaft }) => template === 'brokenCar' && shaft === detail.id)
  return request && cards.value.find(({ id }) => id === request.id)
})
</script>

<template>
  <div v-if="detail.brokenCars > 0" class="shaft-incident">
    <p><ProblemSign v-if="!incident || incident.sign" kind="breakdown" :size="32" /><AppIcon v-else :name="incident.icon" :size="32" /><span>Une cabine est en panne.</span></p>
    <RepairOffer v-if="incident" :card="incident" :is-short="isShort" />
  </div>
</template>

<style scoped>
.shaft-incident { display: grid; gap: var(--s-s); }
p { display: grid; grid-template-columns: 32px 1fr; gap: var(--s-m); align-items: center; font-weight: 600; }
</style>
