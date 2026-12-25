<script setup lang="ts">
import { computed } from 'vue'
import { PLACE_IDS } from '../../data/places.ts'
import { GAME_NAME, TAGLINE } from '../../data/texts.ts'
import { settings } from '../../storage/settings.ts'
import FileButton from '../content/FileButton.vue'
import InstallButton from '../content/InstallButton.vue'
import PlaceCard from '../content/PlaceCard.vue'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import CheckBox from '../parts/CheckBox.vue'
import { useSaves } from '../saves.ts'

const { game } = useUi()
const { lines, slotToLoad, load, importFile } = useSaves()
const automatic = computed(() => lines.value.find(({ slot, summary }) => slot === 'auto' && summary))
const others = computed(() => lines.value.filter(({ slot, summary }) => slot !== 'auto' && summary))
const sentences = TAGLINE.split(/(?<=\.) /)
</script>

<template>
  <main class="title-screen" aria-label="Accueil">
    <div class="welcome">
      <h1>{{ GAME_NAME }}</h1>
      <p class="tagline">{{ sentences.slice(0, 2).join(' ') }}<br />{{ sentences.slice(2).join(' ') }}</p>
      <p v-if="game.ui.isSaveDamaged" class="walnut flat damaged" role="alert" data-test="damaged"><AppIcon name="warning" />Ta dernière partie ne s’ouvre plus. Rien n’est effacé : essaie une autre sauvegarde, ou commence une nouvelle tour.</p>
      <button v-if="game.status.value" class="button major resume" data-test="resume" @click="game.ui.dialog = undefined"><span>Revenir à la partie</span></button>
      <button v-else-if="automatic" class="button major resume" data-test="continue" @click="load('auto')"><span>Continuer</span><span class="where">{{ automatic.summary }}</span></button>
      <div class="walnut flat saves">
        <h2 v-if="others.length > 0" class="title">Sauvegardes</h2>
        <button v-for="{ slot, name, summary } in others" :key="slot" class="save" :data-test="`load-${slot}`" @click="load(slot)"><span><b>{{ name }}</b><span class="soft">{{ slotToLoad === slot ? 'Quitter la partie en cours et charger celle-ci ?' : summary }}</span></span><AppIcon name="right" :size="20" /></button>
        <FileButton label="Importer une sauvegarde…" class="import" @pick="importFile" />
      </div>
      <InstallButton class="install" />
    </div>
    <section class="walnut flat new" aria-label="Nouvelle partie">
      <div class="leather">
        <header><h2>Nouvelle partie</h2><CheckBox v-model="settings.hasTutorial" label="Premiers pas avec Odette" data-test="tutorial" /></header>
        <div class="places"><PlaceCard v-for="place in PLACE_IDS" :key="place" :place="place" /></div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.title-screen { position: absolute; inset: 0; display: grid; grid-template-columns: 430px minmax(0, 1fr); gap: 66px; padding: 36px 36px 36px 64px; background: linear-gradient(90deg, #071018d9 20%, #07101800 60%); }
.welcome { padding-top: 80px; min-height: 0; }
h1 { font: 400 100px/1 var(--title); margin-left: -5px; white-space: nowrap; text-shadow: 0 2px 16px #050d13; }
.tagline { margin: 18px 0 40px; font: 400 27px/1.3 var(--title); text-shadow: 0 2px 16px #050d13; }
.resume { width: 100%; min-height: 92px; display: grid; justify-content: start; justify-items: start; align-content: center; gap: 5px; padding: 0 24px; }
.damaged { display: flex; align-items: center; gap: 12px; padding: 12px 16px; margin-bottom: 14px; line-height: 1.3; border-radius: 5px; }
.damaged .icon { color: var(--lamp); }
.install { margin-top: 14px; }
.install :deep(.button) { background-color: #0c0603b8; }
.where { font: 600 var(--t-text)/1.2 var(--text); white-space: normal; }
.saves { margin-top: 20px; padding: 14px 20px 6px; border-radius: 5px; }
.saves h2 { margin-bottom: 4px; }
.save { width: 100%; min-height: 58px; display: flex; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid var(--line); }
.save span span { display: block; }
.save:hover { background: #ffe9c414; }
.import { width: 100%; justify-content: flex-start; padding: 0; box-shadow: none !important; }
.new { padding: 8px; border-radius: 7px; min-height: 0; }
.new .leather { height: 100%; padding: 26px 28px; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 20px; border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, inset 0 3px 7px #0008; }
header { display: flex; justify-content: space-between; align-items: center; }
header h2 { font: 400 38px/1 var(--title); }
.places { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; min-height: 0; --picture: clamp(110px, 37vh, 420px); }
.compact .title-screen { grid-template-columns: 330px minmax(0, 1fr); gap: 34px; padding: 22px 22px 22px 34px; }
.compact .welcome { padding-top: 30px; }
.compact h1 { font-size: 76px; }
.compact .tagline { font-size: 22px; margin: 12px 0 24px; }
.compact .resume { min-height: 76px; }
.compact .new .leather { padding: 14px 18px; gap: 10px; }
.compact .places { gap: 12px; --picture: clamp(110px, 100vh - 480px, 420px); }
</style>
