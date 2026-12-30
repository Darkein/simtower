<script setup lang="ts">
import { computed } from 'vue'
import { COOLING_GROUPS, type CoolingGroup } from '../../data/places.ts'
import { COOLING_GROUP_NAMES, COOLING_LATER, COOLING_NOW, COOLING_TITLE, EVERYBODY_ALIKE, NOTHING_TO_COOL, NO_COLD, shareText } from '../../data/texts.ts'
import { useStatus, useUi } from '../context.ts'

/** Who gets the cold first, in the whole tower. The choice counts from the next sunrise: the button shows it at once, the sentence says what is in force. */
defineProps<{ isTitled?: boolean }>()
const { game } = useUi()
const status = useStatus()
const cooling = computed(() => status.value.cooling)
const OPTIONS: { group: CoolingGroup | undefined; id: string; name: string }[] = [{ group: undefined, id: 'all', name: EVERYBODY_ALIKE }, ...COOLING_GROUPS.map((group) => ({ group, id: group, name: COOLING_GROUP_NAMES[group] }))]
const chosen = computed(() => (cooling.value?.next ?? cooling.value)?.first)
const now = computed(() => {
  if (!cooling.value) return ''
  const { supply, cells, coolness, first } = cooling.value
  if (Object.values(cells).every((count) => count === 0)) return NOTHING_TO_COOL
  return supply === 0 ? NO_COLD : `${COOLING_NOW} : ${shareText(coolness, cells, first)}.`
})
const later = computed(() => {
  const { next, cells } = cooling.value ?? {}
  return next && cells && `${COOLING_LATER} : ${shareText(next.coolness, cells, next.first)}.`
})
const choose = (group: CoolingGroup | undefined) => group !== chosen.value && game.command({ type: 'setCoolingFirst', group })
/** Like every group of radio buttons: the arrows choose, Tab goes past. */
function move(event: KeyboardEvent, step: 1 | -1): void {
  const index = OPTIONS.findIndex(({ group }) => group === chosen.value)
  const next = (index + step + OPTIONS.length) % OPTIONS.length
  void choose(OPTIONS[next].group)
  ;(event.currentTarget as HTMLElement).querySelectorAll('button')[next].focus()
}
</script>

<template>
  <div v-if="cooling" class="cooling" data-test="cooling-choice">
    <p v-if="isTitled" class="title">{{ COOLING_TITLE }}</p>
    <div class="options" role="radiogroup" :aria-label="COOLING_TITLE" @keydown.right.prevent.stop="move($event, 1)" @keydown.down.prevent.stop="move($event, 1)" @keydown.left.prevent.stop="move($event, -1)" @keydown.up.prevent.stop="move($event, -1)">
      <button v-for="{ group, id, name } in OPTIONS" :key="id" class="option" role="radio" :aria-checked="group === chosen" :tabindex="group === chosen ? 0 : -1" :data-test="`cool-${id}`" @click="choose(group)"><i aria-hidden="true"></i><span>{{ name }}</span></button>
    </div>
    <p class="now" role="status" data-test="cooling-now">{{ now }} <b v-if="later" data-test="cooling-later">{{ later }}</b></p>
  </div>
</template>

<style scoped>
.cooling { --edge-line: var(--line-strong); }
.paper .cooling { --edge-line: var(--paper-edge); }
.title { margin-bottom: var(--s-s); font-size: var(--t-title-s); }
.options { display: grid; grid-template-columns: repeat(6, 1fr); gap: var(--s-xs); }
.option { grid-column: span 2; display: flex; align-items: center; gap: var(--s-xs); min-width: 0; min-height: var(--target); padding: 0 6px; font-size: var(--t-legend); font-weight: 600; font-stretch: var(--w-narrow); line-height: var(--lh-title); border-radius: var(--radius); box-shadow: inset 0 0 0 1px var(--edge-line); }
.option:nth-child(-n + 2) { grid-column: span 3; padding: 0 var(--s-s); }
/* The dot says that only one of them holds. */
i { flex: none; width: 13px; height: 13px; border: 1.5px solid currentColor; border-radius: 50%; }
[aria-checked='true'] { color: var(--ink); background: var(--brass); }
.paper [aria-checked='true'] { color: var(--ivory); background: var(--leather) 0 0 / 256px; }
[aria-checked='true'] i { background: radial-gradient(currentColor 0 3.5px, #0000 4px); }
@media (hover: hover) { .option:not([aria-checked='true']):hover { background: #ffe9c414; } .paper .option:not([aria-checked='true']):hover { background: #5a1f4517; } }
.now { margin-top: var(--s-s); line-height: var(--lh-label); }
.now b { display: block; }
.phone .now { font-size: var(--t-legend); }
@media (max-width: 339px) { .option { font-stretch: var(--w-tight); } }
</style>
