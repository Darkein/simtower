<script setup lang="ts">
import { useStatus } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import StarRow from '../parts/StarRow.vue'
import { useSummary } from '../summary.ts'

/** Reputation is a mark out of 5; the stars are the rank of the tower and go with the aim. */
const status = useStatus()
const { reputation, neededReputation, otherGoals, aim } = useSummary()
</script>

<template>
  <div class="fame" data-test="reputation" title="Note moyenne de la tour sur 3 jours, selon le nombre de passages">
    <template v-if="reputation"><DigitText :text="reputation" /><div><p>Réputation</p><p class="soft">sur 5<template v-if="neededReputation">, il faut {{ neededReputation }}</template></p></div></template>
    <div v-else><p class="title">Pas encore d’avis</p><p class="soft">Réputation<template v-if="neededReputation">, il faut {{ neededReputation }}</template></p></div>
  </div>
  <div class="aim">
    <p class="rank">Tour<StarRow :star="status.star" /></p>
    <p class="title" data-test="goal-title"><FineText :text="aim.title" /></p>
    <template v-if="aim.details.length > 0">
      <p v-for="(detail, index) in aim.details" :key="detail" :class="index > 0 && aim.isReady ? 'ready' : 'soft'"><AppIcon v-if="index > 0 && aim.isReady" name="check" :size="18" />{{ detail }}</p>
    </template>
    <ul v-else>
      <li v-for="{ label, value, goal, about, isDone } in otherGoals" :key="label" :class="{ done: isDone }" :title="isDone ? `${goal}. ${about}` : about">
        <DigitText v-if="value" :text="value" /><AppIcon v-if="isDone" name="check" :size="18" /><span v-if="isDone" class="hidden-text">Atteint, </span><span class="need">{{ goal }}</span><span class="what">{{ label }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.fame { display: flex; align-items: center; gap: 12px; }
.fame > .digits { --t: 45px; }
.fame p { line-height: 1.15; margin-top: 4px; }
.fame p.title { font-size: var(--t-title-s); margin: 0 0 2px; }
.rank { display: flex; align-items: center; gap: 9px; line-height: 1.2; }
.aim > .title { font-size: 22px; line-height: 1.2; margin-top: 3px; }
.aim > p { line-height: 1.3; }
.ready { display: flex; align-items: center; gap: 5px; margin-left: -2px; }
.icon { color: var(--gain); }
ul { display: grid; grid-template-columns: auto auto; justify-content: space-between; gap: 10px; margin-top: 8px; }
li { display: grid; grid-template-columns: auto 1fr; align-content: start; font-size: var(--t-note); line-height: 1.15; }
li .digits { --t: 32px; }
li .icon { align-self: center; margin-left: 5px; }
.need { grid-column: 1 / -1; color: var(--soft); margin: 5px 0 3px; }
.what { grid-column: 1 / -1; }
/* An offer takes room below: the goals become lines. */
.tight ul { grid-template-columns: 1fr; gap: 0; margin-top: 2px; }
.tight li { display: flex; align-items: baseline; gap: 4px; min-height: 23px; font-size: var(--t-legend); white-space: nowrap; }
.tight .what { order: -1; margin-right: auto; }
.tight li .icon { order: -2; margin-left: -2px; }
.tight li .digits { --t: 22px; }
.tight .need { margin: 0; }
.tight .done .digits ~ .need { display: none; }
.compact .fame > .digits { --t: 34px; }
.compact .fame p { margin-top: 0; font-size: 15px; }
.compact .fame p.title { font-size: 20px; }
.compact .aim > .title { font-size: 20px; }
.compact .rank { font-size: 15px; }
.compact .tight li { min-height: 19px; gap: 3px; letter-spacing: -.01em; }
.compact .tight li .digits { --t: 20px; }
.compact .tight .aim > .title { font-size: 18px; margin: 0; }
</style>
