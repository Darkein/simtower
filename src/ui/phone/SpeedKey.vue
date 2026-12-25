<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'

/** A touch pauses, and shows the other speeds; the next one resumes. A long touch, or the up arrow, only lets the player choose. */
const { game } = useUi()
const LONG_PRESS_MS = 420
const SPEEDS = [6, 3, 1, 0]
const isChoosing = ref(false)
const holder = useTemplateRef('holder')
let timer = 0
let wasLong = false

async function openChoice(): Promise<void> {
  isChoosing.value = true
  await nextTick()
  holder.value?.querySelector<HTMLElement>('.choice [aria-pressed="true"]')?.focus({ preventScroll: true })
}
function press(): void {
  wasLong = false
  timer = window.setTimeout(() => {
    wasLong = true
    void openChoice()
  }, LONG_PRESS_MS)
}
const release = () => clearTimeout(timer)
function tap(): void {
  if (wasLong) {
    wasLong = false
    return
  }
  const isRunning = game.ui.speed > 0
  game.togglePause()
  if (isRunning) void openChoice()
  else isChoosing.value = false
}
function choose(speed: number): void {
  game.setSpeed(speed)
  isChoosing.value = false
}
const closeOutside = (event: PointerEvent) => {
  if (!holder.value?.contains(event.target as Node)) isChoosing.value = false
}
onMounted(() => window.addEventListener('pointerdown', closeOutside, { capture: true }))
onBeforeUnmount(() => {
  release()
  window.removeEventListener('pointerdown', closeOutside, { capture: true })
})
</script>

<template>
  <div ref="holder" class="speed" @keydown.esc.stop="isChoosing = false">
    <div v-if="isChoosing" class="leather choice" role="group" aria-label="Vitesse" data-test="speed-choice">
      <button v-for="speed in SPEEDS" :key="speed" class="button" :aria-label="speed ? `Vitesse ${speed}` : 'Pause'" :aria-pressed="game.ui.speed === speed" :data-test="`speed-${speed}`" @click="choose(speed)"><DigitText v-if="speed" :text="`×${speed}`" :size="29" /><AppIcon v-else name="pause" /></button>
    </div>
    <button class="toggle" :class="{ paused: game.ui.speed === 0 && !game.ui.isBack }" :aria-expanded="isChoosing" aria-haspopup="true" data-test="speed" :aria-label="game.ui.speed === 0 ? 'En pause. Reprendre. Appui long pour choisir la vitesse' : `Vitesse ${game.ui.speed}. Un appui met en pause et laisse choisir`" @pointerdown="press" @pointerup="release" @pointercancel="release" @pointerleave="release" @contextmenu.prevent @keydown.up.prevent="openChoice" @click="tap">
      <template v-if="game.ui.speed === 0"><AppIcon name="play" />Reprendre</template>
      <template v-else><DigitText :text="`×${game.ui.speed}`" />Pause</template>
    </button>
  </div>
</template>

<style scoped>
.speed { position: relative; }
.toggle { width: 100%; height: 44px; display: grid; justify-items: center; align-content: center; gap: 3px; font-size: 14px; font-stretch: 84%; line-height: 14px; border-radius: var(--radius); -webkit-touch-callout: none; }
.toggle .digits { --t: 27px; margin: 2px 0 1px; }
.toggle[aria-expanded='true'], .paused { color: var(--ink); background: var(--brass); }
.paused { font-stretch: 75%; letter-spacing: -.02em; font-weight: 600; }
.choice { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 5; width: 56px; display: grid; gap: 2px; padding: 4px; border-radius: var(--radius-l); box-shadow: 0 0 0 1px #d9b26f99, 0 0 0 2.5px #14060d, var(--shadow-panel); }
.choice .button { padding: 0; min-height: 52px; }
.choice [aria-pressed='true'] { background: var(--brass); color: var(--ink); }
.landscape .choice { left: auto; right: calc(100% + 8px); bottom: auto; top: 0; }
.landscape .toggle { height: 100%; }
</style>
