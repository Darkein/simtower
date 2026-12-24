<script setup lang="ts">
import { PROJECT_DAYS } from '../../data/policies.ts'
import { formatCount, plural } from '../../data/texts.ts'
import { useStatus, useUi } from '../context.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import GoalList from '../parts/GoalList.vue'
import StarIcon from '../parts/StarIcon.vue'
import StarRow from '../parts/StarRow.vue'
import { useSummary } from '../summary.ts'
import BottomSheet from './BottomSheet.vue'
import SheetHead from './SheetHead.vue'

const { game } = useUi()
const status = useStatus()
const { goals, aim, place, weekPart, weather } = useSummary()
const { canChoosePolicy, openPolicies } = useOffers()
</script>

<template>
  <BottomSheet label="Objectifs" @close="game.openPanel(undefined)">
    <template #head><SheetHead :title="aim.title" :subtitle="`${place}, ${weekPart}`"><div class="rank"><StarRow :star="status.star" /><p class="second">Tour {{ plural(status.star, 'étoile') }}</p></div></SheetHead></template>
    <div v-if="weather" class="weather"><AppIcon :name="weather.icon" /><p><b>{{ weather.name }}</b>. {{ weather.about }}</p></div>
    <p v-if="status.project?.isStarted && !status.isFinished" class="second">Travaux, {{ plural(status.project.days, 'jour') }} sur {{ PROJECT_DAYS }}. Le chantier avance chaque nuit où toutes ces conditions sont remplies.</p>
    <p v-else-if="status.project && !status.isFinished" class="second">À construire, onglet Grand projet.</p>
    <p v-else-if="status.star === 5 && !status.isFinished">Choisis tes trois politiques pour lancer le grand projet.</p>
    <p v-if="status.isFinished">Population : {{ formatCount(status.population) }}.</p>
    <GoalList v-else :goals="goals" />
    <button v-if="canChoosePolicy" class="button outlined wide centered" data-test="open-policy" @click="openPolicies"><StarIcon />Choisir une politique</button>
  </BottomSheet>
</template>

<style scoped>
.rank { display: grid; justify-items: end; gap: 5px; }
.rank .second { white-space: nowrap; }
.weather { display: grid; grid-template-columns: 24px 1fr; gap: 10px; padding-bottom: 8px; line-height: 1.25; border-bottom: 1px solid var(--paper-line); }
.button { margin-top: 6px; }
.button .star { width: 18px; height: 18px; color: #8a5a14; }
</style>
