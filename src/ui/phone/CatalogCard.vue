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

/** One thing to build, in the large drawer: with room for its description, even when it is closed. */
const { item, isChosen } = defineProps<{ item: BuildItem; isChosen: boolean }>()
const emit = defineEmits<{ choose: [] }>()
const { view } = useUi()
const subject = computed(() => `${item.id}-${isNight.value}`)
const isDisabled = computed(() => item.isTooExpensive || item.lock !== undefined)
</script>

<template>
  <button :class="item.lock ? 'closed' : 'paper'" :aria-pressed="item.lock ? undefined : isChosen" :aria-disabled="isDisabled || undefined" :data-test="`build-${item.id}`" @click="!isDisabled && emit('choose')">
    <span class="window"><PaintedCanvas :subject="subject" :paint="(canvas) => paintTool(view, canvas, item.tool, isNight)" :scale="pictureScale(item.tool)" /><span v-if="item.lock" class="lock"><AppIcon name="key" :size="30" /></span><span v-else-if="item.isTooExpensive" class="missing">Trop cher</span></span>
    <span class="name"><FineText :text="item.name" /></span>
    <span v-if="item.lock" class="reason"><template v-for="(line, index) in item.lock" :key="line"><br v-if="index > 0" /><FineText :text="line" /></template></span>
    <template v-else>
      <DigitText :text="formatMoney(item.price)" class="price" />
      <span v-if="item.perFloor">+ {{ formatMoney(item.perFloor) }} par étage</span>
      <span v-if="item.demand">{{ formatCount(item.demand.wanted) }} demandes, {{ formatCount(item.demand.offered) }} places</span>
    </template>
    <span class="about"><FineText :text="item.about" /></span>
  </button>
</template>

<style scoped>
button { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--s-xs); padding: var(--s-xs) var(--s-xs) var(--s-s); font-size: var(--t-legend); line-height: var(--lh-label); border-radius: 3px; }
button > :not(.window) { margin: 0 var(--s-s); }
.window { position: relative; height: 66px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #1a120c; }
.name { font: 400 var(--t-title-s)/var(--lh-title) var(--title); padding-top: var(--s-xs); }
.price { --t: var(--n-m); justify-self: start; padding-top: var(--s-hair); }
.about { color: var(--second); }
.lock, .missing { position: absolute; inset: 0; display: grid; place-items: center; color: var(--ivory); background: #150c07b8; }
.missing { font-size: var(--t-text); font-weight: 600; }
.closed { color: #d5bcc7; box-shadow: inset 0 0 0 1px var(--line); }
.closed .name { color: var(--ivory); }
.closed .about { color: inherit; }
.closed .reason { font-weight: 600; color: var(--lamp); }
.paper[aria-pressed='true'] { box-shadow: 0 0 0 3.5px var(--lamp), 0 0 0 5px #14060d; }
.paper[aria-disabled='true'] { background-color: var(--card-off); background-blend-mode: multiply; }
.paper[aria-disabled='true'] .price { color: var(--loss); }
</style>
