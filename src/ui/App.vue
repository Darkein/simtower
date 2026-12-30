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
import BuildingMarks from './BuildingMarks.vue'
import { ICON_SYMBOLS } from './icons.ts'
import ElsewhereVeil from './ElsewhereVeil.vue'
import CelebrationLayer from './guide/CelebrationLayer.vue'
import { moment } from './guide/celebrations.ts'
import FeatMoment from './guide/FeatMoment.vue'
import GroundLine from './GroundLine.vue'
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
    <div class="title-page">
      <GameStrip class="title-strip" />
      <div class="title-layer" :class="{ compact: layout.isCompact }"><PhoneTitle v-if="isPhone" /><TitleScreen v-else /></div>
      <NoticeList class="title-notices" :notices="game.ui.toasts" />
    </div>
  </template>
  <template v-else-if="game.status.value"><ShaftHandles /><GroundLine /><BuildingMarks /><PhoneLayout v-if="isPhone" /><DesktopLayout v-else />
    <GuideReports />
    <GuideSpotlight />
    <GoldRain v-if="game.ui.dialog === 'finished'" />
    <template v-if="moment !== undefined && !game.ui.dialog">
      <StarMoment v-if="moment.event.type === 'star'" :key="moment.id" v-bind="moment.event" />
      <FeatMoment v-else :key="moment.id" v-bind="moment.event" />
    </template>
    <CelebrationLayer v-if="game.ui.dialog !== 'finished'" />
    <ElsewhereVeil v-if="game.ui.isElsewhere" />
  </template>
</template>

<style>
.symbols { position: absolute; }
#ui { position: fixed; inset: 0; z-index: 1; overflow: hidden; pointer-events: none; }
#ui > * { pointer-events: auto; }
#ui > :is(.desktop, .phone-layout, .shaft-handles, .ground-line, .building-marks) { pointer-events: none; }
.title-page { position: absolute; inset: 0; display: flex; flex-direction: column; }
.title-layer { position: relative; flex: 1; min-height: 0; container-type: size; }
/* A band above the page, which makes room for it: it never covers a button. */
.title-page > .title-strip { justify-content: center; padding-top: calc(var(--s-s) + var(--safe-top)); border-radius: 0; }
.title-strip ~ .title-layer .drawer { flex-shrink: 1; }
.title-strip ~ .title-layer .welcome { flex-shrink: 0; padding-bottom: var(--s-m); }
.title-notices { position: absolute; left: 50%; bottom: 24px; translate: -50%; z-index: 5; justify-items: center; width: max-content; max-width: calc(100% - 24px); }
</style>
