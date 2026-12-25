<script setup lang="ts">
import { PROJECT_DAYS } from '../../data/policies.ts'
import DigitText from '../parts/DigitText.vue'
import GoalList from '../parts/GoalList.vue'
import { useStatus } from '../context.ts'
import { useSummary } from '../summary.ts'

const status = useStatus()
const { goals } = useSummary()
</script>

<template>
  <div v-if="status.project" class="section">
    <p v-if="status.isFinished" class="title">Inauguré</p>
    <template v-else>
      <p class="row"><span class="title">Travaux</span><span><DigitText :text="status.project.days" size="l" /> {{ status.project.days < 2 ? 'jour' : 'jours' }} sur {{ PROJECT_DAYS }}</span></p>
      <p class="rule">Le chantier avance chaque nuit où toutes les conditions sont remplies.</p>
      <GoalList :goals="goals" />
    </template>
  </div>
</template>

<style scoped>
.rule { margin: var(--s-s) 0 var(--s-xs); }
</style>
