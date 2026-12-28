<script setup lang="ts">
import { computed } from 'vue'
import { ROOM_TYPES, SHAFTS, roomSpec } from '../../data/catalog.ts'
import { WORKS_PERCENT } from '../../data/balance.ts'
import { ROOM_TEXTS, SHAFT_NAMES, openingsTitle, wageRiseText } from '../../data/texts.ts'
import { useStatus } from '../context.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import StarRow from '../parts/StarRow.vue'
import { closeMoment } from './celebrations.ts'
import MomentSheet from './MomentSheet.vue'

/** What the star really opens: a great place whose feat is not done yet stays closed. */
const { star, moreWages } = defineProps<{ star: number; moreWages: number }>()
const status = useStatus()
const { canChoosePolicy, openPolicies } = useOffers()
const isOpenedByStar = (type: (typeof ROOM_TYPES)[number]) => {
  const { star: from, policy, use } = roomSpec(type)
  return from === star && !policy && use !== 'project' && status.value.unlocked.includes(type)
}
const openings = computed(() => [...ROOM_TYPES.filter(isOpenedByStar).map((type) => ROOM_TEXTS[type].name), ...(SHAFTS.express.star === star ? [SHAFT_NAMES.express] : [])])
/** Works cost more with each star. */
const worksRise = computed(() => WORKS_PERCENT[star - 1] - 100)

function choosePolicy(): void {
  closeMoment()
  openPolicies()
}
</script>

<template>
  <MomentSheet :event="{ type: 'star', star, moreWages }" :title="`${star}e étoile !`">
    <template #head><StarRow :star="star" /></template>
    <p class="lead">La tour change de rang. On en parle en ville.</p>
    <template v-if="openings.length > 0">
      <p class="second">{{ openingsTitle(openings.length) }}</p>
      <ul><li v-for="name in openings" :key="name"><AppIcon name="key" :size="18" />{{ name }}</li></ul>
    </template>
    <p class="second"><FineText :text="`Les travaux coûtent désormais ${worksRise} % de plus qu’au premier jour.`" /></p>
    <p v-if="moreWages > 0" class="second" data-test="more-wages">{{ wageRiseText(moreWages) }}</p>
    <template v-if="canChoosePolicy" #action><button class="button strong" data-test="moment-policy" @click="choosePolicy">Choisir une politique</button></template>
  </MomentSheet>
</template>

<style scoped>
.sheet .head .star-row { gap: var(--s-s); color: var(--lamp); }
.sheet .head .star-row :deep(svg) { width: 40px; height: 40px; }
.sheet .head .star-row :deep(.missing) { color: var(--soft); }
.lead { margin: var(--s-s) 0 var(--s-m); font-size: var(--t-strong); line-height: var(--lh-text); }
.small .lead { margin: var(--s-xs) 0 var(--s-s); font-size: var(--t-text); }
ul { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--s-s) var(--s-l); margin: var(--s-xs) 0 var(--s-m); font-weight: 600; font-size: var(--t-strong); }
li { display: flex; align-items: center; gap: var(--s-xs); }
li .icon { color: var(--paper-edge); }
.low .sheet .head .star-row :deep(svg) { width: 26px; height: 26px; }
/* The seven rooms of the second star on two lines. */
.low .lead, .low ul { margin: var(--s-xs) 0; }
.small ul { gap: var(--s-xs) var(--s-m); font-size: var(--t-text); }
</style>
