<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { RoomType } from '../../data/catalog.ts'
import { familyOf, isSameTool } from '../building.ts'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import type { Tool } from '../../game.ts'
import { celebration, moment } from './celebrations.ts'
import { useGuide } from './guide.ts'
import { ROOM_OF_STEP, tallestLift } from './spots.ts'

/** A golden ring around the button that the step needs next. The buttons are found by their data-test name. */
const { game, view } = useUi()
const { guide, step, note, advisedRoom, starAdvice, heapToClear, floorToReach } = useGuide()

const LOOK_EVERY_MS = 150
const MARGIN = 2
const FASTEST = 6
/** What hides the next button has to be left first. */
const LEAVE = ['close-sheet', 'close-register', 'ghost-cancel']

/** The key of a phone resumes, or opens the choice of the speeds. */
const toRun = (speed: number) => (layout.kind === 'phone' ? ['speed-6', 'speed'] : [`speed-${speed}`])

/** The buttons to press to build, the last one first: the nearest to the goal that is on screen gets the ring. */
function toBuild(tool: Tool, item: string, tab: string): string[] {
  const { tool: held, panel } = game.ui
  const { placement } = view
  if (isSameTool(held, tool)) return placement.value?.canConfirm && !placement.value.isOutOfReach ? ['ghost-confirm'] : []
  return panel === 'build' ? [`build-${item}`, tab] : ['open-build', ...LEAVE]
}
const toClear = (): string[] => (isSameTool(game.ui.tool, { kind: 'demolish' }) ? (view.placement.value?.canConfirm ? ['ghost-confirm'] : []) : game.ui.panel === 'build' ? ['demolish'] : ['open-build', ...LEAVE])
const toBuildRoom = (room: RoomType) => toBuild({ kind: 'room', room }, room, `tab-${familyOf(room)}`)

function isLiftToRaise(): boolean {
  const { size } = game.building.value!
  return floorToReach.value! > tallestLift(game.building.value!)!.top - size.basements
}

/** Names of buttons, the most useful first. */
const targets = computed((): string[] => {
  const { selected, dialog, tool, panel, overlay, speed } = game.ui
  if (!step.value || note.value || dialog || celebration.value?.step || moment.value !== undefined || view.pulledShaft.value) return []
  const isInTower = floorToReach.value !== undefined || ['sheet', 'car', 'price'].includes(step.value)
  if (isInTower && panel === 'build' && layout.kind === 'phone') return LEAVE
  if (floorToReach.value !== undefined) return [isLiftToRaise() ? 'shaft-top' : 'shaft-bottom']
  if (heapToClear.value) return toClear()
  const room = ROOM_OF_STEP[step.value]
  if (step.value === 'tenants' && tool?.kind === 'room' && tool.room === 'apartment') return []
  if (room) return toBuildRoom(room)
  switch (step.value) {
    case 'lift':
      return toBuild({ kind: 'shaft', shaft: 'standard' }, 'standard', 'tab-move')
    case 'time':
      return speed < FASTEST ? toRun(speed === 0 ? 1 : FASTEST) : []
    case 'reviews':
      if (guide.value!.isWaiting) return speed === 0 ? toRun(1) : []
      return panel === 'reviews' ? [] : ['tab-reviews', 'open-reviews', 'open-requests', ...LEAVE]
    case 'car':
      return selected?.kind === 'shaft' ? ['add-car'] : []
    case 'price':
      return selected?.kind === 'room' ? ['price'] : []
    case 'noise':
      return overlay === 'noise' ? [] : ['view-noise', 'open-views', ...LEAVE]
    case 'requests':
      return panel === 'requests' ? [] : ['tab-requests', 'open-requests', ...LEAVE]
    case 'star':
      if (advisedRoom.value) return toBuildRoom(advisedRoom.value)
      return speed === 0 && starAdvice.value !== 'full' ? toRun(1) : []
    case 'policy':
      return guide.value!.isWaiting ? [] : ['open-policy', ...LEAVE]
    default:
      return []
  }
})

const ring = ref<{ left: number; top: number; width: number; height: number }>()

function isVisible(element: Element): boolean {
  const { x, y, width, height } = element.getBoundingClientRect()
  /** Cards go on beyond the edges of their row. */
  const { left, right, top, bottom } = (element.closest('.rail, .scrolls') ?? document.documentElement).getBoundingClientRect()
  const [middleX, middleY] = [x + width / 2, y + height / 2]
  const isOnScreen = width > 0 && middleX > left && middleX < right && middleY > top && middleY < bottom
  return isOnScreen && element.checkVisibility()
}

function isCutByRow(element: Element): boolean {
  const row = element.closest('.rail, .scrolls')?.getBoundingClientRect()
  const { left, right, top, bottom } = element.getBoundingClientRect()
  return row !== undefined && (left < row.left || right > row.right || top < row.top || bottom > row.bottom)
}

/** The end of a lift can pass under the unfolded card: the ring would circle the words of Odette. */
function isUnderCard(element: Element): boolean {
  const card = document.querySelector('[data-test="odette"]')?.getBoundingClientRect()
  const { x, y, width, height } = element.getBoundingClientRect()
  const [middleX, middleY] = [x + width / 2, y + height / 2]
  return card !== undefined && middleX > card.left && middleX < card.right && middleY > card.top && middleY < card.bottom
}

/** Brought in sight only once: the player stays free to scroll, and to open another family. The cards count as one, even drawn again or for another advice. */
const broughtInSight = new Set<Element | 'card'>()
const isCard = (name: string) => name.startsWith('build-')
let ringed: Element | undefined
/** The button in the ring leads back to what the step needs, once the panel it opens has found its own place. Not once a card is taken: it has been found. */
function bringAgain({ target }: MouseEvent): void {
  const name = ringed?.contains(target as Node) && ringed.getAttribute('data-test')
  if (name && !isCard(name) && name !== 'ghost-confirm') setTimeout(() => broughtInSight.clear())
}
/** How far the row of a button was scrolled, the last time it had to be brought in sight. */
let lastPlace: string | undefined
function placeOfRow(element: Element): string {
  const row = element.closest('.rail, .scrolls')
  return `${row?.scrollLeft} ${row?.scrollTop}`
}
/** Panels open, scroll and fold at any moment: their buttons are looked for a few times per second. */
function look(): void {
  let found: Element | undefined
  for (const name of targets.value) {
    const candidates = [...document.querySelectorAll(`[data-test="${name}"]`)]
    const candidate = candidates.find(isVisible) ?? candidates[0]
    if (!candidate) continue
    const memory = isCard(name) ? 'card' : candidate
    const hasBeenSeen = broughtInSight.has(memory)
    // Scrolled away since: what follows leads back to it, once it has been pressed.
    if (hasBeenSeen && !isVisible(candidate)) continue
    if (!hasBeenSeen && isCutByRow(candidate)) {
      // The tab just pressed may still be moving the row: both moves would add up.
      const place = placeOfRow(candidate)
      const isStill = place === lastPlace
      lastPlace = isStill ? undefined : place
      if (!isStill) break
      // At the start of the long row of a phone, for the tab of its own family to light up.
      candidate.scrollIntoView({ block: 'nearest', inline: layout.kind === 'phone' && isCard(name) ? 'start' : 'nearest' })
    }
    broughtInSight.add(memory)
    found = candidate
    break
  }
  if (!found || isUnderCard(found)) {
    ring.value = ringed = undefined
    return
  }
  ringed = found
  const { x, y, width, height } = found.getBoundingClientRect()
  const next = { left: x - MARGIN, top: y - MARGIN, width: width + MARGIN * 2, height: height + MARGIN * 2 }
  if (JSON.stringify(next) !== JSON.stringify(ring.value)) ring.value = next
}
let timer = 0
onMounted(() => {
  timer = window.setInterval(look, LOOK_EVERY_MS)
  window.addEventListener('click', bringAgain, { capture: true })
})
onBeforeUnmount(() => {
  clearInterval(timer)
  window.removeEventListener('click', bringAgain, { capture: true })
})
watch(targets, look, { flush: 'post' })
</script>

<template>
  <i v-if="ring" class="guide-ring" data-test="guide-ring" aria-hidden="true" :style="{ left: `${ring.left}px`, top: `${ring.top}px`, width: `${ring.width}px`, height: `${ring.height}px` }"></i>
</template>

<style scoped>
.guide-ring { position: absolute; z-index: 6; pointer-events: none !important; border: 3px solid var(--lamp-light); border-radius: 9px; box-shadow: 0 0 0 1.5px var(--outline), inset 0 0 0 1.5px var(--outline), 0 0 10px 2px #ffc77a99; }
.guide-ring::after { content: ''; position: absolute; inset: -3px; border: 3px solid var(--lamp-light); border-radius: inherit; animation: spread 1.5s ease-out infinite; }
@keyframes spread { from { scale: 1; opacity: .9; } to { scale: 1.05 1.2; opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .guide-ring::after { display: none; } }
:global(.calm-motion .guide-ring::after) { display: none; }
</style>
