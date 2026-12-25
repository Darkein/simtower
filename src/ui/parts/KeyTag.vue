<script setup lang="ts">
import type { IconName } from '../icons.ts'
import AppIcon from './AppIcon.vue'
import DigitText from './DigitText.vue'

/** The leather label tied to a sheet: a floor number, or a pictogram. */
defineProps<{ floor?: string; icon?: IconName }>()
</script>

<template>
  <span class="key-tag">
    <svg class="string" viewBox="0 0 24 28" aria-hidden="true"><path d="M9 0Q7 16 12 27M16 0Q17 16 12 27" /></svg>
    <DigitText v-if="floor" :text="floor" :class="{ long: floor.length > 2 }" /><AppIcon v-else-if="icon" :name="icon" />
  </span>
</template>

<style scoped>
.key-tag { position: relative; width: 102px; height: 108px; margin-top: 18px; display: grid; justify-items: center; align-content: end; color: var(--ivory); background: radial-gradient(circle at 50% 13px, #e3d3b0 0 4px, #0000 4.6px), var(--leather) 0 0 / 256px; border-radius: 40% 40% 5px 5px / 34% 34% 5px 5px; box-shadow: inset 0 0 0 1px #14060d, 0 2px 4px #0006; }
.key-tag::after { content: ''; position: absolute; inset: 4px; border: 1px solid #d9b26f80; border-radius: inherit; }
.string { position: absolute; left: 39px; top: -18px; width: 24px; height: 28px; z-index: 1; fill: none; stroke: var(--cord); stroke-width: 2.4; stroke-linecap: round; }
.digits { --t: var(--n-3xl); margin-bottom: 13px; }
.digits.long { --t: var(--n-2xl); margin-bottom: 20px; }
.icon { width: 58px; height: 58px; margin-bottom: 16px; }
.phone .key-tag { width: 48px; height: 46px; margin-top: 9px; background: radial-gradient(circle at 50% 8px, #e3d3b0 0 2.6px, #0000 3.2px), var(--leather) 0 0 / 256px; }
.phone .key-tag::after { inset: 3px; }
.phone .string { left: 12px; top: -20px; }
.phone .digits { --t: var(--n-l); margin-bottom: 8px; }
.phone .digits.long { --t: var(--n-m); margin-bottom: 9px; }
.phone .icon { width: 25px; height: 25px; margin-bottom: 6px; }
.phone .unfolded .key-tag { width: 76px; height: 78px; margin-top: 15px; }
.phone .unfolded .string { left: 26px; top: -18px; }
.phone .unfolded .digits { --t: var(--n-2xl); margin-bottom: 10px; }
.phone .unfolded .digits.long { --t: var(--n-xl); margin-bottom: 15px; }
.phone .unfolded .icon { width: 40px; height: 40px; margin-bottom: 11px; }
</style>
