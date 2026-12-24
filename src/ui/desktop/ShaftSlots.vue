<script setup lang="ts">
import type { ShaftDetail } from '../../worker/protocol.ts'
import DigitText from '../parts/DigitText.vue'
import DropDown from '../parts/DropDown.vue'
import MoodGauge from '../parts/MoodGauge.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import { PRIORITY_OPTIONS, WAIT_LIMIT, useShaft } from '../shafts.ts'

/** Wait and priority of the free cars, part of the day by part of the day. */
const { detail } = defineProps<{ detail: ShaftDetail }>()
const { slots, busiest, setPriority } = useShaft(() => detail)
/** The gauge is full at twice the limit, unless a wait goes further. */
const scale = () => Math.max(WAIT_LIMIT * 2, ...detail.slotWait)
</script>

<template>
  <div class="section">
    <p class="title">Attente moyenne et priorité</p>
    <p class="legend"><span class="second"><template v-if="detail.boardings > 0">Moyennes d'hier.<br />Le trait marque {{ WAIT_LIMIT }} min.</template><template v-else>Pas encore de trajet mesuré.</template></span><span>Priorité des<br />cabines libres</span></p>
    <ul>
      <li v-for="{ index, name, hours, minutes, wait, isLong, priority } in slots" :key="index">
        <span><b>{{ name }}</b><span class="second">{{ hours }}</span></span>
        <template v-if="detail.boardings > 0">
          <MoodGauge :value="(wait / scale()) * 100" :limit="(WAIT_LIMIT / scale()) * 100" :is-good="!isLong" :label="`${minutes} minutes, limite ${WAIT_LIMIT}`" />
          <span class="minutes" :class="{ loss: isLong }"><ProblemSign v-if="isLong" kind="wait" :size="18" /><DigitText :text="minutes" /> min</span>
        </template>
        <DropDown :options="PRIORITY_OPTIONS" :chosen="priority" :label="`Priorité, ${name.toLowerCase()}`" :data-test="`priority-${index}`" class="choice" @choose="(value) => setPriority(index, value)" />
      </li>
    </ul>
    <p v-if="busiest" class="busiest">{{ busiest }}</p>
  </div>
</template>

<style scoped>
.section { border-top: 0; margin-top: 4px; }
.legend { display: grid; grid-template-columns: 1fr 108px; gap: 12px; margin: -4px 0 8px; line-height: 1.25; }
li { display: grid; grid-template-columns: 78px 1fr 88px 108px; gap: 12px; align-items: center; min-height: 58px; border-top: 1px solid var(--paper-line); }
li b, li .second { display: block; line-height: 1.2; }
.choice { grid-column: 4; }
.gauge { margin: 0 0 8px; }
.minutes { display: flex; align-items: baseline; justify-content: flex-end; gap: 4px; white-space: nowrap; }
.minutes .digits { --t: 27px; }
.minutes.loss { font-weight: 700; }
.minutes .sign { align-self: center; }
.busiest { border-top: 1px solid var(--paper-line); padding-top: 10px; }
</style>
