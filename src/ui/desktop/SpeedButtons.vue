<script setup lang="ts">
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'

const { game } = useUi()
const SPEEDS = [1, 3, 6]
</script>

<template>
  <div class="speeds" role="group" aria-label="Vitesse">
    <button class="button" aria-label="Pause" title="Pause (Espace)" data-test="speed-0" :aria-pressed="game.ui.speed === 0" @click="game.setSpeed(0)"><AppIcon name="pause" :size="20" /></button>
    <button v-for="(speed, index) in SPEEDS" :key="speed" class="button" :aria-label="`Vitesse ${speed}`" :title="`Vitesse ${speed} (${index + 1})`" :data-test="`speed-${speed}`" :aria-pressed="game.ui.speed === speed" @click="game.setSpeed(speed)">×{{ speed }}</button>
  </div>
</template>

<style scoped>
.speeds { gap: var(--s-hair) !important; }
.button { min-height: 32px; min-width: 36px; padding: 0; color: var(--soft); }
[aria-pressed='true'], [aria-pressed='true']:hover { color: var(--ink); background: var(--brass); }
@media (pointer: coarse) { .button { min-height: var(--target); min-width: var(--target); } }
</style>
