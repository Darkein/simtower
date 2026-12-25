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
      <span v-if="isShort && detail.factors.length > 0" class="cause" :class="detail.factors[0].points < 0 ? 'loss' : 'plus'"><DigitText :text="formatSigned(detail.factors[0].points)" :size="34" /><span>{{ CAUSE_NAMES[detail.factors[0].cause] }}</span></span>
    </p>
    <MoodGauge :value="detail.mood" :limit="MOOD_LIMIT" :is-good="isGood" :label="`${detail.mood} sur 100, mécontents sous ${MOOD_LIMIT}`" />
    <ul v-if="!isShort">
      <li v-for="{ cause, points } in detail.factors" :key="cause"><DigitText :text="formatSigned(points)" :class="points < 0 ? 'loss' : 'plus'" /><span>{{ CAUSE_NAMES[cause] }}</span></li>
      <li v-if="detail.factors.length === 0" class="nothing">{{ CAUSE_NAMES.neutral }}</li>
    </ul>
  </div>
</template>

<style scoped>
.mood { margin-top: 20px; }
p { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; }
.value { --t: 80px; margin-left: -2px; }
.title { display: block; font-size: 29px; margin-bottom: 6px; }
ul { margin-top: 14px; }
li { display: grid; grid-template-columns: 58px 1fr; gap: 12px; align-items: center; min-height: 29px; }
li .digits { --t: 27px; justify-self: end; }
li:first-child { min-height: 40px; font-size: 18px; font-weight: 600; }
li:first-child .digits { --t: 44px; }
li.nothing { display: block; padding-top: 8px; }
.cause { display: grid; justify-items: end; gap: 4px; }
.cause > span:last-child { color: var(--ink); font-weight: 600; line-height: 1.1; }
.phone .mood { margin-top: 4px; }
.phone .value { --t: 58px; }
.phone .title { font-size: 26px; margin-bottom: 4px; }
.phone ul { display: grid; grid-template-columns: 1fr auto; column-gap: 12px; }
.phone li, .phone li:first-child { min-height: 30px; grid-template-columns: 42px 1fr; gap: 8px; font-size: 16px; font-weight: 500; }
.phone li:first-child .digits { --t: 27px; }
.phone .short { margin-top: 0; }
.short p { gap: 10px; }
.phone .short .value { --t: 36px; }
.phone .short .title { font-size: 21px; margin: 0; }
.short .title + .second { display: none; }
.short .cause { grid-auto-flow: column; align-items: center; gap: 7px; font-size: 15px; }
.short .cause .digits { --t: 26px !important; }
.short :deep(.gauge) { height: 14px; margin: 5px 1px 4px; }
</style>
