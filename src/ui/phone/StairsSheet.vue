<script setup lang="ts">
import { computed } from 'vue'
import { STAIRS } from '../../data/catalog.ts'
import { STAIRS_TEXTS, floorName, formatMoney } from '../../data/texts.ts'
import { refundFor } from '../../sim/economy.ts'
import DemolishRow from '../content/DemolishRow.vue'
import { useUi } from '../context.ts'
import { useDemolition } from '../demolition.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import { cutOffWarning } from '../reach.ts'
import BottomSheet from './BottomSheet.vue'
import DecisionFoot from './DecisionFoot.vue'
import SheetHead from './SheetHead.vue'

const { id, bottom } = defineProps<{ id: number; bottom: number }>()
const { game } = useUi()
const { isConfirming, demolish } = useDemolition(() => ({ kind: 'stairs', id }))
const warning = computed(() => cutOffWarning(game.building.value!, { kind: 'stairs', id }))
const refund = refundFor(STAIRS.cost)
</script>

<template>
  <BottomSheet :label="STAIRS_TEXTS.name" size="short" is-still @close="game.select(undefined)">
    <template #head><SheetHead :title="STAIRS_TEXTS.name" :subtitle="`${floorName(bottom)} à ${floorName(bottom + 1).toLowerCase()}`" icon="stairs" /></template>
    <p class="about">{{ STAIRS_TEXTS.about }}</p>
    <p class="about second">{{ STAIRS_TEXTS.tip }}</p>
    <p v-if="isConfirming && warning" class="about loss" role="alert">{{ warning }}</p>
    <DemolishRow v-if="!isConfirming" :refund="refund" :is-confirming="false" @demolish="demolish" />
    <template v-if="isConfirming" #foot>
      <DecisionFoot cancel-label="Annuler" @cancel="isConfirming = false"><button class="button destructive" data-test="demolish-confirm" @click="demolish"><AppIcon name="demolish" />Démolir<DigitText :text="`+${formatMoney(refund)}`" /></button></DecisionFoot>
    </template>
  </BottomSheet>
</template>

<style scoped>
/* Short enough to leave « Démolir » in sight. */
.about { font-size: var(--t-legend); line-height: var(--lh-label); }
.about + .about { margin-top: var(--s-xs); }
</style>
