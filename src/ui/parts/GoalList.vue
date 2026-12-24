<script setup lang="ts">
import type { GoalLine } from '../summary.ts'
import AppIcon from './AppIcon.vue'
import DigitText from './DigitText.vue'

/** One condition per line: what, how much, and what is still needed. */
defineProps<{ goals: GoalLine[] }>()
</script>

<template>
  <ul class="goal-list">
    <li v-for="{ label, value, goal, about, isDone } in goals" :key="label" :title="about">
      <span class="what"><AppIcon v-if="isDone" name="check" :size="18" /><span v-if="isDone" class="hidden-text">Atteint : </span>{{ label }}</span>
      <DigitText v-if="value" :text="value" :size="26" />
      <span class="need">{{ goal }}</span>
    </li>
  </ul>
</template>

<style scoped>
li { display: flex; align-items: center; gap: 7px; min-height: 40px; white-space: nowrap; }
li + li { border-top: 1px solid var(--paper-line); }
.what { margin-right: auto; display: flex; align-items: center; gap: 4px; min-width: 0; }
.what .icon { color: var(--plus); margin-left: -3px; }
.need { color: var(--second); font-size: var(--t-legend); }
</style>
