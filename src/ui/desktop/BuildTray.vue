<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import { DEMOLISH_TEXTS, plural } from '../../data/texts.ts'
import { FAMILIES, isSameTool, useBuildItems } from '../building.ts'
import { useStatus, useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useRail } from '../rail.ts'
import BuildCard from '../content/BuildCard.vue'

const { game, vCover } = useUi()
const status = useStatus()
const { family, families, advice, chosen, choose } = useBuildItems()
const items = computed(() => families.value.find(({ id }) => id === family.value)!.items)
const isDemolishing = computed(() => game.ui.tool?.kind === 'demolish')
const PICTURE_SCALE = 1.5

const rail = useTemplateRef('rail')
const { hidden, countHidden, scroll } = useRail(rail, () => `${family.value}-${layout.width}`)

function moveTab(step: 1 | -1): void {
  const index = FAMILIES.findIndex(({ id }) => id === family.value)
  family.value = FAMILIES[(index + step + FAMILIES.length) % FAMILIES.length].id
  void nextTick(() => document.querySelector<HTMLElement>('.tray [aria-selected="true"]')?.focus())
}
</script>

<template>
  <section v-cover="'bottom'" class="walnut flat tray" aria-label="Construire" data-test="build-tray">
    <div class="leather">
      <div class="heads">
        <div class="tabs" role="tablist" @keydown.right.stop="moveTab(1)" @keydown.left.stop="moveTab(-1)">
          <button v-for="{ id, name } in FAMILIES" :key="id" class="tab" role="tab" :aria-selected="family === id" :tabindex="family === id ? 0 : -1" :data-test="`tab-${id}`" @click="family = id">{{ name }}</button>
        </div>
        <div class="tools">
          <button class="button" data-test="demolish" :aria-pressed="isDemolishing" :title="DEMOLISH_TEXTS.about" @click="game.setTool(isDemolishing ? undefined : { kind: 'demolish' })"><AppIcon name="demolish" />{{ DEMOLISH_TEXTS.name }}</button>
          <button class="button" data-test="undo" :disabled="!status.undoable" title="Défaire la dernière construction, tant que la partie est en pause, ou l’ascenseur que tu viens d’étirer (Ctrl ou Cmd + Z)" @click="game.command({ type: 'undo' })"><AppIcon name="undo" />Défaire</button>
          <button class="button" aria-label="Fermer" data-test="close-build" @click="game.openPanel(undefined)"><AppIcon name="close" /></button>
        </div>
      </div>
      <div class="shelf">
        <button v-if="hidden.before > 0" class="more" :aria-label="`${plural(hidden.before, 'pièce')} avant`" @click="scroll(-1)"><DigitText :text="hidden.before" /><AppIcon name="left" :size="18" /></button>
        <div ref="rail" class="rail" role="tabpanel" @scroll.passive="countHidden">
          <BuildCard v-for="item in items" :key="item.id" :item="item" :is-chosen="isSameTool(item.tool, game.ui.tool)" :scale="PICTURE_SCALE" @choose="choose(item.tool)" />
        </div>
        <button v-if="hidden.after > 0" class="more" :aria-label="`${plural(hidden.after, 'autre pièce', 'autres pièces')}`" @click="scroll(1)"><DigitText :text="hidden.after" /><span>{{ hidden.after > 1 ? 'autres' : 'autre' }}<AppIcon name="right" :size="18" /></span></button>
      </div>
      <p class="about"><template v-if="isDemolishing"><b>Démolir.</b> Choisis quoi démolir dans la tour. {{ DEMOLISH_TEXTS.about }}</template><template v-else><b v-if="chosen">{{ chosen.name }}. </b><FineText :text="advice" /></template></p>
    </div>
  </section>
</template>

<style scoped>
.tray { padding: var(--s-s); border-radius: 7px; }
.leather { position: relative; padding: var(--s-s) var(--s-xl) var(--s-l); border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, inset 0 3px 7px #0008; }
.leather::before { content: ''; position: absolute; inset: 5px; border: 1px solid #d9b26f73; border-radius: 3px; pointer-events: none; }
.heads { display: flex; align-items: center; gap: var(--s-hair); }
.tabs { display: flex; align-items: center; gap: var(--s-hair); margin-left: calc(-1 * var(--s-m)); min-width: 0; }
.tab { min-height: var(--h-tall); min-width: 44px; padding: 0 var(--s-m); font: 400 var(--t-title)/var(--lh-title) var(--title); white-space: nowrap; border-radius: var(--radius); }
.tab[aria-selected='true'] { font-size: var(--t-title-l); color: var(--lamp); }
.tab:hover { background: #ffe9c414; }
.tools { display: flex; gap: var(--s-xs); margin-left: auto; }
.tools [aria-pressed='true'] { color: var(--ink); background: var(--brass); }
.shelf { display: flex; align-items: stretch; gap: var(--s-s); margin: 0 calc(-1 * var(--s-s)); }
.rail { flex: 1; display: flex; align-items: stretch; gap: var(--s-m); padding: var(--s-m) var(--s-s) var(--s-s); overflow-x: auto; touch-action: pan-x pan-y; scrollbar-width: none; }
/* The cut card fades: the number beside it tells there are more. */
.shelf:has(.more:last-child) .rail { mask-image: linear-gradient(90deg, #000 calc(100% - 60px), #0000); }
.more { flex: none; display: grid; justify-items: center; align-content: center; gap: var(--s-m); min-width: 64px; border-radius: var(--radius); }
.more .digits { --t: var(--n-2xl); }
.more span:last-child:not(.digits) { display: flex; align-items: center; gap: var(--s-hair); }
.more:hover { background: #ffe9c414; }
.about { margin-top: var(--s-s); line-height: var(--lh-label); }
.compact .tab { font-size: var(--t-title-s); min-height: var(--target); padding: 0 var(--s-s); }
.compact .tab[aria-selected='true'] { font-size: var(--t-title); }
.compact .more .digits { --t: var(--n-xl); }
.compact .tools .button { padding: 0 var(--s-s); gap: var(--s-s); }
.compact .leather { padding-bottom: var(--s-m); }
@media (max-width: 1250px) {
  .compact .tab { font-size: var(--t-title-xs); padding: 0 var(--s-s); }
  .compact .tab[aria-selected='true'] { font-size: var(--t-title-s); }
  .compact .tools .button { padding: 0 var(--s-xs); }
}
</style>
