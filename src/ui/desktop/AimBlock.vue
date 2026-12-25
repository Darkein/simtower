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
.fame { display: flex; align-items: center; gap: var(--s-m); }
.fame > .digits { --t: var(--n-xl); }
.fame p { line-height: var(--lh-label); margin-top: var(--s-xs); }
.fame p.title { font-size: var(--t-title-s); margin: 0 0 var(--s-hair); }
.rank { display: flex; align-items: center; gap: var(--s-s); line-height: var(--lh-label); }
.aim > .title { font-size: var(--t-title-s); line-height: var(--lh-label); margin-top: var(--s-hair); }
.aim > p { line-height: var(--lh-text); }
.ready { display: flex; align-items: center; gap: var(--s-xs); margin-left: calc(-1 * var(--s-hair)); }
.icon { color: var(--gain); }
ul { display: grid; grid-template-columns: auto auto; justify-content: space-between; gap: var(--s-m); margin-top: var(--s-s); }
li { display: grid; grid-template-columns: auto 1fr; align-content: start; font-size: var(--t-text); line-height: var(--lh-label); }
li .digits { --t: var(--n-l); }
li .icon { align-self: center; margin-left: var(--s-xs); }
.need { grid-column: 1 / -1; color: var(--soft); margin: var(--s-xs) 0 var(--s-hair); }
.what { grid-column: 1 / -1; }
/* An offer takes room below: the goals become lines. */
.tight ul { grid-template-columns: 1fr; gap: 0; margin-top: var(--s-hair); }
.tight li { display: flex; align-items: baseline; gap: var(--s-xs); font-size: var(--t-legend); white-space: nowrap; padding: var(--s-hair) 0; }
.tight .what { order: -1; margin-right: auto; }
.tight li .icon { order: -2; margin-left: calc(-1 * var(--s-hair)); }
.tight li .digits { --t: var(--n-s); }
.tight .need { margin: 0; }
.tight .done .digits ~ .need { display: none; }
.compact .fame > .digits { --t: var(--n-l); }
.compact .fame p { margin-top: 0; font-size: var(--t-legend); }
.compact .fame p.title { font-size: var(--t-title-s); }
.compact .aim > .title { font-size: var(--t-title-s); }
.compact .rank { font-size: var(--t-legend); }
/* « 0 sur 150 » on one line: at the height of 720, « Population » went under the button. */
.compact li:only-child:not(.done) { column-gap: var(--s-s); align-items: baseline; }
.compact li:only-child:not(.done) .need { grid-column: auto; margin: 0; }
.compact .tight li { gap: var(--s-hair); letter-spacing: var(--ls-tight); padding: 0 0 var(--s-hair); }
.compact .tight li .digits { --t: var(--n-s); }
.compact .tight .aim > .title { font-size: var(--t-title-xs); margin: 0; }
</style>
