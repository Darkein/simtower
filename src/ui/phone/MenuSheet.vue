<script setup lang="ts">
import InstallButton from '../content/InstallButton.vue'
import SaveList from '../content/SaveList.vue'
import SettingsForm from '../content/SettingsForm.vue'
import { useUi } from '../context.ts'
import GuideMenuItem from '../guide/GuideMenuItem.vue'
import AppIcon from '../parts/AppIcon.vue'
import BottomSheet from './BottomSheet.vue'
import SheetHead from './SheetHead.vue'

const { game } = useUi()
const GESTURES = [
  ['Glisser', 'se déplacer, ou fermer un panneau en le tirant vers le bas'], ['Pincer', "zoomer, jusqu’à la tour entière"],
  ['Toucher une clé', 'aller au problème, puis au suivant'], ['Toucher la vitesse', 'mettre en pause, puis choisir ×1, ×3 ou ×6'],
]
</script>

<template>
  <BottomSheet label="Menu" :can-fold="false" @close="game.ui.dialog = undefined">
    <template #head><SheetHead title="Menu" /></template>
    <div class="lines access">
      <button data-test="open-report" @click="game.ui.dialog = 'report'"><AppIcon name="report" /><span><b>Bilan</b><span class="second">Comptes, humeur, notes, objectifs</span></span><AppIcon name="right" :size="18" /></button>
      <button data-test="show-title" @click="game.showTitle()"><AppIcon name="tower" /><b>Écran d’accueil</b><AppIcon name="right" :size="18" /></button>
    </div>
    <InstallButton class="install" />
    <div class="section"><p class="title">Sauvegardes</p><SaveList /></div>
    <div class="section"><p class="title">Réglages</p><SettingsForm /><GuideMenuItem class="wide centered guide" /></div>
    <div class="section"><p class="title">Gestes</p><ul><li v-for="[gesture, effect] in GESTURES" :key="gesture"><b>{{ gesture }}</b><span class="second">{{ effect }}</span></li></ul></div>
  </BottomSheet>
</template>

<style scoped>
.access > * { grid-template-columns: 28px 1fr auto; gap: var(--s-s); }
li { display: grid; padding: var(--s-s) 0; }
:is(.install, .guide) { margin-top: var(--s-s); }
</style>
