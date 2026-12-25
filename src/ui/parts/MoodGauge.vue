<script setup lang="ts">
/** A graduated line filled up to a value, with a mark at the limit. */
const { value, limit, isGood } = defineProps<{ value: number; limit: number; label: string; isGood: boolean }>()
</script>

<template>
  <div class="gauge" :class="{ good: isGood }" role="img" :aria-label="label" :style="{ '--value': `${Math.min(100, value)}%`, '--limit': `${limit}%` }"><i class="fill"></i><i class="limit"></i></div>
</template>

<style>
.gauge { position: relative; height: 23px; margin: var(--s-m) var(--s-hair) var(--s-xs); border-bottom: 1.5px solid var(--ink); background: linear-gradient(#6d583f, #6d583f) 100% 100% / 1px 12px no-repeat, repeating-linear-gradient(90deg, #6d583f 0 1px, #0000 1px 25%) 0 100% / calc(100% - 1px) 12px no-repeat, repeating-linear-gradient(90deg, #6d583f 0 1px, #0000 1px 5%) 0 100% / calc(100% - 1px) 6px no-repeat; }
.gauge .fill { position: absolute; left: 0; bottom: 0; width: var(--value); height: 14px; background: var(--loss); }
.gauge.good .fill { background: #5b4630; }
.gauge .limit { position: absolute; left: var(--limit); bottom: -4px; width: 3px; height: 27px; margin-left: -1px; background: var(--ink); }
</style>
