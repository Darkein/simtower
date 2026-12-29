<script setup lang="ts">
import InstallButton from '../content/InstallButton.vue'
import RelaxRow from '../content/RelaxRow.vue'
import SaveList from '../content/SaveList.vue'
import SettingsForm from '../content/SettingsForm.vue'
import { useUi } from '../context.ts'
import GuideMenuItem from '../guide/GuideMenuItem.vue'
import { gameVersion } from '../updates.ts'
import DeskDialog from './DeskDialog.vue'

const { game } = useUi()
const SHORTCUTS = [
  ['Espace', 'Pause'], ['1, 2, 3', 'Vitesse'], ['Échap', "Fermer, ou lâcher l’outil"], ['Ctrl ou Cmd + Z', 'Défaire la dernière construction, en pause'],
  ['Flèches ou ZQSD', 'Se déplacer'], ['Molette, + ou −', 'Zoomer ; 0 pour la tour entière'], ['N', 'Problème suivant'], ['P', 'Ouvrir ou fermer le plan'],
  ['Entrée, puis flèches', 'Placer et construire au clavier'], ['Clic droit', "Lâcher l’outil"],
]
</script>

<template>
  <DeskDialog label="Menu" title="Menu" :width="1180">
    <div class="parts">
      <div><h2>Sauvegardes</h2><SaveList /></div>
      <div><h2>Réglages</h2><SettingsForm /><GuideMenuItem class="guide" /><RelaxRow /></div>
      <div><h2>Raccourcis</h2><dl><div v-for="[keys, effect] in SHORTCUTS" :key="keys"><dt>{{ keys }}</dt><dd>{{ effect }}</dd></div></dl></div>
    </div>
    <footer>
      <InstallButton class="install" />
      <button class="button outlined" data-test="show-title" @click="game.showTitle()">Écran d’accueil</button>
      <button class="button major medium" data-test="close-menu" @click="game.ui.dialog = undefined">Fermer</button>
    </footer>
    <p class="second version" data-test="version">Version {{ gameVersion }}</p>
  </DeskDialog>
</template>

<style scoped>
.parts { display: grid; grid-template-columns: 1.25fr 1fr 1fr; gap: var(--s-2xl); margin-top: var(--s-l); }
dl { margin-top: var(--s-s); }
dl div { padding: var(--s-xs) 0; line-height: var(--lh-label); }
dl div + div { border-top: 1px solid var(--paper-line); }
dt { font-weight: 700; }
dd { color: var(--second); }
footer { display: flex; justify-content: flex-end; gap: var(--s-m); margin-top: var(--s-l); padding-top: var(--s-l); border-top: 1px solid var(--gold); }
.install { margin-right: auto; width: 220px; }
footer .button { flex: 0 0 220px; }
.install :deep(.button) { min-height: var(--h-tall); }
.guide { margin-top: var(--s-l); }
.version { margin-top: var(--s-m); text-align: right; }
.compact .parts { gap: var(--s-xl); }
</style>
