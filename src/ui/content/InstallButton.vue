<script setup lang="ts">
import { ref } from 'vue'
import { askToInstall, installWay } from '../install.ts'
import AppIcon from '../parts/AppIcon.vue'

const areStepsOpen = ref(false)
function install(): void {
  if (installWay.value === 'question') askToInstall()
  else areStepsOpen.value = !areStepsOpen.value
}
</script>

<template>
  <div v-if="installWay" class="install">
    <button class="button outlined wide centered" data-test="install" :aria-expanded="installWay === 'steps' ? areStepsOpen : undefined" @click="install"><AppIcon name="tower" />Installer le jeu</button>
    <p v-if="areStepsOpen" data-test="install-steps">Touche <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>. Une partie déjà commencée ne suit pas toute seule : exporte-&NoBreak;la depuis le menu, puis importe-&NoBreak;la dans le jeu installé.</p>
  </div>
</template>

<style scoped>
p { margin-top: var(--s-s); font-size: var(--t-text); line-height: var(--lh-text); }
</style>
