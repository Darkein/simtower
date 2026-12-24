<script setup lang="ts">
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { problemTitle, useProblems } from '../problems.ts'
import SpeedKey from './SpeedKey.vue'

/** Under every sheet, at the thumb: speed, next problem, close. */
const { closeLabel = 'Fermer' } = defineProps<{ closeLabel?: string }>()
const emit = defineEmits<{ close: [] }>()
const { game } = useUi()
const { next, groups, show } = useProblems()
function showNext(): void {
  game.ui.dialog = undefined
  if (next.value) show(next.value)
}
</script>

<template>
  <nav class="leather sheet-foot" aria-label="Commandes de la feuille" data-test="foot">
    <SpeedKey />
    <button v-if="next" class="next" data-test="next-problem" @click="showNext"><ProblemSign :kind="next.kind" :size="30" /><span><b>Problème suivant</b><span>{{ problemTitle(next) }}</span></span></button>
    <button v-else class="next none" aria-disabled="true"><span><b>Problème suivant</b><span>{{ groups.length === 0 ? 'Aucun : tout est calme' : "Aucun autre que celui-ci" }}</span></span></button>
    <button class="close" data-test="close-sheet" @click="emit('close')"><AppIcon name="close" />{{ closeLabel }}</button>
  </nav>
</template>

<style scoped>
.next { height: 54px; display: grid; grid-template-columns: 30px auto; justify-content: center; align-content: center; align-items: center; column-gap: 9px; line-height: 1.15; border-radius: var(--radius); box-shadow: inset 0 0 0 1.5px var(--line-strong); }
.next b { display: block; font-size: 16px; }
.next span span { display: block; color: var(--soft); font-size: 15px; }
.none { grid-template-columns: auto; box-shadow: none; border: 1px dashed var(--faded); cursor: default; }
.close { height: 54px; display: grid; justify-items: center; align-content: end; gap: 5px; padding-bottom: 5px; font-size: var(--t-note); font-weight: 600; line-height: 1; border-radius: var(--radius); }
.close .icon { width: 28px; height: 28px; color: var(--lamp); }
.landscape .next, .landscape .close { height: auto; padding: 0 2px; }
.landscape .next { grid-template-columns: 1fr; justify-items: center; text-align: center; row-gap: 5px; }
.landscape .next b, .landscape .next span span { font-size: 14px; }
.landscape .close { align-content: center; }
</style>

<style>
.sheet-foot { position: absolute; inset: auto 0 0; z-index: 3; height: var(--foot); padding: 3px 6px 0; display: grid; grid-template-columns: 56px 1fr 74px; align-items: start; gap: 8px; box-shadow: inset 0 1px #d9b26f99, 0 -2px #14060d; --key-height: 54px; }
.landscape .sheet-foot { inset: 0 0 0 auto; width: var(--bar); height: auto; grid-template-columns: 1fr; grid-template-rows: 1fr 1.4fr 1fr; align-items: stretch; padding: 4px calc(5px + var(--safe-right)) calc(6px + var(--safe-bottom)) 5px; box-shadow: inset 1px 0 #d9b26f99, -2px 0 #14060d; }
</style>
