<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { SHAFTS } from '../../data/catalog.ts'
import { DEMOLISH_TEXTS, floorName, formatCount, formatMoney } from '../../data/texts.ts'
import type { Tool } from '../../game.ts'
import { FAMILIES, designate, isSameTool, useBuildItems, type FamilyId } from '../building.ts'
import BuildCard from '../content/BuildCard.vue'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useRail } from '../rail.ts'
import BottomSheet from './BottomSheet.vue'
import DecisionFoot from './DecisionFoot.vue'

/** Choose a card, place its ghost with the arrows, confirm. Nothing is built by accident. */
const { game, view, lookAt, centerCell, followGhost } = useUi()
const { family, items, chosen, advice, choose } = useBuildItems()
const isDemolishing = computed(() => game.ui.tool?.kind === 'demolish')
const rail = useTemplateRef('rail')
const { hidden, countHidden } = useRail(rail, () => `${family.value}-${isDemolishing.value}-${layout.width}`)

/** Rooms are placed from near. */
onMounted(() => {
  const { x, level } = centerCell()
  if (view.isFar.value) lookAt(() => view.centerOn(x, level))
})

function pick(tool: Tool): void {
  choose(tool)
  if (game.ui.tool) void nextTick(placeNear)
}
/** The very first lift goes beside the hall, where the hint shows it. */
function placeNear(): void {
  const { tool } = game.ui
  const hall = game.building.value?.rooms.find(({ type }) => type === 'hall')
  const isFirstLift = tool?.kind === 'shaft' && game.building.value?.shafts.length === 0
  if (isFirstLift && hall) view.placeGhost(hall.x - SHAFTS.standard.width, 0)
  else view.placeGhost()
  followGhost()
}
/** The next one is proposed under the same finger: a double tap must not build it. */
const DOUBLE_TAP_MS = 500
const hasJustBuilt = ref(false)
async function confirm(): Promise<void> {
  hasJustBuilt.value = true
  if (await view.confirmGhost()) followGhost()
  setTimeout(() => (hasJustBuilt.value = false), DOUBLE_TAP_MS)
}
function openFamily(id: FamilyId): void {
  if (isDemolishing.value) game.setTool(undefined)
  family.value = id
}
function giveUp(): void {
  view.cancelGhost()
  if (isDemolishing.value) game.openPanel(undefined)
  else game.setTool(undefined)
}
const placement = computed(() => view.placement.value)
const LONG_PRICE = 100_000
const condemned = computed(() => {
  const building = game.building.value
  return placement.value?.target && building ? designate(placement.value.target, building) : undefined
})
/** The chosen card stays in sight when the tool comes from elsewhere. */
watch(() => game.ui.tool, () => void nextTick(() => rail.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })))
</script>

<template>
  <BottomSheet label="Construire" material="leather" is-low @close="game.openPanel(undefined)">
    <template #head>
      <div class="families" role="tablist">
        <button v-for="{ id, name, short, icon } in FAMILIES" :key="id" role="tab" :aria-label="name" :aria-selected="!isDemolishing && family === id" :data-test="`tab-${id}`" @click="openFamily(id)"><AppIcon :name="icon" /><span>{{ short }}</span></button>
        <button role="tab" :aria-selected="isDemolishing" data-test="demolish" @click="game.setTool({ kind: 'demolish' })"><AppIcon name="demolish" /><span>{{ DEMOLISH_TEXTS.name }}</span></button>
      </div>
    </template>
    <div v-if="isDemolishing" class="paper condemned">
      <p class="title">{{ condemned ? `${condemned.name}, ${floorName(condemned.floor).toLowerCase()}` : 'Que veux-tu démolir ?' }}</p>
      <p class="second">{{ condemned ? DEMOLISH_TEXTS.about : 'Touche une pièce, un ascenseur ou un escalier.' }}</p>
    </div>
    <template v-else>
      <div class="shelf" :class="{ 'more-before': hidden.before > 0, 'more-after': hidden.after > 0 }">
        <div ref="rail" class="rail" role="tabpanel" @scroll.passive="countHidden"><BuildCard v-for="item in items" :key="item.id" :item="item" :is-chosen="isSameTool(item.tool, game.ui.tool)" :scale="1" @choose="pick(item.tool)" /></div>
      </div>
      <p class="about"><b v-if="chosen?.demand">{{ formatCount(chosen.demand.wanted) }} demandes, {{ formatCount(chosen.demand.offered) }} places. </b><b v-else-if="chosen?.perFloor">+ {{ formatMoney(chosen.perFloor) }} par étage. </b><FineText :text="advice" /></p>
    </template>
    <template v-if="game.ui.tool" #foot>
      <DecisionFoot :cancel-label="isDemolishing ? 'Fermer' : 'Annuler'" @cancel="giveUp">
        <button v-if="isDemolishing" class="button destructive" data-test="ghost-confirm" :disabled="!placement?.canConfirm" @click="view.confirmGhost()"><AppIcon name="demolish" />Démolir<DigitText v-if="condemned" :text="`+${formatMoney(condemned.refund)}`" /></button>
        <button v-else class="button major" :class="{ 'long-price': placement && placement.cost >= LONG_PRICE }" data-test="ghost-confirm" :disabled="!placement?.canConfirm || hasJustBuilt" @click="confirm">Construire<DigitText v-if="placement && placement.cost > 0" :text="formatMoney(placement.cost)" /></button>
      </DecisionFoot>
    </template>
  </BottomSheet>
</template>

<style scoped>
.families { display: grid; grid-template-columns: repeat(6, auto); justify-content: space-between; padding: var(--s-s) var(--edge) 0; }
.families button { min-width: 44px; height: 46px; display: grid; justify-items: center; align-content: center; gap: var(--s-hair); font-size: var(--t-legend); font-stretch: var(--w-narrow); line-height: var(--lh-title); letter-spacing: var(--ls-tight); }
.families .icon { width: 22px; height: 22px; }
.families [aria-selected='true'] { color: var(--lamp); font-weight: 700; box-shadow: inset 0 -2px var(--lamp); }
/* The cards fade out on the side where there are more of them. */
.shelf { --before: 0px; --after: 0px; mask-image: linear-gradient(90deg, #0000, #000 var(--before), #000 calc(100% - var(--after)), #0000); }
.more-before { --before: 26px; }
.more-after { --after: 26px; }
.rail { display: grid; grid-auto-flow: column; grid-auto-columns: max-content; gap: var(--s-s); padding: var(--s-s) var(--edge); overflow-x: auto; touch-action: pan-x pan-y; scroll-snap-type: x proximity; scroll-padding: 28px; scrollbar-width: none; }
.rail > * { min-width: 146px; scroll-snap-align: start; }
.about { margin: 0 var(--pad-sheet) var(--s-s); text-align: center; text-wrap: balance; font-size: var(--t-legend); line-height: var(--lh-label); color: var(--soft); }
.about b { font-weight: 600; color: var(--ivory); }
.condemned { margin: var(--s-s) var(--edge); padding: var(--s-s) var(--pad-card); }
.condemned .title { font-size: var(--t-title-s); }
.condemned .second { margin-top: var(--s-xs); font-size: var(--t-legend); }
.landscape .families { grid-template-columns: repeat(3, 1fr); padding-top: var(--s-xs); }
.landscape .families button { height: 44px; }
.landscape .rail { padding-block: var(--s-xs); }
.narrow .families button { font-stretch: var(--w-tight); }
</style>
