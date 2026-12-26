<script setup lang="ts">
import { formatMoney } from '../../data/texts.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import type { RequestCard } from '../requests.ts'

/** A ticket with its stub: the stub, its drawing and the word tell the kind of request. */
defineProps<{ card: RequestCard; isChosen?: boolean }>()
const emit = defineEmits<{ answer: [accept: boolean]; show: [] }>()
</script>

<template>
  <article class="paper ticket" :class="[card.tone, { chosen: isChosen }]" :data-test="`request-${card.id}`">
    <span class="stub"><ProblemSign v-if="card.sign" :kind="card.sign" :size="34" /><AppIcon v-else :name="card.icon" :size="28" /></span>
    <div>
      <p class="kind"><b>{{ card.from }}</b><span v-if="card.timeLeft" class="time"><AppIcon name="duration" :size="17" /><span class="hidden-text">Reste </span>{{ card.timeLeft }}</span><span v-else-if="card.kind === 'story'">Histoire</span></p>
      <h3>{{ card.title }}</h3>
      <p><FineText :text="card.body" /></p>
      <p v-if="card.technician" class="technician" data-test="technician"><FineText :text="`${card.technician.state} ${card.technician.advice ?? ''}`" /></p>
      <p v-if="card.reward" class="reward"><FineText :text="card.reward" /></p>
      <div v-if="card.repair || card.offer || card.canIgnore || card.isAccepted || card.level !== undefined" class="answers">
        <span v-if="card.isAccepted" class="second">Intervention en cours.</span>
        <button v-if="card.repair" class="button" :class="card.isPressing ? 'urgent' : 'outlined'" :disabled="card.repair.isTooExpensive" data-test="accept" @click="emit('answer', true)">{{ card.repair.label }}<DigitText :text="formatMoney(card.repair.cost)" size="m" /></button>
        <span v-if="card.repair?.isTooExpensive" class="lacking loss">Pas assez d’argent.</span>
        <template v-if="card.offer">
          <button class="button strong" data-test="accept" @click="emit('answer', true)">{{ card.offer.accept }}</button>
          <button class="button outlined" data-test="decline" @click="emit('answer', false)">{{ card.offer.decline }}</button>
        </template>
        <button v-if="card.canIgnore" class="button outlined" data-test="ignore" @click="emit('answer', false)">Ignorer</button>
        <button v-if="card.level !== undefined" class="button outlined" data-test="show" @click="emit('show')">Voir</button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.ticket { display: grid; grid-template-columns: 44px 1fr; border-radius: 4px; }
.stub { display: grid; justify-items: center; align-content: start; padding-top: var(--s-l); color: var(--ivory); background: var(--leather) 0 0 / 256px; border-radius: 4px 0 0 4px; border-right: 2px dotted #e3d3b0; }
.ticket > div { padding: var(--pad-card); min-width: 0; }
.kind { display: flex; justify-content: space-between; gap: var(--s-s); font-size: var(--t-legend); line-height: var(--lh-label); }
.time { display: flex; gap: var(--s-hair); align-items: center; white-space: nowrap; }
h3 { font: 400 var(--t-title)/var(--lh-title) var(--title); margin: var(--s-s) 0 var(--s-s); }
.reward { margin-top: var(--s-s); font-size: var(--t-text); color: var(--plus); font-weight: 600; }
.technician { margin-top: var(--s-s); font-weight: 600; line-height: var(--lh-label); }
.answers { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-s); margin-top: var(--s-m); }
.answers .button { flex: 1 1 auto; }
.answers .button:has(.digits) { justify-content: space-between; white-space: normal; line-height: var(--lh-label); }
.desktop .answers .button:has(.digits) { padding-block: var(--s-xs); }
.desktop .answers .digits { font: inherit; white-space: nowrap; }
.lacking { flex-basis: 100%; font-weight: 600; }
.desire .stub { color: var(--ink); background: none; border-right: 2px dashed var(--paper-edge); }
.incident .stub { background: var(--alert-fill); border-right: 3px double var(--rim); }
.incident { outline: 2px solid var(--alert-fill); outline-offset: 2px; }
.opportunity .stub { color: var(--lamp); background: #22140c; border-right: 5px double var(--lamp); }
.story .stub { background: var(--walnut) 0 0 / 300px 1000px; border-right: 2px solid var(--gold); }
.story .stub .icon { width: 33px !important; height: 33px !important; padding: var(--s-xs); border: 1.5px solid var(--lamp); border-radius: 50%; }
.chosen { outline: 3.5px solid var(--lamp); outline-offset: 0; box-shadow: 0 0 0 5px #14060d, 0 14px 26px #000b; }
.phone .ticket > div { padding: var(--s-s) var(--pad-card) var(--pad-card); }
.phone h3 { margin: var(--s-xs) 0; }
.phone .answers { margin-top: var(--s-s); }
</style>
