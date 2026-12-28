<script setup lang="ts">
import { computed, ref } from 'vue'
import { PLACE_IDS, type PlaceId } from '../../data/places.ts'
import { PLACE_LOCKS, PLACE_TEXTS } from '../../data/texts.ts'
import { settings } from '../../storage/settings.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'

/** `isLeaving` when a game is under way; `isFolded` keeps the first strengths only, on the phone. */
const { place, isLeaving, isFolded = false } = defineProps<{ place: PlaceId; isLeaving: boolean; isFolded?: boolean }>()
const { game } = useUi()
const isOpen = computed(() => settings.finishedTowers >= PLACE_IDS.indexOf(place))
const FOLDED_PERKS = 2
const perks = computed(() => (isFolded ? PLACE_TEXTS[place].perks.slice(0, FOLDED_PERKS) : PLACE_TEXTS[place].perks))
/** Asks twice before leaving the current game. */
const isConfirming = ref(false)
function start(): void {
  if (isLeaving && !isConfirming.value) isConfirming.value = true
  else {
    settings.isStaffPayNewsRead = true
    settings.isLinkNewsRead = true
    void game.newGame(place)
  }
}
const picture = new URL(`../materials/place-${place}.png`, import.meta.url).href
</script>

<template>
  <article class="paper place" :class="{ locked: !isOpen }">
    <img :src="picture" :data-place="place" alt="" />
    <div>
      <slot name="head"><h3 class="title">{{ PLACE_TEXTS[place].name }}</h3></slot>
      <p v-if="!isFolded" class="about">{{ PLACE_TEXTS[place].about }}</p>
      <ul><li v-for="perk in perks" :key="perk"><FineText :text="perk" /></li></ul>
      <button v-if="isOpen" class="button strong" :data-test="`new-${place}`" @click="start">{{ isConfirming ? 'Quitter la partie ?' : 'Bâtir ici' }}<span class="hidden-text">, {{ PLACE_TEXTS[place].name }}</span></button>
      <p v-else class="lock" :data-test="`locked-${place}`"><AppIcon name="key" :size="20" /><span>{{ PLACE_LOCKS[place] }}</span></p>
    </div>
  </article>
</template>

<style scoped>
.place { padding: var(--s-s); display: grid; grid-template-rows: auto 1fr; min-width: 0; }
img { display: block; width: 100%; height: var(--picture, 370px); object-fit: cover; object-position: 50% 100%; image-rendering: pixelated; }
.place > div { padding: var(--s-l) var(--s-s) var(--s-s); display: flex; flex-direction: column; }
h3 { font-size: var(--t-title-l); }
.about { margin: var(--s-s) 0 var(--s-s); line-height: var(--lh-text); }
li { padding: var(--s-xs) 0; line-height: var(--lh-label); border-top: 1px solid var(--paper-line); }
.place > div > :last-child { margin-top: auto; }
.button { min-height: var(--h-tall); font-size: var(--t-strong); }
.locked img { filter: brightness(.62) saturate(.7); }
.lock { min-height: var(--h-tall); display: flex; align-items: center; justify-content: center; gap: var(--s-s); padding: var(--s-s) var(--s-l); font-weight: 600; font-size: var(--t-legend); line-height: var(--lh-label); text-wrap-style: balance; border: 1px dashed var(--second); border-radius: var(--radius); }
.compact h3 { font-size: var(--t-title); }
.compact .place > div { padding: var(--s-s) var(--s-s) var(--s-s); font-size: var(--t-legend); }
.compact .about { margin: var(--s-s) 0; }
.compact li { padding: var(--s-hair) 0; }
.compact .button, .compact .lock { margin-top: var(--s-s); }
.phone .place { flex: none; width: 218px; padding: var(--s-s); }
.phone img { height: 120px; object-position: 50% var(--focus, 60%); }
.phone .landscape img { height: 64px; }
.phone img[data-place='city'] { --focus: 33%; }
.phone img[data-place='sea'] { --focus: 96%; }
.phone img[data-place='mountain'] { --focus: 72%; }
.phone .place > div { padding: var(--s-xs) var(--s-s) 0; }
.phone li { padding: var(--s-xs) 0; font-size: var(--t-legend); line-height: var(--lh-label); }
.phone .about { margin: 0 0 var(--s-xs); line-height: var(--lh-label); }
.phone .place > div > :last-child { min-height: var(--target); margin-top: auto; }
.phone ul { margin-bottom: var(--s-s); }
</style>
