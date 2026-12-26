<script setup lang="ts">
import { computed } from 'vue'
import { PROBLEM_NAMES, formatFloor } from '../../data/texts.ts'
import DigitText from '../parts/DigitText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { groupLabel, problemOnKey, useProblems } from '../problems.ts'

/** One key per kind of problem, with the floor to go to, and nothing at all when there is none. */
const { groups, shownKind, showKind } = useProblems()
const keys = computed(() => groups.value.map((group) => {
  const shown = problemOnKey(group)
  return { ...group, floor: shown.floor, label: groupLabel(group, shown) }
}))
</script>

<template>
  <div v-if="keys.length > 0" class="keys" role="group" aria-label="Problèmes" data-test="keys">
    <button v-for="{ kind, problems, isUrgent, floor, label } in keys" :key="kind" class="key" :class="{ urgent: isUrgent }" :aria-pressed="shownKind === kind" :aria-label="label" :title="label" :data-test="`key-${kind}`" @click="showKind(kind)">
      <span class="face"><ProblemSign :kind="kind" /><span class="name">{{ PROBLEM_NAMES[kind] }}</span><span v-if="problems.length > 1" class="count">×{{ problems.length }}</span><span class="floor"><span class="short">ét.&nbsp;</span><DigitText :text="formatFloor(floor)" /></span></span>
    </button>
  </div>
</template>

<style scoped>
.keys { flex: 1; min-width: 0; display: flex; }
/* The keys share a place of fixed width: each one shows what its part has room for. */
.key { flex: 1 1 0; min-width: 0; max-width: 184px; height: 100%; container-type: inline-size; font-weight: 600; }
.face { display: flex; align-items: baseline; justify-content: center; gap: var(--s-s); line-height: 1; }
.sign { align-self: center; }
.floor { display: flex; align-items: baseline; }
.short { color: var(--soft); }
.urgent .short { color: inherit; }
.count { font-weight: 700; font-stretch: var(--w-narrow); font-variant-numeric: lining-nums tabular-nums; }
.key:hover { background: #ffe9c414; }
.key[aria-pressed='true'] { background: #0004; box-shadow: inset 0 -3px var(--lamp); }
.urgent { background: color-mix(in srgb, var(--alert-fill), #0000 45%); }
@container (max-width: 174px) { .name { display: none; } .face { column-gap: var(--s-xs); } }
@container (max-width: 101px) { .count { display: none; } }
/* A floor without its « ét. » would read as a count. */
@container (max-width: 81px) { .floor { display: none; } .count { display: inline; } }
@container (max-width: 53px) { .count { display: none; } }
</style>
