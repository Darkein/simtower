<script setup lang="ts">
import { computed, ref } from 'vue'
import { PLACES, type PlaceId } from '../../data/places.ts'
import { DEMANDING_MARK, HARD_PLACE, PLACE_TEXTS, placeLock, placePerks } from '../../data/texts.ts'
import { settings } from '../../storage/settings.ts'
import { isPreview } from '../../storage/storageName.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'

/** `isLeaving` when a game is under way; `isFolded` keeps the first strengths only, on the phone; `isDemanding` tells the rules of the game to start. */
const { place, isLeaving, isFolded = false, isDemanding = false } = defineProps<{ place: PlaceId; isLeaving: boolean; isFolded?: boolean; isDemanding?: boolean }>()
const { game } = useUi()
/** The preview is there to try everything. */
const isOpen = computed(() => isPreview || settings.finishedTowers >= PLACES[place].opensAfter)
/** Never lost, whatever is played after. */
const isMastered = computed(() => settings.demandingPlaces.includes(place))
const FOLDED_PERKS = 2
const perks = computed(() => placePerks(place, { isDemanding }).slice(0, isFolded ? FOLDED_PERKS : undefined))
/** Asks twice before leaving the current game. */
const isConfirming = ref(false)
function start(): void {
  if (isLeaving && !isConfirming.value) isConfirming.value = true
  else {
    settings.isStaffPayNewsRead = true
    settings.isLinkNewsRead = true
    void game.newGame(place, isDemanding)
  }
}
const picture = new URL(`../materials/place-${place}.png`, import.meta.url).href
</script>

<template>
  <article class="paper place" :class="{ locked: !isOpen }">
    <div class="picture">
      <img :src="picture" :data-place="place" alt="" />
      <p v-if="isMastered" class="mark" :data-test="`mark-${place}`"><AppIcon name="demanding" :size="20" />{{ DEMANDING_MARK }}</p>
    </div>
    <div class="words">
      <div class="head">
        <slot name="head"><h3 class="title">{{ PLACE_TEXTS[place].name }}</h3></slot>
        <p v-if="PLACES[place].isHard" class="hard">{{ HARD_PLACE }}</p>
      </div>
      <p v-if="!isFolded" class="about"><FineText :text="PLACE_TEXTS[place].about" /></p>
      <ul><li v-for="perk in perks" :key="perk"><FineText :text="perk" /></li></ul>
      <button v-if="isOpen" class="button strong" :data-test="`new-${place}`" @click="start">{{ isConfirming ? 'Quitter la partie ?' : 'Bâtir ici' }}<span class="hidden-text">, {{ PLACE_TEXTS[place].name }}</span></button>
      <p v-else class="lock" :data-test="`locked-${place}`"><AppIcon name="key" :size="20" /><span>{{ placeLock(PLACES[place].opensAfter) }}</span></p>
    </div>
  </article>
</template>

<style scoped>
/* The pictures of a row share the height that the longest text leaves them: see the two rows of the title screen. */
.place { padding: var(--s-s); display: grid; grid-row: span 2; grid-template-rows: subgrid; min-width: 0; }
.picture { position: relative; }
.mark { position: absolute; left: var(--s-s); bottom: var(--s-s); display: flex; align-items: center; gap: var(--s-xs); padding: var(--s-xs) var(--s-s) var(--s-xs) var(--s-xs); font-weight: 600; font-size: var(--t-legend); line-height: var(--lh-label); color: var(--ink); background: var(--brass); border-radius: var(--radius); box-shadow: inset 0 1px #fff3d6, 0 1px 3px #000a; }
img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 100%; image-rendering: pixelated; }
.place > .words { padding: var(--s-l) var(--s-s) var(--s-s); display: flex; flex-direction: column; }
h3 { font-size: var(--t-title-l); }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s-xs) var(--s-s); }
.hard { padding: 0 calc(var(--s-xs) + var(--s-hair)); font-weight: 600; color: var(--loss); border: 1px solid currentColor; border-radius: var(--radius); }
.about { margin: var(--s-s) 0 var(--s-s); line-height: var(--lh-text); }
ul { margin-bottom: var(--s-s); }
li { padding: var(--s-xs) 0; line-height: var(--lh-label); border-top: 1px solid var(--paper-line); }
.place > .words > :last-child { margin-top: auto; }
.button { min-height: var(--h-tall); font-size: var(--t-strong); }
.locked img { filter: brightness(.62) saturate(.7); }
.lock { min-height: var(--h-tall); display: flex; align-items: center; justify-content: center; gap: var(--s-s); padding: var(--s-s) var(--s-l); font-weight: 600; font-size: var(--t-legend); line-height: var(--lh-label); text-wrap-style: balance; border: 1px dashed var(--second); border-radius: var(--radius); }
.compact h3 { font-size: var(--t-title); }
.compact .place > .words { padding: var(--s-s) var(--s-xs) var(--s-xs); font-size: var(--t-legend); font-stretch: var(--w-narrow); }
.compact .about { margin: var(--s-s) 0; }
.compact li { padding: var(--s-hair) 0; }
.compact .button, .compact .lock { margin-top: var(--s-s); }
.phone .place { flex: none; width: 218px; grid-template-rows: auto 1fr; }
.phone img { position: static; display: block; height: 120px; object-position: 50% var(--focus, 60%); }
.phone .landscape img { height: 64px; }
.phone img[data-place='city'] { --focus: 33%; }
.phone img[data-place='sea'] { --focus: 96%; }
.phone img[data-place='mountain'] { --focus: 72%; }
.phone img[data-place='desert'] { --focus: 68%; }
.phone img[data-place='oldTown'] { --focus: 77%; }
.phone .place > .words { padding: var(--s-xs) var(--s-s) 0; }
.phone li { padding: var(--s-xs) 0; font-size: var(--t-legend); line-height: var(--lh-label); }
.phone .about { margin: 0 0 var(--s-xs); line-height: var(--lh-label); }
.phone .place > .words > :last-child { min-height: var(--target); margin-top: auto; }
</style>
