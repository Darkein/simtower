<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useUi } from '../context.ts'
import { isCardOverTower, readCard, useGuide, useGuideMark, type GuideMark } from './guide.ts'

/** Shows in the tower where the step of Odette happens. */
const { game, view, lookAt, freeWidth, freeHeight } = useUi()
const { card, step, floorToReach, isToolAsked } = useGuide()
const place = useGuideMark()
/** « Ici, par exemple » says nothing to somebody who has not read what to build. */
const mark = computed((): GuideMark | undefined => (isToolAsked.value || readCard.value === card.value?.key ? place.value : undefined))

const area = ref({ x: 0, y: 0, width: 0, height: 0 })

function update(): void {
  if (!mark.value || !game.building.value) return
  const { x, width, bottomFloor, topFloor } = mark.value
  const { basements } = game.building.value.size
  const [start, next] = [view.screenOf(x, bottomFloor + basements), view.screenOf(x + 1, bottomFloor + basements + 1)]
  const [cell, floor] = [next.x - start.x, start.y - next.y]
  const floors = topFloor - bottomFloor + 1
  area.value = { x: start.x - cell / 2, y: start.y + floor / 2 - floors * floor, width: width * cell, height: floors * floor }
}

/** What floats over the tower without closing one of its sides. */
const FLOATING = ['odette', 'aims', 'offers', 'tower-plan', 'open-plan', 'open-build', 'undo', 'paused', 'strip-back', 'strip-update', 'strip-news', 'strip-links', 'shaft-top', 'shaft-bottom'].map((name) => `[data-test="${name}"]`).join()
const LOOK_EVERY_MS = 150
const LABEL_GAP = { beside: 14, above: 10, edge: 8 }
const labelElement = useTemplateRef('label')
const labelSize = ref({ width: 0, height: 0 })
const free = ref({ left: 0, right: 0, top: 0, bottom: 0 })
const floating = ref<DOMRect[]>([])

/** Panels open and unfold at any moment, without moving the view. */
function look(): void {
  if (!labelElement.value) return
  labelSize.value = { width: labelElement.value.offsetWidth, height: labelElement.value.offsetHeight }
  free.value = { ...freeWidth(), ...freeHeight() }
  floating.value = [...document.querySelectorAll(FLOATING)].map((element) => element.getBoundingClientRect())
}
/** Most of them open with a click: the label must not wait. */
const lookSoon = () => requestAnimationFrame(look)

function isClear({ left, top }: { left: number; top: number }): boolean {
  const { edge } = LABEL_GAP
  const [right, bottom] = [left + labelSize.value.width, top + labelSize.value.height]
  const isInside = left >= free.value.left + edge && right <= free.value.right - edge && top >= free.value.top + edge && bottom <= free.value.bottom - edge
  return isInside && floating.value.every((box) => right + edge <= box.left || left >= box.right + edge || bottom + edge <= box.top || top >= box.bottom + edge)
}

/** Beside what is seen of the place, else around it. Without any clear room, the dashed frame is enough. */
const labelPlace = computed(() => {
  const { x, y, width, height } = area.value
  const seenTop = Math.max(y, free.value.top)
  const seenBottom = Math.min(y + height, free.value.bottom)
  if (seenTop >= seenBottom || view.pulledShaft.value) return undefined
  const middle = { left: x + (width - labelSize.value.width) / 2, top: (seenTop + seenBottom - labelSize.value.height) / 2 }
  return [
    { left: x + width + LABEL_GAP.beside, top: middle.top },
    { left: middle.left, top: y - labelSize.value.height - LABEL_GAP.above },
    { left: x - labelSize.value.width - LABEL_GAP.beside, top: middle.top },
    { left: middle.left, top: y + height + LABEL_GAP.above },
  ].find(isClear)
})

/** Room taken by the header, the bar and Odette herself. */
const EDGE = { top: 50, bottom: 130, side: 30 }
const isBusy = computed(() => Boolean(game.ui.tool || game.ui.selected || game.ui.dialog || game.ui.panel || isCardOverTower.value))
let broughtAim: string | undefined

/** Brings the place on screen once for each aim, as soon as the player is no longer busy. */
function bringInSight(): void {
  const aim = `${step.value}/${floorToReach.value}`
  if (!mark.value || isBusy.value || broughtAim === aim) return
  broughtAim = aim
  update()
  const { x, y, width, height } = area.value
  const isSeen = x > EDGE.side && x + width < window.innerWidth - EDGE.side && y > EDGE.top && y + height < window.innerHeight - EDGE.bottom
  const { bottomFloor, topFloor, x: cell, width: cells } = mark.value
  const { basements } = game.building.value!.size
  if (!isSeen) lookAt(() => view.centerOn(cell + cells / 2, basements + (bottomFloor + topFloor) / 2))
}

let stop = () => {}
let timer = 0
onMounted(() => {
  update()
  look()
  timer = window.setInterval(look, LOOK_EVERY_MS)
  window.addEventListener('click', lookSoon)
  bringInSight()
  stop = view.onMove(update)
})
onBeforeUnmount(() => {
  stop()
  clearInterval(timer)
  window.removeEventListener('click', lookSoon)
})
watch(mark, update)
watch(mark, look, { flush: 'post' })
watch([step, isBusy, mark], bringInSight, { flush: 'post' })

/** On a touch screen, what Odette asks for waits where she would put it. */
const AFTER_NEXT_GHOST_MS = 60
watch([() => game.ui.tool, () => mark.value && `${mark.value.x}/${mark.value.bottomFloor}`], () => {
  if (view.input.value !== 'touch' || !isToolAsked.value) return
  // The controls propose a place of their own first.
  setTimeout(() => {
    if (!mark.value || mark.value.isRubble || !isToolAsked.value || step.value === 'lift') return
    view.placeGhost(mark.value.x + Math.floor(mark.value.width / 2), mark.value.bottomFloor)
  }, AFTER_NEXT_GHOST_MS)
}, { flush: 'post' })
</script>

<template>
  <div v-if="mark && !game.ui.dialog" class="guide-marks" aria-hidden="true" data-test="guide-mark">
    <i :style="{ left: `${area.x}px`, top: `${area.y}px`, width: `${area.width}px`, height: `${area.height}px` }"></i>
    <span v-if="mark.label && !game.ui.tool" ref="label" class="paper" :style="labelPlace ? { left: `${labelPlace.left}px`, top: `${labelPlace.top}px` } : { visibility: 'hidden' }">{{ mark.label }}</span>
  </div>
</template>

<style scoped>
.guide-marks { position: absolute; inset: 0; overflow: hidden; pointer-events: none !important; }
i { position: absolute; border: 3px dashed var(--lamp-light); border-radius: 3px; background: #ffc77a1f; box-shadow: 0 0 0 1px var(--outline), inset 0 0 0 1px var(--outline); animation: breathe 1.8s ease-in-out infinite alternate; }
@keyframes breathe { from { background-color: #ffc77a14; } to { background-color: #ffc77a4d; } }
span { position: absolute; padding: var(--s-xs) var(--s-s); font-weight: 600; font-size: var(--t-text); white-space: nowrap; box-shadow: 0 0 0 1px var(--outline), var(--shadow-raised); }
</style>
