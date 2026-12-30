<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
import CoolingChoice from '../content/CoolingChoice.vue'
import CrewBlock from '../content/CrewBlock.vue'
import DemolishRow from '../content/DemolishRow.vue'
import HallFacts from '../content/HallFacts.vue'
import MoodBlock from '../content/MoodBlock.vue'
import PriceChoice from '../content/PriceChoice.vue'
import ProjectProgress from '../content/ProjectProgress.vue'
import RoomFacts from '../content/RoomFacts.vue'
import RoomProblems from '../content/RoomProblems.vue'
import RoomReviews from '../content/RoomReviews.vue'
import { useUi } from '../context.ts'
import { useDemolition } from '../demolition.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useRoom } from '../rooms.ts'
import BottomSheet from './BottomSheet.vue'
import DecisionFoot from './DecisionFoot.vue'
import RoomGlance from './RoomGlance.vue'
import SheetHead from './SheetHead.vue'

const { detail } = defineProps<{ detail: RoomDetail }>()
const { game } = useUi()
const { spec, name, place, tag, about, subtitle, floorNumber, project, refund } = useRoom(() => detail)
const { isConfirming, warning, refusal, demolish } = useDemolition(() => ({ kind: 'room', id: detail.id }))
const isUnfolded = ref(false)
watch(() => detail.id, () => (isUnfolded.value = false))
/** The warning is at the end of the unfolded sheet. */
watch(isUnfolded, () => (isConfirming.value = false))
const isNoisy = computed(() => detail.factors.some(({ cause }) => cause === 'noise'))
function showNoise(): void {
  game.openPanel('views')
  game.setOverlay('noise')
}
</script>

<template>
  <BottomSheet v-model:unfolded="isUnfolded" is-still :label="`${name}, ${place.toLowerCase()}`" @close="game.select(undefined)">
    <template #head><SheetHead v-model:unfolded="isUnfolded" :title="name" :tag="tag" :subtitle="subtitle" :floor="floorNumber" can-fold /></template>
    <div class="stack">
      <template v-if="isUnfolded">
        <p class="second"><FineText :text="about" /></p>
        <RoomProblems :detail="detail" />
        <CoolingChoice v-if="detail.type === 'cooling'" is-titled />
        <HallFacts :detail="detail" />
        <CrewBlock :detail="detail" />
        <MoodBlock :detail="detail" />
        <button v-if="isNoisy" class="button link" data-test="show-noise" @click="showNoise"><AppIcon name="noise" />Voir le bruit dans la tour<AppIcon name="right" :size="18" /></button>
        <ProjectProgress v-if="project" />
        <RoomFacts :detail="detail" />
        <PriceChoice v-if="spec.income > 0" :detail="detail" />
        <RoomReviews :room="detail.id" />
        <DemolishRow v-if="refund !== undefined && !isConfirming" :refund="refund" :is-confirming="false" :refusal="refusal" @demolish="demolish" />
      </template>
      <RoomGlance v-else :detail="detail" />
      <p v-if="warning" class="loss warning" role="alert" data-test="cut-off">{{ warning }}</p>
    </div>
    <template v-if="isConfirming && refund !== undefined" #foot>
      <DecisionFoot cancel-label="Annuler" @cancel="isConfirming = false"><button class="button destructive" data-test="demolish-confirm" @click="demolish"><AppIcon name="demolish" />Démolir<DigitText :text="`+${formatMoney(refund)}`" /></button></DecisionFoot>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; gap: var(--s-s); }
.unfolded .stack { gap: var(--s-m); }
.link { justify-self: start; }
.warning { font-weight: 600; line-height: var(--lh-label); }
</style>
