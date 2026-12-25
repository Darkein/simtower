<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch, watchEffect } from 'vue'
import type { Game } from '../game.ts'
import type { ViewApi } from '../render/viewApi.ts'
import { settings } from '../storage/settings.ts'
import GameStrip from './content/GameStrip.vue'
import NoticeList from './content/NoticeList.vue'
import { provideUi } from './context.ts'
import { createCovers } from './covers.ts'
import DesktopLayout from './desktop/DesktopLayout.vue'
import TitleScreen from './desktop/TitleScreen.vue'
import { centerOf } from './building.ts'
import { ICON_SYMBOLS } from './icons.ts'
import ElsewhereVeil from './ElsewhereVeil.vue'
import CelebrationLayer from './guide/CelebrationLayer.vue'
import { starMoment } from './guide/celebrations.ts'
import GoldRain from './guide/GoldRain.vue'
import GuideReports from './guide/GuideReports.vue'
import GuideSpotlight from './guide/GuideSpotlight.vue'
import StarMoment from './guide/StarMoment.vue'
import { layout } from './layout.ts'
import LoadingScreen from './LoadingScreen.vue'
import PhoneLayout from './phone/PhoneLayout.vue'
import ShaftHandles from './ShaftHandles.vue'
import PhoneTitle from './phone/PhoneTitle.vue'
import { followHour, isNight, loadMaterials } from './theme.ts'

const { game, view } = defineProps<{ game: Game; view: ViewApi }>()
const covers = createCovers(view)
provideUi({ game, view, ...covers })

const isTitle = computed(() => game.ui.dialog === 'title')
const isPhone = computed(() => layout.kind === 'phone')
const isReady = computed(() => (isTitle.value ? view.isTitleReady.value : view.loadProgress.value >= 1 && game.status.value !== undefined))

loadMaterials('night')
watch(view.loadProgress, (progress) => progress === 1 && loadMaterials('day'), { immediate: true })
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
  const place = target && building && centerOf(target, building, view.aimedLevel())
  if (place) covers.keepInSight({ ...target }, place)
})

/** After a click, the space bar must pause the game, not press the same button again. The keyboard keeps its focus. */
function dropFocus({ detail }: MouseEvent): void {
  const { activeElement } = document
  const isFromPointer = detail > 0
  if (isFromPointer && activeElement instanceof HTMLButtonElement && !activeElement.closest('[role="dialog"]')) activeElement.blur()
}
onMounted(() => window.addEventListener('click', dropFocus))
onBeforeUnmount(() => window.removeEventListener('click', dropFocus))
</script>

<template>
  <svg class="symbols" width="0" height="0" aria-hidden="true" v-html="ICON_SYMBOLS"></svg>
  <LoadingScreen v-if="!isReady" />
  <template v-else-if="isTitle">
    <div class="title-layer" :class="{ compact: layout.isCompact }"><PhoneTitle v-if="isPhone" /><TitleScreen v-else /></div>
    <div class="title-notices"><GameStrip /><NoticeList :notices="game.ui.toasts" /></div>
  </template>
  <template v-else-if="game.status.value"><ShaftHandles /><PhoneLayout v-if="isPhone" /><DesktopLayout v-else />
    <GuideReports />
    <GuideSpotlight />
    <GoldRain v-if="game.ui.dialog === 'finished'" />
    <StarMoment v-if="starMoment !== undefined && !game.ui.dialog" />
    <CelebrationLayer v-if="game.ui.dialog !== 'finished'" />
    <ElsewhereVeil v-if="game.ui.isElsewhere" />
  </template>
</template>

<style>
.symbols { position: absolute; }
#ui { position: fixed; inset: 0; z-index: 1; overflow: hidden; pointer-events: none; }
#ui > * { pointer-events: auto; }
#ui > :is(.desktop, .phone-layout, .shaft-handles) { pointer-events: none; }
.title-layer { position: absolute; inset: 0; }
.title-notices { position: absolute; left: 50%; bottom: 24px; translate: -50%; z-index: 5; display: grid; justify-items: center; gap: 10px; width: max-content; max-width: calc(100% - 24px); }
</style>
