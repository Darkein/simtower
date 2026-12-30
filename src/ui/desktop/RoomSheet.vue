<script setup lang="ts">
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
import FineText from '../parts/FineText.vue'
import { useDemolition } from '../demolition.ts'
import { useRoom } from '../rooms.ts'
import SideSheet from './SideSheet.vue'

const { detail } = defineProps<{ detail: RoomDetail }>()
const { spec, name, tag, about, subtitle, floorNumber, project, refund } = useRoom(() => detail)
const { isConfirming, warning, refusal, demolish } = useDemolition(() => ({ kind: 'room', id: detail.id }))
</script>

<template>
  <SideSheet :title="name" :tag="tag" :subtitle="subtitle" :floor="floorNumber">
    <p class="about"><FineText :text="about" /></p>
    <RoomProblems :detail="detail" class="problems" />
    <CoolingChoice v-if="detail.type === 'cooling'" is-titled class="section" />
    <HallFacts :detail="detail" class="hall" />
    <CrewBlock :detail="detail" />
    <MoodBlock :detail="detail" />
    <ProjectProgress v-if="project" />
    <PriceChoice v-if="spec.income > 0" :detail="detail" />
    <RoomFacts :detail="detail" />
    <RoomReviews :room="detail.id" />
    <template v-if="refund !== undefined" #foot><DemolishRow :refund="refund" :is-confirming="isConfirming" :warning="warning" :refusal="refusal" @demolish="demolish" /></template>
  </SideSheet>
</template>

<style scoped>
.problems { margin-top: var(--s-l); }
.hall { margin-top: var(--s-m); }
</style>
