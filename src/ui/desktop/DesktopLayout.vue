<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ArrivalNotice from '../content/ArrivalNotice.vue'
import GameStrip from '../content/GameStrip.vue'
import NoticeList from '../content/NoticeList.vue'
import { useUi } from '../context.ts'
import FloorRuler from '../FloorRuler.vue'
import GuideCard from '../guide/GuideCard.vue'
import GuideMarks from '../guide/GuideMarks.vue'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import { useRequests, type RequestCard } from '../requests.ts'
import { useShortcuts } from '../shortcuts.ts'
import { useWholeTower } from '../wholeTower.ts'
import TowerPlan from '../TowerPlan.vue'
import WholeTowerMarks from '../WholeTowerMarks.vue'
import BuildTray from './BuildTray.vue'
import GhostQuote from './GhostQuote.vue'
import MenuDialog from './MenuDialog.vue'
import OpeningDialog from './OpeningDialog.vue'
import PolicyDialog from './PolicyDialog.vue'
import RegisterBoard from './RegisterBoard.vue'
import ReportDialog from './ReportDialog.vue'
import RoomSheet from './RoomSheet.vue'
import ShaftSheet from './ShaftSheet.vue'
import SideColumn from './SideColumn.vue'
import StairsSheet from './StairsSheet.vue'
import TouchBuildButtons from './TouchBuildButtons.vue'
import ViewBar from './ViewBar.vue'

useShortcuts()
const { game, view, vCover } = useUi()
const { showPlace, toggleRequests } = useWholeTower()
const { readNewRequests } = useRequests()
const isBoardOpen = computed(() => game.ui.panel === 'requests' || game.ui.panel === 'reviews')
/** The board takes the place of the sheet. */
const detail = computed(() => (isBoardOpen.value || !game.ui.selected ? undefined : game.status.value?.detail))
const isRightFree = computed(() => !isBoardOpen.value && !detail.value)

const PLAN_AREA = 86
/** Messages stay in the middle of what is left of the tower. */
const footRight = computed(() => {
  if (isBoardOpen.value) return PLAN_AREA + 664
  if (!detail.value) return PLAN_AREA
  return PLAN_AREA + (detail.value.kind === 'shaft' ? (layout.isCompact ? 712 : 756) : 334)
})
const PLAN_WIDTH = 34
/** The plan keeps its proportions from one place to the other: 6.4 pixels per floor of a tall tower, less on a low screen. */
const planHeight = computed(() => {
  const size = game.building.value?.size
  const levels = size ? size.floors + size.basements : 90
  return Math.round(Math.min(6.4, (layout.height - 330) / 90) * Math.max(levels, 40))
})

const chosenRequest = ref<number>()
function showRequest({ id, x, level }: RequestCard): void {
  chosenRequest.value = id
  if (x !== undefined && level !== undefined) showPlace(x, level)
}
watch(() => game.ui.panel, (panel) => (chosenRequest.value = panel === 'requests' ? readNewRequests() : undefined))
</script>

<template>
  <div class="desktop" :class="{ compact: layout.isCompact }">
    <WholeTowerMarks v-if="view.isWholeTower.value" @show-request="showRequest" />
    <FloorRuler v-else class="floors" />
    <GuideMarks v-if="!view.isWholeTower.value" />
    <SideColumn />
    <TowerPlan v-cover="'right'" class="tower-plan" :width="PLAN_WIDTH" :height="planHeight" />
    <GhostQuote />

    <template v-if="detail">
      <RoomSheet v-if="detail.kind === 'room'" :detail="detail" />
      <ShaftSheet v-else-if="detail.kind === 'shaft'" :detail="detail" />
      <StairsSheet v-else :id="detail.id" :bottom="detail.bottom" />
    </template>
    <RegisterBoard v-if="isBoardOpen" :chosen="chosenRequest" @show-request="showRequest" />
    <GuideCard :is-compact="!isRightFree" class="odette-place" :class="{ aside: !isRightFree }" :style="isRightFree ? undefined : { right: `${footRight}px` }" />

    <div class="foot" :style="{ right: `${footRight}px` }">
      <div v-show="!view.pulledShaft.value" class="notices-place" :class="{ aside: game.ui.panel === 'build' || game.ui.panel === 'views' }">
        <NoticeList v-if="!game.ui.dialog" :notices="game.ui.toasts" />
        <ArrivalNotice @show="toggleRequests" />
        <TouchBuildButtons v-if="view.placement.value" />
        <GameStrip />
        <button v-if="game.ui.speed === 0 && !game.ui.dialog && !game.ui.isBack" class="leather pause" data-test="paused" @click="game.togglePause()"><AppIcon name="play" />{{ view.input.value === 'touch' ? 'En pause. Reprendre' : 'En pause. Espace pour reprendre' }}</button>
      </div>
      <BuildTray v-if="game.ui.panel === 'build'" />
      <ViewBar v-else-if="game.ui.panel === 'views'" />
    </div>

    <ReportDialog v-if="game.ui.dialog === 'report'" />
    <MenuDialog v-else-if="game.ui.dialog === 'menu'" />
    <PolicyDialog v-else-if="game.ui.dialog === 'policy'" />
    <OpeningDialog v-else-if="game.ui.dialog === 'finished'" />
    <NoticeList v-if="game.ui.dialog" class="dialog-notices" :notices="game.ui.toasts" />
  </div>
</template>

<style scoped>
.desktop { --column: 216px; --ruler: 42px; position: absolute; inset: 0; pointer-events: none; }
.desktop.compact { --column: 200px; --ruler: 38px; }
.desktop > :deep(*) { pointer-events: auto; }
.desktop > .floors { left: var(--column); z-index: 4; pointer-events: none; }
.tower-plan { position: absolute; right: 0; top: 0; z-index: 2; width: 72px; }
.odette-place { position: absolute; right: 86px; top: 12px; z-index: 2; width: 384px; }
/* A sheet takes the right side: two lines are left beside it. */
.odette-place.aside { left: calc(var(--column) + var(--ruler) + 14px); width: auto; max-width: 384px; }
.desktop > .foot { position: absolute; left: calc(var(--column) + var(--ruler) + 14px); bottom: 12px; z-index: 2; display: flex; flex-direction: column; gap: var(--s-m); pointer-events: none; }
.foot > :deep(section) { pointer-events: auto; }
.desktop > .marks, .desktop > .guide-marks { pointer-events: none; }
.notices-place { display: grid; justify-items: center; gap: var(--s-m); }
.notices-place.aside { justify-items: end; }
.notices-place > :deep(*) { pointer-events: auto; }
/* Above the veil. */
.desktop > .dialog-notices { position: absolute; left: var(--column); right: 0; bottom: 20px; z-index: 5; justify-items: center; pointer-events: none; }
.pause { display: inline-flex; align-items: center; gap: var(--s-m); min-height: var(--target); padding: var(--s-s) var(--s-xl) var(--s-s) var(--s-l); font-weight: 600; border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
.pause:hover { filter: brightness(1.15); }
.pause .icon { color: var(--lamp); }
</style>
