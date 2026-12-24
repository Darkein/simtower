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
.digits { --t: 84px; margin-bottom: 13px; }
.digits.long { --t: 62px; margin-bottom: 20px; }
.icon { width: 58px; height: 58px; margin-bottom: 16px; }
.phone .key-tag { width: 60px; height: 54px; margin-top: 14px; }
.phone .string { left: 18px; top: -20px; }
.phone .digits { --t: 38px; margin-bottom: 7px; }
.phone .digits.long { --t: 34px; margin-bottom: 9px; }
.phone .icon { width: 30px; height: 30px; margin-bottom: 7px; }
.phone .unfolded .key-tag { width: 76px; height: 78px; margin-top: 15px; }
.phone .unfolded .string { left: 26px; top: -18px; }
.phone .unfolded .digits { --t: 58px; margin-bottom: 10px; }
.phone .unfolded .digits.long { --t: 45px; margin-bottom: 15px; }
.phone .unfolded .icon { width: 40px; height: 40px; margin-bottom: 11px; }
</style>
