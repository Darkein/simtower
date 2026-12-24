<script setup lang="ts">
import { computed } from 'vue'
import { useUi } from '../context.ts'
import { useGhostPlace } from '../ghost.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import { requestAnsweredBy } from '../requests.ts'

/** Arrows around the ghost. A shaft has a handle at each end, which also slides under the finger. */
const { game, view, followGhost } = useUi()
const { rect, floors } = useGhostPlace()
const ARROW = 44
const HALF = ARROW / 2
const NOTE_WIDTH = 210

const placement = computed(() => view.placement.value)
const isShaft = computed(() => placement.value?.command?.type === 'buildShaft')
const isExpress = computed(() => game.ui.tool?.kind === 'shaft' && game.ui.tool.shaft === 'express')
const step = computed(() => (isExpress.value ? 15 : 1))
const middle = computed(() => (rect.value ? { x: rect.value.x + rect.value.width / 2, y: rect.value.y + rect.value.height / 2 } : { x: 0, y: 0 }))
const at = (x: number, y: number) => ({ left: `${x - HALF}px`, top: `${y - HALF}px` })
const note = computed(() => {
  const current = placement.value
  if (!current || !rect.value) return undefined
  const [, ...reason] = current.text.split(' : ')
  const basements = game.building.value?.size.basements ?? 0
  const answered = game.ui.tool && game.status.value && requestAnsweredBy(game.ui.tool, floors.value, game.status.value.requests, basements)
  return { place: current.text.split(' : ')[0], reason: current.canConfirm ? undefined : reason.join(' : '), answered: current.canConfirm ? answered : undefined }
})
/** In landscape, the sheet and the bar take the right side. */
const sheetWidthOf = () => (layout.isLandscape ? 80 + Math.min(400, window.innerWidth * 0.56) : 0)
/** On the side where there is room. */
const notePlace = computed(() => {
  if (!rect.value) return {}
  const { x, y, width, height } = rect.value
  const right = window.innerWidth - sheetWidthOf()
  const room = { left: x - 38, right: right - x - width }
  const isRight = room.right >= room.left
  const top = `${isShaft.value ? y + 14 : y + height + (isShaft.value ? 0 : 36)}px`
  const free = { from: 38 + NOTE_WIDTH / 2, to: right - 6 - NOTE_WIDTH / 2 }
  if (!isShaft.value) return { left: `${Math.max(free.from, Math.min(free.to, x + width / 2))}px`, translate: '-50%', top }
  const maxWidth = `${Math.min(NOTE_WIDTH, Math.max(room.left, room.right) - 58)}px`
  return isRight ? { left: `${x + width + 50}px`, top, maxWidth } : { right: `${window.innerWidth - x + 50}px`, top, maxWidth }
})

function nudge(cells: number, up: number): void {
  view.nudgeGhost(cells, up)
  followGhost()
}
function stretch(end: 'top' | 'bottom', by: number): void {
  view.stretchGhost(end, by)
  followGhost()
}

let dragStart: { y: number; floors: number } | undefined
function startDrag(event: PointerEvent): void {
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  dragStart = { y: event.clientY, floors: 0 }
}
function drag(event: PointerEvent, end: 'top' | 'bottom'): void {
  if (!dragStart || !rect.value) return
  const height = rect.value.height / (floors.value.top - floors.value.bottom + 1)
  const wanted = Math.round((dragStart.y - event.clientY) / height / step.value) * step.value
  if (wanted === dragStart.floors) return
  view.stretchGhost(end, wanted - dragStart.floors)
  dragStart.floors = wanted
}
const ends = computed(() => (rect.value ? [{ end: 'top' as const, y: rect.value.y, name: `Étage du haut, ${floors.value.top}` }, { end: 'bottom' as const, y: rect.value.y + rect.value.height, name: `Étage du bas, ${floors.value.bottom}` }] : []))
</script>

<template>
  <div v-if="rect && placement?.command" class="handles" role="group" aria-label="Placer">
    <button class="arrow" aria-label="Vers la gauche" data-test="ghost-left" :style="at(rect.x - 26, middle.y)" @click="nudge(-1, 0)"><AppIcon name="left" :size="28" /></button>
    <button class="arrow" aria-label="Vers la droite" data-test="ghost-right" :style="at(rect.x + rect.width + 26, middle.y)" @click="nudge(1, 0)"><AppIcon name="right" :size="28" /></button>
    <template v-if="isShaft">
      <button v-for="{ end, y, name } in ends" :key="end" class="leather knob" :aria-label="name" :data-test="`ghost-${end}`" :style="at(middle.x, y)" @pointerdown="startDrag" @pointermove="drag($event, end)" @pointerup="dragStart = undefined" @pointercancel="dragStart = undefined" @keydown.up.prevent="stretch(end, step)" @keydown.down.prevent="stretch(end, -step)"><AppIcon name="handle" /></button>
    </template>
    <template v-else>
      <button class="arrow" aria-label="Un étage plus haut" data-test="ghost-up" :style="at(middle.x, rect.y - 26)" @click="nudge(0, 1)"><AppIcon name="up" :size="28" /></button>
      <button class="arrow" aria-label="Un étage plus bas" data-test="ghost-down" :style="at(middle.x, rect.y + rect.height + 26)" @click="nudge(0, -1)"><AppIcon name="down" :size="28" /></button>
    </template>
    <p v-if="note" class="paper note" :class="{ loss: note.reason }" :style="notePlace" role="status" data-test="quote"><AppIcon v-if="note.reason" name="close" :size="18" /><span>{{ note.place }}<template v-if="note.reason"><br />{{ note.reason }}</template><span v-else-if="note.answered" class="plus"><br />Répond à « {{ note.answered }} »</span></span></p>
  </div>
  <p v-else-if="rect && placement?.target" class="paper note condemned" :style="{ left: `${rect.x}px`, top: `${rect.y - 40}px` }"><AppIcon name="demolish" :size="18" />À démolir</p>
</template>

<style scoped>
.handles { position: absolute; inset: 0; pointer-events: none; }
button { position: absolute; width: 44px; height: 44px; display: grid; place-items: center; pointer-events: auto; }
.arrow { color: var(--lamp-light); filter: drop-shadow(0 0 2px #000) drop-shadow(0 0 2px #000) drop-shadow(0 0 1px #000); }
.arrow:active { scale: .88; }
.knob { border-radius: 50%; color: var(--lamp-light); touch-action: none; cursor: ns-resize; box-shadow: 0 0 0 2px var(--lamp), 0 0 0 4px var(--outline); }
.note { position: absolute; display: flex; align-items: center; gap: 6px; width: max-content; max-width: v-bind('`${NOTE_WIDTH}px`'); padding: 4px 9px; font-weight: 600; font-size: var(--t-note); line-height: 1.3; box-shadow: 0 0 0 1px var(--outline), var(--shadow-raised); }
.condemned { font-weight: 700; }
</style>
