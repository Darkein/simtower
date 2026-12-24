<script setup lang="ts">
import AppIcon from '../parts/AppIcon.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import type { RequestCard } from '../requests.ts'

/** A folded ticket fits in one line. */
defineProps<{ card: RequestCard }>()
</script>

<template>
  <button class="paper folded" :class="card.kind" aria-expanded="false" :data-test="`request-${card.id}`">
    <span class="stub"><ProblemSign v-if="card.sign" :kind="card.sign" :size="30" /><AppIcon v-else :name="card.icon" :size="28" /></span>
    <span class="text"><b class="title">{{ card.title }}</b><span class="second">{{ card.from }}</span></span>
    <span v-if="card.timeLeft" class="time"><AppIcon name="duration" :size="17" />{{ card.timeLeft }}</span><span v-else></span>
    <AppIcon name="down" :size="18" />
  </button>
</template>

<style scoped>
.folded { width: 100%; min-height: 56px; display: grid; grid-template-columns: 44px 1fr auto 18px; align-items: center; padding-right: 10px; border-radius: 4px; }
.stub { height: 100%; display: grid; place-items: center; color: var(--ivory); background: var(--leather) 0 0 / 256px; border-radius: 4px 0 0 4px; border-right: 2px dotted #e3d3b0; }
.text { padding: 6px 8px 6px 12px; }
.text .title { display: block; font-size: 22px; }
.text .second { display: block; margin-top: 3px; font-size: 15px; line-height: 1.15; }
.time { display: flex; align-items: center; gap: 3px; margin-right: 8px; font-size: 15px; font-weight: 600; white-space: nowrap; }
.desire .stub { color: var(--ink); background: none; border-right: 2px dashed var(--paper-edge); }
.incident .stub { background: var(--alert-fill); border-right: 3px double var(--rim); }
.incident { outline: 2px solid var(--alert-fill); outline-offset: 2px; }
.opportunity .stub { color: var(--lamp); background: #22140c; border-right: 5px double var(--lamp); }
.story .stub { background: var(--walnut) 0 0 / 300px 1000px; border-right: 2px solid var(--gold); }
</style>
