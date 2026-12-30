<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { formatFloor } from '../data/texts.ts'
import type { PlanLayout } from '../render/viewApi.ts'
import { useUi } from './context.ts'
import AppIcon from './parts/AppIcon.vue'
import DigitText from './parts/DigitText.vue'
import ProblemSign from './parts/ProblemSign.vue'
import { useWholeTower } from './wholeTower.ts'

/** The whole ground in miniature, with the part on screen. Folded, only its buttons are left. Wide, its frame also tells what is seen from left to right. */
const { width, height, isBare = false, isFolded = false, isWide = false } = defineProps<{ width: number; height: number; isBare?: boolean; isFolded?: boolean; isWide?: boolean }>()
const foldLabel = `${isFolded ? 'Ouvrir' : 'Fermer'} le plan`
const emit = defineEmits<{ fold: [event: MouseEvent] }>()
const { game, view, centerCell } = useUi()
const { toggle } = useWholeTower()
const hasBuildings = computed(() => (game.building.value?.outlines?.length ?? 0) > 1)
const wholeLabel = computed(() => (hasBuildings.value ? 'Tous les bâtiments' : 'Tour entière'))
const canvas = useTemplateRef('canvas')
const marks = ref<PlanLayout>()
const REPAINT_MS = 1000
const DENSITY = 2
/** Signs stay clear of the numbers and of the edge of the screen. */
const EDGE = 8
/** The frame goes around what is seen. */
const FRAME = 2

const paint = () => canvas.value && view.drawPlan(canvas.value)
const place = () => (marks.value = view.planLayout(width, height))
const isVisible = (floor: number) => {
  const mark = marks.value?.floors.find((other) => other.floor === floor)
  return mark && marks.value && mark.y >= marks.value.visible.y && mark.y <= marks.value.visible.y + marks.value.visible.height
}

/** A plan as thin as a tower only shows the height. */
const frameStyle = computed(() => {
  const { x, y, width: across, height: upright } = marks.value!.visible
  return { top: `${y}px`, height: `${upright}px`, ...(isWide && { left: `${x - FRAME}px`, width: `${across + FRAME * 2}px` }) }
})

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

/** The numbers beside the miniature lead to their floor too, without any move sideways. */
function goTo({ clientX, clientY }: MouseEvent): void {
  const { left, top } = canvas.value!.getBoundingClientRect()
  const [x, y] = [clientX - left, clientY - top]
  const isOnTower = x >= 0 && x <= width
  view.goToPlanPoint(isOnTower ? x : (centerCell().x / game.building.value!.size.width) * width, Math.max(0, Math.min(y, height)), width, height)
}
function press(event: PointerEvent): void {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  goTo(event)
}
const pull = (event: PointerEvent) => event.buttons === 1 && goTo(event)
</script>

<template>
  <aside class="walnut plan" :class="{ bare: isBare, folded: isFolded, wide: isWide }" aria-label="Plan" data-test="tower-plan">
    <button v-if="!isBare" class="button" :aria-label="foldLabel" :title="`${foldLabel} (P)`" :aria-expanded="!isFolded" data-test="toggle-plan" @click="emit('fold', $event)"><AppIcon :name="isFolded ? 'left' : 'right'" /></button>
    <div v-if="!isFolded" class="strip" @pointerdown="press" @pointermove="pull"><div class="miniature" :style="{ width: `${width}px`, height: `${height}px` }">
      <canvas ref="canvas" :width="width * DENSITY" :height="height * DENSITY" data-test="plan"></canvas>
      <template v-if="marks">
        <template v-if="!isBare"><span v-for="{ floor, y, isHall } in marks.floors" :key="floor" class="notch" :class="{ hall: isHall, here: isVisible(floor) }" :style="{ top: `${y}px` }"><DigitText :text="formatFloor(floor)" /></span></template>
        <i class="visible" :style="frameStyle"></i>
        <ProblemSign v-for="{ kind, x, y } in marks.marks" :key="`${kind}-${x}-${y}`" :kind="kind" :size="17" :style="{ left: `${isBare ? x : Math.max(EDGE, Math.min(width - EDGE, x))}px`, top: `${y}px` }" />
      </template>
    </div></div>
    <div v-if="!isBare" class="zoom">
      <button class="button" aria-label="Zoomer" title="Zoomer (molette ou +)" data-test="zoom-in" :disabled="!view.canZoomIn.value" @click="view.zoomBy(1)"><AppIcon name="plus" /></button>
      <button class="button" aria-label="Dézoomer" title="Dézoomer (molette ou −)" data-test="zoom-out" :disabled="!view.canZoomOut.value" @click="view.zoomBy(-1)"><AppIcon name="minus" /></button>
    </div>
    <button class="whole" :title="`${wholeLabel} (0)`" data-test="whole-tower" :aria-pressed="view.isWholeTower.value" @click="toggle"><AppIcon name="tower" /><span :class="{ 'hidden-text': !isBare }"><template v-if="hasBuildings">{{ wholeLabel }}</template><template v-else>Tour <br />entière</template></span></button>
  </aside>
</template>

<style scoped>
.plan { padding: 0 0 var(--s-xs); }
.plan > .button { display: flex; width: 100%; padding: 0; }
.miniature { position: relative; margin: var(--s-s) 0 var(--s-s) 30px; }
.strip { display: flow-root; cursor: pointer; touch-action: none; }
canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
.notch { position: absolute; right: calc(100% + 6px); transform: translateY(-50%); display: flex; color: var(--soft); pointer-events: none; }
.notch .digits { --t: var(--t-legend); }
.notch.here { color: var(--ivory); }
.notch.hall { color: var(--lamp); }
.notch.hall .digits { --t: var(--n-s); }
.visible { position: absolute; left: -2px; right: -2px; min-width: 6px; min-height: 6px; border: 2px solid var(--ivory); border-radius: 2px; box-shadow: 0 0 0 1px var(--outline), inset 0 0 0 1px var(--outline); pointer-events: none; }
.sign { position: absolute; transform: translate(-50%, -50%); pointer-events: none; }
.zoom { display: grid; }
.zoom .button { padding: 0; }
.zoom .button:disabled { border: 0; opacity: .5; }
.whole { display: grid; justify-items: center; align-content: center; width: 100%; min-height: var(--target); border-radius: var(--radius); }
@media (hover: hover) { .whole:hover { background: #ffe9c414; } }
.whole[aria-pressed='true'] { color: var(--ink); background: var(--brass); }
.folded { padding: 0; }
.folded > .button { border-bottom: 1px solid var(--line); border-radius: 0; }
.bare { padding: var(--s-s) 0 var(--s-xs); border-radius: 5px 0 0 0; }
.bare .miniature { margin: 0 auto; }
.bare .visible { left: -4px; right: -4px; }
.bare .whole { gap: var(--s-xs); min-height: var(--h-block); text-align: center; font-size: var(--t-legend); line-height: var(--lh-title); }
.wide:not(.bare) { display: grid; grid-template: 1fr 1fr / auto auto auto; align-items: center; padding: 0 var(--s-xs) 0 0; }
.wide:not(.bare) > .button { width: var(--target); }
.wide:not(.bare) > .strip { grid-area: 1 / 2 / 3; padding-right: var(--s-m); }
.wide:not(.bare) > .zoom { grid-area: 1 / 3 / 3; width: var(--target); }
.wide:not(.bare) > .whole { grid-area: 2 / 1; width: var(--target); }
.wide.bare > .whole { grid-auto-flow: column; justify-content: center; margin-top: var(--s-s); min-height: var(--target); }
.wide.bare .whole .icon { width: 22px; }
.wide.bare br { display: none; }
</style>
