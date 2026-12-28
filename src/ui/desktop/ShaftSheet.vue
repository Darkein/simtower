<script setup lang="ts">
import type { ShaftDetail } from '../../worker/protocol.ts'
import DemolishRow from '../content/DemolishRow.vue'
import ShaftAdvice from '../content/ShaftAdvice.vue'
import ShaftCars from '../content/ShaftCars.vue'
import ShaftEnds from '../content/ShaftEnds.vue'
import ShaftFloors from '../content/ShaftFloors.vue'
import ShaftIncident from '../content/ShaftIncident.vue'
import StaffLiftUse from '../content/StaffLiftUse.vue'
import { useDemolition } from '../demolition.ts'
import { useShaft } from '../shafts.ts'
import ShaftSlots from './ShaftSlots.vue'
import SideSheet from './SideSheet.vue'

const { detail } = defineProps<{ detail: ShaftDetail }>()
const { isForStaff, name, span, waiting, demolitionRefund } = useShaft(() => detail)
const { isConfirming, warning, demolish } = useDemolition(() => ({ kind: 'shaft', id: detail.id }))
</script>

<template>
  <SideSheet :title="name" :subtitle="`${span} ${waiting}`" icon="move">
    <ShaftIncident :detail="detail" class="incident" />
    <div class="halves">
      <div>
        <StaffLiftUse v-if="isForStaff" :detail="detail" class="staff-use" />
        <ShaftSlots v-else :detail="detail" />
        <ShaftFloors :detail="detail" />
      </div>
      <div>
        <div class="section first"><p class="title">Cabines</p><ShaftCars :detail="detail" /></div>
        <ShaftEnds :detail="detail" />
        <ShaftAdvice v-if="!isForStaff" :detail="detail" />
      </div>
    </div>
    <template #foot><DemolishRow :refund="demolitionRefund" :is-confirming="isConfirming" :warning="warning" @demolish="demolish" /></template>
  </SideSheet>
</template>

<style scoped>
.incident { margin-top: var(--s-l); }
.halves { display: grid; grid-template-columns: minmax(0, 1fr) 236px; gap: var(--s-xl); }
.staff-use { margin-top: var(--s-l); }
.first { border-top: 0; margin-top: var(--s-xs); }
</style>
