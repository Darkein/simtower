<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { formatFloor } from '../data/texts.ts'
import type { PlanLayout } from '../render/viewApi.ts'
import { useUi } from './context.ts'
import AppIcon from './parts/AppIcon.vue'
import DigitText from './parts/DigitText.vue'
import ProblemSign from './parts/ProblemSign.vue'
import { useWholeTower } from './wholeTower.ts'

/** The whole tower in miniature, with the part on screen. */
const { width, height, isBare = false } = defineProps<{ width: number; height: number; isBare?: boolean }>()
const { game, view } = useUi()
const { toggle } = useWholeTower()
const canvas = useTemplateRef('canvas')
const marks = ref<PlanLayout>()
const REPAINT_MS = 1000
const DENSITY = 2

const paint = () => canvas.value && view.drawPlan(canvas.value)
const place = () => (marks.value = view.planLayout(width, height))
const isVisible = (floor: number) => {
  const mark = marks.value?.floors.find((other) => other.floor === floor)
  return mark && marks.value && mark.y >= marks.value.visible.y && mark.y <= marks.value.visible.y + marks.value.visible.height
}

let timer = 0
let stop = () => {}
onMounted(() => {
  paint()
  place()
  stop = view.onMove(place)
  timer = window.setInterval(paint, REPAINT_MS)
})
onBeforeUnmount(() => {
  stop()
  clearInterval(timer)
})
watch([() => width, () => height, game.building, view.loadProgress], () => {
  paint()
  place()
}, { flush: 'post' })

const goTo = ({ offsetX, offsetY }: MouseEvent) => view.goToPlanPoint(offsetX, offsetY, width, height)
</script>

<template>
  <aside class="walnut plan" :class="{ bare: isBare }" aria-label="Plan de la tour">
    <div class="miniature" :style="{ width: `${width}px`, height: `${height}px` }">
      <canvas ref="canvas" :width="width * DENSITY" :height="height * DENSITY" data-test="plan" @click="goTo"></canvas>
      <template v-if="marks">
        <template v-if="!isBare"><span v-for="{ floor, y } in marks.floors" :key="floor" class="notch" :class="{ here: isVisible(floor) }" :style="{ top: `${y}px` }"><DigitText :text="formatFloor(floor)" /></span></template>
        <i class="visible" :style="{ top: `${marks.visible.y}px`, height: `${marks.visible.height}px` }"></i>
        <ProblemSign v-for="{ kind, x, y } in marks.marks" :key="`${kind}-${x}-${y}`" :kind="kind" :size="isBare ? 17 : 19" :style="{ left: `${x}px`, top: `${y}px` }" />
      </template>
    </div>
    <div v-if="!isBare" class="zoom">
      <button class="button" aria-label="Zoomer" data-test="zoom-in" :disabled="!view.canZoomIn.value" @click="view.zoomBy(1)"><AppIcon name="plus" /></button>
      <button class="button" aria-label="Dézoomer" data-test="zoom-out" :disabled="!view.canZoomOut.value" @click="view.zoomBy(-1)"><AppIcon name="minus" /></button>
    </div>
    <button class="whole" data-test="whole-tower" :aria-pressed="view.isWholeTower.value" @click="toggle"><AppIcon name="tower" />Tour<br />entière</button>
  </aside>
</template>

<style scoped>
.plan { padding: var(--s-l) 0 var(--s-xs); border-radius: 0 0 0 5px; }
.miniature { position: relative; margin-left: 32px; }
canvas { display: block; width: 100%; height: 100%; cursor: pointer; image-rendering: pixelated; }
.notch { position: absolute; right: calc(100% + 6px); transform: translateY(-50%); display: flex; color: var(--soft); }
.notch .digits { --t: var(--n-s); }
.notch.here { color: var(--ivory); }
.notch.here .digits { --t: var(--n-s); }
.visible { position: absolute; left: -4px; right: -4px; min-height: 6px; border: 2px solid var(--ivory); border-radius: 2px; box-shadow: 0 0 0 1px var(--outline), inset 0 0 0 1px var(--outline); pointer-events: none; }
.sign { position: absolute; transform: translate(-50%, -50%); pointer-events: none; }
.zoom { display: grid; justify-items: center; margin-top: var(--s-s); }
.zoom .button { padding: 0; }
.whole { display: grid; justify-items: center; align-content: center; gap: var(--s-xs); width: 100%; min-height: var(--h-block); text-align: center; font-size: var(--t-legend); line-height: var(--lh-title); border-radius: var(--radius); }
@media (hover: hover) { .whole:hover { background: #ffe9c414; } }
.whole[aria-pressed='true'] { color: var(--ink); background: var(--brass); }
.compact .plan { padding-top: var(--s-m); }
.bare { padding-top: var(--s-s); border-radius: 5px 0 0 0; }
.bare .miniature { margin: 0 auto; }
.bare .whole { font-size: var(--t-legend); }
</style>
