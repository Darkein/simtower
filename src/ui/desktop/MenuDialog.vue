<script setup lang="ts">
import SaveList from '../content/SaveList.vue'
import SettingsForm from '../content/SettingsForm.vue'
import { useUi } from '../context.ts'
import DeskDialog from './DeskDialog.vue'

const { game } = useUi()
const SHORTCUTS = [
  ['Espace', 'Pause'], ['1, 2, 3', 'Vitesse'], ['Échap', "Fermer, ou lâcher l’outil"], ['Ctrl ou Cmd + Z', 'Défaire la dernière construction, en pause'],
  ['Flèches ou ZQSD', 'Se déplacer'], ['Molette, + ou −', 'Zoomer ; 0 pour la tour entière'], ['N', 'Problème suivant'],
  ['Entrée, puis flèches', 'Placer et construire au clavier'], ['Clic droit', "Lâcher l’outil"],
]
</script>

<template>
  <DeskDialog label="Menu" title="Menu" :width="1180">
    <div class="parts">
      <div><h2>Sauvegardes</h2><SaveList /></div>
      <div><h2>Réglages</h2><SettingsForm /></div>
      <div><h2>Raccourcis</h2><dl><div v-for="[keys, effect] in SHORTCUTS" :key="keys"><dt>{{ keys }}</dt><dd>{{ effect }}</dd></div></dl></div>
    </div>
    <footer>
      <button class="button outlined" data-test="show-title" @click="game.showTitle()">Écran d’accueil</button>
      <button class="button major medium" data-test="close-menu" @click="game.ui.dialog = undefined">Fermer</button>
    </footer>
  </DeskDialog>
</template>

<style scoped>
.parts { display: grid; grid-template-columns: 1.25fr 1fr 1fr; gap: 40px; margin-top: 18px; }
dl { margin-top: 6px; }
dl div { padding: 5px 0; line-height: 1.25; }
dl div + div { border-top: 1px solid var(--paper-line); }
dt { font-weight: 700; }
dd { color: var(--second); }
footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; padding-top: 18px; border-top: 1px solid var(--gold); }
footer .button { flex: 0 0 220px; }
.compact .parts { gap: 28px; }
</style>
