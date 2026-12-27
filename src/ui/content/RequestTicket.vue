<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import type { RequestCard } from '../requests.ts'
import ConflictBlock from './ConflictBlock.vue'
import RepairOffer from './RepairOffer.vue'

/** A ticket with its stub: the stub, its drawing and the word tell the kind of request. */
const { card } = defineProps<{ card: RequestCard; isChosen?: boolean }>()
const emit = defineEmits<{ answer: [accept: boolean]; show: [] }>()
/** A conflict leads to the staff rather than to the hall. */
const isShowable = computed(() => card.level !== undefined && !card.conflict)
</script>

<template>
  <article class="paper ticket" :class="[card.tone, { chosen: isChosen }]" :data-test="`request-${card.id}`">
    <span class="stub"><ProblemSign v-if="card.sign" :kind="card.sign" :size="34" /><AppIcon v-else :name="card.icon" :size="28" /></span>
    <div>
      <p class="kind"><b>{{ card.from }}</b><span v-if="card.timeLeft" class="time"><AppIcon name="duration" :size="17" /><span class="hidden-text">Reste </span>{{ card.timeLeft }}</span><span v-else-if="card.kind === 'story'">Histoire</span></p>
      <h3>{{ card.title }}</h3>
      <p><FineText :text="card.body" /></p>
      <RepairOffer :card="card" class="repair" />
      <ConflictBlock v-if="card.conflict" :conflict="card.conflict" />
      <p v-if="card.reward" class="reward"><FineText :text="card.reward" /></p>
      <div v-if="card.offer || card.canIgnore || isShowable" class="answers">
        <template v-if="card.offer">
          <button class="button strong" data-test="accept" @click="emit('answer', true)">{{ card.offer.accept }}</button>
          <button class="button outlined" data-test="decline" @click="emit('answer', false)">{{ card.offer.decline }}</button>
        </template>
        <button v-if="card.canIgnore" class="button outlined" data-test="ignore" @click="emit('answer', false)">Ignorer</button>
        <button v-if="isShowable" class="button outlined" data-test="show" @click="emit('show')">Voir</button>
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
.repair { margin-top: var(--s-s); }
.answers { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-s); margin-top: var(--s-m); }
.answers .button { flex: 1 1 auto; }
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
