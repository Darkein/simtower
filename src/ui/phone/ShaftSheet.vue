<script setup lang="ts">
import { ref, watch } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'
import DemolishRow from '../content/DemolishRow.vue'
import ShaftAdvice from '../content/ShaftAdvice.vue'
import ShaftCars from '../content/ShaftCars.vue'
import ShaftFloors from '../content/ShaftFloors.vue'
import ShaftIncident from '../content/ShaftIncident.vue'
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
const { name, span, waiting, slots, busiest, demolitionRefund, setPriority } = useShaft(() => detail)
const { isConfirming, demolish } = useDemolition(() => ({ kind: 'shaft', id: detail.id }))
const isUnfolded = ref(false)
watch(() => detail.id, () => (isUnfolded.value = false))
</script>

<template>
  <BottomSheet v-model:unfolded="isUnfolded" :label="name" @close="game.select(undefined)">
    <template #head><SheetHead v-model:unfolded="isUnfolded" :title="name" :subtitle="`${span} ${waiting}`" icon="move" can-fold /></template>
    <div class="stack">
      <ShaftIncident :detail="detail" />
      <div class="waits">
        <p class="row"><b>Attente moyenne d’hier</b><span class="second">Trop longue au-delà de {{ WAIT_LIMIT }} min</span></p>
        <p v-if="detail.boardings === 0" class="second">Pas encore de trajet mesuré.</p>
        <ul v-else><li v-for="{ index, name: slot, minutes, isLong } in slots" :key="index" :class="{ loss: isLong }"><span><DigitText :text="minutes" :size="30" /> <span class="unit">min</span></span><span class="slot"><ProblemSign v-if="isLong" kind="wait" :size="18" />{{ slot }}</span></li></ul>
      </div>
      <p v-if="isUnfolded && busiest" class="busiest">{{ busiest }}</p>
      <ShaftAdvice v-if="isUnfolded" :detail="detail" />
      <div class="cars-line"><ShaftCars :detail="detail" /></div>
      <template v-if="isUnfolded">
        <div class="section">
          <p class="title">Priorité des cabines libres</p>
          <div class="priorities"><label v-for="{ index, name: slot, priority } in slots" :key="index"><span>{{ slot }}</span><DropDown :options="PRIORITY_OPTIONS" :chosen="priority" :data-test="`priority-${index}`" @choose="(value) => setPriority(index, value)" /></label></div>
        </div>
        <ShaftFloors :detail="detail" />
        <DemolishRow v-if="!isConfirming" :refund="demolitionRefund" :is-confirming="false" @demolish="demolish" />
      </template>
    </div>
    <template v-if="isConfirming" #foot>
      <DecisionFoot cancel-label="Annuler" @cancel="isConfirming = false"><button class="button destructive" data-test="demolish-confirm" @click="demolish"><AppIcon name="demolish" /><span>Démolir et récupérer {{ formatMoney(demolitionRefund) }}</span></button></DecisionFoot>
    </template>
  </BottomSheet>
</template>

<style scoped>
.stack { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.waits ul { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 9px; }
.waits li { display: grid; gap: 5px; padding-left: 8px; line-height: 1; border-left: 1px solid var(--paper-line); white-space: nowrap; }
.waits .row { white-space: nowrap; }
.narrow .waits .row { font-size: 14px; gap: 6px; }
.narrow .waits li { padding-left: 5px; font-size: 14px; }
.narrow .waits .digits { --t: 27px !important; }
.unit { font-size: 14px; font-stretch: 80%; }
.waits li.loss { font-weight: 600; }
.slot { display: flex; align-items: center; gap: 4px; }
li:not(.loss) .slot { color: var(--second); }
.busiest { font-size: 15px; }
.cars-line { padding-top: 8px; border-top: 1px solid var(--gold); }
.priorities { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; }
.priorities label { display: grid; grid-template-columns: 42px 1fr; align-items: center; gap: 4px; }
</style>
