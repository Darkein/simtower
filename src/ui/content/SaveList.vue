<script setup lang="ts">
import { useUi } from '../context.ts'
import { useSaves } from '../saves.ts'
import FileButton from './FileButton.vue'

const { game } = useUi()
const { lines, slotToOverwrite, slotToLoad, load, save, importFile } = useSaves()
</script>

<template>
  <div class="lines saves">
    <div v-for="{ slot, name, summary, date } in lines" :key="slot">
      <span><b>{{ name }}</b><span class="second">{{ summary ?? 'Vide' }}</span><span v-if="date" class="second">{{ date }}</span></span>
      <span class="gestures">
        <button v-if="slot.startsWith('slot')" class="button" :class="slotToOverwrite === slot ? 'strong' : 'outlined'" :data-test="`save-${slot}`" :aria-label="slotToOverwrite === slot ? `Remplacer ${name} ?` : `Sauver, ${name}`" @click="save(slot)">{{ slotToOverwrite === slot ? 'Remplacer ?' : 'Sauver' }}</button>
        <button v-if="summary" class="button" :class="slotToLoad === slot ? 'strong' : 'outlined'" :data-test="`load-${slot}`" :aria-label="slotToLoad === slot ? `Quitter la partie en cours et charger ${name} ?` : `Charger, ${name}`" @click="load(slot)">{{ slotToLoad === slot ? 'Quitter la partie ?' : 'Charger' }}</button>
      </span>
    </div>
  </div>
  <div class="files">
    <button class="button outlined" data-test="export" @click="game.exportFile()">Exporter en fichier</button>
    <FileButton label="Importer…" @pick="importFile" />
  </div>
</template>

<style scoped>
.saves > div { min-height: var(--h-block); }
.gestures { display: flex; gap: var(--s-s); }
.files { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s-s); margin-top: var(--s-m); }
.files .button { padding: 0 var(--s-s); }
.phone .gestures { display: grid; gap: var(--s-l); }
.phone .gestures .button { min-width: 84px; }
</style>
