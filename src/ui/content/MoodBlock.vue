<script setup lang="ts">
import { computed } from 'vue'
import { CAUSE_NAMES, formatSigned } from '../../data/texts.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import MoodGauge from '../parts/MoodGauge.vue'
import { MOOD_LIMIT } from '../rooms.ts'

/** `isShort` keeps the strongest cause only, on the short sheets of the phone. */
const { detail, isShort = false } = defineProps<{ detail: RoomDetail; isShort?: boolean }>()
const isGood = computed(() => detail.mood! >= MOOD_LIMIT)
</script>

<template>
  <div v-if="detail.mood !== undefined" class="mood" :class="{ short: isShort }">
    <p>
      <DigitText :text="detail.mood" class="value" :class="{ loss: !isGood }" />
      <span><b class="title">Humeur</b><span class="second">Mécontents sous {{ MOOD_LIMIT }}</span></span>
      <span v-if="isShort && detail.factors.length > 0" class="cause" :class="detail.factors[0].points < 0 ? 'loss' : 'plus'"><DigitText :text="formatSigned(detail.factors[0].points)" size="l" /><span>{{ CAUSE_NAMES[detail.factors[0].cause] }}</span></span>
    </p>
    <MoodGauge :value="detail.mood" :limit="MOOD_LIMIT" :is-good="isGood" :label="`${detail.mood} sur 100, mécontents sous ${MOOD_LIMIT}`" />
    <ul v-if="!isShort">
      <li v-for="{ cause, points } in detail.factors" :key="cause"><DigitText :text="formatSigned(points)" :class="points < 0 ? 'loss' : 'plus'" /><span>{{ CAUSE_NAMES[cause] }}</span></li>
      <li v-if="detail.factors.length === 0" class="nothing">{{ CAUSE_NAMES.neutral }}</li>
    </ul>
  </div>
</template>

<style scoped>
.mood { margin-top: var(--s-xl); }
p { display: grid; grid-template-columns: auto 1fr auto; gap: var(--s-l); align-items: center; }
.value { --t: var(--n-3xl); margin-left: calc(-1 * var(--s-hair)); }
.title { display: block; font-size: var(--t-title-l); margin-bottom: var(--s-s); }
ul { margin-top: var(--s-l); }
li { display: grid; grid-template-columns: 58px 1fr; gap: var(--s-m); align-items: baseline; min-height: var(--h-line); align-content: center; }
li .digits { --t: var(--n-m); justify-self: end; }
li:first-child { min-height: var(--target); font-size: var(--t-strong); font-weight: 600; }
li:first-child .digits { --t: var(--n-l); }
li.nothing { display: block; padding-top: var(--s-s); }
.cause { display: grid; justify-items: end; gap: var(--s-xs); }
.cause > span:last-child { color: var(--ink); font-weight: 600; line-height: var(--lh-title); }
.phone .mood { margin-top: var(--s-xs); }
.phone .value { --t: var(--n-2xl); }
.phone .title { font-size: var(--t-title); margin-bottom: var(--s-xs); }
.phone ul { display: grid; grid-template-columns: 1fr; column-gap: var(--s-m); }
.phone li, .phone li:first-child { min-height: var(--h-line); grid-template-columns: 42px 1fr; gap: var(--s-s); font-size: var(--t-text); font-weight: 500; }
.phone li:first-child .digits { --t: var(--n-m); }
.phone .short { margin-top: 0; }
.short p { gap: var(--s-s); align-items: baseline; }
.phone .short .value { --t: var(--n-l); }
.phone .short .title { font-size: var(--t-title-s); margin: 0; }
.short .title + .second { display: none; }
.short .cause { grid-auto-flow: column; align-items: baseline; gap: var(--s-s); font-size: var(--t-legend); }
.short .cause .digits { --t: var(--n-m) !important; }
.short :deep(.gauge) { height: 14px; margin: var(--s-xs) var(--s-hair) var(--s-xs); }
</style>
