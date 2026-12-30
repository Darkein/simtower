<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ArrivalNotice from '../content/ArrivalNotice.vue'
import GameStrip from '../content/GameStrip.vue'
import NoticeList from '../content/NoticeList.vue'
import { isWideGround } from '../../render/wideGround.ts'
import { settings } from '../../storage/settings.ts'
import { useUi } from '../context.ts'
import GuideCard from '../guide/GuideCard.vue'
import GuideMarks from '../guide/GuideMarks.vue'
import { passFocus } from '../keyboardFocus.ts'
import { TOP_BAR, layout } from '../layout.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import { useRequests, type RequestCard } from '../requests.ts'
import { useShortcuts } from '../shortcuts.ts'
import { useWholeTower } from '../wholeTower.ts'
import { widePlanSize } from '../planSize.ts'
import TowerPlan from '../TowerPlan.vue'
import WholeTowerMarks from '../WholeTowerMarks.vue'
import BuildTray from './BuildTray.vue'
import FindSheet from './FindSheet.vue'
import GhostQuote from './GhostQuote.vue'
import MenuDialog from './MenuDialog.vue'
import OpeningDialog from './OpeningDialog.vue'
import PolicyDialog from './PolicyDialog.vue'
import RegisterBoard from './RegisterBoard.vue'
import ReportDialog from './ReportDialog.vue'
import RoomSheet from './RoomSheet.vue'
import ShaftSheet from './ShaftSheet.vue'
import StairsSheet from './StairsSheet.vue'
import TopBar from './TopBar.vue'
import TouchBuildButtons from './TouchBuildButtons.vue'
import ViewBar from './ViewBar.vue'
import { isRegisterOpen } from './register.ts'

useShortcuts()
const { game, view, vCover } = useUi()
const { showPlace, openRequest, closeRequests } = useWholeTower()
const { reviews } = useRequests()
const { canChoosePolicy, canTakeLoan } = useOffers()
const isBoardOpen = computed(() => isRegisterOpen(game.ui.panel))
/** The board takes the place of the sheet. */
const detail = computed(() => (isBoardOpen.value || !game.ui.selected ? undefined : game.status.value?.detail))
/** The goals and the offers hang from the middle of the bar, where the full card of Odette may reach. */
const OFFERS_BESIDE_ODETTE_FROM_PX = 1200
/** Under a wide plan, on a lower screen, the tray would hide the buttons of her full card. */
const CARD_OVER_TRAY_FROM_PX = 680
const isTrayInHerWay = computed(() => planBand.value > 0 && game.ui.panel === 'build' && layout.height < CARD_OVER_TRAY_FROM_PX)
const hasRoomForOdette = computed(() => !isBoardOpen.value && !detail.value && game.ui.panel !== 'goals' && !isTrayInHerWay.value && (layout.width >= OFFERS_BESIDE_ODETTE_FROM_PX || !(canChoosePolicy.value || canTakeLoan.value)))

const EDGE = 12
/** `wideShare`: of the screen, what the offers that hang from the bar leave to a wide plan. */
const PLAN = { width: 50, miniatureWidth: 16, wideShare: 0.21 }
/** « Construire » never leaves the corner: what opens at the right ends above it. */
const BUILD = { width: 182, height: 52 }
/** The plan of a wide ground hangs under the bar, over the sky, instead of standing at the right. */
const isWide = computed(() => game.building.value !== undefined && isWideGround(game.building.value.size))
const planArea = computed(() => (settings.isPlanOpen && !isWide.value ? PLAN.width + EDGE : EDGE))
/** The miniature fills the height, but for the four buttons and the margins. */
const planSize = computed(() => (isWide.value ? widePlanSize(game.building.value!.size, layout.width * PLAN.wideShare, false) : { width: PLAN.miniatureWidth, height: layout.height - TOP_BAR - 4 * layout.buttonHeight - 20 }))
const planBand = computed(() => (settings.isPlanOpen && isWide.value ? Math.max(planSize.value.height + 16, 2 * layout.buttonHeight) : 0))

/** The reviews take a second column only when the first one would be cut. */
const REVIEW_HEIGHT = 84
const isBoardWide = computed(() => game.ui.panel === 'reviews' && reviews.value.length * REVIEW_HEIGHT > layout.height - TOP_BAR - planBand.value - BUILD.height - 92)
const boardWidth = computed(() => (isBoardWide.value ? 652 : 332))
const SHEET_WIDTH = { room: 312, stairs: 312, find: 312, shaft: 680 }
const panelWidth = computed(() => (isBoardOpen.value ? boardWidth.value : detail.value && SHEET_WIDTH[detail.value.kind]))
/** Messages stay in the middle of what is left of the tower. */
const besidePanel = computed(() => planArea.value + (panelWidth.value ? panelWidth.value + EDGE : 0))
const footRight = computed(() => (panelWidth.value || game.ui.panel === 'build' ? besidePanel.value : planArea.value + BUILD.width + EDGE))

/** The buttons of the folded plan hang on the edge of the screen, or on the panel that takes it. */
const foldedRight = computed(() => (panelWidth.value ? besidePanel.value - 1 : 0))
const floatRight = computed(() => besidePanel.value + (settings.isPlanOpen ? 0 : layout.buttonHeight))

function openBuild(event: MouseEvent): void {
  if (isBoardOpen.value) closeRequests()
  game.openPanel('build')
  passFocus(event, '.tray [aria-selected="true"]')
}
function foldPlan(event: MouseEvent, isOpen: boolean): void {
  settings.isPlanOpen = isOpen
  passFocus(event, '[data-test="toggle-plan"]')
}

/** After that, the lit button of the bar is enough. */
const PAUSE_MESSAGE_MS = 6000
const isPaused = computed(() => game.ui.speed === 0 && !game.ui.dialog && !game.ui.isBack)
const hasPauseMessage = ref(false)
watch(isPaused, (paused, _, onCleanup) => {
  hasPauseMessage.value = paused
  const timer = setTimeout(() => (hasPauseMessage.value = false), PAUSE_MESSAGE_MS)
  onCleanup(() => clearTimeout(timer))
}, { immediate: true })

function showRequest({ id, x, level, subject }: RequestCard): void {
  game.ui.askedRequest = id
  if (x !== undefined && level !== undefined) showPlace(x, level)
  if (subject) view.pointAt(subject)
}
onMounted(() => (view.hasFloorNumbers = true))
onBeforeUnmount(() => (view.hasFloorNumbers = false))
</script>

<template>
  <div class="desktop" :class="{ compact: layout.isCompact }" :style="{ '--top-bar': `${TOP_BAR}px`, '--plan-band': `${planBand}px`, '--plan-area': `${planArea}px`, '--panel': `${panelWidth ?? 0}px`, '--float-right': `${floatRight}px`, '--target': `${layout.buttonHeight}px`, '--build-width': `${BUILD.width}px`, '--build-height': `${BUILD.height}px` }">
    <WholeTowerMarks v-if="view.isWholeTower.value" @show-request="showRequest" />
    <GuideMarks v-else />
    <TopBar />
    <TowerPlan v-if="settings.isPlanOpen" v-cover="isWide ? 'top' : 'right'" class="tower-plan" :class="{ 'under-bar': isWide }" :is-wide="isWide" :width="planSize.width" :height="planSize.height" @fold="foldPlan($event, false)" />
    <TowerPlan v-else is-folded class="flat folded-plan" :width="0" :height="0" :style="{ right: `${foldedRight}px` }" @fold="foldPlan($event, true)" />
    <GhostQuote />

    <template v-if="detail">
      <RoomSheet v-if="detail.kind === 'room'" :detail="detail" />
      <ShaftSheet v-else-if="detail.kind === 'shaft'" :detail="detail" />
      <FindSheet v-else-if="detail.kind === 'find'" :detail="detail" />
      <StairsSheet v-else :id="detail.id" :bottom="detail.bottom" />
    </template>
    <RegisterBoard v-if="isBoardOpen" :is-wide="isBoardWide" @show-request="showRequest" />
    <GuideCard :is-compact="!hasRoomForOdette" class="odette-place" :class="{ aside: !hasRoomForOdette }" />

    <div class="foot" :style="{ right: `${footRight}px` }">
      <div v-show="!view.pulledShaft.value" class="notices-place" :class="{ aside: game.ui.panel === 'build' || game.ui.panel === 'views' }">
        <NoticeList v-if="!game.ui.dialog" :notices="game.ui.toasts" />
        <ArrivalNotice @show="openRequest" />
        <TouchBuildButtons v-if="view.placement.value" />
        <GameStrip />
        <button v-if="isPaused && hasPauseMessage" class="leather pause" data-test="paused" @click="game.togglePause()"><AppIcon name="play" />{{ view.input.value === 'touch' ? 'En pause. Reprendre' : 'En pause. Espace pour reprendre' }}</button>
      </div>
      <BuildTray v-if="game.ui.panel === 'build'" />
      <ViewBar v-else-if="game.ui.panel === 'views'" />
    </div>

    <button v-if="game.ui.panel !== 'build'" class="button major build" data-test="open-build" @click="openBuild"><AppIcon name="plus" />Construire</button>

    <ReportDialog v-if="game.ui.dialog === 'report'" />
    <MenuDialog v-else-if="game.ui.dialog === 'menu'" />
    <PolicyDialog v-else-if="game.ui.dialog === 'policy'" />
    <OpeningDialog v-else-if="game.ui.dialog === 'finished'" />
    <NoticeList v-if="game.ui.dialog" class="dialog-notices" :notices="game.ui.toasts" />
  </div>
</template>

<style scoped>
.desktop { --below-bar: calc(var(--top-bar) + var(--plan-band) + var(--edge)); --panel-height: calc(100% - var(--below-bar) - var(--build-height) - 2 * var(--edge)); position: absolute; inset: 0; pointer-events: none; }
/* A mouse needs less room than a finger. */
@media (pointer: fine) { .desktop { --h-tall: 44px; } }
.compact { --h-line: 26px; }
.desktop > :deep(*) { pointer-events: auto; }
.tower-plan { position: absolute; right: 0; top: var(--top-bar); bottom: 0; z-index: 2; width: v-bind('`${PLAN.width}px`'); }
.tower-plan.under-bar { bottom: auto; width: auto; height: var(--plan-band); border-radius: 0 0 0 var(--radius-l); }
.folded-plan { position: absolute; top: var(--below-bar); z-index: 2; width: var(--target); border-radius: var(--radius-l) 0 0 var(--radius-l); }
.odette-place { position: absolute; right: var(--float-right); top: var(--below-bar); z-index: 2; width: 372px; }
/* Something else takes the place: two lines are left at the other side. */
.odette-place.aside { left: var(--edge); width: auto; max-width: 372px; }
.desktop > .foot { position: absolute; left: var(--edge); bottom: var(--edge); z-index: 2; display: flex; flex-direction: column; gap: var(--s-m); pointer-events: none; }
.foot > :deep(section) { pointer-events: auto; }
.desktop > .marks, .desktop > .guide-marks { pointer-events: none; }
/* The main action floats where its tray opens: the mouse is already there. */
.build { position: absolute; right: var(--plan-area); bottom: var(--edge); z-index: 2; width: var(--build-width); height: var(--build-height); padding: 0; }
.notices-place { display: grid; justify-items: center; gap: var(--s-m); }
.notices-place.aside { justify-items: end; }
.notices-place > :deep(*) { pointer-events: auto; }
/* Above the veil. */
.desktop > .dialog-notices { position: absolute; left: 0; right: 0; bottom: 20px; z-index: 5; justify-items: center; pointer-events: none; }
.pause { display: inline-flex; align-items: center; gap: var(--s-m); min-height: var(--target); padding: var(--s-s) var(--s-xl) var(--s-s) var(--s-l); font-weight: 600; border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
.pause:hover { filter: brightness(1.15); }
.pause .icon { color: var(--lamp); }
</style>
