<script setup lang="ts">
import { computed } from 'vue'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { problemTitle, useProblems } from '../problems.ts'
import SpeedKey from './SpeedKey.vue'

/** Under every sheet, at the thumb: speed, next problem if there is one, close. */
const emit = defineEmits<{ close: [] }>()
const { game } = useUi()
const { next, show } = useProblems()
/** The narrow bar of a phone in landscape may cut « rez-de-chaussée » before its last word. */
const ZERO_WIDTH_SPACE = '\u200b'
const title = computed(() => next.value && problemTitle(next.value).replace('rez-de-', `rez-de-${ZERO_WIDTH_SPACE}`))
function showNext(): void {
  game.ui.dialog = undefined
  if (next.value) show(next.value)
}
</script>

<template>
  <nav class="leather sheet-foot" aria-label="Commandes" data-test="foot">
    <SpeedKey />
    <button v-if="next" class="next" data-test="next-problem" @click="showNext"><ProblemSign :kind="next.kind" :size="24" /><span><b>Problème suivant</b><FineText :text="title!" /></span></button>
    <button class="close" :class="{ alone: !next }" data-test="close-sheet" @click="emit('close')"><AppIcon name="close" :size="20" />Fermer</button>
  </nav>
</template>

<style scoped>
.next { height: 44px; display: grid; grid-template-columns: 24px auto; justify-content: center; align-content: center; align-items: center; column-gap: var(--s-s); line-height: var(--lh-label); border-radius: var(--radius); box-shadow: inset 0 0 0 1px var(--line-strong); }
.next b { display: block; font-size: var(--t-text); }
.next span span { display: block; color: var(--soft); font-size: var(--t-legend); font-stretch: var(--w-snug); }
@media (max-width: 339px) {
  .next { grid-template-columns: auto; }
  .next > :first-child { display: none; }
  .next span span { font-stretch: var(--w-tight); }
}
.close { height: 44px; display: grid; justify-items: center; align-content: center; gap: var(--s-hair); font-size: var(--t-legend); line-height: var(--lh-title); border-radius: var(--radius); }
.close .icon { color: var(--lamp); }
.alone { grid-column: 2 / 4; display: flex; align-items: center; justify-content: center; gap: var(--s-s); font-size: var(--t-text); font-weight: 600; box-shadow: inset 0 0 0 1px var(--line-strong); }
.landscape .next, .landscape .close { height: auto; padding: 0 var(--s-hair); }
.landscape .alone { grid-column: 1; grid-row: 3; flex-direction: column; font-size: var(--t-legend); }
.landscape .next { grid-template-columns: 1fr; justify-items: center; text-align: center; row-gap: var(--s-xs); }
.landscape .next b, .landscape .next span span { font-size: var(--t-legend); font-stretch: var(--w-tight); }
</style>

<style>
.sheet-foot { position: absolute; inset: auto 0 0; z-index: 3; height: var(--foot); padding: 0 max(var(--s-xs), 50% - 280px); display: grid; grid-template-columns: 68px 1fr 60px; align-items: center; gap: var(--s-s); box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d; }
.landscape .sheet-foot { inset: 0 0 0 auto; width: var(--bar); height: auto; grid-template-columns: 1fr; grid-template-rows: 1fr 1.6fr 1fr; align-items: stretch; padding: var(--s-xs) calc(var(--s-xs) + var(--safe-right)) calc(var(--s-xs) + var(--safe-bottom)) var(--s-xs); box-shadow: inset 1px 0 #d9b26f99, -1px 0 #14060d; }
</style>
