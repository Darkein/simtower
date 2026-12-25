<script setup lang="ts">
import { computed } from 'vue'
import { PROBLEM_NAMES, formatFloor } from '../../data/texts.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { groupLabel, problemOnKey, useProblems } from '../problems.ts'

const { hooks, shownKind, showKind } = useProblems()
const isCalm = computed(() => hooks.value.every(({ group }) => !group))
</script>

<template>
  <div class="leather board" role="group" aria-label="Problèmes" data-test="keys">
    <template v-for="{ kind, group } in hooks" :key="kind">
      <button v-if="group" class="hook" :class="{ urgent: group.isUrgent }" :aria-pressed="shownKind === kind" :aria-label="groupLabel(group, problemOnKey(group))" :title="groupLabel(group, problemOnKey(group))" :data-test="`key-${kind}`" @click="showKind(kind)">
        <ProblemSign :kind="kind" />
        <span class="name">{{ PROBLEM_NAMES[kind] }}</span>
        <svg v-if="group.problems.length > 1" class="pile" aria-hidden="true"><use href="#object-key-pile" /></svg>
        <svg class="key" aria-hidden="true"><use href="#object-key" /></svg>
        <span v-if="group.problems.length > 1" class="count">×{{ group.problems.length }}</span>
        <DigitText :text="formatFloor(problemOnKey(group).floor)" />
        <span v-if="group.direction" class="path"><AppIcon name="arrow" :size="13" :data-toward="group.direction" /><template v-if="group.direction === 'up' || group.direction === 'down'">{{ group.distance }}</template></span>
      </button>
      <span v-else class="hook empty" role="img" :aria-label="`${PROBLEM_NAMES[kind]}, aucun problème`">
        <ProblemSign :kind="kind" />
        <span class="name">{{ PROBLEM_NAMES[kind] }}</span>
        <svg class="key" aria-hidden="true"><use href="#object-hook" /></svg>
      </span>
    </template>
    <p v-if="isCalm" class="calm">Tout est calme</p>
  </div>
</template>

<style scoped>
.board { position: relative; display: grid; grid-template-columns: 50px 48px 48px 48px; justify-content: space-between; margin: 0 -7px; padding: 9px 3px 7px; border-radius: var(--radius); box-shadow: inset 0 2px 5px #0008, 0 0 0 1px #d9b26f66; }
.hook { position: relative; height: 164px; display: grid; justify-items: center; align-content: start; border-radius: var(--radius); }
.name { font-size: var(--t-legend); line-height: var(--lh-label); font-weight: 600; font-stretch: var(--w-snug); margin-top: 3px; white-space: nowrap; }
.key { width: 46px; height: 96px; margin-top: 1px; filter: var(--shadow-object); }
.digits { --t: var(--n-l); position: absolute; top: 95px; color: var(--ink); }
.pile { position: absolute; top: 46px; width: 46px; height: 96px; filter: var(--shadow-object); }
.count { position: absolute; z-index: 1; top: 62px; right: 0; padding: 0 var(--s-s); font: 700 var(--t-legend)/var(--lh-label) var(--text); color: var(--ivory); background: #2a0f1f; border-radius: 10px; box-shadow: 0 0 0 1.5px var(--rim); }
.path { margin-top: 4px; display: inline-flex; align-items: center; gap: var(--s-hair); font: 700 var(--t-text)/var(--lh-title) var(--text); font-variant-numeric: lining-nums tabular-nums; }
[data-toward='down'] { rotate: 180deg; }
[data-toward='right'] { rotate: 90deg; }
[data-toward='left'] { rotate: -90deg; }
.urgent { --tag: var(--alert-fill); --key-rim: var(--rim); }
.urgent .digits { color: var(--alert-ink); }
.hook[aria-pressed='true'] { --key-ring: var(--lamp); }
button.hook:hover .key { filter: brightness(1.08) var(--shadow-object); }
button.hook:active .key, button.hook:active .digits { translate: 0 2px; }
.hook:focus-visible { outline-offset: 0; box-shadow: none; }
.empty .sign { filter: grayscale(1) brightness(.8); opacity: .6; }
.empty .name { color: var(--faded); font-weight: 500; }
.calm { position: absolute; left: 0; right: 0; top: 82px; text-align: center; font: 400 var(--t-title-s)/var(--lh-label) var(--title); }
.compact .board { grid-template-columns: repeat(4, 45px); padding: 5px 2px 2px; margin: 0 -5px; }
.compact .hook { height: 141px; }
.compact .name { margin-top: 0; font-stretch: var(--w-narrow); letter-spacing: var(--ls-tight); }
.compact .key, .compact .pile { width: 40px; height: 83px; }
.compact .pile { top: 42px; }
.compact .digits { --t: var(--n-m); top: 83px; }
.compact .count { top: 54px; }
.compact .path { margin-top: 0; }
</style>
