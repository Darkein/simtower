<script setup lang="ts">
import type { ShaftDetail } from '../../worker/protocol.ts'
import { useUi } from '../context.ts'
import FineText from '../parts/FineText.vue'
import { useShaft } from '../shafts.ts'

const { detail } = defineProps<{ detail: ShaftDetail }>()
const { game } = useUi()
const { advice, study, applyAdvice } = useShaft(() => detail)
</script>

<template>
  <div class="section">
    <p class="title">Conseil</p>
    <p v-if="advice" class="advice" data-test="advice" role="status"><FineText :text="advice.text" /></p>
    <button v-if="advice?.canApply" class="button outlined" data-test="apply-advice" @click="applyAdvice">Appliquer</button>
    <button v-else class="button outlined" data-test="study" :disabled="game.ui.isAdvising" title="Joue la journée suivante avec plusieurs réglages et compare" @click="study">{{ game.ui.isAdvising ? 'Étude en cours…' : 'Étudier cet ascenseur' }}</button>
  </div>
</template>

<style scoped>
.advice { margin-bottom: 12px; line-height: 1.3; }
.button { min-width: 150px; }
</style>
