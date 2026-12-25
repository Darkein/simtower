<script setup lang="ts">
import { useUi } from './context.ts'
import AppIcon from './parts/AppIcon.vue'

/** Another tab plays and saves: here, nothing can be touched any more until the player takes the game back. */
const { game } = useUi()
</script>

<template>
  <div class="veil" role="dialog" aria-modal="true" aria-labelledby="elsewhere-title" data-test="elsewhere">
    <section class="paper sheet">
      <h2 id="elsewhere-title">La partie continue dans un autre onglet</h2>
      <p>Ici, elle est en pause et ne s’enregistre plus. Reprends-la, et l’autre onglet s’arrête.</p>
      <button class="button strong" data-test="elsewhere-resume" @click="game.resume()"><AppIcon name="play" :size="20" />Reprendre ici</button>
    </section>
  </div>
</template>

<style scoped>
.veil { position: absolute; inset: 0; z-index: 9; display: grid; place-items: center; background: #140a05b3; }
.sheet { width: min(420px, calc(100% - 28px)); padding: 20px 22px; text-align: center; }
h2 { font: 400 28px/1.1 var(--title); }
p { margin: 10px 0 16px; line-height: 1.35; }
.button { width: 100%; gap: 8px; }
</style>
