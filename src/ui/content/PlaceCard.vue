<script setup lang="ts">
import { computed, ref } from 'vue'
import { PLACE_IDS, type PlaceId } from '../../data/places.ts'
import { PLACE_LOCKS, PLACE_TEXTS } from '../../data/texts.ts'
import { settings } from '../../storage/settings.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'

/** `isFolded` keeps the first strengths only, on the phone. */
const { place, isFolded = false } = defineProps<{ place: PlaceId; isFolded?: boolean }>()
const { game } = useUi()
const isOpen = computed(() => settings.finishedTowers >= PLACE_IDS.indexOf(place))
const FOLDED_PERKS = 2
const perks = computed(() => (isFolded ? PLACE_TEXTS[place].perks.slice(0, FOLDED_PERKS) : PLACE_TEXTS[place].perks))
/** Asks twice before leaving the current game. */
const isConfirming = ref(false)
function start(): void {
  if (game.status.value && !isConfirming.value) isConfirming.value = true
  else void game.newGame(place)
}
/** Relative to the page: the game may be served from a subfolder. */
const picture = `./ui/place-${place}.png`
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
.place { padding: 8px; display: grid; grid-template-rows: auto 1fr; min-width: 0; }
img { display: block; width: 100%; height: var(--picture, 370px); object-fit: cover; object-position: 50% 100%; image-rendering: pixelated; }
.place > div { padding: 16px 10px 8px; display: flex; flex-direction: column; }
h3 { font-size: 31px; }
.about { margin: 9px 0 10px; line-height: 1.3; }
li { padding: 5px 0; line-height: 1.25; border-top: 1px solid var(--paper-line); }
.place > div > :last-child { margin-top: auto; }
.button { min-height: 52px; font-size: var(--t-strong); }
.locked img { filter: brightness(.62) saturate(.7); }
.lock { min-height: 52px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 6px 14px; font-weight: 600; font-size: 15px; line-height: 1.2; border: 1px dashed var(--second); border-radius: var(--radius); }
.compact h3 { font-size: 26px; }
.compact .place > div { padding: 10px 8px 6px; font-size: 15px; }
.compact .about { margin: 6px 0; }
.compact li { padding: 3px 0; }
.compact .button, .compact .lock { min-height: 46px; margin-top: 8px; }
.phone .place { flex: none; width: 218px; padding: 6px 6px 10px; }
.phone img { height: 120px; object-position: 50% var(--focus, 60%); }
.phone .landscape img { height: 64px; }
.phone img[data-place='city'] { --focus: 33%; }
.phone img[data-place='sea'] { --focus: 96%; }
.phone img[data-place='mountain'] { --focus: 72%; }
.phone .place > div { padding: 5px 6px 0; }
.phone li { padding: 4px 0; font-size: 15px; line-height: 1.2; }
.phone .about { margin: 0 0 4px; line-height: 1.25; }
.phone .place > div > :last-child { min-height: 48px; margin-top: auto; }
.phone ul { margin-bottom: 10px; }
</style>
