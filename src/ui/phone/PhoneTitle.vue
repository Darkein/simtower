<script setup lang="ts">
import { computed, ref } from 'vue'
import { PLACE_IDS, type PlaceId } from '../../data/places.ts'
import { GAME_NAME, PLACE_TEXTS, TAGLINE } from '../../data/texts.ts'
import { settings } from '../../storage/settings.ts'
import FileButton from '../content/FileButton.vue'
import InstallButton from '../content/InstallButton.vue'
import PlaceCard from '../content/PlaceCard.vue'
import StrictnessChoice from '../content/StrictnessChoice.vue'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import CheckBox from '../parts/CheckBox.vue'
import { useSaves } from '../saves.ts'

/** The places slide sideways; a touch on their name tells everything about them. */
const { game } = useUi()
const { lines, slotToLoad, load, importFile } = useSaves()
const automatic = computed(() => lines.value.find(({ slot, summary }) => slot === 'auto' && summary))
const isGameUnderWay = computed(() => game.status.value !== undefined || automatic.value !== undefined)
const others = computed(() => lines.value.filter(({ slot, summary }) => slot !== 'auto' && summary))
const openPlace = ref<PlaceId>()
const isDemanding = ref(false)
const areSavesOpen = ref(false)
const sentences = TAGLINE.split(/(?<=\.) /)
</script>

<template>
  <div class="phone-title" :class="{ landscape: layout.isLandscape }">
    <div class="welcome"><h1>{{ GAME_NAME }}</h1><p>{{ sentences.slice(0, 2).join(' ') }}<br />{{ sentences.slice(2).join(' ') }}</p></div>
    <main class="leather drawer scrolls" aria-label="Accueil">
      <p v-if="game.ui.isSaveDamaged" class="damaged" role="alert" data-test="damaged"><AppIcon name="warning" />Ta dernière partie ne s’ouvre plus. Rien n’est effacé : essaie une autre sauvegarde, ou commence une nouvelle partie.</p>
      <button v-if="game.status.value" class="button major wide resume" data-test="resume" @click="game.ui.dialog = undefined">Revenir à la partie</button>
      <button v-else-if="automatic" class="button major wide resume" data-test="continue" @click="game.resume()"><span>Continuer</span><span class="where">{{ automatic.summary }}</span></button>
      <div class="row heads"><h2 class="title">Nouvelle partie</h2><CheckBox v-model="settings.hasTutorial" label="Premiers pas avec Odette" data-test="tutorial" /></div>
      <StrictnessChoice v-model="isDemanding" class="strictness" />
      <div class="places" :class="{ uneven: openPlace }">
        <PlaceCard v-for="place in PLACE_IDS" :key="place" :place="place" :is-leaving="isGameUnderWay" :is-folded="openPlace !== place" :is-demanding="isDemanding">
          <template #head><button class="name" :aria-expanded="openPlace === place" :data-test="`about-${place}`" @click="openPlace = openPlace === place ? undefined : place"><b class="title">{{ PLACE_TEXTS[place].name }}</b><AppIcon :name="openPlace === place ? 'up' : 'down'" :size="18" /></button></template>
        </PlaceCard>
      </div>
      <button v-if="others.length > 0 && !areSavesOpen" class="button outlined wide centered" data-test="open-saves" @click="areSavesOpen = true">Ouvrir ou importer une sauvegarde…</button>
      <div v-else class="saves">
        <button v-for="{ slot, name, summary } in others" :key="slot" class="save" :data-test="`load-${slot}`" @click="load(slot)"><span><b>{{ name }}</b><span class="soft">{{ slotToLoad === slot ? 'Quitter la partie en cours et charger celle-ci ?' : summary }}</span></span><AppIcon name="right" :size="18" /></button>
        <FileButton label="Importer une sauvegarde…" class="wide centered" @pick="importFile" />
      </div>
      <InstallButton class="install" />
    </main>
  </div>
</template>

<style scoped>
.phone-title { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(#071018d9 120px, #07101800 340px); }
.welcome { padding: calc(var(--safe-top) + var(--s-s)) var(--s-m) 0; text-align: center; text-shadow: 0 2px 14px #000c, 0 0 3px #000; }
h1 { font: 400 var(--t-display)/var(--lh-title) var(--title); letter-spacing: normal; }
.welcome p { margin-top: var(--s-xs); font-size: var(--t-strong); line-height: var(--lh-text); }
.drawer { flex: none; max-height: calc(100dvh - 150px - var(--safe-top)); max-width: 720px; width: 100%; margin: 0 auto; padding: var(--s-m) var(--pad-sheet) calc(var(--s-m) + var(--safe-bottom)); border-radius: var(--radius-l) var(--radius-l) 0 0; box-shadow: inset 0 1px #d9b26f99, 0 -2px #14060d, 0 -12px 26px #0009; }
.button.resume { display: grid; justify-content: center; justify-items: center; align-content: center; gap: var(--s-xs); min-height: var(--h-block); text-align: center; }
.damaged { display: flex; align-items: center; gap: var(--s-s); margin-bottom: var(--s-s); line-height: var(--lh-label); }
.damaged .icon { color: var(--lamp); }
.install { margin-top: var(--s-s); }
.where { font: 600 var(--t-legend)/var(--lh-label) var(--text); white-space: normal; text-align: center; }
.heads { align-items: center; margin: var(--s-s) 0; }
.heads h2 { font-size: var(--t-title); white-space: nowrap; }
.heads .check { font-size: var(--t-legend); gap: var(--s-s); font-stretch: var(--w-narrow); line-height: var(--lh-label); text-wrap: balance; }
.strictness { display: grid; grid-template-columns: minmax(168px, auto) 1fr; align-items: center; gap: var(--s-s); margin-bottom: var(--s-s); font-size: var(--t-legend); }
.places { display: flex; gap: var(--s-s); margin: 0 calc(-1 * var(--pad-sheet)); padding: var(--s-hair) var(--pad-sheet) var(--s-m); overflow-x: auto; touch-action: pan-x pan-y; scroll-snap-type: x proximity; scrollbar-width: none; }
.uneven { align-items: flex-start; }
.places > * { scroll-snap-align: center; }
.name { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: var(--target); border-radius: var(--radius); }
.saves { display: grid; gap: var(--s-s); }
.save { min-height: var(--h-tall); display: flex; align-items: center; justify-content: space-between; gap: var(--s-s); border-bottom: 1px solid var(--line); }
.save span span { display: block; font-size: var(--t-legend); }
.landscape { flex-direction: row; background: linear-gradient(90deg, #071018d9 30%, #07101800 60%); }
.landscape .welcome { flex: 1; padding-left: calc(var(--s-m) + var(--safe-left)); padding-top: 60px; }
.landscape .heads { margin: 0 0 var(--s-xs); }
.landscape .resume + .heads { margin-top: var(--s-s); }
.landscape .drawer { width: 500px; max-height: 100dvh; margin: 0; border-radius: 0; }
</style>
