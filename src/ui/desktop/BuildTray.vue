<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { DEMOLISH_TEXTS, plural } from '../../data/texts.ts'
import { FAMILIES, isSameTool, useBuildItems, type BuildItem } from '../building.ts'
import { useStatus, useUi } from '../context.ts'
import { passFocus } from '../keyboardFocus.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useRail } from '../rail.ts'
import BuildCard from '../content/BuildCard.vue'
import FoundationOffer from '../content/FoundationOffer.vue'
import { useFoundationOffer } from '../ground.ts'

const { game, vCover } = useUi()
const status = useStatus()
const { family, families, advice, chosen, choose } = useBuildItems()
const foundation = useFoundationOffer()
/** A closed card that was pressed: a finger never sees its tooltip. */
const asked = shallowRef<BuildItem>()
watch([family, () => game.ui.tool], () => (asked.value = undefined))
const explained = computed(() => chosen.value ?? asked.value)
const items = computed(() => families.value.find(({ id }) => id === family.value)!.items)
const isDemolishing = computed(() => game.ui.tool?.kind === 'demolish')
const hasRubble = computed(() => game.building.value?.heaps?.some(({ find }) => !find))

const rail = useTemplateRef('rail')
const { hidden, countHidden, scroll } = useRail(rail, () => `${family.value}-${layout.width}`)

/** The second click of a double click on « Construire » must not take the card that has just come under it. */
const DOUBLE_CLICK_MS = 300
const isReady = ref(false)
onMounted(() => setTimeout(() => (isReady.value = true), DOUBLE_CLICK_MS))

function close(event: MouseEvent): void {
  game.openPanel(undefined)
  passFocus(event, '[data-test="open-build"]')
}

/** The counters change the width of the cards: they wait for the end of the move, or it would stop between two cards. */
const SETTLED_MS = 120
let settling = 0
function countOnceSettled(): void {
  clearTimeout(settling)
  settling = window.setTimeout(countHidden, SETTLED_MS)
}

function moveTab(step: 1 | -1): void {
  const index = FAMILIES.findIndex(({ id }) => id === family.value)
  family.value = FAMILIES[(index + step + FAMILIES.length) % FAMILIES.length].id
  void nextTick(() => document.querySelector<HTMLElement>('.tray [aria-selected="true"]')?.focus())
}
</script>

<template>
  <section v-cover="'bottom'" class="walnut flat tray" aria-label="Construire" data-test="build-tray">
    <div class="leather">
      <FoundationOffer v-if="foundation" :offer="foundation" class="offer" />
      <p v-else-if="isDemolishing || explained" class="about"><template v-if="isDemolishing"><b>Démolir.</b> Choisis quoi démolir dans la tour. {{ DEMOLISH_TEXTS.about }}{{ hasRubble ? ` ${DEMOLISH_TEXTS.rubble}` : '' }}</template><template v-else><b>{{ explained!.name }}. </b><FineText :text="explained!.about" /></template></p>
      <div class="heads">
        <div class="tools">
          <button class="button" data-test="demolish" :aria-pressed="isDemolishing" :title="DEMOLISH_TEXTS.about" @click="game.setTool(isDemolishing ? undefined : { kind: 'demolish' })"><AppIcon name="demolish" />{{ DEMOLISH_TEXTS.name }}</button>
          <button class="button" data-test="undo" :disabled="!status.undoable" title="Défaire la dernière construction, tant que la partie est en pause, ou l’ascenseur que tu viens d’étirer (Ctrl ou Cmd + Z)" @click="game.command({ type: 'undo' })"><AppIcon name="undo" />Défaire</button>
        </div>
        <p v-if="!isDemolishing && !explained" class="hint"><FineText :text="advice" /></p>
        <div class="tabs" role="tablist" @keydown.right.stop="moveTab(1)" @keydown.left.stop="moveTab(-1)">
          <button v-for="{ id, name } in FAMILIES" :key="id" class="tab" role="tab" :aria-selected="family === id" :tabindex="family === id ? 0 : -1" :data-test="`tab-${id}`" @click="family = id">{{ name }}</button>
        </div>
        <button class="button close" aria-label="Fermer" data-test="close-build" @click="close"><AppIcon name="close" /></button>
      </div>
      <div class="shelf" :class="{ early: !isReady }">
        <button v-if="hidden.before > 0" class="more" :aria-label="plural(hidden.before, 'autre pièce', 'autres pièces')" :title="plural(hidden.before, 'autre pièce', 'autres pièces')" @click="scroll(-1)"><AppIcon name="left" :size="18" /><DigitText :text="hidden.before" /></button>
        <div ref="rail" class="rail" role="tabpanel" @scroll.passive="countOnceSettled">
          <BuildCard v-for="item in items" :key="item.id" :item="item" :is-chosen="isSameTool(item.tool, game.ui.tool)" @choose="choose(item.tool)" @ask="asked = item" />
        </div>
        <button v-if="hidden.after > 0" class="more" :aria-label="`${plural(hidden.after, 'pièce')} avant`" :title="`${plural(hidden.after, 'pièce')} avant`" @click="scroll(1)"><DigitText :text="hidden.after" /><AppIcon name="right" :size="18" /></button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tray { padding: 6px; border-radius: 7px; }
.leather { padding: var(--s-xs) var(--s-m) var(--s-s); border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, inset 0 0 0 2px #d9b26f73, inset 0 3px 7px #0008; }
.heads { display: flex; align-items: center; justify-content: space-between; gap: var(--s-s); }
.tabs { display: flex; gap: var(--s-hair); margin-left: auto; }
.tab { min-height: var(--target); padding: 0 var(--s-s); font: 400 var(--t-title-s)/var(--lh-title) var(--title); white-space: nowrap; }
.tab[aria-selected='true'] { color: var(--lamp); box-shadow: inset 0 -2px var(--lamp); }
.tab:hover { background: #ffe9c414; }
.tools { display: flex; gap: var(--s-xs); margin-left: calc(-1 * var(--s-s)); }
.tools .button { padding: 0 var(--s-s); }
.close { padding: 0; margin-right: calc(-1 * var(--s-s)); }
.tools [aria-pressed='true'] { color: var(--ink); background: var(--brass); }
.shelf { --shown: 4; display: flex; align-items: stretch; gap: var(--s-s); }
/* The mouse comes from the right, where « Construire » was: the first cards are the nearest. The chosen one has a frame that goes over the edges of the row. */
.rail { flex: 1; display: flex; flex-direction: row-reverse; gap: var(--s-s); margin: 0 -6px; padding: 7px 6px 6px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding: 0 6px; touch-action: pan-x pan-y; scrollbar-width: none; }
/* Always whole cards: as many as fit, side by side. */
.rail > * { flex: none; width: min(268px, (100% - (var(--shown) - 1) * var(--s-s)) / var(--shown)); scroll-snap-align: end; }
.early { pointer-events: none; }
.shelf:has(.more) .rail > * { width: calc((100% - (var(--shown) - 1) * var(--s-s)) / var(--shown)); }
.more { flex: none; display: flex; align-items: center; justify-content: center; gap: var(--s-xs); width: var(--target); border-radius: var(--radius); }
.more .digits { --t: var(--n-m); }
.more:hover { background: #ffe9c414; }
.offer { padding: var(--s-xs) 0; }
.about { padding: var(--s-xs) 0 var(--s-hair); line-height: var(--lh-label); }
.hint { flex: 1; min-width: 0; padding-left: var(--s-s); font-size: var(--t-legend); line-height: var(--lh-label); color: #d5bcc7; }
.leather { container-type: inline-size; }
@container (min-width: 1200px) { .shelf { --shown: 5; } }
@container (min-width: 1430px) { .shelf { --shown: 6; } }
@container (min-width: 1660px) { .shelf { --shown: 7; } }
@container (max-width: 1199px) { .hint { padding-left: var(--s-xs); font-stretch: var(--w-narrow); } .tab { padding: 0 6px; } }
@container (max-width: 999px) { .shelf { --shown: 3; } }
/* The advice comes back with the first chosen card. */
@container (max-width: 1169px) { .hint { visibility: hidden; } }
</style>
