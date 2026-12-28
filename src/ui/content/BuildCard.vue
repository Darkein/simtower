<script setup lang="ts">
import { computed } from 'vue'
import { formatCount, formatMoney } from '../../data/texts.ts'
import { paintTool, pictureScale, type BuildItem } from '../building.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import { isNight } from '../theme.ts'

/** One thing to build: its picture, its price, who wants it. Closed ones say why. */
const { item, isChosen } = defineProps<{ item: BuildItem; isChosen: boolean }>()
const emit = defineEmits<{ choose: []; ask: [] }>()
const { view } = useUi()
const subject = computed(() => `${item.id}-${isNight.value}`)
</script>

<template>
  <button v-if="item.lock" class="closed" aria-disabled="true" :title="item.about" :data-test="`build-${item.id}`" @click="emit('ask')"><AppIcon name="key" :size="28" /><span class="title">{{ item.name }}</span><span><template v-for="(line, index) in item.lock" :key="line"><br v-if="index > 0" /><FineText :text="line" /></template></span></button>
  <button v-else class="paper card" :aria-pressed="isChosen" :aria-disabled="item.isTooExpensive || undefined" :title="item.about" :data-test="`build-${item.id}`" @click="!item.isTooExpensive && emit('choose')">
    <span class="window"><PaintedCanvas :subject="subject" :paint="(canvas) => paintTool(view, canvas, item.tool, isNight)" :scale="pictureScale(item.tool)" /><span v-if="item.isTooExpensive" class="missing">Trop cher</span></span>
    <span class="name">{{ item.name }}</span>
    <DigitText :text="formatMoney(item.price)" class="price" />
    <span v-if="item.demand" class="pair"><span>Demande <b>{{ formatCount(item.demand.wanted) }}</b></span><span>Places <b>{{ formatCount(item.demand.offered) }}</b></span></span>
    <span v-else-if="item.perFloor" class="per-floor"><b>+ {{ formatMoney(item.perFloor) }}</b> par étage</span>
  </button>
</template>

<style scoped>
/* The same lines in every card: the picture, then the name, the price and one line for the demand. */
.card, .closed { flex: none; height: 70px; display: grid; grid-template: repeat(3, auto) / 46px minmax(0, 1fr); column-gap: 6px; align-content: center; padding: var(--s-xs); }
.window { position: relative; grid-row: 1 / 4; height: 62px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #1a120c; }
.name { font: 400 var(--t-title-xs)/var(--lh-title) var(--title); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: var(--s-hair); }
.price { justify-self: start; }
.desktop .price { font: 600 var(--t-text)/var(--lh-label) var(--text); color: var(--second); }
.pair, .per-floor { font-size: var(--t-legend); line-height: var(--lh-label); color: var(--second); white-space: nowrap; }
.pair { display: grid; grid-template-columns: 94px 1fr; font-stretch: var(--w-tight); }
:is(.pair, .per-floor) b { font-size: var(--t-text); font-weight: 600; color: var(--ink); }
.missing { position: absolute; inset: auto 0 0; padding: var(--s-hair) 0; text-align: center; font-size: var(--t-legend); font-weight: 600; line-height: var(--lh-label); color: var(--ivory); background: #150c07e6; }
.closed { font-size: var(--t-legend); line-height: var(--lh-label); color: #d5bcc7; cursor: not-allowed; border: 1px dashed #d5bcc780; border-radius: 3px; }
.closed .icon { grid-row: 1 / 4; place-self: center; }
.closed .title { font-size: var(--t-title-xs); line-height: var(--lh-title); color: var(--ivory); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: var(--s-hair); }
.night .card:not([aria-pressed='true'], [aria-disabled='true']) { filter: brightness(.93); }
@media (hover: hover) { .card:hover:not([aria-disabled='true']) { translate: 0 -2px; filter: none; } }
.card[aria-pressed='true'] { box-shadow: 0 0 0 3.5px var(--lamp), 0 0 0 5px #14060d, 0 14px 26px #000b, 0 0 34px #ffc77a4d; }
.card[aria-disabled='true'] { cursor: not-allowed; background-color: var(--card-off); background-blend-mode: multiply; box-shadow: 0 0 0 1px #0006; }
.card[aria-disabled='true'] .price { color: var(--loss); }
.card[aria-disabled='true'] .painted { filter: grayscale(.7) brightness(.55); }

/* Two lines on a phone. The drawer writes the demand of the chosen one below. */
.phone .card { width: auto; height: 58px; padding-right: var(--s-m); column-gap: var(--s-s); translate: none; grid-template: 1fr 1fr / 58px minmax(0, 1fr); align-content: stretch; }
.phone .window { grid-row: 1 / 3; height: 50px; }
.phone .name { align-self: end; }
.phone .price { --t: var(--n-m); padding-top: var(--s-hair); }
.phone .pair, .phone .per-floor { display: none; }
.phone .missing { inset: 0; padding: 0 var(--s-s); display: grid; place-items: center; font-size: var(--t-legend); font-stretch: var(--w-tight); line-height: var(--lh-title); background: #150c07b8; }
.phone .closed { width: auto; height: 58px; grid-template: auto auto / 28px minmax(0, 1fr); gap: var(--s-hair) var(--s-s); padding: 0 var(--s-s) 0 var(--s-xs); font-size: var(--t-legend); line-height: var(--lh-title); align-content: center; border: 0; }
.phone .closed .icon { grid-row: 1 / 3; place-self: center start; margin-left: calc(-1 * var(--s-hair)); width: 26px !important; height: 26px !important; }
.phone .closed .title { align-self: end; line-height: var(--lh-label); padding-bottom: 0; }
</style>
