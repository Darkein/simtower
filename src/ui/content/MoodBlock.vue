<script setup lang="ts">
import { computed } from 'vue'
import { CAUSE_NAMES, formatRating, formatSigned, hotText, missingText } from '../../data/texts.ts'
import { ratingFrom } from '../../data/balance.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import MoodGauge from '../parts/MoodGauge.vue'
import { MOOD_LIMIT } from '../rooms.ts'

/** What people inside feel, why, and what they look for. The player finds the remedy. */
const { detail } = defineProps<{ detail: RoomDetail }>()
const nameOf = (cause: RoomDetail['factors'][number]['cause']) => (cause === 'heat' && detail.coolness !== undefined ? hotText(detail.coolness) : CAUSE_NAMES[cause])
const isGood = computed(() => detail.mood! >= MOOD_LIMIT)
</script>

<template>
  <div v-if="detail.mood !== undefined" class="mood">
    <p class="head">
      <DigitText :text="detail.mood" class="value" :class="{ loss: !isGood }" />
      <span><b class="title">Humeur</b><span class="second">Vaut {{ formatRating(ratingFrom(detail.mood)) }} sur 5</span></span>
    </p>
    <MoodGauge :value="detail.mood" :limit="MOOD_LIMIT" :is-good="isGood" :label="`${detail.mood} sur 100, mécontents sous ${MOOD_LIMIT}`" />
    <ul>
      <li v-for="{ cause, points } in detail.factors" :key="cause"><DigitText :text="formatSigned(points)" :class="points < 0 ? 'loss' : 'plus'" /><span>{{ nameOf(cause) }}</span></li>
      <li v-if="detail.factors.length === 0" class="nothing">{{ CAUSE_NAMES.neutral }}</li>
    </ul>
    <p v-if="detail.missing.length > 0" class="missing" data-test="missing">{{ missingText(detail.missing) }}</p>
  </div>
</template>

<style scoped>
.mood { margin-top: var(--s-m); }
.head { display: grid; grid-template-columns: auto 1fr; gap: var(--s-m); align-items: center; }
.value { --t: var(--n-xl); }
.title { display: block; font-size: var(--t-title-s); }
ul { margin-top: var(--s-s); }
/* The cause on the left, its points on the right, like every other line of the sheet. */
li { display: flex; flex-direction: row-reverse; justify-content: space-between; align-items: center; min-height: var(--h-line); }
.missing { margin-top: var(--s-s); line-height: var(--lh-label); }
li + li { border-top: 1px solid var(--paper-line); }
.phone .mood { margin-top: var(--s-xs); }
.phone .head { gap: var(--s-l); }
.phone ul { margin-top: var(--s-l); }
.phone .value { --t: var(--n-2xl); margin-left: calc(-1 * var(--s-hair)); }
.phone .title { font-size: var(--t-title); margin-bottom: var(--s-xs); }
.phone ul { display: grid; grid-template-columns: 1fr; column-gap: var(--s-m); }
.phone li { display: grid; grid-template-columns: 42px 1fr; gap: var(--s-s); align-items: baseline; align-content: center; border: 0; }
.phone li .digits { --t: var(--n-m); justify-self: end; }
.phone li.nothing { display: block; padding-top: var(--s-s); }
</style>
