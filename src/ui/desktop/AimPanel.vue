<script setup lang="ts">
import { useStatus } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import GoalList from '../parts/GoalList.vue'
import { useSummary } from '../summary.ts'

/** The way to the next star, under the stars. */
const emit = defineEmits<{ close: [event: MouseEvent] }>()
const status = useStatus()
const { goals, aim } = useSummary()
</script>

<template>
  <section class="paper aims" aria-label="Objectifs" data-test="aims">
    <h2 data-test="goal-title"><FineText :text="aim.title" /></h2>
    <button class="button bare close" aria-label="Fermer" data-test="close-goals" @click="emit('close', $event)"><AppIcon name="close" :size="20" /></button>
    <p v-for="detail in aim.details" :key="detail" class="second">{{ detail }}</p>
    <GoalList v-if="!status.isFinished && goals.length > 0" :goals="goals" />
  </section>
</template>

<style scoped>
.aims { position: relative; width: 340px; padding: var(--s-m) var(--pad-card); }
h2 { font: 400 var(--t-title)/var(--lh-title) var(--title); padding: var(--s-xs) var(--s-2xl) var(--s-s) 0; }
p { line-height: var(--lh-text); }
.close { position: absolute; right: var(--s-xs); top: var(--s-s); }
.goal-list { margin-top: var(--s-xs); border-top: 1px solid var(--gold); }
.goal-list :deep(li) { min-height: 36px; }
/* A column of its own for the mark of what is reached: the labels stay aligned. */
.goal-list :deep(.what) { padding-left: 22px; }
.goal-list :deep(.what .icon) { margin-left: -22px; }
.goal-list :deep(.digits) { --t: var(--n-s) !important; }
</style>
