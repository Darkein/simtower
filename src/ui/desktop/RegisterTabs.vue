<script setup lang="ts">
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import { useWholeTower } from '../wholeTower.ts'

const { game } = useUi()
const { closeRequests } = useWholeTower()
const close = () => (game.ui.panel === 'requests' ? closeRequests() : game.openPanel(undefined))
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
.heads { position: relative; flex: none; padding: 4px 14px 0; }
.tabs { display: flex; gap: 2px; border-bottom: 1px solid var(--gold); }
.tab { min-height: 48px; padding: 0 12px; font: 400 var(--t-title)/1 var(--title); color: var(--second); border-radius: var(--radius); }
.tab:hover { background: #5a1f4517; }
.tab[aria-selected='true'] { font-size: 28px; color: var(--ink); box-shadow: inset 0 -4px #5a1f45; border-radius: 0; }
.close { position: absolute; right: 4px; top: 4px; }
</style>
