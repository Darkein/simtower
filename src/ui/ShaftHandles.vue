<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { atFloor, basementLeftText, cellsLeftText, cutOffText, floorName, formatMoney, plural } from '../data/texts.ts'
import type { ScreenRect } from '../render/viewApi.ts'
import { useUi } from './context.ts'
import { useGuide } from './guide/guide.ts'
import { tallestLift } from './guide/spots.ts'
import { layout } from './layout.ts'
import AppIcon from './parts/AppIcon.vue'
import DigitText from './parts/DigitText.vue'
import { END_SIZE, endPoints } from './shaftResizer.ts'

/** The two ends of a lift, to pull, and what the move would cost. Only drawn here: the tower itself receives the gestures. */
const { game, view, freeHeight, freeWidth, lookAt } = useUi()
const NOTE_WIDTH = { widest: 224, narrowest: 118, stackedUnder: 200 }
/** Beside the finger, not under it. */
const NOTE_GAP = 30
const SMALLEST_MOUSE_WIDTH = 30

const pulled = computed(() => view.pulledShaft.value)
const isTouch = computed(() => view.input.value === 'touch')
const chosen = computed(() => (game.ui.selected?.kind === 'shaft' ? game.ui.selected.id : undefined))
const { floorToReach } = useGuide()
/** The one Odette asks to pull. */
const guided = computed(() => (floorToReach.value === undefined ? undefined : tallestLift(game.building.value!)?.id))
/** With a mouse, a lift shows its handles as soon as it is under it. */
const shaft = computed(() => {
  if (game.ui.tool || game.ui.dialog) return undefined
  if (pulled.value) return pulled.value.shaft
  return isTouch.value ? chosen.value : (view.hoveredShaft.value?.shaft ?? chosen.value ?? guided.value)
})
/** On a large touch screen, a lift about to be built is pulled in the same way. A phone draws its own arrows around it. */
const isPlacing = computed(() => view.placement.value?.command?.type === 'buildShaft' && layout.kind !== 'phone')
const activeEnd = computed(() => pulled.value?.end ?? (isTouch.value ? undefined : view.hoveredShaft.value?.end))

const rect = ref<ScreenRect>()
function update(): void {
  const id = shaft.value
  if (pulled.value || isPlacing.value) rect.value = view.ghostRect()
  else rect.value = id === undefined ? undefined : view.rectOf({ kind: 'shaft', id })
}
let stop = () => {}
onMounted(() => {
  update()
  stop = view.onMove(update)
})
onBeforeUnmount(() => stop())
watch([shaft, pulled, isPlacing, game.building], update)

/** A finger needs both ends in sight, or the nearest one when the lift is too tall. For Odette, the end to pull goes to the middle. */
watch([chosen, isTouch], () => {
  if (chosen.value === undefined || !isTouch.value) return
  const target = { kind: 'shaft', id: chosen.value } as const
  lookAt(() => {
    const area = view.rectOf(target)
    const own = game.building.value?.shafts.find(({ id }) => id === target.id)
    const { top, bottom } = freeHeight()
    const margin = END_SIZE.touch / 2 + 6
    if (!area || !own) return
    const isSeen = (y: number) => y >= top + margin && y <= bottom - margin
    const [topY, bottomY] = [area.y, area.y + area.height]
    if (guided.value === own.id) {
      const isUp = floorToReach.value! > own.top - game.building.value!.size.basements
      view.centerOn(own.x + 1, isUp ? own.top : own.bottom)
      return
    }
    if (area.height + margin * 2 <= bottom - top) {
      if (!isSeen(topY) || !isSeen(bottomY)) view.centerOn(own.x + 1, (own.bottom + own.top) / 2)
      return
    }
    const middle = (top + bottom) / 2
    const isTop = Math.abs(topY - middle) <= Math.abs(bottomY - middle)
    if (!isSeen(isTop ? topY : bottomY)) view.centerOn(own.x + 1, isTop ? own.top : own.bottom)
  })
})

const ends = computed(() => {
  if (!rect.value) return []
  const points = endPoints(rect.value, END_SIZE[view.input.value])
  const width = isTouch.value ? END_SIZE.touch : Math.max(SMALLEST_MOUSE_WIDTH, Math.min(64, rect.value.width))
  return (['top', 'bottom'] as const).map((end) => ({ end, style: { left: `${points[end].x}px`, top: `${points[end].y}px`, width: `${width}px` } }))
})

const note = computed(() => {
  const move = pulled.value
  if (!move || !rect.value) return undefined
  const { end, isChanged, cost, error, cutOffRooms, basementCellsLeft, cellsLeft, limit, isWithoutHall, isConfirming } = move
  const floor = move[end]
  const { x, y, width, height } = rect.value
  const { left, right } = freeWidth()
  const room = { left: x - left - NOTE_GAP - 6, right: right - x - width - NOTE_GAP - 6 }
  const isRight = room.right >= Math.min(NOTE_WIDTH.widest, room.left)
  // Once released, the finger is gone: the question takes the room it needs, over the lift if necessary.
  const noteWidth = isConfirming ? NOTE_WIDTH.widest : Math.max(NOTE_WIDTH.narrowest, Math.min(NOTE_WIDTH.widest, isRight ? room.right : room.left))
  const noteX = isRight ? x + width + NOTE_GAP : x - noteWidth - NOTE_GAP
  const { top, bottom } = freeHeight()
  const middle = end === 'top' ? y : y + height
  // It grows towards the side where there is room.
  const isHigh = middle < (top + bottom) / 2
  return {
    place: floorName(floor),
    span: `${plural(move.top - move.bottom + 1, 'étage')} en tout`,
    price: isChanged && (!error || error === 'not-enough-money') ? `${cost < 0 ? '+' : ''}${formatMoney(Math.abs(cost))}` : undefined,
    isRefund: cost < 0,
    refusal: error === 'not-enough-money' ? 'Pas assez d’argent.' : undefined,
    warning: cutOffRooms > 0 ? cutOffText(cutOffRooms) : undefined,
    basementLeft: basementCellsLeft !== undefined ? basementLeftText(basementCellsLeft) : cellsLeft === undefined ? undefined : cellsLeftText(cellsLeft),
    limit, isConfirming,
    isStacked: noteWidth < NOTE_WIDTH.stackedUnder,
    advice: isWithoutHall && isChanged ? `Il ne s’arrêtera ${atFloor(floor)} qu’avec un hall.` : undefined,
    style: {
      width: `${noteWidth}px`, left: `${Math.max(left + 6, Math.min(right - 6 - noteWidth, noteX))}px`,
      ...(isHigh ? { top: `${Math.max(top + 6, middle - 40)}px` } : { bottom: `${window.innerHeight - Math.min(bottom - 6, middle + 40)}px` }),
    },
  }
})
</script>

<template>
  <div v-if="rect" class="shaft-handles" :class="{ touch: isTouch }">
    <i v-for="{ end, style } in ends" :key="end" class="end" :class="{ active: end === activeEnd }" :data-test="`shaft-${end}`" :style="style"><AppIcon v-if="isTouch" name="handle" /><AppIcon v-else name="handle" :size="14" /></i>
    <div v-if="note" class="paper note" :class="{ stacked: note.isStacked }" :style="note.style" role="status" data-test="resize-quote">
      <p class="row"><b class="title">{{ note.place }}</b><DigitText v-if="note.price" :class="{ plus: note.isRefund }" :text="note.price" size="m" /></p>
      <p v-if="!note.isStacked" class="row second"><span>{{ note.span }}</span><span v-if="note.price">{{ note.isRefund ? 'rendus' : 'à payer' }}</span></p>
      <p v-if="note.refusal" class="line loss"><AppIcon name="close" :size="18" />{{ note.refusal }}</p>
      <p v-if="note.warning" class="line loss" data-test="resize-warning"><AppIcon v-if="!note.isStacked" name="warning" :size="20" />{{ note.warning }}</p>
      <p v-if="note.advice" class="line">{{ note.advice }}</p>
      <p v-if="note.basementLeft" class="line" data-test="basement-left">{{ note.basementLeft }}</p>
      <p v-if="note.limit" class="line">{{ note.limit }}</p>
      <div v-if="note.isConfirming" class="answers">
        <button class="button destructive" data-test="pull-confirm" @click="view.answerPull(true)">Raccourcir</button>
        <button class="button outlined" data-test="pull-cancel" @click="view.answerPull(false)">Annuler</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.shaft-handles { position: absolute; inset: 0; z-index: 1; overflow: clip; pointer-events: none; }
.end { position: absolute; translate: -50% -50%; height: 14px; display: grid; place-items: center; border-radius: 7px; color: var(--ink); background: var(--brass); box-shadow: 0 0 0 2px var(--outline), 0 2px 6px #0009; }
.end.active { scale: 1.2; background: linear-gradient(#ffeac0, #f8cd84); }
.touch .end { height: 44px; border-radius: 50%; color: var(--lamp-light); background: var(--leather) 0 0 / 256px; box-shadow: 0 0 0 2px var(--lamp), 0 0 0 4px var(--outline); }
.touch .end.active { scale: 1; color: var(--ink); background: var(--brass); }
.note { position: absolute; padding: var(--s-s) var(--pad-card); line-height: var(--lh-label); box-shadow: 0 0 0 1px var(--outline), var(--shadow-raised); }
.stacked { padding: var(--s-m) var(--s-s) var(--s-s); }
.stacked .digits { --t: var(--n-s) !important; }
.stacked .row { display: grid; gap: var(--s-xs); }
.title { font-weight: 400; font-size: var(--t-title-s); white-space: nowrap; }
.line { display: flex; align-items: center; gap: var(--s-s); margin-top: var(--s-xs); font-weight: 600; font-size: var(--t-legend); line-height: var(--lh-label); }
.answers { display: flex; flex-wrap: wrap; gap: var(--s-s); margin-top: var(--s-s); pointer-events: auto; }
.answers .button { flex: 1; padding: 0 var(--s-s); }
</style>
