<script setup lang="ts">
import { computed } from 'vue'
import { PROBLEM_NAMES, formatFloor } from '../../data/texts.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { groupLabel, problemOnKey, useProblems } from '../problems.ts'

/** The keys hang below the header. An empty hook lets the tower show. In landscape, a sheet leaves room for two columns. */
defineProps<{ isBesideSheet: boolean }>()
const { vCover } = useUi()
const { hooks, groups, shownKind, showKind } = useProblems()
const isEmpty = computed(() => groups.value.length === 0)
</script>

<template>
  <div v-if="!isEmpty" v-cover="'top'" class="strip" :class="{ beside: isBesideSheet }" role="group" aria-label="Problèmes" data-test="keys">
    <template v-for="{ kind, group } in hooks" :key="kind">
      <button v-if="group" class="key" :class="{ urgent: group.isUrgent }" :aria-pressed="shownKind === kind" :aria-label="groupLabel(group, problemOnKey(group))" :data-test="`key-${kind}`" @click="showKind(kind)">
        <span class="plate">
          <span v-if="group.problems.length > 1" class="count" :class="{ long: group.problems.length > 9 }">{{ group.problems.length > 99 ? '99+' : `×${group.problems.length}` }}</span>
          <span><ProblemSign :kind="kind" :size="20" /><span class="name">{{ PROBLEM_NAMES[kind] }}</span></span>
          <span><DigitText :text="formatFloor(problemOnKey(group).floor)" /><span class="path"><template v-if="group.direction"><AppIcon name="arrow" :size="11" :data-toward="group.direction" /><template v-if="group.direction === 'up' || group.direction === 'down'">{{ group.distance }}</template></template><template v-else>ici</template></span></span>
        </span>
        <svg class="string" viewBox="0 0 16 18" aria-hidden="true"><path d="M7 4Q4 11 8 15.5Q12 11 9 4" /><circle cx="8" cy="4" r="3.4" /></svg>
      </button>
      <span v-else class="free"></span>
    </template>
  </div>
</template>

<style scoped>
.strip { position: absolute; left: calc(33px + var(--safe-left)); right: 5px; top: calc(var(--head) - 5px); z-index: 2; display: grid; grid-template-columns: repeat(4, minmax(0, 85px)); justify-content: space-between; gap: 3px; pointer-events: none; }
.key { position: relative; height: 52px; padding-top: 9px; pointer-events: auto; }
.plate { position: relative; height: 43px; display: grid; grid-template-columns: 47px 1fr; align-items: start; justify-items: center; padding: 7px 4px 0; color: var(--ink); background: radial-gradient(circle at 50% 6px, #3a2415 0 2.3px, #0000 2.9px), var(--tag); border-radius: 15px 15px 5px 5px; box-shadow: 0 0 0 1px var(--outline), 0 3px 6px #0009; }
.plate > span:not(.count) { display: grid; justify-items: center; align-content: start; height: 35px; }
.name { margin-top: 2px; font-size: var(--t-legend); line-height: 13px; font-weight: 600; font-stretch: 92%; }
.plate .digits { --t: 25px; line-height: 20px; }
.path { display: inline-flex; align-items: center; gap: 1px; height: 13px; margin-top: 2px; font: 700 15px/13px var(--text); font-variant-numeric: lining-nums tabular-nums; }
[data-toward='down'] { rotate: 180deg; }
[data-toward='right'] { rotate: 90deg; }
[data-toward='left'] { rotate: -90deg; }
.count { position: absolute; z-index: 1; top: 9px; left: 28px; padding: 0 3px; font: 700 14px/17px var(--text); font-stretch: 85%; color: var(--ivory); background: #2a0f1f; border-radius: 10px; box-shadow: 0 0 0 1.5px var(--rim); }
.count.long { left: 21px; font-stretch: 75%; }
.count ~ span .sign { translate: -12px; }
.urgent .plate { color: var(--alert-ink); background: radial-gradient(circle at 50% 6px, #2b0a04 0 2.3px, #0000 2.9px), var(--alert-fill); box-shadow: 0 0 0 1px var(--outline), inset 0 0 0 1.3px var(--rim), 0 3px 6px #0009; }
.key[aria-pressed='true'] .plate { box-shadow: 0 0 0 3px var(--lamp), 0 0 0 4.5px var(--outline); }
.key:active .plate { translate: 0 2px; }
.string { position: absolute; left: 50%; top: 0; width: 16px; height: 18px; margin-left: -8px; fill: none; stroke: var(--cord); stroke-width: 2; stroke-linecap: round; }
.string circle { fill: var(--hook); stroke: #14060d; stroke-width: .8; }
.landscape .strip { left: calc(92px + var(--safe-left)); right: auto; grid-template-columns: repeat(4, 85px); gap: 12px; }
.landscape .beside { grid-template-columns: repeat(2, 85px); gap: 0 8px; }
.landscape .beside .free { display: none; }
.narrow .plate { grid-template-columns: 44px 1fr; padding: 7px 2px 0; }
</style>
