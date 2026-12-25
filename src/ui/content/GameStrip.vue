<script setup lang="ts">
import { computed, ref } from 'vue'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import type { IconName } from '../icons.ts'
import { useSummary } from '../summary.ts'
import { applyUpdate, isUpdateReady } from '../updates.ts'

/** One line above the tower for what concerns the whole game: opened again, or out of date. */
const { game } = useUi()
const { day, clock } = useSummary()
const isUpdatePostponed = ref(false)

interface Strip {
  name: string
  text: string
  action: string
  icon?: IconName
  run: () => void
  close: () => void
}
const strip = computed((): Strip | undefined => {
  const isPlaying = game.ui.dialog !== 'title'
  if (isPlaying && game.ui.isBack) return { name: 'back', text: `Jour ${day.value}, ${clock.value}.`, action: 'Reprendre', icon: 'play', run: () => game.togglePause(), close: () => (game.ui.isBack = false) }
  if (isUpdateReady.value && !isUpdatePostponed.value) return { name: 'update', text: 'Nouvelle version prête.', action: 'Mettre à jour', run: applyUpdate, close: () => (isUpdatePostponed.value = true) }
  return undefined
})
</script>

<template>
  <div v-if="strip" class="leather game-strip" role="status" :data-test="`strip-${strip.name}`">
    <p>{{ strip.text }}</p>
    <button class="button major" :data-test="`strip-${strip.name}-action`" @click="strip.run()"><AppIcon v-if="strip.icon" :name="strip.icon" :size="20" />{{ strip.action }}</button>
    <button class="button bare" aria-label="Fermer" data-test="strip-close" @click="strip.close()"><AppIcon name="close" :size="20" /></button>
  </div>
</template>

<style scoped>
.game-strip { display: flex; align-items: center; gap: 12px; max-width: 100%; padding: 6px 6px 6px 16px; border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
p { font-weight: 600; line-height: 1.2; }
[data-test='strip-back'] p { white-space: nowrap; }
.major { font-size: 21px; gap: 8px; padding: 0 14px; box-shadow: inset 0 1px #fff3d6, 0 2px #a87a36; }
.bare { margin-left: -8px; }
</style>
