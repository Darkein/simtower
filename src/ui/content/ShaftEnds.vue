<script setup lang="ts">
import { computed } from 'vue'
import { BUILD_FOUNDATION, atFloor, cutOffText, floorName, formatMoney } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'
import { useBuildItems } from '../building.ts'
import AppIcon from '../parts/AppIcon.vue'
import { useEndMoves, type EndMove } from '../shafts.ts'

/** The height of a lift, with buttons: the same as pulling its ends in the tower. */
const { detail } = defineProps<{ detail: ShaftDetail }>()
const { moves, confirming, apply } = useEndMoves(() => detail)
const { offer } = useBuildItems()

const isLonger = ({ end, direction }: EndMove) => (end === 'top') === (direction === 'up')
const ends = computed(() => (['top', 'bottom'] as const).map((end) => {
  const own = moves.value.filter((move) => move.end === end)
  return { end, name: end === 'top' ? 'En haut' : 'En bas', floor: detail[end], moves: own, refusal: own.find(isLonger)?.refusal, needsFoundation: own.some((move) => move.needsFoundation) }
}))
const priceOf = ({ cost }: EndMove) => (cost < 0 ? `${formatMoney(-cost)} rendus` : formatMoney(cost))
const labelOf = (move: EndMove) => `${isLonger(move) ? 'Prolonger' : 'Raccourcir'} jusqu’${atFloor(move[move.end])}, ${move.refusal ?? priceOf(move)}`
/** What one more and one less floor cost, once each. */
const prices = computed(() => {
  const [longer, shorter] = [moves.value.find((move) => isLonger(move) && !move.refusal), moves.value.find((move) => !isLonger(move) && !move.refusal)]
  return [longer && `Prolonger : ${formatMoney(longer.cost)}`, shorter && `Raccourcir : +${formatMoney(-shorter.cost)}`].filter((text) => text !== undefined)
})
const doubtful = computed(() => moves.value.find(({ id }) => id === confirming.value))
</script>

<template>
  <div class="section">
    <p class="title">Hauteur</p>
    <div v-for="{ end, name, floor, moves: own, refusal, needsFoundation } in ends" :key="end" class="end" role="group" :aria-label="name">
      <span><b>{{ name }}</b><span class="second">{{ floorName(floor) }}</span></span>
      <button v-for="move in own" :key="move.id" class="button outlined" :aria-label="labelOf(move)" :title="labelOf(move)" :data-test="`move-${move.id}`" :disabled="Boolean(move.refusal)" @click="apply(move)"><AppIcon :name="move.direction" /></button>
      <span v-if="refusal" class="second refusal">{{ refusal }}</span>
      <button v-if="needsFoundation" class="button outlined foundation" data-test="shaft-foundation" @click="offer(['foundation'])"><AppIcon name="plus" :size="18" />{{ BUILD_FOUNDATION }}</button>
    </div>
    <p class="second prices"><span v-for="price in prices" :key="price">{{ price }}</span></p>
    <template v-if="doubtful">
      <p class="doubt loss" role="alert">{{ cutOffText(doubtful.cutOffRooms) }}</p>
      <button class="button destructive wide centered" data-test="move-confirm" @click="apply(doubtful)">Raccourcir quand même</button>
    </template>
    <p class="second hint">Tu peux aussi tirer ses deux bouts, directement dans la tour.</p>
  </div>
</template>

<style scoped>
.end { display: grid; grid-template-columns: 1fr auto auto; gap: 0 var(--s-s); align-items: center; min-height: var(--h-tall); padding: var(--s-xs) 0; }
.end + .end { border-top: 1px solid var(--paper-line); }
.end b, .end .second { display: block; line-height: var(--lh-label); }
.end .refusal { grid-column: 1 / -1; margin: var(--s-hair) 0 var(--s-xs); }
.end .button { padding: 0; }
.phone .end .button { width: 48px; }
.end .foundation, .phone .end .foundation { grid-column: 1 / -1; width: 100%; margin-bottom: var(--s-xs); }
.prices { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 var(--s-m); margin-top: var(--s-s); }
.doubt { margin-top: var(--s-s); font-weight: 600; line-height: var(--lh-label); }
.destructive { margin-top: var(--s-s); }
.hint { margin-top: var(--s-s); line-height: var(--lh-label); }
</style>
