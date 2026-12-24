<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { SHAFTS } from '../../data/catalog.ts'
import { DEMOLISH_TEXTS, floorName, formatMoney, plural } from '../../data/texts.ts'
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
const { family, items, advice, choose } = useBuildItems()
const isDemolishing = computed(() => game.ui.tool?.kind === 'demolish')
const rail = useTemplateRef('rail')
const { hidden, countHidden, scroll } = useRail(rail, () => `${family.value}-${isDemolishing.value}-${layout.width}`)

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
  if (game.ui.tool && !isDemolishing.value) game.setTool(undefined)
  else game.openPanel(undefined)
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
  <BottomSheet label="Construire" material="leather" @close="game.openPanel(undefined)">
    <template #head>
      <div class="families" role="tablist">
        <button v-for="{ id, short, icon } in FAMILIES" :key="id" role="tab" :aria-selected="!isDemolishing && family === id" :data-test="`tab-${id}`" @click="openFamily(id)"><AppIcon :name="icon" /><span>{{ short }}</span></button>
        <button role="tab" :aria-selected="isDemolishing" data-test="demolish" @click="game.setTool({ kind: 'demolish' })"><AppIcon name="demolish" /><span>{{ DEMOLISH_TEXTS.name }}</span></button>
      </div>
    </template>
    <div v-if="isDemolishing" class="paper condemned">
      <p class="title">{{ condemned ? `${condemned.name}, ${floorName(condemned.floor).toLowerCase()}` : 'Que veux-tu démolir ?' }}</p>
      <p class="second">{{ condemned ? DEMOLISH_TEXTS.about : 'Touche une pièce, un ascenseur ou un escalier.' }}</p>
    </div>
    <template v-else>
      <div class="shelf">
        <button class="more" :class="{ gone: hidden.before === 0 }" :tabindex="hidden.before === 0 ? -1 : 0" :aria-label="`${plural(hidden.before, 'pièce')} avant`" @click="scroll(-1)"><DigitText :text="hidden.before" :size="34" /><AppIcon name="left" :size="18" /></button>
        <div ref="rail" class="rail" role="tabpanel" @scroll.passive="countHidden"><BuildCard v-for="item in items" :key="item.id" :item="item" :is-chosen="isSameTool(item.tool, game.ui.tool)" :scale="1.5" @choose="pick(item.tool)" /></div>
        <button class="more" :class="{ gone: hidden.after === 0 }" :tabindex="hidden.after === 0 ? -1 : 0" :aria-label="`${plural(hidden.after, 'pièce')} après`" @click="scroll(1)"><DigitText :text="hidden.after" :size="34" /><AppIcon name="right" :size="18" /></button>
      </div>
      <p class="about"><FineText :text="advice" /></p>
    </template>
    <template #foot>
      <DecisionFoot :cancel-label="game.ui.tool && !isDemolishing ? 'Annuler' : 'Fermer'" @cancel="giveUp">
        <button v-if="isDemolishing" class="button destructive" data-test="ghost-confirm" :disabled="!placement?.canConfirm" @click="view.confirmGhost()"><AppIcon name="demolish" /><span>{{ condemned ? `Démolir et récupérer ${formatMoney(condemned.refund)}` : 'Démolir' }}</span></button>
        <button v-else class="button major" :class="{ 'long-price': placement && placement.cost >= LONG_PRICE }" data-test="ghost-confirm" :disabled="!placement?.canConfirm || hasJustBuilt" @click="confirm">Construire<DigitText v-if="placement && placement.cost > 0" :text="formatMoney(placement.cost)" /></button>
      </DecisionFoot>
    </template>
  </BottomSheet>
</template>

<style scoped>
.families { display: grid; grid-template-columns: repeat(6, auto); justify-content: space-between; padding: 9px 8px 0; }
.families button { width: min-content; min-width: 46px; min-height: 62px; display: grid; justify-items: center; align-content: start; gap: 4px; padding: 6px 0 4px; text-align: center; font-size: var(--t-legend); line-height: 15px; letter-spacing: -.015em; }
.families .icon { width: 28px; height: 28px; }
.families [aria-selected='true'] { color: var(--lamp); font-weight: 700; box-shadow: inset 0 -2px var(--lamp); }
.shelf { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; align-items: stretch; }
.rail { display: grid; grid-auto-flow: column; grid-auto-columns: calc((100% - 6px) / 2); gap: 6px; padding: 9px 5px; margin: 0 -2px; overflow-x: auto; touch-action: pan-x pan-y; scroll-snap-type: x mandatory; scroll-padding: 5px; scrollbar-width: none; }
.rail > * { scroll-snap-align: start; }
.more { display: grid; justify-items: center; align-content: center; gap: 10px; min-width: 44px; border-radius: var(--radius); }
.gone { visibility: hidden; }
.about { margin: 0 12px 8px; text-align: center; text-wrap: balance; font-size: 15px; line-height: 1.2; color: var(--soft); }
.condemned { margin: 12px 14px 14px; padding: 14px 16px; }
.condemned .second { margin-top: 6px; }
</style>
