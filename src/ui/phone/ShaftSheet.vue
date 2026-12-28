<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'
import DemolishRow from '../content/DemolishRow.vue'
import ShaftAdvice from '../content/ShaftAdvice.vue'
import ShaftCars from '../content/ShaftCars.vue'
import ShaftEnds from '../content/ShaftEnds.vue'
import ShaftFloors from '../content/ShaftFloors.vue'
import ShaftIncident from '../content/ShaftIncident.vue'
import StaffLiftUse from '../content/StaffLiftUse.vue'
import { useUi } from '../context.ts'
import { useDemolition } from '../demolition.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import DropDown from '../parts/DropDown.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { PRIORITY_OPTIONS, WAIT_LIMIT, useShaft } from '../shafts.ts'
import BottomSheet from './BottomSheet.vue'
import DecisionFoot from './DecisionFoot.vue'
import SheetHead from './SheetHead.vue'

const { detail } = defineProps<{ detail: ShaftDetail }>()
const { game } = useUi()
const { isForStaff, name, span, waiting, slots, busiest, demolitionRefund, setPriority } = useShaft(() => detail)
const { isConfirming, warning, demolish } = useDemolition(() => ({ kind: 'shaft', id: detail.id }))
const isUnfolded = ref(false)
watch(() => detail.id, () => (isUnfolded.value = false))
/** The warning is at the end of the unfolded sheet. */
watch(isUnfolded, () => (isConfirming.value = false))
/** Short, a breakdown leaves no room for the rest. */
const isOnlyBroken = computed(() => !isUnfolded.value && detail.brokenCars > 0)
</script>

<template>
  <BottomSheet v-model:unfolded="isUnfolded" is-still :label="name" @close="game.select(undefined)">
    <template #head><SheetHead v-model:unfolded="isUnfolded" :title="name" :subtitle="`${span} ${detail.waiting === 0 ? waiting : `${detail.waiting}\u00a0en attente.`}`" icon="move" can-fold /></template>
    <div class="stack">
      <ShaftIncident :detail="detail" :is-short="!isUnfolded" />
      <StaffLiftUse v-if="isForStaff" :detail="detail" />
      <div v-else-if="!isOnlyBroken" class="waits">
        <p class="row"><b>Attente d’hier</b><span class="second">Trop longue au-delà de {{ WAIT_LIMIT }} min</span></p>
        <p v-if="detail.boardings === 0" class="second">Pas encore de trajet mesuré.</p>
        <ul v-else><li v-for="{ index, name: slot, minutes, isLong } in slots" :key="index" :class="{ loss: isLong }"><span><DigitText :text="minutes" size="m" /> <span class="unit">min</span></span><span class="slot"><ProblemSign v-if="isLong" kind="wait" :size="18" />{{ slot }}</span></li></ul>
      </div>
      <template v-if="isUnfolded && !isForStaff">
        <p v-if="busiest" class="busiest">{{ busiest }}</p>
        <ShaftAdvice :detail="detail" />
      </template>
      <div v-if="!isOnlyBroken" class="cars-line"><ShaftCars :detail="detail" /></div>
      <template v-if="isUnfolded">
        <div v-if="!isForStaff" class="section">
          <p class="title">Priorité des cabines libres</p>
          <div class="priorities"><label v-for="{ index, name: slot, priority } in slots" :key="index"><span>{{ slot }}</span><DropDown :options="PRIORITY_OPTIONS" :chosen="priority" :data-test="`priority-${index}`" @choose="(value) => setPriority(index, value)" /></label></div>
        </div>
        <ShaftEnds :detail="detail" />
        <ShaftFloors :detail="detail" />
        <DemolishRow v-if="!isConfirming" :refund="demolitionRefund" :is-confirming="false" @demolish="demolish" />
      </template>
      <p v-if="warning" class="loss warning" role="alert" data-test="cut-off">{{ warning }}</p>
    </div>
    <template v-if="isConfirming" #foot>
      <DecisionFoot cancel-label="Annuler" @cancel="isConfirming = false"><button class="button destructive" data-test="demolish-confirm" @click="demolish"><AppIcon name="demolish" />Démolir<DigitText :text="`+${formatMoney(demolitionRefund)}`" /></button></DecisionFoot>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-xs); }
.unfolded .stack { gap: var(--s-s); }
.waits ul { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s-xs); margin-top: var(--s-s); }
.waits li { display: grid; gap: var(--s-hair); padding-left: calc(var(--s-xs) + var(--s-hair)); line-height: var(--lh-title); border-left: 1px solid var(--paper-line); white-space: nowrap; }
.waits .row { white-space: nowrap; font-size: var(--t-legend); line-height: var(--lh-title); }
.landscape .waits .digits { --t: var(--n-s) !important; }
.landscape .waits li, .narrow .waits li { font-size: var(--t-legend); }
.unit { font-size: var(--t-legend); font-stretch: var(--w-narrow); }
.waits li.loss { font-weight: 600; }
.slot { display: flex; align-items: center; gap: var(--s-xs); }
li:not(.loss) .slot { color: var(--second); }
.busiest { font-size: var(--t-legend); }
.short .cars-line :deep(.button) { height: 44px; }
.short .cars-line :deep(.digits) { --t: var(--n-l) !important; }
.short .cars-line :deep(p) { font-size: var(--t-legend); line-height: var(--lh-title); font-stretch: var(--w-narrow); white-space: nowrap; }
/* Three lines beside the buttons: what a car gives back waits in the unfolded sheet. */
.short .cars-line :deep(.stepper) { grid-row: 1 / 4; }
.short .cars-line :deep(.prices > :last-child) { display: none; }
.short .cars-line :deep(.wear) { grid-column: 2; justify-content: flex-start; gap: var(--s-xs); }
.unfolded .cars-line :deep(.wear) { margin-top: var(--s-s); }
.short .stack :deep(.urgent) { min-height: var(--target); }
.short .stack :deep(.technician) { font-size: var(--t-legend); font-stretch: var(--w-snug); }
.cars-line { padding-top: var(--s-xs); border-top: 1px solid var(--gold); }
.unfolded .cars-line { margin-top: var(--s-m); padding-top: var(--s-m); }
.unfolded .waits { margin-top: var(--s-xs); }
.priorities { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-s) var(--s-m); }
.priorities label { display: grid; grid-template-columns: 42px 1fr; align-items: center; gap: var(--s-xs); }
@media (max-width: 339px) {
  .short .stack :deep(.rules) { display: none; }
  .unit { font-stretch: var(--w-tight); }
  .priorities label { grid-template-columns: 1fr; }
}
.warning { font-weight: 600; line-height: var(--lh-label); }
</style>
