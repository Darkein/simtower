<script setup lang="ts">
import { computed } from 'vue'
import { VOCATION_NAMES, VOCATION_RULE } from '../../data/texts.ts'
import FineText from '../parts/FineText.vue'
import { usePolicyChoice } from '../policies.ts'
import BottomSheet from './BottomSheet.vue'
import DecisionFoot from './DecisionFoot.vue'
import SheetHead from './SheetHead.vue'

const { picked, pickedName, options, taken, close, confirm } = usePolicyChoice()
const takenText = computed(() => taken.value.map(({ name, vocation }) => `${name} (${VOCATION_NAMES[vocation].toLowerCase()})`).join(', '))
</script>

<template>
  <BottomSheet label="Politique de la tour" :can-fold="false" @close="close">
    <template #head><SheetHead title="Quelle tour veux-tu bâtir ?" /></template>
    <p class="rule">Ce choix est définitif : les deux autres pièces resteront fermées dans cette partie. {{ VOCATION_RULE }}</p>
    <p v-if="taken.length > 0" class="second taken">{{ taken.length > 1 ? 'Déjà choisies' : 'Déjà choisie' }} : <b>{{ takenText }}</b>.</p>
    <div class="cards" role="group" aria-label="Politiques">
      <button v-for="{ id, name, about, vocation, unlocks, effect } in options" :key="id" :aria-pressed="picked === id" :data-test="`policy-${id}`" @click="picked = id"><span class="row"><b class="title">{{ name }}</b><span>{{ vocation }}</span></span><span>{{ about }}</span><span class="effect"><FineText :text="`Débloque : ${unlocks}. ${effect}`" /></span></button>
    </div>
    <template #foot><DecisionFoot cancel-label="Plus tard" @cancel="close"><button class="button major medium" data-test="policy-confirm" :disabled="!picked" @click="confirm"><span v-if="pickedName">Choisir<br />«&nbsp;{{ pickedName }}&nbsp;»</span><span v-else>Choisis une carte</span></button></DecisionFoot></template>
  </BottomSheet>
</template>

<style scoped>
.rule, .taken { font-size: var(--t-text); line-height: var(--lh-label); }
.taken { margin-top: var(--s-s); }
.cards { display: grid; gap: var(--s-s); margin-top: var(--s-m); }
.cards button { display: grid; gap: var(--s-hair); padding: var(--s-s) var(--pad-card); line-height: var(--lh-label); border-radius: var(--radius); box-shadow: inset 0 0 0 1.5px var(--paper-edge); }
.cards .title { font-size: var(--t-title); }
.row { font-weight: 600; }
.effect { font-size: var(--t-legend); color: var(--second); }
.cards [aria-pressed='true'] { color: var(--ivory); background: var(--leather) 0 0 / 256px; box-shadow: 0 0 0 3px var(--gold); }
.cards [aria-pressed='true'] .effect { color: var(--soft); }
</style>
