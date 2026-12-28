<script setup lang="ts">
import { computed, ref } from 'vue'
import { LINK_NEWS, STAFF_NEWS } from '../../data/texts.ts'
import { settings } from '../../storage/settings.ts'
import { centerOf } from '../building.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import type { IconName } from '../icons.ts'
import { useStaff } from '../staff.ts'
import { useSummary } from '../summary.ts'
import { applyUpdate, isUpdateReady } from '../updates.ts'

/** One line above the tower for what concerns the whole game: opened again, out of date, or changed since the last time. */
const { game, view, lookAt } = useUi()
const { day, clock } = useSummary()
const { open: openStaff } = useStaff()
const isUpdatePostponed = ref(false)

interface Strip {
  name: string
  text: string
  action: string
  icon?: IconName
  run: () => void
  /** Missing when it would say the same as the action. */
  close?: () => void
}
const forgetNews = () => (settings.isStaffPayNewsRead = true)
const forgetLinks = () => (settings.isLinkNewsRead = true)
/** Its sheet says which floors are linked. */
function showLinks(id: number): void {
  forgetLinks()
  const building = game.building.value!
  const place = centerOf({ kind: 'room', id }, building, 0)
  if (!place) return
  game.openPanel(undefined)
  lookAt(() => view.centerOn(place.x, place.level))
  game.select({ kind: 'room', id })
}
const strip = computed((): Strip | undefined => {
  const isPlaying = game.ui.dialog !== 'title'
  if (isPlaying && game.ui.isBack) return { name: 'back', text: `Jour ${day.value}, ${clock.value}.`, action: 'Reprendre', icon: 'play', run: () => game.togglePause(), close: () => (game.ui.isBack = false) }
  if (isUpdateReady.value && !isUpdatePostponed.value) return { name: 'update', text: 'Nouvelle version.', action: 'Mettre à jour', run: applyUpdate, close: () => (isUpdatePostponed.value = true) }
  if (isPlaying && !settings.isStaffPayNewsRead) return { name: 'news', text: STAFF_NEWS, action: 'Voir', run: () => (forgetNews(), openStaff()), close: forgetNews }
  const { linkedRoom } = game.ui
  if (isPlaying && !settings.isLinkNewsRead && linkedRoom !== undefined) return { name: 'links', text: LINK_NEWS, action: 'Voir', run: () => showLinks(linkedRoom), close: forgetLinks }
  return undefined
})
</script>

<template>
  <div v-if="strip" class="leather game-strip" role="status" :data-test="`strip-${strip.name}`">
    <p>{{ strip.text }}</p>
    <button class="button major" :data-test="`strip-${strip.name}-action`" @click="strip.run()"><AppIcon v-if="strip.icon" :name="strip.icon" :size="20" />{{ strip.action }}</button>
    <button v-if="strip.close" class="button bare" aria-label="Fermer" data-test="strip-close" @click="strip.close()"><AppIcon name="close" :size="20" /></button>
  </div>
</template>

<style scoped>
.game-strip { display: flex; align-items: center; gap: var(--s-m); max-width: 100%; padding: var(--s-s) var(--s-s) var(--s-s) var(--s-l); border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
p { font-weight: 600; line-height: var(--lh-label); }
[data-test='strip-back'] p { white-space: nowrap; }
.major { font-size: var(--t-title-s); gap: var(--s-s); padding: 0 var(--s-l); box-shadow: inset 0 1px #fff3d6, 0 2px #a87a36; }
.major { flex: none; }
.phone .game-strip { gap: var(--s-s); padding-left: var(--s-m); }
.bare { margin-left: calc(-1 * var(--s-s)); }
</style>
