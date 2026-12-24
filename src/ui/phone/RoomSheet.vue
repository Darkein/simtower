<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { floorName, formatMoney } from '../../data/texts.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
import DemolishRow from '../content/DemolishRow.vue'
import MoodBlock from '../content/MoodBlock.vue'
import PriceChoice from '../content/PriceChoice.vue'
import ProjectProgress from '../content/ProjectProgress.vue'
import RoomFacts from '../content/RoomFacts.vue'
import RoomProblems from '../content/RoomProblems.vue'
import { useUi } from '../context.ts'
import { useDemolition } from '../demolition.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import { useRoom } from '../rooms.ts'
import BottomSheet from './BottomSheet.vue'
import DecisionFoot from './DecisionFoot.vue'
import SheetHead from './SheetHead.vue'

const { detail } = defineProps<{ detail: RoomDetail }>()
const { game } = useUi()
const { spec, name, about, subtitle, floorNumber, project, refund } = useRoom(() => detail)
const { isConfirming, demolish } = useDemolition(() => ({ kind: 'room', id: detail.id }))
const isUnfolded = ref(false)
watch(() => detail.id, () => (isUnfolded.value = false))
const isNoisy = computed(() => detail.factors.some(({ cause }) => cause === 'noise'))
function showNoise(): void {
  game.openPanel('views')
  game.setOverlay('noise')
}
</script>

<template>
  <BottomSheet v-model:unfolded="isUnfolded" :label="`${name}, ${floorName(detail.floor).toLowerCase()}`" @close="game.select(undefined)">
    <template #head><SheetHead v-model:unfolded="isUnfolded" :title="name" :subtitle="subtitle" :floor="floorNumber" can-fold /></template>
    <div class="stack">
      <template v-if="isUnfolded">
        <p class="second"><FineText :text="about" /></p>
        <RoomProblems :detail="detail" />
        <MoodBlock :detail="detail" />
        <button v-if="isNoisy" class="button link" data-test="show-noise" @click="showNoise"><AppIcon name="noise" />Voir le bruit dans la tour<AppIcon name="right" :size="18" /></button>
        <ProjectProgress v-if="project" />
        <RoomFacts :detail="detail" />
        <PriceChoice v-if="spec.income > 0" :detail="detail" />
        <DemolishRow v-if="refund !== undefined && !isConfirming" :refund="refund" :is-confirming="false" @demolish="demolish" />
      </template>
      <template v-else>
        <MoodBlock :detail="detail" is-short />
        <RoomProblems :detail="detail" is-short />
        <PriceChoice v-if="spec.income > 0" :detail="detail" is-short />
        <p v-if="spec.income === 0" class="second"><FineText :text="about" /></p>
      </template>
    </div>
    <template v-if="isConfirming && refund !== undefined" #foot>
      <DecisionFoot cancel-label="Annuler" @cancel="isConfirming = false"><button class="button destructive" data-test="demolish-confirm" @click="demolish"><AppIcon name="demolish" /><span>Démolir et récupérer {{ formatMoney(refund) }}</span></button></DecisionFoot>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: 9px; }
.link { justify-self: start; }
</style>
