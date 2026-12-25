<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useUi } from '../context.ts'
import { useGuide, useGuideMark } from './guide.ts'

/** Shows in the tower where the step of Odette happens. */
const { game, view, lookAt, freeWidth } = useUi()
const { step, floorToReach, isToolAsked } = useGuide()
const mark = useGuideMark()

const LABEL_WIDTH = 200
const area = ref({ x: 0, y: 0, width: 0, height: 0 })
const isLabelAbove = ref(false)

function update(): void {
  if (!mark.value || !game.building.value) return
  const { x, width, bottomFloor, topFloor } = mark.value
  const { basements } = game.building.value.size
  const [start, next] = [view.screenOf(x, bottomFloor + basements), view.screenOf(x + 1, bottomFloor + basements + 1)]
  const [cell, floor] = [next.x - start.x, start.y - next.y]
  const floors = topFloor - bottomFloor + 1
  area.value = { x: start.x - cell / 2, y: start.y + floor / 2 - floors * floor, width: width * cell, height: floors * floor }
  isLabelAbove.value = area.value.x + area.value.width + LABEL_WIDTH > freeWidth().right
}

/** Room taken by the header, the bar and Odette herself. */
const EDGE = { top: 50, bottom: 130, side: 30 }
const isBusy = computed(() => Boolean(game.ui.tool || game.ui.selected || game.ui.dialog || game.ui.panel))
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
onMounted(() => {
  update()
  bringInSight()
  stop = view.onMove(update)
})
onBeforeUnmount(() => stop())
watch(mark, update)
watch([step, isBusy, mark], bringInSight, { flush: 'post' })

/** On a touch screen, what Odette asks for waits where she would put it. */
const AFTER_NEXT_GHOST_MS = 60
watch([() => game.ui.tool, () => mark.value && `${mark.value.x}/${mark.value.bottomFloor}`], () => {
  if (view.input.value !== 'touch' || !isToolAsked.value) return
  // The controls propose a place of their own first.
  setTimeout(() => {
    if (!mark.value || !isToolAsked.value || step.value === 'lift') return
    view.placeGhost(mark.value.x + Math.floor(mark.value.width / 2), mark.value.bottomFloor)
  }, AFTER_NEXT_GHOST_MS)
}, { flush: 'post' })
</script>

<template>
  <div v-if="mark && !game.ui.dialog" class="guide-marks" aria-hidden="true" data-test="guide-mark">
    <i :style="{ left: `${area.x}px`, top: `${area.y}px`, width: `${area.width}px`, height: `${area.height}px` }"></i>
    <span v-if="mark.label && !game.ui.tool" class="paper" :class="{ above: isLabelAbove }" :style="isLabelAbove ? { left: `${area.x + area.width / 2}px`, top: `${area.y - 10}px` } : { left: `${area.x + area.width + 14}px`, top: `${area.y + area.height / 2}px` }">{{ mark.label }}</span>
  </div>
</template>

<style scoped>
.guide-marks { position: absolute; inset: 0; overflow: hidden; pointer-events: none !important; }
i { position: absolute; border: 3px dashed var(--lamp-light); border-radius: 3px; background: #ffc77a1f; box-shadow: 0 0 0 1px var(--outline), inset 0 0 0 1px var(--outline); animation: breathe 1.8s ease-in-out infinite alternate; }
@keyframes breathe { from { background-color: #ffc77a14; } to { background-color: #ffc77a4d; } }
span { position: absolute; translate: 0 -50%; padding: 5px 10px; font-weight: 600; font-size: var(--t-note); white-space: nowrap; box-shadow: 0 0 0 1px var(--outline), var(--shadow-raised); }
.above { translate: -50% -100%; }
</style>
