<script setup lang="ts">
import { computed, watch } from 'vue'
import { FIRST_STEP_REMINDERS } from '../../data/texts.ts'
import NoticeList from '../content/NoticeList.vue'
import OdetteCard from '../content/OdetteCard.vue'
import { useStatus, useUi } from '../context.ts'
import FirstLiftHint from '../FirstLiftHint.vue'
import FloorRuler from '../FloorRuler.vue'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import { useOffers } from '../offers.ts'
import { figureOf, useRequests } from '../requests.ts'
import { useShortcuts } from '../shortcuts.ts'
import TowerPlan from '../TowerPlan.vue'
import WholeTowerMarks from '../WholeTowerMarks.vue'
import BottomBar from './BottomBar.vue'
import BuildDrawer from './BuildDrawer.vue'
import DecisionStrip from './DecisionStrip.vue'
import GhostHandles from './GhostHandles.vue'
import GoalsSheet from './GoalsSheet.vue'
import KeyStrip from './KeyStrip.vue'
import MenuSheet from './MenuSheet.vue'
import PhoneHeader from './PhoneHeader.vue'
import PhoneOpening from './PhoneOpening.vue'
import PolicySheet from './PolicySheet.vue'
import ReportSheet from './ReportSheet.vue'
import RequestSheet from './RequestSheet.vue'
import RoomSheet from './RoomSheet.vue'
import ShaftSheet from './ShaftSheet.vue'
import StairsSheet from './StairsSheet.vue'
import ViewPicker from './ViewPicker.vue'
import WholeTowerPanel from './WholeTowerPanel.vue'

useShortcuts()
const { game, view, vCover } = useUi()
const status = useStatus()
const { odette } = useRequests()
const { canChoosePolicy, canTakeLoan } = useOffers()
const NARROW = 375
const PLAN = { width: 28, pixelsPerFloor: 2 }

const panel = computed(() => game.ui.panel)
const dialog = computed(() => game.ui.dialog)
const detail = computed(() => (panel.value || !game.ui.selected ? undefined : status.value.detail))
const isAtRest = computed(() => !dialog.value && !detail.value && (!panel.value || panel.value === 'views'))
const isWhole = computed(() => view.isWholeTower.value && isAtRest.value)
const planHeight = computed(() => {
  const { floors, basements } = game.building.value!.size
  return (floors + basements) * PLAN.pixelsPerFloor
})
const reminder = computed(() => {
  const request = status.value.requests.find((other) => figureOf(other) === 'odette')
  return panel.value === 'build' && request ? FIRST_STEP_REMINDERS[request.template] : undefined
})
/** Without its legend, a view would look like a dark tower. */
watch(panel, (_, before) => before === 'views' && game.setOverlay('none'))
const canUndo = computed(() => status.value.canUndo && game.ui.speed === 0)
</script>

<template>
  <div class="phone-layout" :class="{ landscape: layout.isLandscape, narrow: layout.width < NARROW, weathered: status.storm || status.season }">
    <WholeTowerMarks v-if="isWhole" />
    <FloorRuler v-else class="floors" />
    <FirstLiftHint v-if="isAtRest" />
    <PhoneHeader />
    <KeyStrip v-if="!isWhole" :is-beside-sheet="!isAtRest" />

    <template v-if="isAtRest">
      <WholeTowerPanel v-if="isWhole" />
      <TowerPlan v-else-if="!odette && !layout.isLandscape && panel !== 'views'" class="tower-plan" :width="PLAN.width" :height="planHeight" is-bare />
      <ViewPicker v-if="panel === 'views'" />
      <template v-else>
        <DecisionStrip />
        <div class="low" :class="{ raised: canChoosePolicy || canTakeLoan }">
          <NoticeList :notices="game.ui.toasts" />
          <div v-if="canUndo && !isWhole" class="resume-row" :class="{ 'beside-plan': !odette && !layout.isLandscape }">
            <button class="button leather" data-test="undo" @click="game.command({ type: 'undo' })"><AppIcon name="undo" />Défaire</button>
            <button class="button leather" data-test="paused" @click="game.togglePause()"><AppIcon name="pause" />En pause. Reprendre</button>
          </div>
          <div v-if="!isWhole" v-cover="'bottom'" class="odette-place"><OdetteCard /></div>
        </div>
      </template>
      <BottomBar :data-side="layout.isLandscape ? 'right' : 'bottom'" />
    </template>
    <template v-else>
      <MenuSheet v-if="dialog === 'menu'" />
      <ReportSheet v-else-if="dialog === 'report'" />
      <PolicySheet v-else-if="dialog === 'policy'" />
      <template v-else-if="panel === 'build'"><GhostHandles /><BuildDrawer /></template>
      <RequestSheet v-else-if="panel === 'requests' || panel === 'reviews'" />
      <GoalsSheet v-else-if="panel === 'goals'" />
      <template v-else-if="detail">
        <RoomSheet v-if="detail.kind === 'room'" :detail="detail" />
        <ShaftSheet v-else-if="detail.kind === 'shaft'" :detail="detail" />
        <StairsSheet v-else :id="detail.id" :bottom="detail.bottom" />
      </template>
      <div class="high" :class="{ calm: view.problems.value.length === 0 }"><p v-if="reminder" v-cover="'top'" class="leather reminder" role="status">{{ reminder }}</p><NoticeList :notices="game.ui.toasts" /></div>
    </template>
    <PhoneOpening v-if="dialog === 'finished'" />
  </div>
</template>

<style scoped>
.phone-layout { --head: calc(52px + var(--safe-top)); --foot: calc(60px + var(--safe-bottom)); --ruler: 30px; --bar: calc(80px + var(--safe-right)); position: absolute; inset: 0; pointer-events: none; }
.phone-layout.weathered:not(.landscape) { --head: calc(70px + var(--safe-top)); }
.phone-layout.landscape { --head: 50px; --foot: 0px; --ruler: 73px; }
.phone-layout > :deep(*) { pointer-events: auto; }
.phone-layout > :is(.first-lift, .floors, .marks, .low, .high) { pointer-events: none; }
.phone-layout > .strip:not(.leather), .phone-layout > .handles { pointer-events: none; }
.tower-plan { position: absolute; right: 0; bottom: calc(62px + var(--safe-bottom)); z-index: 1; width: 48px; }
.low { position: absolute; left: 12px; right: 12px; bottom: calc(76px + var(--safe-bottom)); z-index: 2; display: grid; justify-items: center; gap: 12px; }
/* Above what waits for a decision. */
.low.raised { bottom: calc(118px + var(--safe-bottom)); }
.low > :deep(.notices) { margin-bottom: 40px; }
.low > .resume-row, .odette-place { pointer-events: auto; }
.odette-place { width: 100%; max-width: 420px; }
.resume-row { display: flex; gap: 10px; width: 100%; max-width: 420px; }
.beside-plan { justify-self: start; width: calc(100% - 48px); }
.resume-row .button { padding: 0 14px; gap: 8px; box-shadow: 0 0 0 1px #d9b26f99, var(--shadow-panel); }
.narrow .resume-row .button { padding: 0 8px; gap: 5px; }
.resume-row .button:last-child { flex: 1; }
.resume-row .icon { color: var(--lamp); }
.high { position: absolute; left: 12px; right: 12px; top: calc(var(--head) + 54px); z-index: 4; display: grid; justify-items: center; gap: 8px; }
.high.calm { top: calc(var(--head) + 8px); }
.reminder { padding: 8px 14px; font-weight: 600; border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
.landscape .low { justify-items: end; right: calc(var(--bar) + 12px); left: calc(var(--ruler) + 12px); bottom: 12px; }
.landscape .low.raised { bottom: 58px; }
.landscape .high { right: calc(var(--bar) + 412px); left: var(--ruler); }
</style>
