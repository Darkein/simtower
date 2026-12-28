<script setup lang="ts">
import AppIcon from '../parts/AppIcon.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import type { RequestCard } from '../requests.ts'

/** A folded ticket: its name, whether it is new, then what is being done or who asks, and until when. */
defineProps<{ card: RequestCard }>()
</script>

<template>
  <button class="paper folded" :class="card.tone" aria-expanded="false" :data-test="`request-${card.id}`">
    <span class="stub"><ProblemSign v-if="card.sign" :kind="card.sign" :size="30" /><AppIcon v-else :name="card.icon" :size="28" /></span>
    <b class="title">{{ card.title }}</b>
    <span class="second"><span v-if="card.isNew" class="new" data-test="new">Nouveau</span> {{ card.summary }}</span>
    <span v-if="card.timeLeft" class="time"><AppIcon name="duration" :size="17" />{{ card.timeLeft }}</span>
    <AppIcon name="down" :size="18" class="unfold" />
  </button>
</template>

<style scoped>
.folded { width: 100%; min-height: var(--h-tall); display: grid; grid-template-columns: 44px 1fr auto 18px; align-content: center; align-items: baseline; gap: var(--s-hair) var(--s-s); padding-right: var(--s-s); border-radius: 4px; }
.stub { grid-row: 1 / 3; align-self: stretch; display: grid; place-items: center; color: var(--ivory); background: var(--leather) 0 0 / 256px; border-radius: 4px 0 0 4px; border-right: 2px dotted #e3d3b0; }
.title { grid-column: 2 / 4; padding: var(--s-s) 0 0 var(--s-xs); font-size: var(--t-title-s); }
.second { grid-column: 2; padding: 0 0 var(--s-s) var(--s-xs); font-size: var(--t-legend); line-height: var(--lh-label); }
.new { margin-right: var(--s-hair); padding: 0 calc(var(--s-xs) + var(--s-hair)); font-weight: 600; color: var(--ink); background: var(--brass); border-radius: var(--radius); }
.unfold { grid-area: 1 / 4 / 3; align-self: center; }
.time { display: flex; align-items: baseline; gap: var(--s-hair); font-size: var(--t-legend); font-weight: 600; white-space: nowrap; }
.time .icon { align-self: center; }
.desire .stub { color: var(--ink); background: none; border-right: 2px dashed var(--paper-edge); }
.incident .stub { background: var(--alert-fill); border-right: 3px double var(--rim); }
.incident { outline: 2px solid var(--alert-fill); outline-offset: 2px; }
.opportunity .stub { color: var(--lamp); background: #22140c; border-right: 5px double var(--lamp); }
.story .stub { background: var(--walnut) 0 0 / 300px 1000px; border-right: 2px solid var(--gold); }
</style>
