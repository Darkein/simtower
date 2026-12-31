<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { DEMOLISH_TEXTS, formatCount, formatMoney } from '../../data/texts.ts'
import type { Tool } from '../../game.ts'
import { amountText, designate, isSameTool, useBuildItems, type FamilyId } from '../building.ts'
import BuildCard from '../content/BuildCard.vue'
import FoundationOffer from '../content/FoundationOffer.vue'
import { useUi } from '../context.ts'
import { useFoundationOffer } from '../ground.ts'
import { spotFor } from '../guide/spots.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useRail } from '../rail.ts'
import BottomSheet from './BottomSheet.vue'
import CatalogCard from './CatalogCard.vue'
import DecisionFoot from './DecisionFoot.vue'
import { useFamilyTabs } from './familyTabs.ts'
import FoldButton from './FoldButton.vue'

/**
 * Choose a card, place its ghost with the arrows, confirm. Nothing is built by accident.
 * One row holds all the families; large, the drawer describes each piece.
 */
const { game, view, lookAt, centerCell, followGhost } = useUi()
const { family, families, chosen, advice, choose } = useBuildItems()
const foundation = useFoundationOffer()
const isDemolishing = computed(() => game.ui.tool?.kind === 'demolish')
const sheet = useTemplateRef('sheet')
const rail = useTemplateRef('rail')
const { hidden, countHidden } = useRail(rail, () => `${layout.width}`)
const isUnfolded = ref(false)
const { follow, goTo, restore, letGo } = useFamilyTabs(() => (isUnfolded.value ? sheet.value?.body : rail.value), family, () => isUnfolded.value)
function followScroll(): void {
  countHidden()
  follow()
}
onMounted(restore)
watch([isUnfolded, isDemolishing, () => layout.width], restore, { flush: 'post' })

/** Rooms are placed from near. */
onMounted(() => {
  const { x, level } = centerCell()
  if (view.isFar.value) lookAt(() => view.centerOn(x, level))
})
/** The tool was taken elsewhere: once the drawer has its place, the ghost comes out from under it with its arrows. */
const DRAWER_OPEN_MS = 100
const showGhost = () => game.ui.tool && setTimeout(followGhost, DRAWER_OPEN_MS)
onMounted(showGhost)

function pick(tool: Tool): void {
  choose(tool)
  if (game.ui.tool) void nextTick(placeNear)
}
/** The very first lift goes beside the hall, where the hint shows it. */
function placeNear(): void {
  const building = game.building.value!
  const spot = game.ui.tool?.kind === 'shaft' && building.shafts.length === 0 ? spotFor('lift', building) : undefined
  if (spot) view.placeGhost(spot.x, 0)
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
async function openFamily(id: FamilyId): Promise<void> {
  if (isDemolishing.value) game.setTool(undefined)
  await nextTick()
  goTo(id)
}
function close(): void {
  view.cancelGhost()
  game.openPanel(undefined)
}
const placement = computed(() => view.placement.value)
const LONG_PRICE = 100_000
const hasRubble = computed(() => game.building.value?.heaps?.some(({ find }) => !find))
const condemned = computed(() => {
  const building = game.building.value
  return placement.value?.target && building ? designate(placement.value.target, building) : undefined
})
/** Wherever the tool comes from, the drawer leaves room for the ghost, and the chosen card stays in sight. */
watch(() => game.ui.tool, () => {
  isUnfolded.value = false
  showGhost()
  void nextTick(() => rail.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
})
</script>

<template>
  <BottomSheet ref="sheet" v-model:unfolded="isUnfolded" label="Construire" material="leather" :size="isDemolishing ? 'short' : 'both'" @scroll="follow" @close="game.openPanel(undefined)">
    <template #head>
      <div class="head">
        <div class="families" role="tablist">
          <button v-for="{ id, name, short, icon } in families" :key="id" role="tab" :aria-label="name" :aria-selected="!isDemolishing && family === id" :data-test="`tab-${id}`" @click="openFamily(id)"><AppIcon :name="icon" /><span>{{ short }}</span></button>
          <button role="tab" :aria-selected="isDemolishing" data-test="demolish" @click="game.setTool({ kind: 'demolish' })"><AppIcon name="demolish" /><span>{{ DEMOLISH_TEXTS.name }}</span></button>
        </div>
        <div v-if="!isDemolishing" class="advice">
          <FoundationOffer v-if="foundation" :offer="foundation" />
          <p v-else><b v-if="chosen?.demand">{{ formatCount(chosen.demand.wanted) }} demandes, {{ formatCount(chosen.demand.offered) }} places. </b><b v-else-if="chosen?.perFloor">+ {{ formatMoney(chosen.perFloor) }} par étage. </b><FineText :text="advice" /></p>
          <FoldButton v-model="isUnfolded" folded-label="Agrandir" is-icon-only />
        </div>
      </div>
    </template>
    <div v-if="isDemolishing" class="paper condemned">
      <p class="title">{{ condemned ? `${condemned.name}, ${condemned.place.toLowerCase()}` : 'Que veux-tu démolir ?' }}</p>
      <p class="second">{{ condemned ? placement!.text : hasRubble ? DEMOLISH_TEXTS.touchRubble : DEMOLISH_TEXTS.touch }}</p>
    </div>
    <div v-else-if="isUnfolded" class="catalog" role="tabpanel" data-test="catalog" @pointerdown="letGo" @wheel.passive="letGo" @focusin="letGo">
      <section v-for="{ id, name, items } in families" :key="id" :data-family="id">
        <h3 class="title">{{ name }}</h3>
        <div class="cards"><CatalogCard v-for="item in items" :key="item.id" :item="item" :is-chosen="isSameTool(item.tool, game.ui.tool)" @choose="pick(item.tool)" /></div>
      </section>
    </div>
    <div v-else class="shelf" :class="{ 'more-before': hidden.before > 0, 'more-after': hidden.after > 0 }">
      <div ref="rail" class="rail" role="tabpanel" data-test="rail" @scroll.passive="followScroll" @pointerdown="letGo" @wheel.passive="letGo" @focusin="letGo">
        <section v-for="{ id, name, items } in families" :key="id" :data-family="id" :aria-label="name"><BuildCard v-for="item in items" :key="item.id" :item="item" :is-chosen="isSameTool(item.tool, game.ui.tool)" @choose="pick(item.tool)" /></section>
      </div>
    </div>
    <template v-if="game.ui.tool" #foot>
      <DecisionFoot cancel-label="Fermer" @cancel="close">
        <button v-if="isDemolishing" class="button destructive" data-test="ghost-confirm" :disabled="!placement?.canConfirm" @click="view.confirmGhost()"><AppIcon name="demolish" />{{ condemned?.action ?? DEMOLISH_TEXTS.name }}<DigitText v-if="condemned" :text="amountText(condemned)" /></button>
        <button v-else class="button major" :class="{ 'long-price': placement && placement.cost >= LONG_PRICE }" data-test="ghost-confirm" :disabled="(!placement?.canConfirm && !placement?.isAsking) || hasJustBuilt" @click="confirm">Construire<DigitText v-if="placement && placement.cost > 0" :text="formatMoney(placement.cost)" /></button>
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
.rail { display: flex; padding: var(--s-xs) 0 var(--s-m); overflow-x: auto; touch-action: pan-x pan-y; overscroll-behavior: contain; scrollbar-width: none; }
.rail section { flex: none; display: grid; grid-auto-flow: column; grid-auto-columns: max-content; gap: var(--s-s); padding: 0 var(--edge); }
.rail section + section { border-left: 1px solid var(--line-strong); }
.rail section > * { min-width: 146px; scroll-margin-inline: 30px; }
.advice { display: flex; align-items: center; gap: var(--s-s); margin-left: var(--pad-sheet); }
.advice p { flex: 1; font-size: var(--t-legend); line-height: var(--lh-label); color: var(--soft); }
.advice b { font-weight: 600; color: var(--ivory); }
.catalog { padding: 0 var(--edge) var(--s-l); }
.catalog h3 { padding: var(--s-m) var(--s-s) var(--s-s); font-size: var(--t-title-s); }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: var(--s-s); }
.condemned { margin: var(--s-s) var(--edge); padding: var(--s-s) var(--pad-card); }
.condemned .title { font-size: var(--t-title-s); }
.condemned .second { margin-top: var(--s-xs); font-size: var(--t-legend); }
.landscape .families { grid-template-columns: repeat(3, 1fr); padding-top: var(--s-xs); }
.landscape .families button { height: 44px; gap: 0; }
.landscape .rail { padding-block: var(--s-xs); }
/* Lying down, the height goes to the cards: they carry their own words, and each family its title. */
.landscape .unfolded .head { display: grid; grid-template-columns: 1fr auto; align-items: center; padding: var(--s-s) var(--s-xs) 0 0; }
.landscape .unfolded .families { grid-template-columns: repeat(6, 1fr); padding: 0 0 0 var(--s-xs); }
.landscape .unfolded .families span, .landscape .unfolded .advice p { display: none; }
.landscape .unfolded .advice { margin: 0; }
.narrow .families button { font-stretch: var(--w-tight); }
</style>
