<script setup lang="ts">
import { computed, ref } from 'vue'
import { PROJECT_DAYS } from '../../data/policies.ts'
import { DEMANDING_GAME, formatCount, formatSigned, plural } from '../../data/texts.ts'
import { useStatus, useUi } from '../context.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import GoalList from '../parts/GoalList.vue'
import StarIcon from '../parts/StarIcon.vue'
import StarRow from '../parts/StarRow.vue'
import { useSummary } from '../summary.ts'
import BottomSheet from './BottomSheet.vue'
import SheetHead from './SheetHead.vue'

const { game } = useUi()
const status = useStatus()
const { day, dailyResult, reputation, goals, aim, place, weekPart, weather } = useSummary()
const isUnfolded = ref(false)
const result = computed(() => dailyResult.value ?? 0)
const { canChoosePolicy, openPolicies } = useOffers()
/** Short, the sheet has room for the weather, or for what to do next. */
const NEXT_GOALS = 2
const nextGoals = computed(() => goals.value.filter(({ isDone }) => !isDone).slice(0, NEXT_GOALS))
</script>

<template>
  <BottomSheet v-model:unfolded="isUnfolded" label="Objectifs" @close="game.openPanel(undefined)">
    <template #head><SheetHead v-model:unfolded="isUnfolded" :title="aim.title" can-fold /></template>
    <ul class="facts">
      <li><DigitText :text="day" data-test="day" /><span class="second">Jour, {{ weekPart }}</span></li>
      <li><DigitText :text="`${formatSigned(result)} €`" :class="result < 0 ? 'loss' : result > 0 ? 'plus' : undefined" /><span class="second">Gain par jour</span></li>
      <li><DigitText :text="reputation ?? '–'" /><span class="second">{{ reputation ? 'Réputation' : 'Pas encore d’avis' }}</span></li>
    </ul>
    <div v-if="isUnfolded" class="rank"><span>{{ place }}, tour {{ plural(status.star, 'étoile') }}</span><StarRow :star="status.star" /></div>
    <p v-if="isUnfolded && status.isDemanding" class="demanding"><AppIcon name="demanding" :size="20" />{{ DEMANDING_GAME.name }}</p>
    <div v-if="weather" class="weather"><AppIcon :name="weather.icon" /><p><b>{{ weather.name }}</b>. {{ weather.about }}</p></div>
    <template v-if="isUnfolded">
      <p v-if="status.project?.isStarted && !status.isFinished" class="second">Travaux, {{ plural(status.project.days, 'jour') }} sur {{ PROJECT_DAYS }}. Le chantier avance chaque nuit où toutes ces conditions sont remplies.</p>
      <p v-else-if="status.project && !status.isFinished" class="second">À construire, onglet Grand projet.</p>
      <p v-else-if="status.star === 5 && !status.isFinished">Choisis tes trois politiques pour lancer le grand projet.</p>
      <p v-if="status.isFinished">Population : {{ formatCount(status.population) }}.</p>
      <GoalList v-else :goals="goals" />
      <button v-if="canChoosePolicy" class="button outlined wide centered" data-test="open-policy" @click="openPolicies"><StarIcon />Choisir une politique</button>
    </template>
    <template v-else-if="!weather">
      <GoalList v-if="nextGoals.length > 0" :goals="nextGoals" />
      <template v-else><p v-for="detail in aim.details" :key="detail">{{ detail }}</p></template>
    </template>
  </BottomSheet>
</template>

<style scoped>
.facts { display: flex; justify-content: space-between; gap: var(--s-s); padding-bottom: var(--s-s); border-bottom: 1px solid var(--paper-line); }
.facts li { display: grid; gap: var(--s-hair); white-space: nowrap; }
.facts .digits { --t: var(--n-m); padding-top: var(--s-hair); }
.facts .second { font-size: var(--t-legend); font-stretch: var(--w-narrow); line-height: var(--lh-label); }
.rank { display: flex; justify-content: space-between; align-items: center; padding: var(--s-s) 0; border-bottom: 1px solid var(--paper-line); }
.demanding { display: flex; align-items: center; gap: var(--s-s); padding: var(--s-s) 0; border-bottom: 1px solid var(--paper-line); }
.weather { display: grid; grid-template-columns: 24px 1fr; gap: var(--s-s); line-height: var(--lh-label); border-bottom: 1px solid var(--paper-line); padding: var(--s-s) 0; }
:is(.weather, .facts) + p { margin-top: var(--s-s); }
.short .weather { padding-bottom: 0; border-bottom: 0; }
@media (max-width: 339px) { .short .weather { font-size: var(--t-legend); } }
.short :deep(.goal-list li) { min-height: var(--h-line); }
.landscape .short .facts .digits { --t: var(--n-s); }
.button { margin-top: var(--s-s); }
.button .star { width: 18px; height: 18px; color: #8a5a14; }
</style>
