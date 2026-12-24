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
        <button v-if="slot !== 'auto' && slot !== 'previous'" class="button" :class="slotToOverwrite === slot ? 'strong' : 'outlined'" :data-test="`save-${slot}`" :aria-label="slotToOverwrite === slot ? `Remplacer ${name} ?` : `Sauver, ${name}`" @click="save(slot)">{{ slotToOverwrite === slot ? 'Remplacer ?' : 'Sauver' }}</button>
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
.saves > div { min-height: 72px; }
.gestures { display: flex; gap: 6px; }
.files { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
.files .button { padding: 0 6px; }
.phone .gestures { display: grid; gap: 14px; }
.phone .gestures .button { min-width: 84px; }
</style>
