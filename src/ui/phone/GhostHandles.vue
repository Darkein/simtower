<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { GIVE_FIND, RUBBLE_TEXTS, floorName } from '../../data/texts.ts'
import { designate } from '../building.ts'
import { useUi } from '../context.ts'
import { useGhostPlace } from '../ghost.ts'
import { LANDSCAPE, layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import { requestAnsweredBy } from '../requests.ts'
import type { BuildCommand } from '../../sim/commands.ts'

/** Arrows around the ghost. A shaft has a handle at each end, which also slides under the finger. */
const { game, view, followGhost, freeHeight, scrollAtEdge } = useUi()
const { rect, floors, reachWarning, linkNote, uselessNote, touched, outlook } = useGhostPlace()
const ARROW = 44
const HALF = ARROW / 2
/** From the edge of the ghost to the middle of an arrow. */
const ARROW_GAP = 26
/** Lying down, there is no height to lose. */
const noteWidth = computed(() => (layout.isLandscape ? Math.min(280, layout.width - sheetWidthOf() - 44) : 240))
/** Beyond the numbers of the floors. */
const LEFTMOST_NOTE = 38
const FIRST_ARROW_X = 46
/** The round handles stick out of a narrow shaft. */
const KNOB_RADIUS = 26
const NOTE_GAP = 8
/** Between a tall room and the edge of the screen, a label narrower than this would be a column of words. */
const NARROWEST_NOTE = 130
/** Three lines of it, and two more. */
const NOTE_HEIGHT = 68
const MORE_LINES = 38
const TWO_LINES = 46
/** Beside a shaft, from its top. */
const NOTE_TOP = 14

const placement = computed(() => view.placement.value)
const isShaft = computed(() => placement.value?.command?.type === 'buildShaft')
const isExpress = computed(() => game.ui.tool?.kind === 'shaft' && game.ui.tool.shaft === 'express')
const step = computed(() => (isExpress.value ? 15 : 1))
const middle = computed(() => (rect.value ? { x: rect.value.x + rect.value.width / 2, y: rect.value.y + rect.value.height / 2 } : { x: 0, y: 0 }))
const at = (x: number, y: number) => ({ left: `${x - HALF}px`, top: `${y - HALF}px` })
/** A great room may be larger than the free part of the screen: its arrows then stand over its edges. They leave the screen with it. */
const arrows = computed(() => {
  if (!rect.value) return undefined
  const { x, y, width, height } = rect.value
  const { top, bottom } = freeHeight()
  const right = layout.width - sheetWidthOf()
  return {
    left: at(Math.max(x - ARROW_GAP, FIRST_ARROW_X), middle.value.y), right: at(Math.max(x, Math.min(x + width + ARROW_GAP, right - HALF)), middle.value.y),
    up: at(middle.value.x, Math.min(y + height, Math.max(y - ARROW_GAP, top + HALF))), down: at(middle.value.x, Math.max(y, Math.min(y + height + ARROW_GAP, bottom - HALF))),
  }
})
const note = computed(() => {
  const current = placement.value
  if (!current || !rect.value) return undefined
  const [, ...reason] = current.text.split(' : ')
  const basements = game.building.value?.size.basements ?? 0
  const answered = game.ui.tool && game.status.value && requestAnsweredBy(game.ui.tool, floors.value, game.status.value.requests, basements)
  const floorNames = current.text.split(' : ')[0]
  // « Rez-de-chaussée à étage 3 » is too long for one line.
  const place = floorNames.includes('chaussée') ? floorNames.replace(' à ', '\nà ') : floorNames
  return { place, reason: current.canConfirm ? reachWarning.value : reason.join(' : '), answered: current.canConfirm ? answered : undefined, link: linkNote.value, touched: touched.value, outlook: outlook.value, useless: uselessNote.value }
})
/** The label of a cooling is taller than the others. */
const noteElement = useTemplateRef('noteElement')
const measuredHeight = ref(0)
/** « Défaire » stands in the corner above the drawer: the label stops before it. */
const undoCorner = ref<{ left: number; top: number }>()
watch([note, () => game.status.value?.undoable, () => game.ui.speed, () => layout.width], () => {
  measuredHeight.value = noteElement.value?.offsetHeight ?? 0
  const corner = document.querySelector('.sheet > .undo')?.getBoundingClientRect()
  undoCorner.value = corner && !layout.isLandscape ? { left: corner.left, top: corner.top } : undefined
}, { flush: 'post', immediate: true })
/** In landscape, the sheet and the bar take the right side. */
const sheetWidthOf = () => (layout.isLandscape ? LANDSCAPE.bar + LANDSCAPE.sheet : 0)
/** On the side where there is room: a room has its label below, or above. */
const notePlace = computed(() => {
  if (!rect.value) return {}
  const { x, y, width, height } = rect.value
  const right = layout.width - sheetWidthOf()
  const room = { left: x - 38, right: right - x - width }
  const isRight = room.right >= room.left
  const free = { from: LEFTMOST_NOTE + noteWidth.value / 2, to: right - 6 - noteWidth.value / 2 }
  if (!isShaft.value) {
    const noteHeight = Math.max(measuredHeight.value, NOTE_HEIGHT + (note.value?.link && note.value.answered && !layout.isLandscape ? MORE_LINES : 0))
    const isBelow = y + height + ARROW + noteHeight <= freeHeight().bottom
    const isAbove = y - ARROW - noteHeight >= freeHeight().top
    const corner = undoCorner.value
    if (isBelow && corner && y + height + ARROW + noteHeight > corner.top - NOTE_GAP) {
      const widest = Math.min(noteWidth.value, corner.left - NOTE_GAP / 2 - LEFTMOST_NOTE)
      const last = corner.left - NOTE_GAP / 2 - widest / 2
      return { left: `${Math.max(LEFTMOST_NOTE + widest / 2, Math.min(last, x + width / 2))}px`, top: `${y + height + ARROW}px`, translate: '-50%', maxWidth: `${widest}px` }
    }
    const [sideWidth, side] = [Math.max(room.left, room.right) - ARROW - NOTE_GAP, y + height / 2]
    if (!isBelow && !isAbove && sideWidth >= NARROWEST_NOTE) {
      const place = isRight ? { left: `${x + width + ARROW + NOTE_GAP}px` } : { right: `${layout.width - x + ARROW + NOTE_GAP}px` }
      return { ...place, top: `${side}px`, translate: '0 -50%', maxWidth: `${Math.min(noteWidth.value, sideWidth)}px` }
    }
    const left = `${Math.max(free.from, Math.min(free.to, x + width / 2))}px`
    // No room around a great one: the label goes over it, between the arrows.
    const [from, to] = [Math.max(x - ARROW_GAP, FIRST_ARROW_X) + HALF, Math.min(x + width + ARROW_GAP, right - HALF) - HALF]
    if (!isBelow && !isAbove && height >= noteHeight && to - from >= NARROWEST_NOTE) {
      return { left: `${(from + to) / 2}px`, top: `${side}px`, translate: '-50% -50%', maxWidth: `${Math.min(noteWidth.value, to - from)}px` }
    }
    return isBelow ? { left, top: `${y + height + ARROW}px`, translate: '-50%' } : { left, top: `${Math.max(freeHeight().top + noteHeight, y - ARROW)}px`, translate: '-50% -100%' }
  }
  // On a short shaft, the label is beside the arrow; on the others, above it.
  const hasThreeLines = note.value?.answered || (note.value?.reason && note.value.place.includes('\n'))
  const isAboveArrow = height / 2 >= NOTE_TOP + (hasThreeLines ? NOTE_HEIGHT : TWO_LINES) + HALF
  const reach = (isAboveArrow ? Math.max(width / 2, KNOB_RADIUS) : width / 2 + ARROW) + NOTE_GAP
  const start = middle.value.x + reach
  const end = middle.value.x - reach
  const top = `${Math.max(y + NOTE_TOP, freeHeight().top + NOTE_GAP)}px`
  const maxWidth = `${Math.min(noteWidth.value, isRight ? right - NOTE_GAP - start : end - 38)}px`
  return isRight ? { left: `${start}px`, top, maxWidth } : { right: `${layout.width - end}px`, top, maxWidth }
})

const condemnedMark = computed(() => {
  const target = placement.value?.target
  if (target?.kind !== 'heap') return 'À démolir'
  return designate(target, game.building.value!)?.cost === undefined ? GIVE_FIND.mark : RUBBLE_TEXTS.mark
})

function nudge(cells: number, up: number): void {
  view.nudgeGhost(cells, up)
  followGhost()
}
function stretch(end: 'top' | 'bottom', by: number): void {
  view.stretchGhost(end, by)
  followGhost()
}

/** The end that a finger pulls, and how far the finger is from its middle. */
let pulled: { end: 'top' | 'bottom'; y: number; offset: number } | undefined
let timer = 0
const EDGE_SCROLL_MS = 90
/** The pulled end goes to the floor under the finger, even when only the view moves. */
function followFinger(): void {
  const current = placement.value
  if (!pulled || !current) return
  const basements = game.building.value?.size.basements ?? 0
  const [ground, above] = [view.screenOf(0, 0).y, view.screenOf(0, 1).y]
  const floor = (pulled.y - pulled.offset - ground) / (above - ground) - basements
  const change = pulled.end === 'top' ? floor - 0.5 - current.topFloor : floor + 0.5 - current.bottomFloor
  const floorsMoved = Math.round(change / step.value) * step.value
  if (floorsMoved !== 0) view.stretchGhost(pulled.end, floorsMoved)
}
function startPull(event: PointerEvent, end: 'top' | 'bottom', y: number): void {
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  pulled = { end, y: event.clientY, offset: event.clientY - y }
  timer = window.setInterval(() => {
    if (!pulled) return
    scrollAtEdge(pulled.y)
    followFinger()
  }, EDGE_SCROLL_MS)
}
function pull({ clientY }: PointerEvent): void {
  if (!pulled) return
  const { top, bottom } = freeHeight()
  pulled.y = Math.max(top + HALF, Math.min(bottom - HALF, clientY))
  followFinger()
}
/** The finger may go further between its last move and the release. */
function endPull(event: PointerEvent): void {
  pull(event)
  stopPull()
}
function stopPull(): void {
  clearInterval(timer)
  pulled = undefined
}

/** After a tap or a drag on the tower, the ghost, its arrows and its label come out from under the panels. */
let commandBefore: BuildCommand | undefined
const noteCommand = () => (commandBefore = placement.value?.command)
const showMoved = ({ target }: PointerEvent) => target instanceof HTMLCanvasElement && placement.value?.command !== commandBefore && followGhost()
onMounted(() => {
  window.addEventListener('pointerdown', noteCommand)
  window.addEventListener('pointerup', showMoved)
})
onBeforeUnmount(() => {
  stopPull()
  window.removeEventListener('pointerdown', noteCommand)
  window.removeEventListener('pointerup', showMoved)
})
const ends = computed(() => (rect.value ? [{ end: 'top' as const, y: rect.value.y, name: `En haut, ${floorName(floors.value.top).toLowerCase()}` }, { end: 'bottom' as const, y: rect.value.y + rect.value.height, name: `En bas, ${floorName(floors.value.bottom).toLowerCase()}` }] : []))
</script>

<template>
  <div v-if="rect && placement?.command" class="handles" role="group" aria-label="Placer">
    <button class="arrow" aria-label="Vers la gauche" data-test="ghost-left" :style="arrows?.left" @click="nudge(-1, 0)"><AppIcon name="left" :size="28" /></button>
    <button class="arrow" aria-label="Vers la droite" data-test="ghost-right" :style="arrows?.right" @click="nudge(1, 0)"><AppIcon name="right" :size="28" /></button>
    <template v-if="isShaft">
      <button v-for="{ end, y, name } in ends" :key="end" class="leather knob" :aria-label="name" :data-test="`ghost-${end}`" :style="at(middle.x, y)" @pointerdown="startPull($event, end, y)" @pointermove="pull" @pointerup="endPull" @pointercancel="stopPull" @touchstart.prevent @keydown.up.prevent="stretch(end, step)" @keydown.down.prevent="stretch(end, -step)"><AppIcon name="handle" /></button>
    </template>
    <template v-else>
      <button class="arrow" aria-label="Un étage plus haut" data-test="ghost-up" :style="arrows?.up" @click="nudge(0, 1)"><AppIcon name="up" :size="28" /></button>
      <button class="arrow" aria-label="Un étage plus bas" data-test="ghost-down" :style="arrows?.down" @click="nudge(0, -1)"><AppIcon name="down" :size="28" /></button>
    </template>
    <p v-if="note" ref="noteElement" class="paper note" :class="{ loss: note.reason }" :style="notePlace" role="status" data-test="quote"><span><FineText :text="note.place" /><template v-if="note.reason"><br /><FineText :text="note.reason" /></template><template v-else><span v-for="{ text, isLoss } in note.touched" :key="text" :class="isLoss ? 'loss' : 'plus'" data-test="touched"><br />{{ text }}</span><span v-for="line in note.outlook" :key="line" data-test="outlook"><br />{{ line }}</span><span v-if="note.useless" class="loss" data-test="useless"><br />{{ note.useless }}</span><span v-if="note.link" data-test="link"><br />{{ note.link }}</span><span v-if="note.answered" class="plus"><br />Répond à « {{ note.answered }} »</span></template></span></p>
  </div>
  <p v-else-if="rect && placement?.target" class="paper note condemned" :style="{ left: `${rect.x}px`, top: `${rect.y - 40}px` }"><AppIcon name="demolish" :size="18" />{{ condemnedMark }}</p>
</template>

<style scoped>
.handles { position: absolute; inset: 0; pointer-events: none; }
button { position: absolute; width: 44px; height: 44px; display: grid; place-items: center; pointer-events: auto; }
.arrow { color: var(--lamp-light); filter: drop-shadow(0 0 2px #000) drop-shadow(0 0 2px #000) drop-shadow(0 0 1px #000); }
.arrow:active { scale: .88; }
.knob { border-radius: 50%; color: var(--lamp-light); touch-action: none; cursor: ns-resize; box-shadow: 0 0 0 2px var(--lamp), 0 0 0 4px var(--outline); }
.note { position: absolute; display: flex; align-items: center; gap: var(--s-s); width: max-content; max-width: v-bind('`${noteWidth}px`'); padding: var(--s-xs) var(--s-s); font-weight: 600; font-size: var(--t-text); line-height: var(--lh-label); font-stretch: var(--w-narrow); text-wrap: balance; white-space: pre-line; box-shadow: 0 0 0 1px var(--outline), var(--shadow-raised); }
@media (max-width: 339px) { .note { font-size: var(--t-legend); font-stretch: var(--w-tight); } }
.condemned { font-weight: 700; }
</style>
