<script setup lang="ts">
import { PROJECT_DAYS } from '../../data/policies.ts'
import { formatCount, plural } from '../../data/texts.ts'
import LedgerTable from '../content/LedgerTable.vue'
import { useStatus, useUi } from '../context.ts'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import GoalList from '../parts/GoalList.vue'
import StarRow from '../parts/StarRow.vue'
import { useReport } from '../report.ts'
import { MOOD_LIMIT } from '../rooms.ts'
import { useSummary } from '../summary.ts'
import BottomSheet from './BottomSheet.vue'
import SheetHead from './SheetHead.vue'

const { game } = useUi()
const status = useStatus()
const { moods, averageWait, ratings } = useReport()
const { goals, aim, place, weekPart } = useSummary()
</script>

<template>
  <BottomSheet label="Bilan" :can-fold="false" @close="game.ui.dialog = undefined">
    <template #head><SheetHead title="Bilan" :subtitle="`${place}, ${weekPart}`"><div class="rank"><StarRow :star="status.star" /><p class="second">Population <DigitText :text="formatCount(status.population)" size="s" /></p></div></SheetHead></template>
    <h3 class="title">Les 3 derniers jours</h3>
    <LedgerTable />
    <div v-if="goals.length > 0" class="section">
      <p class="title"><FineText :text="aim.title" /></p>
      <p v-if="status.project?.isStarted" class="second under">Travaux, {{ plural(status.project.days, 'jour') }} sur {{ PROJECT_DAYS }}</p>
      <GoalList :goals="goals" />
    </div>
    <div class="section">
      <p class="title">Humeur</p><p class="second under">Sur 100. Mécontents sous {{ MOOD_LIMIT }}.</p>
      <ul class="moods"><li v-for="{ public: audience, name, mood, count, people } in moods" :key="audience"><DigitText :text="count > 0 ? mood : '–'" :class="{ loss: count > 0 && mood < MOOD_LIMIT }" /><span><b>{{ name }}</b><span class="second">{{ people }}</span></span></li></ul>
      <p class="row wait"><span>Attente moyenne d’hier</span><span><DigitText :text="averageWait" size="m" /> min</span></p>
    </div>
    <div v-if="ratings.length > 0" class="section">
      <p class="title">Notes</p><p class="second under">Sur 5</p>
      <ul class="lines"><li v-for="{ name, average, lowest, served } in ratings" :key="name"><span><b>{{ name }}</b><span class="second">{{ plural(served, 'passage') }}<template v-if="lowest">, la plus basse {{ lowest }}</template></span></span><DigitText :text="average" size="l" /></li></ul>
    </div>
  </BottomSheet>
</template>

<style scoped>
h3 { margin-bottom: var(--s-s); }
.rank { display: grid; justify-items: end; gap: var(--s-hair); }
.rank .second { display: flex; align-items: baseline; gap: var(--s-xs); font-size: var(--t-legend); line-height: var(--lh-label); }
.under { margin-top: calc(-1 * var(--s-xs)); }
.moods { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-m) var(--s-s); margin-top: var(--s-m); }
.moods li { display: grid; grid-template-columns: 48px 1fr; align-items: center; }
.moods .digits { --t: var(--n-l); }
.moods .second { display: block; font-size: var(--t-legend); }
@media (max-width: 339px) {
  .moods li { grid-template-columns: 40px 1fr; }
  .moods .second { font-stretch: var(--w-narrow); }
}
.wait { margin-top: var(--s-l); padding-top: var(--s-s); border-top: 1px solid var(--paper-line); }
</style>
