<script setup lang="ts">
import DigitText from './DigitText.vue'

defineProps<{ label: string }>()
/** From 0 to 1. */
const volume = defineModel<number>({ required: true })
/** A finger that starts here to scroll the menu changes nothing. */
let before = volume.value
const percent = () => Math.round(volume.value * 100)
</script>

<template>
  <label class="slider">
    <span>{{ label }}</span>
    <output><DigitText :text="percent()" size="m" /> sur 100</output>
    <input type="range" :aria-label="label" min="0" max="100" step="5" :value="percent()" :style="{ '--value': `${percent()}%` }" @pointerdown="before = volume" @pointercancel="volume = before" @input="volume = Number(($event.target as HTMLInputElement).value) / 100" />
  </label>
</template>

<style scoped>
.slider { display: grid; grid-template-columns: 1fr auto; align-items: end; column-gap: var(--s-m); margin-top: var(--s-s); }
output { font-weight: 600; }
input { grid-column: 1 / -1; appearance: none; width: 100%; height: 44px; background: none; touch-action: pan-y; cursor: pointer; border-radius: var(--radius); }
input:focus-visible { outline: none; box-shadow: none; }
input:focus-visible::-webkit-slider-thumb { outline: 3px solid var(--ring); outline-offset: 2px; }
input:focus-visible::-moz-range-thumb { outline: 3px solid var(--ring); outline-offset: 2px; }
input::-webkit-slider-runnable-track { height: 14px; border-bottom: 1.5px solid var(--ink); background: linear-gradient(#5b4630, #5b4630) 0 0 / var(--value) 100% no-repeat, repeating-linear-gradient(90deg, #6d583f 0 1px, #0000 1px 10%) 0 100% / calc(100% - 1px) 8px no-repeat; }
input::-moz-range-track { height: 14px; border-bottom: 1.5px solid var(--ink); background: linear-gradient(#5b4630, #5b4630) 0 0 / var(--value) 100% no-repeat, repeating-linear-gradient(90deg, #6d583f 0 1px, #0000 1px 10%) 0 100% / calc(100% - 1px) 8px no-repeat; }
input::-webkit-slider-thumb { appearance: none; width: 24px; height: 34px; margin-top: -11px; border: 1.5px solid #14060d; border-radius: 12px 12px 4px 4px; background: linear-gradient(#e3d3b0, #e3d3b0) 50% 60% / 2px 12px no-repeat, var(--leather) 0 0 / 256px; box-shadow: var(--shadow-low); }
input::-moz-range-thumb { width: 21px; height: 31px; border: 1.5px solid #14060d; border-radius: 12px 12px 4px 4px; background: linear-gradient(#e3d3b0, #e3d3b0) 50% 60% / 2px 12px no-repeat, var(--leather) 0 0 / 256px; }
</style>
