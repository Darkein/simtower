<script setup lang="ts">
import { computed, watch } from 'vue'
import ArrivalNotice from '../content/ArrivalNotice.vue'
import GameStrip from '../content/GameStrip.vue'
import NoticeList from '../content/NoticeList.vue'
import { useStatus, useUi } from '../context.ts'
import FloorRuler from '../FloorRuler.vue'
import { useGuide } from '../guide/guide.ts'
import GuideCard from '../guide/GuideCard.vue'
import { moment } from '../guide/celebrations.ts'
import GuideMarks from '../guide/GuideMarks.vue'
import { LANDSCAPE, layout } from '../layout.ts'
import { useOffers } from '../offers.ts'
import FineText from '../parts/FineText.vue'
import { useShortcuts } from '../shortcuts.ts'
import WholeTowerMarks from '../WholeTowerMarks.vue'
import BottomBar from './BottomBar.vue'
import BuildDrawer from './BuildDrawer.vue'
import DecisionStrip from './DecisionStrip.vue'
import FindSheet from './FindSheet.vue'
import GhostHandles from './GhostHandles.vue'
import GoalsSheet from './GoalsSheet.vue'
import KeyStrip from './KeyStrip.vue'
import MenuSheet from './MenuSheet.vue'
import PhoneHeader from './PhoneHeader.vue'
import PhoneOpening from './PhoneOpening.vue'
import PlanButton from './PlanButton.vue'
import PolicySheet from './PolicySheet.vue'
import ReportSheet from './ReportSheet.vue'
import RequestSheet from './RequestSheet.vue'
import RoomSheet from './RoomSheet.vue'
import ShaftSheet from './ShaftSheet.vue'
import StairsSheet from './StairsSheet.vue'
import UndoButton from './UndoButton.vue'
import ViewPicker from './ViewPicker.vue'
import WholeTowerPanel from './WholeTowerPanel.vue'

useShortcuts()
const { game, view, vCover } = useUi()
const status = useStatus()
const { canChoosePolicy, canTakeLoan } = useOffers()
const { reminder } = useGuide()
const NARROW = 375

const panel = computed(() => game.ui.panel)
const dialog = computed(() => game.ui.dialog)
const detail = computed(() => (panel.value || !game.ui.selected ? undefined : status.value.detail))
const isAtRest = computed(() => !dialog.value && !detail.value && (!panel.value || panel.value === 'views'))
const isWhole = computed(() => view.isWholeTower.value && isAtRest.value)
/** The card of Odette is hidden: one line says what she asks. */
const isCardHidden = computed(() => !dialog.value && (!isAtRest.value || panel.value === 'views'))
/** Without its legend, a view would look like a dark tower. */
watch(panel, (_, before) => before === 'views' && game.setOverlay('none'))
</script>

<template>
  <div class="phone-layout" :class="{ landscape: layout.isLandscape, narrow: layout.width < NARROW }">
    <WholeTowerMarks v-if="isWhole" />
    <FloorRuler v-else class="floors" />
    <GuideMarks v-if="!isWhole" />
    <PhoneHeader />
    <KeyStrip v-if="!isWhole" />

    <template v-if="isAtRest">
      <WholeTowerPanel v-if="isWhole" />
      <ViewPicker v-if="panel === 'views'" />
      <template v-else>
        <DecisionStrip v-if="moment === undefined" />
        <div v-show="moment === undefined" class="low" :class="{ raised: canChoosePolicy || canTakeLoan, whole: isWhole }">
          <NoticeList class="wide" :notices="game.ui.toasts" />
          <ArrivalNotice class="wide arrival-place" @show="(id) => game.openRequest(id)" />
          <template v-if="!isWhole"><UndoButton class="undo" /><PlanButton class="plan" /></template>
          <GameStrip class="wide" />
          <div v-if="!isWhole" v-cover="'bottom'" class="wide guide-place"><GuideCard is-compact /></div>
        </div>
      </template>
      <BottomBar :data-side="layout.isLandscape ? 'right' : 'bottom'" />
    </template>
    <template v-else>
      <MenuSheet v-if="dialog === 'menu'" />
      <ReportSheet v-else-if="dialog === 'report'" />
      <PolicySheet v-else-if="dialog === 'policy'" />
      <template v-else-if="panel === 'build'"><GhostHandles /><BuildDrawer /></template>
      <RequestSheet v-else-if="panel === 'requests' || panel === 'reviews' || panel === 'staff'" />
      <GoalsSheet v-else-if="panel === 'goals'" />
      <template v-else-if="detail">
        <RoomSheet v-if="detail.kind === 'room'" :detail="detail" />
        <ShaftSheet v-else-if="detail.kind === 'shaft'" :detail="detail" />
        <FindSheet v-else-if="detail.kind === 'find'" :detail="detail" />
        <StairsSheet v-else :id="detail.id" :bottom="detail.bottom" />
      </template>
    </template>
    <div v-if="!isAtRest || panel === 'views'" class="high" :class="{ calm: view.problems.value.length === 0 }">
      <p v-if="reminder && isCardHidden" v-cover="'top'" class="leather reminder" role="status" data-test="reminder"><FineText :text="reminder.text" /><b v-if="reminder.progress">{{ reminder.progress }}</b></p>
      <ArrivalNotice class="arrival-place" @show="(id) => game.openRequest(id)" />
      <NoticeList :notices="game.ui.toasts" />
    </div>
    <PhoneOpening v-if="dialog === 'finished'" />
  </div>
</template>

<style scoped>
.phone-layout { --head: calc(40px + var(--safe-top)); --foot: calc(50px + var(--safe-bottom)); --ruler: calc(28px + var(--safe-left)); --bar: calc(v-bind('`${LANDSCAPE.bar}px`') + var(--safe-right)); --side-sheet: v-bind('`${LANDSCAPE.sheet}px`'); position: absolute; inset: 0; pointer-events: none; }
.phone-layout.landscape { --foot: 0px; }
.phone-layout > :deep(*) { pointer-events: auto; }
.phone-layout > :is(.floors, .marks, .low, .high) { pointer-events: none; }
.phone-layout > .strip:not(.leather), .phone-layout > .handles { pointer-events: none; }
/* From top to bottom: what has just happened, « Défaire » and the plan, what waits for an answer, Odette. */
.low { position: absolute; left: var(--edge); right: 0; bottom: var(--foot); z-index: 2; display: grid; grid-template-columns: 1fr auto; justify-items: center; align-items: end; }
.low > :is(.undo, .plan, .game-strip), .arrival-place, .guide-place { pointer-events: auto; }
.arrival-place { width: 100%; max-width: 460px; }
.low > .arrival-place { width: calc(100% - var(--edge)); }
/* Unfolded, Odette speaks of a place just above her card: the notice goes to the top of the screen. */
.low:has(.guide-card.full) > .arrival-place { position: fixed; top: calc(var(--head) + 46px); }
.low > .wide { grid-column: 1 / -1; margin: 0 var(--edge) var(--s-s) 0; }
.low > .wide:empty { margin: 0; }
.low > .guide-place { width: calc(100% - var(--edge)); max-width: 460px; }
.low > .plan { grid-column: 2; margin-bottom: var(--s-s); }
.low > .plan:has(~ .guide-place:empty):not(:has(~ .game-strip)) { margin-bottom: 0; }
.undo { justify-self: start; margin: 0 0 var(--s-s) var(--ruler); }
/* Above what waits for a decision, or beside the way back. */
.low:is(.raised, .whole) { bottom: calc(var(--foot) + 46px); }
.high { position: absolute; left: var(--edge); right: var(--edge); top: calc(var(--head) + 46px); z-index: 4; display: grid; justify-items: center; gap: var(--s-s); }
.high.calm { top: calc(var(--head) + 8px); }
.reminder { display: flex; align-items: center; justify-content: center; gap: var(--s-s); padding: var(--s-s) var(--s-l); line-height: var(--lh-label); font-weight: 600; text-align: center; text-wrap: balance; border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
.reminder b { white-space: nowrap; color: var(--lamp); }
/* There is room beside the plan. */
.landscape .low { right: var(--bar); left: calc(var(--ruler) + 8px); justify-items: start; }
.landscape .low > .wide { grid-column: 1; }
.landscape .low > .plan { grid-area: 1 / 2 / 6; margin-bottom: 0; }
.landscape .undo { margin-left: 0; }
/* The list of the speeds would hide the top of it only. */
@media (max-height: 320px) { .landscape:has(.choice) .plan { visibility: hidden; } }
/* Unfolded, the card of Odette takes the whole height: wider, it is lower. */
.landscape .low:has(.guide-card.full) > .undo { display: none; }
.landscape .low > .guide-place:has(.full) { max-width: 600px; }
.landscape .high { right: calc(var(--bar) + var(--side-sheet) + 12px); left: var(--ruler); }
</style>
