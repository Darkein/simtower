<script setup lang="ts">
import { STAIRS } from '../../data/catalog.ts'
import { STAIRS_TEXTS, floorName } from '../../data/texts.ts'
import { refundFor } from '../../sim/economy.ts'
import DemolishRow from '../content/DemolishRow.vue'
import { useDemolition } from '../demolition.ts'
import SideSheet from './SideSheet.vue'

const { id, bottom } = defineProps<{ id: number; bottom: number }>()
const { isConfirming, demolish } = useDemolition(() => ({ kind: 'stairs', id }))
</script>

<template>
  <SideSheet :title="STAIRS_TEXTS.name" :subtitle="`${floorName(bottom)} à ${floorName(bottom + 1).toLowerCase()}`" icon="stairs">
    <p class="about">{{ STAIRS_TEXTS.about }}</p>
    <DemolishRow :refund="refundFor(STAIRS.cost)" :is-confirming="isConfirming" @demolish="demolish" />
  </SideSheet>
</template>
