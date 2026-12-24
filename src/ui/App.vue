<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch, watchEffect } from 'vue'
import type { Game } from '../game.ts'
import type { ViewApi } from '../render/viewApi.ts'
import { settings } from '../storage/settings.ts'
import NoticeList from './content/NoticeList.vue'
import { provideUi } from './context.ts'
import { createCovers } from './covers.ts'
import DesktopLayout from './desktop/DesktopLayout.vue'
import TitleScreen from './desktop/TitleScreen.vue'
import { centerOf } from './building.ts'
import { ICON_SYMBOLS } from './icons.ts'
import { layout } from './layout.ts'
import LoadingScreen from './LoadingScreen.vue'
import PhoneLayout from './phone/PhoneLayout.vue'
import PhoneTitle from './phone/PhoneTitle.vue'
import { followHour, isNight } from './theme.ts'

const { game, view } = defineProps<{ game: Game; view: ViewApi }>()
const covers = createCovers(view)
provideUi({ game, view, ...covers })

const isTitle = computed(() => game.ui.dialog === 'title')
const isPhone = computed(() => layout.kind === 'phone')
const isReady = computed(() => view.loadProgress.value >= 1)

watchEffect(() => followHour(isTitle.value ? undefined : game.status.value?.tick))
watch([isNight, isPhone, () => settings.reduceMotion], () => {
  const { classList } = document.documentElement
  classList.toggle('night', isNight.value)
  classList.toggle('day', !isNight.value)
  classList.toggle('phone', isPhone.value)
  classList.toggle('calm-motion', settings.reduceMotion)
}, { immediate: true })

watch(() => game.ui.selected, (target) => {
  const building = game.building.value
  const place = target && building && centerOf(target, building)
  if (place) covers.keepInSight({ ...target }, place)
})

/** Escape closes a dialog even from one of its fields, or the panel beside the tower. Tools and the selection are handled with the pointer. */
function closePanel(event: KeyboardEvent): void {
  const { dialog, tool, selected, panel } = game.ui
  if (event.code !== 'Escape' || dialog === 'title') return
  if (dialog) {
    event.preventDefault()
    game.ui.dialog = undefined
    return
  }
  if (tool || selected || !panel) return
  if (panel === 'views') game.setOverlay('none')
  if (panel === 'requests') settings.isRequestBoardOpen = false
  game.openPanel(undefined)
}
/** After a click, the space bar must pause the game, not press the same button again. The keyboard keeps its focus. */
function dropFocus({ detail }: MouseEvent): void {
  const { activeElement } = document
  const isFromPointer = detail > 0
  if (isFromPointer && activeElement instanceof HTMLButtonElement && !activeElement.closest('[role="dialog"]')) activeElement.blur()
}
onMounted(() => {
  window.addEventListener('keydown', closePanel, { capture: true })
  window.addEventListener('click', dropFocus)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', closePanel, { capture: true })
  window.removeEventListener('click', dropFocus)
})
</script>

<template>
  <svg class="symbols" width="0" height="0" aria-hidden="true" v-html="ICON_SYMBOLS"></svg>
  <LoadingScreen v-if="!isReady" />
  <template v-else-if="isTitle">
    <div class="title-layer" :class="{ compact: layout.isCompact }"><PhoneTitle v-if="isPhone" /><TitleScreen v-else /></div>
    <NoticeList class="title-notices" :notices="game.ui.toasts" />
  </template>
  <template v-else-if="game.status.value"><PhoneLayout v-if="isPhone" /><DesktopLayout v-else /></template>
</template>

<style>
.symbols { position: absolute; }
#ui { position: fixed; inset: 0; z-index: 1; overflow: hidden; pointer-events: none; }
#ui > * { pointer-events: auto; }
#ui > :is(.desktop, .phone-layout) { pointer-events: none; }
.title-layer { position: absolute; inset: 0; }
.title-notices { position: absolute; left: 50%; bottom: 24px; translate: -50%; z-index: 5; justify-items: center; width: max-content; max-width: calc(100% - 24px); }
</style>
