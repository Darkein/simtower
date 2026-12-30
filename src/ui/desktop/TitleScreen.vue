<script setup lang="ts">
import { computed, ref } from 'vue'
import { PLACE_IDS } from '../../data/places.ts'
import { GAME_NAME, TAGLINE } from '../../data/texts.ts'
import { settings } from '../../storage/settings.ts'
import FileButton from '../content/FileButton.vue'
import InstallButton from '../content/InstallButton.vue'
import PlaceCard from '../content/PlaceCard.vue'
import StrictnessChoice from '../content/StrictnessChoice.vue'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import CheckBox from '../parts/CheckBox.vue'
import { useSaves } from '../saves.ts'

const { game } = useUi()
const { lines, slotToLoad, load, importFile } = useSaves()
const automatic = computed(() => lines.value.find(({ slot, summary }) => slot === 'auto' && summary))
const isGameUnderWay = computed(() => game.status.value !== undefined || automatic.value !== undefined)
const others = computed(() => lines.value.filter(({ slot, summary }) => slot !== 'auto' && summary))
const isDemanding = ref(false)
const sentences = TAGLINE.split(/(?<=\.) /)
</script>

<template>
  <main class="title-screen" aria-label="Accueil">
    <div class="welcome">
      <h1>{{ GAME_NAME }}</h1>
      <p class="tagline">{{ sentences.slice(0, 2).join(' ') }}<br />{{ sentences.slice(2).join(' ') }}</p>
      <p v-if="game.ui.isSaveDamaged" class="walnut flat damaged" role="alert" data-test="damaged"><AppIcon name="warning" />Ta dernière partie ne s’ouvre plus. Rien n’est effacé : essaie une autre sauvegarde, ou commence une nouvelle partie.</p>
      <button v-if="game.status.value" class="button major resume" data-test="resume" @click="game.ui.dialog = undefined"><span>Revenir à la partie</span></button>
      <button v-else-if="automatic" class="button major resume" data-test="continue" @click="game.resume()"><span>Continuer</span><span class="where">{{ automatic.summary }}</span></button>
      <div class="walnut flat saves">
        <h2 v-if="others.length > 0" class="title">Sauvegardes</h2>
        <button v-for="{ slot, name, summary } in others" :key="slot" class="save" :data-test="`load-${slot}`" @click="load(slot)"><span><b>{{ name }}</b><span class="soft">{{ slotToLoad === slot ? 'Quitter la partie en cours et charger celle-ci ?' : summary }}</span></span><AppIcon name="right" :size="20" /></button>
        <FileButton label="Importer une sauvegarde…" class="import" @pick="importFile" />
      </div>
      <InstallButton class="install" />
    </div>
    <section class="walnut flat new" aria-label="Nouvelle partie">
      <div class="leather">
        <header><h2>Nouvelle partie</h2><StrictnessChoice v-model="isDemanding" class="strictness" /><CheckBox v-model="settings.hasTutorial" label="Premiers pas avec Odette" data-test="tutorial" /></header>
        <div class="places"><PlaceCard v-for="place in PLACE_IDS" :key="place" :place="place" :is-leaving="isGameUnderWay" :is-demanding="isDemanding" /></div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.title-screen { position: absolute; inset: 0; display: grid; grid-template-columns: 430px minmax(0, 1fr); gap: var(--s-2xl); padding: var(--s-2xl) var(--s-2xl) var(--s-2xl) 64px; background: linear-gradient(90deg, #071018d9 20%, #07101800 60%); }
.welcome { padding-top: 80px; min-height: 0; }
h1 { font: 400 var(--t-display)/var(--lh-title) var(--title); margin-left: -5px; white-space: nowrap; text-shadow: 0 2px 16px #050d13; }
.tagline { margin: var(--s-l) 0 var(--s-2xl); font: 400 var(--t-title)/var(--lh-text) var(--title); text-shadow: 0 2px 16px #050d13; }
.resume { width: 100%; min-height: var(--h-block); display: grid; justify-content: start; justify-items: start; align-content: center; gap: var(--s-xs); padding: var(--s-s) var(--s-xl); }
.damaged { display: flex; align-items: center; gap: var(--s-m); padding: var(--s-m) var(--s-l); margin-bottom: var(--s-l); line-height: var(--lh-text); border-radius: 5px; }
.damaged .icon { color: var(--lamp); }
.install { margin-top: var(--s-l); }
.install :deep(.button) { background-color: #0c0603b8; }
.where { font: 600 var(--t-text)/var(--lh-label) var(--text); white-space: normal; }
.saves { margin-top: var(--s-xl); padding: var(--s-l) var(--s-xl) var(--s-s); border-radius: 5px; }
.saves h2 { margin-bottom: var(--s-xs); }
.save { width: 100%; min-height: var(--h-tall); display: flex; align-items: center; justify-content: space-between; gap: var(--s-m); padding: var(--s-xs) 0; border-bottom: 1px solid var(--line); }
.save span span { display: block; }
.save:hover { background: #ffe9c414; }
.import { width: 100%; justify-content: flex-start; padding: 0; box-shadow: none !important; }
.new { padding: var(--s-s); border-radius: 7px; min-height: 0; }
.new .leather { height: 100%; padding: var(--s-xl) var(--s-xl); display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--s-xl); border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, inset 0 3px 7px #0008; }
header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--s-s) var(--s-m); }
header h2 { font: 400 var(--t-title-xl)/var(--lh-title) var(--title); white-space: nowrap; }
/* The choice between the title and the box of Odette, its sentence under the three. */
.strictness { display: contents; }
.strictness :deep(p) { order: 1; flex: 0 0 100%; }
/* Five of them, then the row slides sideways. */
.places { --gap: var(--s-l); display: grid; grid-auto-flow: column; grid-template-rows: minmax(90px, 420px) minmax(auto, 1fr); grid-auto-columns: max(150px, calc((100% - 4 * var(--gap)) / 5)); column-gap: var(--gap); min-height: 0; padding-bottom: 3px; overflow: auto; scroll-snap-type: x proximity; scrollbar-width: thin; scrollbar-color: #a67c38aa transparent; }
.compact .title-screen { grid-template-columns: 310px minmax(0, 1fr); gap: var(--s-xl); padding: var(--s-xl) var(--s-l) var(--s-xl) var(--s-2xl); }
.compact .welcome { padding-top: var(--s-xl); }
@media (max-height: 760px) { .compact .welcome { padding-top: 0; } }
.compact .tagline { font-size: var(--t-strong); margin: var(--s-m) 0 var(--s-xl); }
.compact .resume { min-height: var(--h-block); }
.compact .new .leather { padding: var(--s-l) var(--s-l); gap: var(--s-m); }
.places > * { scroll-snap-align: start; }
.compact header h2 { font-size: var(--t-title-l); }
.compact .places { --gap: var(--s-s); }
</style>
