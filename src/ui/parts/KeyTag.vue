<script setup lang="ts">
import type { IconName } from '../icons.ts'
import AppIcon from './AppIcon.vue'
import DigitText from './DigitText.vue'

/** The leather label tied to a sheet: a floor number, or a pictogram. */
defineProps<{ floor?: string; icon?: IconName }>()
</script>

<template>
  <span class="key-tag" :class="{ wide: floor && floor.length > 3 }">
    <svg class="string" viewBox="0 0 24 28" aria-hidden="true"><path d="M9 0Q7 16 12 27M16 0Q17 16 12 27" /></svg>
    <DigitText v-if="floor" :text="floor" :class="{ long: floor.length > 2 }" /><AppIcon v-else-if="icon" :name="icon" />
  </span>
</template>

<style scoped>
.key-tag { position: relative; width: 48px; height: 46px; margin-top: 9px; display: grid; justify-items: center; align-content: end; color: var(--ivory); background: radial-gradient(circle at 50% 8px, #e3d3b0 0 2.6px, #0000 3.2px), var(--leather) 0 0 / 256px; border-radius: 40% 40% 5px 5px / 34% 34% 5px 5px; box-shadow: inset 0 0 0 1px #14060d, 0 2px 4px #0006; }
.key-tag::after { content: ''; position: absolute; inset: 3px; border: 1px solid #d9b26f80; border-radius: inherit; }
.string { position: absolute; left: calc(50% - 12px); top: -20px; width: 24px; height: 28px; z-index: 1; fill: none; stroke: var(--cord); stroke-width: 2.4; stroke-linecap: round; }
/* The tag hangs 9 px under the edge of the sheet: its string starts there, not on the tower. */
.phone .string { clip-path: inset(11px 0 0); }
.digits { --t: var(--n-l); margin-bottom: 8px; }
.digits.long { --t: var(--n-m); margin-bottom: 9px; }
/* « 12-13 », the floors of a tall room. */
.wide { width: 60px; }
.wide .digits { --t: var(--n-s); margin-bottom: 11px; }
.icon { width: 25px; height: 25px; margin-bottom: 6px; }
</style>
