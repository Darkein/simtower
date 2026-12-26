<script setup lang="ts">
import { useUi } from '../context.ts'
import { passFocus } from '../keyboardFocus.ts'
import AppIcon from '../parts/AppIcon.vue'
import { useWholeTower } from '../wholeTower.ts'

const { game } = useUi()
const { closeRequests } = useWholeTower()
function close(event: MouseEvent): void {
  passFocus(event, `[data-test="open-${game.ui.panel}"]`)
  if (game.ui.panel === 'requests') closeRequests()
  else game.openPanel(undefined)
}
</script>

<template>
  <div class="paper heads">
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-test="tab-requests" :aria-selected="game.ui.panel === 'requests'" @click="game.openPanel('requests')">Demandes</button>
      <button class="tab" role="tab" data-test="tab-reviews" :aria-selected="game.ui.panel === 'reviews'" @click="game.openPanel('reviews')">Avis</button>
    </div>
    <button class="button bare close" aria-label="Fermer" data-test="close-register" @click="close"><AppIcon name="close" /></button>
  </div>
</template>

<style scoped>
.heads { position: relative; flex: none; padding: var(--s-xs) var(--pad-card) 0; }
.tabs { display: flex; gap: var(--s-hair); border-bottom: 1px solid var(--gold); }
.tab { min-height: var(--target); padding: 0 var(--s-m); font: 400 var(--t-title)/var(--lh-title) var(--title); color: var(--second); border-radius: var(--radius); }
.tab:hover { background: #5a1f4517; }
.tab[aria-selected='true'] { font-size: var(--t-title); color: var(--ink); box-shadow: inset 0 -4px #5a1f45; border-radius: 0; }
.close { position: absolute; right: 4px; top: 4px; }
</style>
