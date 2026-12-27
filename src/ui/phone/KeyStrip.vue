<script setup lang="ts">
import { computed } from 'vue'
import { PROBLEM_NAMES, formatFloor } from '../../data/texts.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { groupLabel, problemOnKey, useProblems } from '../problems.ts'

/** Small keys hang below the header, only for the problems of the moment. Named while there is room. */
const { vCover } = useUi()
const { groups, shownKind, showKind } = useProblems()
const NAMED_KEYS = 2
/** A small screen has no room for four keys with their floor. */
const KEYS_WITH_FLOOR = 3
const areNamed = computed(() => groups.value.length <= NAMED_KEYS)
const haveFloors = computed(() => groups.value.length <= KEYS_WITH_FLOOR)
</script>

<template>
  <div v-if="groups.length > 0" v-cover.lightly="'top'" class="strip" role="group" aria-label="Problèmes" data-test="keys">
    <button v-for="group in groups" :key="group.kind" class="key" :class="{ urgent: group.isUrgent }" :aria-pressed="shownKind === group.kind" :aria-label="groupLabel(group, problemOnKey(group))" :data-test="`key-${group.kind}`" @click="showKind(group.kind)">
      <span class="plate">
        <ProblemSign :kind="group.kind" :size="20" />
        <b v-if="areNamed">{{ PROBLEM_NAMES[group.kind] }}</b>
        <DigitText v-if="haveFloors" :text="formatFloor(problemOnKey(group).floor)" />
        <AppIcon v-if="haveFloors && group.direction" name="arrow" :size="11" :data-toward="group.direction" />
      </span>
      <span v-if="group.problems.length > 1" class="count">{{ group.problems.length > 99 ? '99+' : `×${group.problems.length}` }}</span>
      <svg class="string" viewBox="0 0 16 18" aria-hidden="true"><path d="M7 4Q4 11 8 15.5Q12 11 9 4" /><circle cx="8" cy="4" r="3.4" /></svg>
    </button>
  </div>
</template>

<style scoped>
.strip { position: absolute; left: calc(var(--ruler) + 6px); top: calc(var(--head) - 5px); z-index: 2; display: flex; gap: var(--s-s); pointer-events: none; }
.key { position: relative; min-width: 44px; height: 44px; padding-top: 9px; display: flex; pointer-events: auto; }
.plate { height: 30px; display: grid; grid-auto-flow: column; align-items: baseline; place-content: center; gap: var(--s-xs); width: 100%; padding: var(--s-hair) var(--s-s) 0; color: var(--ink); background: var(--tag); border-radius: 9px 9px 4px 4px; box-shadow: 0 0 0 1px var(--outline), 0 2px 4px #0008; }
.plate b { margin-right: var(--s-hair); font-size: var(--t-legend); font-weight: 600; font-stretch: var(--w-snug); }
.plate .digits { --t: var(--n-m); padding-top: var(--s-hair); }
.plate :deep(svg) { align-self: center; }
[data-toward='down'] { rotate: 180deg; }
[data-toward='right'] { rotate: 90deg; }
[data-toward='left'] { rotate: -90deg; }
.count { position: absolute; z-index: 1; right: -8px; top: -2px; padding: 0 calc(var(--s-xs) + var(--s-hair)); font: 700 var(--t-legend)/var(--lh-label) var(--text); font-stretch: var(--w-narrow); color: var(--ivory); background: #2a0f1f; border-radius: 8px; box-shadow: 0 0 0 1px var(--rim); }
.urgent .plate { color: var(--alert-ink); background: var(--alert-fill); box-shadow: 0 0 0 1px var(--outline), inset 0 0 0 1.3px var(--rim), 0 2px 4px #0008; }
.key[aria-pressed='true'] .plate { box-shadow: 0 0 0 2.5px var(--lamp), 0 0 0 4px var(--outline); }
.key:active .plate { translate: 0 2px; }
.string { position: absolute; left: 50%; top: 0; width: 14px; height: 16px; margin-left: -7px; fill: none; stroke: var(--cord); stroke-width: 2; stroke-linecap: round; }
.string circle { fill: var(--hook); stroke: #14060d; stroke-width: .8; }
.narrow .strip { gap: var(--s-xs); }
.narrow .plate { gap: var(--s-hair); padding: var(--s-hair) var(--s-s) 0; }
</style>
