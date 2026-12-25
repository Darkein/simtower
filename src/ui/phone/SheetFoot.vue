<script setup lang="ts">
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { problemTitle, useProblems } from '../problems.ts'
import SpeedKey from './SpeedKey.vue'

/** Under every sheet, at the thumb: speed, next problem if there is one, close. */
const emit = defineEmits<{ close: [] }>()
const { game } = useUi()
const { next, show } = useProblems()
function showNext(): void {
  game.ui.dialog = undefined
  if (next.value) show(next.value)
}
</script>

<template>
  <nav class="leather sheet-foot" aria-label="Commandes" data-test="foot">
    <SpeedKey />
    <button v-if="next" class="next" data-test="next-problem" @click="showNext"><ProblemSign :kind="next.kind" :size="24" /><span><b>Problème suivant</b><span>{{ problemTitle(next) }}</span></span></button>
    <button class="close" :class="{ alone: !next }" data-test="close-sheet" @click="emit('close')"><AppIcon name="close" :size="22" />Fermer</button>
  </nav>
</template>

<style scoped>
.next { height: 44px; display: grid; grid-template-columns: 24px auto; justify-content: center; align-content: center; align-items: center; column-gap: 9px; line-height: 1.15; border-radius: var(--radius); box-shadow: inset 0 0 0 1px var(--line-strong); }
.next b { display: block; font-size: 15px; }
.next span span { display: block; color: var(--soft); font-size: 14px; }
.close { height: 44px; display: grid; justify-items: center; align-content: center; gap: 3px; font-size: 14px; line-height: 14px; border-radius: var(--radius); }
.close .icon { color: var(--lamp); }
.alone { grid-column: 2 / 4; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 16px; font-weight: 600; box-shadow: inset 0 0 0 1px var(--line-strong); }
.landscape .next, .landscape .close { height: auto; padding: 0 2px; }
.landscape .alone { grid-column: 1; grid-row: 3; flex-direction: column; font-size: 14px; }
.landscape .next { grid-template-columns: 1fr; justify-items: center; text-align: center; row-gap: 5px; }
.landscape .next b, .landscape .next span span { font-size: 14px; }
</style>

<style>
.sheet-foot { position: absolute; inset: auto 0 0; z-index: 3; height: var(--foot); padding: 3px max(4px, 50% - 280px) 0; display: grid; grid-template-columns: 58px 1fr 58px; align-items: start; gap: 6px; box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d; }
.landscape .sheet-foot { inset: 0 0 0 auto; width: var(--bar); height: auto; grid-template-columns: 1fr; grid-template-rows: 1fr 1.4fr 1fr; align-items: stretch; padding: 3px calc(3px + var(--safe-right)) calc(3px + var(--safe-bottom)) 3px; box-shadow: inset 1px 0 #d9b26f99, -1px 0 #14060d; }
</style>
