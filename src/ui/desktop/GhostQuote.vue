<script setup lang="ts">
import { computed } from 'vue'
import { requestAnsweredBy } from '../requests.ts'
import { amountText, designate, toolName } from '../building.ts'
import { useStatus, useUi } from '../context.ts'
import { useGhostPlace } from '../ghost.ts'
import { TOP_BAR } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'

/** The estimate beside the ghost: what, where, how much, or why it is refused. */
const { game, view, freeWidth } = useUi()
const status = useStatus()
const { rect, floors, reachWarning, linkNote, uselessNote, touched, outlook } = useGhostPlace()
const WIDTH = 264
const GAP = 14
/** Width of the numbers at the left edge of the screen. */
const FLOOR_PLATES = 56

const answered = computed(() => {
  const { tool, hint } = game.ui
  const basements = game.building.value?.size.basements ?? 0
  return tool && !hint?.isError ? requestAnsweredBy(tool, floors.value, status.value.requests, basements) : undefined
})
/** « Étage 3 : 24 000 € » is a place, then a price or a reason. */
const parts = computed(() => {
  const [place, ...rest] = (view.placement.value?.text ?? game.ui.hint?.text ?? '').split(' : ')
  const amount = rest.join(' : ')
  return { place, amount, isPrice: /\d.*€$/.test(amount) }
})
/** What a click would demolish, and what it gives back. */
const condemned = computed(() => {
  const { target } = game.ui.hint ?? {}
  return target && game.building.value ? designate(target, game.building.value) : undefined
})
/** What was just uncovered, beside the heap aimed at next: the label must not hide it. */
const hasFindAtRight = computed(() => {
  const { heaps = [] } = game.building.value ?? {}
  const { target } = game.ui.hint ?? {}
  const aimed = target?.kind === 'heap' ? heaps.find(({ id }) => id === target.id) : undefined
  return aimed !== undefined && heaps.some(({ x, level, find }) => find && level === aimed.level && x === aimed.x + aimed.width)
})
const position = computed(() => {
  const { hint, tool } = game.ui
  const area = rect.value ?? (hint && { x: hint.x, y: hint.y, width: 18, height: 0 })
  if (!area) return undefined
  const isRoomAtLeft = area.x - WIDTH - GAP > FLOOR_PLATES
  const isRoomAtRight = area.x + area.width + GAP + WIDTH < freeWidth().right
  /** The floors are written at the left of the tower, the price of a lift at its right. */
  const isAtLeft = isRoomAtLeft && (tool?.kind === 'shaft' || hasFindAtRight.value || !isRoomAtRight)
  return { left: `${isAtLeft ? area.x - WIDTH - GAP : area.x + area.width + GAP}px`, top: `${Math.max(TOP_BAR + 12, Math.min(area.y - 4, window.innerHeight - 110))}px`, width: `${WIDTH}px` }
})
</script>

<template>
  <div v-if="game.ui.tool && position && (game.ui.hint || view.placement.value)" class="paper quote" :style="position" data-test="quote" role="status">
    <template v-if="condemned">
      <p class="row"><b class="title">{{ condemned.cost === undefined ? condemned.name : condemned.action }}</b><DigitText :text="amountText(condemned)" size="s" /></p>
      <p>{{ condemned.place }}</p>
      <p class="refusal" :class="{ loss: game.ui.hint?.isConfirming || game.ui.hint?.isError }"><AppIcon name="demolish" :size="18" />{{ game.ui.hint?.text }}</p>
    </template>
    <template v-else>
      <p class="row"><b class="title">{{ toolName(game.ui.tool) }}</b><DigitText v-if="parts.isPrice" :text="parts.amount" size="s" /></p>
      <p><FineText :text="parts.place" /></p>
      <p v-if="!parts.isPrice && parts.amount" class="refusal" :class="{ loss: game.ui.hint?.isError }"><AppIcon v-if="game.ui.hint?.isError" name="close" :size="18" />{{ parts.amount }}</p>
      <p v-if="reachWarning" class="refusal loss" data-test="out-of-reach"><AppIcon name="warning" :size="18" /><FineText :text="reachWarning" /></p>
      <p v-for="{ text, isLoss } in touched" :key="text" :class="isLoss ? 'loss' : 'plus'" data-test="touched"><FineText :text="text" /></p>
      <p v-for="line in outlook" :key="line" data-test="outlook"><FineText :text="line" /></p>
      <p v-if="uselessNote" class="refusal loss" data-test="useless"><AppIcon name="warning" :size="18" />{{ uselessNote }}</p>
      <p v-if="linkNote" class="link" data-test="link">{{ linkNote }}</p>
      <p v-if="answered" class="answer"><AppIcon name="check" :size="18" /><span>Répond à « {{ answered }} »</span></p>
    </template>
  </div>
</template>

<style scoped>
.quote { position: absolute; z-index: 3; padding: var(--s-s) var(--s-l) var(--s-m); line-height: var(--lh-text); pointer-events: none !important; }
.row { gap: var(--s-xl); }
.row .title { padding-bottom: var(--s-hair); }
.refusal, .answer { display: flex; align-items: center; gap: var(--s-xs); margin: var(--s-xs) 0 0 calc(-1 * var(--s-hair)); font-weight: 600; line-height: var(--lh-label); }
.answer { color: var(--plus); }
</style>
