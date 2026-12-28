<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { floorName, formatMoney } from '../../data/texts.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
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
import SheetHead from './SheetHead.vue'

const { detail } = defineProps<{ detail: RoomDetail }>()
const { game } = useUi()
const { spec, name, tag, about, subtitle, floorNumber, incident, hasProblem, notes, hasNothingToDo, contractor, project, refund } = useRoom(() => detail)
const { isConfirming, warning, demolish } = useDemolition(() => ({ kind: 'room', id: detail.id }))
const isUnfolded = ref(false)
watch(() => detail.id, () => (isUnfolded.value = false))
/** The warning is at the end of the unfolded sheet. */
watch(isUnfolded, () => (isConfirming.value = false))
/** Short, the sheet shows one thing to do: repair, or else the team or the price. The noise is a matter of mood, and a full room rather one of price. */
const note = computed(() => notes.value[0]?.name)
const isMoodShown = computed(() => (hasProblem.value ? incident.value?.sign === 'noise' : note.value !== 'full' && !contractor.value))
const isNoisy = computed(() => detail.factors.some(({ cause }) => cause === 'noise'))
function showNoise(): void {
  game.openPanel('views')
  game.setOverlay('noise')
}
</script>

<template>
  <BottomSheet v-model:unfolded="isUnfolded" :label="`${name}, ${floorName(detail.floor).toLowerCase()}`" @close="game.select(undefined)">
    <template #head><SheetHead v-model:unfolded="isUnfolded" :title="name" :tag="tag" :subtitle="subtitle" :floor="floorNumber" can-fold /></template>
    <div class="stack">
      <template v-if="isUnfolded">
        <p class="second"><FineText :text="about" /></p>
        <RoomProblems :detail="detail" />
        <HallFacts :detail="detail" />
        <CrewBlock :detail="detail" />
        <MoodBlock :detail="detail" />
        <button v-if="isNoisy" class="button link" data-test="show-noise" @click="showNoise"><AppIcon name="noise" />Voir le bruit dans la tour<AppIcon name="right" :size="18" /></button>
        <ProjectProgress v-if="project" />
        <RoomFacts :detail="detail" />
        <PriceChoice v-if="spec.income > 0" :detail="detail" />
        <RoomReviews :room="detail.id" />
        <DemolishRow v-if="refund !== undefined && !isConfirming" :refund="refund" :is-confirming="false" @demolish="demolish" />
      </template>
      <template v-else>
        <p v-if="spec.income === 0 && !hasProblem && hasNothingToDo" class="second"><FineText :text="about" /></p>
        <MoodBlock v-if="isMoodShown" :detail="detail" is-short />
        <RoomProblems :detail="detail" is-short />
        <PriceChoice v-if="spec.income > 0 && !hasProblem && note !== 'breakdown'" :detail="detail" is-short />
        <template v-if="spec.income === 0 && !hasProblem">
          <CrewBlock :detail="detail" is-short />
          <HallFacts :detail="detail" />
        </template>
      </template>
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
.short .stack :deep(.urgent) { min-height: var(--target); }
.short .stack :deep(.urgent .digits) { --t: var(--n-m); }
/* One thing to do at a time: the other problems wait in the unfolded sheet. */
.short .stack :deep(.incident ~ p) { display: none; }
.short .stack :deep(.incident) { font-size: var(--t-legend); }
.short .stack :deep(.conflict-block) { margin-top: 0; }
.short .stack :deep(.expected) { padding-top: 0; border: 0; }
.short .stack :deep(.technician) { font-stretch: var(--w-snug); }
@media (max-width: 339px) { .short .stack :deep(:is(.lacking, .incident .rules)) { display: none; } }
.link { justify-self: start; }
.warning { font-weight: 600; line-height: var(--lh-label); }
</style>
