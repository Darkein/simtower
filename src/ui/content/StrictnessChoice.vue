<script setup lang="ts">
import { computed } from 'vue'
import { STRICTNESS_TEXTS } from '../../data/texts.ts'
import ChoiceRow from '../parts/ChoiceRow.vue'

/** The rules of the game to start. Asked again each time: nobody starts a demanding game by habit. */
const isDemanding = defineModel<boolean>({ required: true })
const OPTIONS = [
  { value: 'relaxed', name: STRICTNESS_TEXTS.relaxed.name },
  { value: 'demanding', name: STRICTNESS_TEXTS.demanding.name },
] as const
const chosen = computed(() => (isDemanding.value ? 'demanding' : 'relaxed'))
</script>

<template>
  <div class="strictness">
    <ChoiceRow label="Règles de la partie" :options="OPTIONS" :chosen="chosen" @choose="(value) => (isDemanding = value === 'demanding')" />
    <p class="soft" data-test="strictness">{{ STRICTNESS_TEXTS[chosen].about }}</p>
  </div>
</template>

<style scoped>
.choice-row { margin: 0; border-radius: var(--radius); box-shadow: inset 0 0 0 1.5px var(--line-strong); }
/* On leather, the lamp shows the choice: leather itself would not be seen. */
.choice-row :deep([aria-pressed='true']) { color: var(--lamp); background: #0004; box-shadow: inset 0 0 0 1.5px var(--lamp); }
p { line-height: var(--lh-label); }
</style>
