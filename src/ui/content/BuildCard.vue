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
    <span class="window"><PaintedCanvas :subject="subject" :paint="(canvas) => paintTool(view, canvas, item.tool, isNight)" :scale="scale" /><span v-if="item.isTooExpensive" class="missing">Trop cher</span></span>
    <span class="name">{{ item.name }}</span>
    <DigitText :text="formatMoney(item.price)" class="price" />
    <span v-if="item.demand" class="pair"><span><DigitText :text="formatCount(item.demand.wanted)" />Demande</span><span><DigitText :text="formatCount(item.demand.offered)" />Places</span></span>
    <span v-else-if="item.perFloor" class="per-floor"><DigitText :text="`+ ${formatMoney(item.perFloor)}`" /> par étage</span>
  </button>
</template>

<style scoped>
.card { flex: none; min-width: 192px; padding: var(--s-s) var(--s-s) var(--s-m); display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
.card > :not(.window) { margin-left: var(--s-s); }
.window { position: relative; height: 80px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #1a120c; }
.name { font: 400 var(--t-title-s)/var(--lh-title) var(--title); margin-top: var(--s-m); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: var(--s-hair); }
.card > .price { --t: var(--n-xl); margin: var(--s-s) 0 var(--s-m) var(--s-s); justify-self: start; }
.pair { display: grid; grid-template-columns: 1fr 1fr; font-size: var(--t-text); line-height: var(--lh-title); color: var(--second); }
.pair .digits { --t: var(--n-m); display: block; margin-bottom: var(--s-xs); color: var(--ink); }
.per-floor { font-size: var(--t-text); line-height: var(--lh-title); margin-bottom: var(--s-m); color: var(--second); white-space: nowrap; }
.per-floor .digits { --t: var(--n-s); color: var(--ink); }
.missing { position: absolute; inset: auto 0 0; padding: var(--s-xs) 0 var(--s-xs); text-align: center; font-size: var(--t-text); font-weight: 600; line-height: var(--lh-label); color: var(--ivory); background: #150c07e6; }
.closed { flex: none; width: 132px; align-self: center; display: grid; gap: var(--s-s); padding-left: var(--s-s); line-height: var(--lh-label); color: #d5bcc7; cursor: not-allowed; }
.closed .icon { margin-left: calc(-1 * var(--s-hair)); }
.closed .title { color: var(--ivory); overflow-wrap: anywhere; }
.night .card:not([aria-pressed='true'], [aria-disabled='true']) { filter: brightness(.93); }
@media (hover: hover) { .card:hover:not([aria-disabled='true']) { translate: 0 -3px; filter: none; } }
.card[aria-pressed='true'] { translate: 0 -7px; box-shadow: 0 0 0 3.5px var(--lamp), 0 0 0 5px #14060d, 0 14px 26px #000b, 0 0 34px #ffc77a4d; }
.card[aria-disabled='true'] { cursor: not-allowed; background-color: var(--card-off); background-blend-mode: multiply; box-shadow: 0 0 0 1px #0006; }
.card[aria-disabled='true'] .price { color: var(--loss); }
.card[aria-disabled='true'] .painted { filter: grayscale(.7) brightness(.55); }
.compact .card { width: 174px; }
.compact .name { font-size: var(--t-title-s); }
.compact .per-floor { font-stretch: var(--w-narrow); }
.compact .per-floor { font-size: var(--t-legend); }
.compact .price { --t: var(--n-l) !important; }
.compact .window { height: 68px; }

/* Low cards: the picture beside the name and the price. The drawer writes the demand of the chosen one below. */
.phone .card { width: auto; height: 58px; padding: var(--s-xs) var(--s-m) var(--s-xs) var(--s-xs); translate: none; grid-template: 1fr 1fr / 58px minmax(0, 1fr); column-gap: var(--s-s); align-content: stretch; }
.phone .card > :not(.window) { margin: 0; }
.phone .window { grid-row: 1 / 3; height: 50px; }
.phone .name { align-self: end; font-size: var(--t-title-xs); }
.phone .card > .price { --t: var(--n-m); margin: 0; padding-top: var(--s-hair); }
.phone .pair, .phone .per-floor { display: none; }
.phone .missing { inset: 0; padding: 0 var(--s-s); display: grid; place-items: center; font-size: var(--t-legend); font-stretch: var(--w-tight); line-height: var(--lh-title); background: #150c07b8; }
.phone .closed { width: auto; height: 58px; grid-template: auto auto / 28px minmax(0, 1fr); gap: var(--s-hair) var(--s-s); padding: 0 var(--s-s) 0 var(--s-xs); font-size: var(--t-legend); line-height: var(--lh-title); align-content: center; }
.phone .closed .icon { grid-row: 1 / 3; align-self: center; width: 26px !important; height: 26px !important; }
.phone .closed .title { align-self: end; font-size: var(--t-title-xs); line-height: var(--lh-label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
