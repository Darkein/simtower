<script setup lang="ts">
import { computed } from 'vue'
import { formatCount, formatMoney } from '../../data/texts.ts'
import { paintTool, type BuildItem } from '../building.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import { isNight } from '../theme.ts'

/** One thing to build: its picture, its price, who wants it. Closed ones say why. */
const { item, isChosen, scale } = defineProps<{ item: BuildItem; isChosen: boolean; scale: number }>()
const emit = defineEmits<{ choose: [] }>()
const { view } = useUi()
const subject = computed(() => `${item.id}-${isNight.value}`)
</script>

<template>
  <button v-if="item.lock" class="closed" aria-disabled="true" :title="item.about" :data-test="`build-${item.id}`"><AppIcon name="key" :size="34" /><span class="title">{{ item.name }}</span><span><template v-for="(line, index) in item.lock" :key="line"><br v-if="index > 0" /><FineText :text="line" /></template></span></button>
  <button v-else class="paper card" :aria-pressed="isChosen" :aria-disabled="item.isTooExpensive || undefined" :title="item.about" :data-test="`build-${item.id}`" @click="!item.isTooExpensive && emit('choose')">
    <span class="window"><PaintedCanvas :subject="subject" :paint="(canvas) => paintTool(view, canvas, item.tool, isNight)" :scale="scale" /><span v-if="item.isTooExpensive" class="missing">Pas assez d’argent</span></span>
    <span class="name">{{ item.name }}</span>
    <DigitText :text="formatMoney(item.price)" class="price" />
    <span v-if="item.demand" class="pair"><span><DigitText :text="formatCount(item.demand.wanted)" />Demande</span><span><DigitText :text="formatCount(item.demand.offered)" />Places</span></span>
    <span v-else-if="item.perFloor" class="per-floor"><DigitText :text="`+ ${formatMoney(item.perFloor)}`" /> par étage</span>
  </button>
</template>

<style scoped>
.card { flex: none; width: 182px; padding: 6px 6px 12px; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
.card > :not(.window) { margin-left: 7px; }
.window { position: relative; height: 80px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #1a120c; }
.name { font: 400 var(--t-title-s)/1 var(--title); margin-top: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: 2px; }
.card > .price { --t: 43px; margin: 8px 0 12px 7px; justify-self: start; }
.pair { display: grid; grid-template-columns: 1fr 1fr; font-size: var(--t-note); line-height: 1; color: var(--second); }
.pair .digits { --t: 23px; display: block; margin-bottom: 5px; color: var(--ink); }
.per-floor { font-size: var(--t-note); line-height: 1; margin-bottom: 11px; color: var(--second); white-space: nowrap; }
.per-floor .digits { --t: 23px; color: var(--ink); }
.missing { position: absolute; inset: auto 0 0; padding: 4px 0 5px; text-align: center; font-size: var(--t-note); font-weight: 600; line-height: 1.2; color: var(--ivory); background: #150c07e6; }
.closed { flex: none; width: 132px; align-self: center; display: grid; gap: 7px; padding-left: 8px; line-height: 1.25; color: #d5bcc7; cursor: not-allowed; }
.closed .icon { margin-left: -3px; }
.closed .title { color: var(--ivory); overflow-wrap: anywhere; }
.night .card:not([aria-pressed='true'], [aria-disabled='true']) { filter: brightness(.93); }
@media (hover: hover) { .card:hover:not([aria-disabled='true']) { translate: 0 -3px; filter: none; } }
.card[aria-pressed='true'] { translate: 0 -7px; box-shadow: 0 0 0 3.5px var(--lamp), 0 0 0 5px #14060d, 0 14px 26px #000b, 0 0 34px #ffc77a4d; }
.card[aria-disabled='true'] { cursor: not-allowed; background-color: var(--card-off); background-blend-mode: multiply; box-shadow: 0 0 0 1px #0006; }
.card[aria-disabled='true'] .price { color: var(--loss); }
.card[aria-disabled='true'] .painted { filter: grayscale(.7) brightness(.55); }
.compact .card { width: 166px; }
.compact .name { font-size: 21px; }
.compact .per-floor { font-stretch: 88%; }
.compact .price { --t: 38px !important; }
.compact .window { height: 68px; }

/* Low cards: the picture beside the name and the price. The drawer writes the demand of the chosen one below. */
.phone .card { width: auto; height: 58px; padding: 4px; translate: none; grid-template: 1fr 1fr / 50px minmax(0, 1fr); column-gap: 8px; align-content: stretch; }
.phone .card > :not(.window) { margin: 0; }
.phone .window { grid-row: 1 / 3; height: 50px; }
.phone .name { align-self: end; font-size: 18px; }
.phone .card > .price { --t: 24px; margin: 0; padding-top: 3px; }
.phone .pair, .phone .per-floor { display: none; }
.phone .missing { inset: 0; padding: 0 2px; display: grid; place-items: center; font-size: 14px; font-stretch: 80%; line-height: 1; background: #150c07b8; }
.phone .closed { width: auto; height: 58px; grid-template: 1fr 1fr / 28px minmax(0, 1fr); gap: 0 6px; padding: 0 4px; font-size: 14px; line-height: 1.1; }
.phone .closed .icon { grid-row: 1 / 3; align-self: center; width: 26px !important; height: 26px !important; }
.phone .closed .title { align-self: end; font-size: 18px; line-height: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
