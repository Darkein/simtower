<script setup lang="ts">
import { PROJECT_DAYS } from '../../data/policies.ts'
import { ROOM_TEXTS, formatCount, plural } from '../../data/texts.ts'
import LedgerTable from '../content/LedgerTable.vue'
import { useStatus } from '../context.ts'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import GoalList from '../parts/GoalList.vue'
import MoodGauge from '../parts/MoodGauge.vue'
import { useReport } from '../report.ts'
import { MOOD_LIMIT } from '../rooms.ts'
import { useSummary } from '../summary.ts'
import DeskDialog from './DeskDialog.vue'

const status = useStatus()
const { moods, averageWait, ratings } = useReport()
const { goals, aim } = useSummary()
</script>

<template>
  <DeskDialog label="Bilan" title="Bilan des 3 derniers jours" :width="1230">
    <div class="halves">
      <div>
        <LedgerTable />
        <div v-if="goals.length > 0" class="goals">
          <h2><FineText :text="aim.title" /></h2>
          <p v-if="status.project" class="second">{{ status.project.isStarted ? `Travaux, ${plural(status.project.days, 'jour')} sur ${PROJECT_DAYS}. Le chantier avance chaque nuit où toutes ces conditions sont remplies.` : `${ROOM_TEXTS[status.project.room].about} À construire, onglet Grand projet.` }}</p>
          <GoalList :goals="goals" />
        </div>
      </div>
      <div>
        <h2>Humeur</h2>
        <p class="second">Sur 100. Le trait marque {{ MOOD_LIMIT }} : en dessous, ils sont mécontents.</p>
        <ul class="moods">
          <li v-for="{ public: audience, name, mood, count, people } in moods" :key="audience"><span>{{ name }}</span><template v-if="count > 0"><MoodGauge :value="mood" :limit="MOOD_LIMIT" :is-good="mood >= MOOD_LIMIT" :label="`${mood} sur 100`" /><DigitText :text="mood" :class="{ loss: mood < MOOD_LIMIT }" /></template><span class="second people">{{ people }}</span></li>
        </ul>
        <p class="row wait"><span>Attente moyenne d’hier</span><span><DigitText :text="averageWait" :size="27" /> min</span></p>
        <table v-if="ratings.length > 0" class="ratings">
          <thead><tr><th scope="col"><h2>Notes</h2></th><th scope="col">Moyenne sur 5</th><th scope="col">La plus basse</th><th scope="col">Passages</th></tr></thead>
          <tbody><tr v-for="{ name, average, lowest, served } in ratings" :key="name"><th scope="row">{{ name }}</th><td><DigitText :text="average" /></td><td><DigitText v-if="lowest" :text="lowest" /></td><td><DigitText :text="formatCount(served)" /></td></tr></tbody>
        </table>
      </div>
    </div>
  </DeskDialog>
</template>

<style scoped>
.halves { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 18px; }
.goals { margin-top: 26px; }
.goals h2 { margin: 0 0 4px !important; }
.goals .goal-list { margin-top: 6px; }
.moods { margin-top: 4px; }
.moods li { display: grid; grid-template-columns: 84px 1fr 38px 126px; gap: 14px; align-items: center; min-height: 40px; }
.moods .gauge { margin: 0 0 8px; }
.moods .digits { --t: 27px; }
.people { grid-column: 4; white-space: nowrap; }
.wait { margin-top: 6px; padding-top: 8px; border-top: 1px solid var(--gold); }
.ratings { margin-top: 14px; }
.ratings h2 { margin: 0 !important; }
.ratings thead th { vertical-align: bottom; padding-bottom: 6px; }
.ratings th + th, .ratings td { text-align: right; }
.ratings tbody tr { height: 37px; border-top: 1px solid var(--paper-line); }
.ratings td .digits { --t: 23px; }
.compact .halves { gap: 30px; }
.compact .moods li { gap: 10px; grid-template-columns: 80px 1fr 38px 116px; }
</style>
