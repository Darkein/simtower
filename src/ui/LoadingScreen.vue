<script setup lang="ts">
import { computed } from 'vue'
import { GAME_NAME } from '../data/texts.ts'
import { useUi } from './context.ts'

const { view } = useUi()
const percent = computed(() => Math.round(view.loadProgress.value * 100))
</script>

<template>
  <main class="loading">
    <h1>{{ GAME_NAME }}</h1>
    <template v-if="view.loadError.value">
      <p role="alert">Les dessins du jeu n’ont pas pu être chargés. Vérifie ta connexion.</p>
      <button class="button major medium" data-test="retry" @click="view.retryLoading()">Réessayer</button>
    </template>
    <template v-else>
      <p>La tour se prépare…</p>
      <div class="bar" role="progressbar" aria-label="Chargement" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: `${percent}%` }"></i></div>
    </template>
  </main>
</template>

<style scoped>
/* Same look as #splash in index.html, which it replaces: change both. */
.loading { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: var(--s-l); padding: var(--s-xl); text-align: center; background: #0b0805; }
h1 { font: 400 var(--t-display)/var(--lh-title) var(--title); }
p { font-size: var(--t-strong); color: var(--soft); }
.bar { width: min(280px, 70vw); height: 6px; background: #2a1a10; border-radius: 3px; overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--brass); }
</style>
