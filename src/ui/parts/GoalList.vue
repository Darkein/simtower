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
      <DigitText v-if="value" :text="value" size="m" />
      <span class="need">{{ goal }}</span>
    </li>
  </ul>
</template>

<style scoped>
li { display: flex; align-items: baseline; gap: var(--s-s); min-height: var(--target); white-space: nowrap; padding: var(--s-xs) 0; flex-wrap: wrap; align-content: center; }
li + li { border-top: 1px solid var(--paper-line); }
.what { margin-right: auto; display: flex; align-items: baseline; gap: var(--s-xs); min-width: 0; }
.what .icon { color: var(--plus); margin-left: calc(-1 * var(--s-hair)); align-self: center; }
.need { color: var(--second); font-size: var(--t-legend); }
</style>
