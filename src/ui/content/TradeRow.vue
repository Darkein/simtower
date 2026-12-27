<script setup lang="ts">
import DigitText from '../parts/DigitText.vue'
import ChoiceRow from '../parts/ChoiceRow.vue'
import AppIcon from '../parts/AppIcon.vue'
import { useStaff, type TradeLine } from '../staff.ts'

/** One trade: how many, how they feel and why, and the three pays with what each costs in a day. */
const { line } = defineProps<{ line: TradeLine }>()
const { setPay } = useStaff()
</script>

<template>
  <li class="trade" :data-test="`trade-${line.trade}`">
    <p class="row"><b class="title">{{ line.name }}</b><span :class="{ loss: line.hasVacancies }" data-test="people">{{ line.people }}</span></p>
    <p class="morale">
      <span class="hidden-text">Moral </span><DigitText :text="line.morale" size="m" :class="{ loss: line.isAngry }" data-test="morale" />
      <template v-if="line.expected"><AppIcon name="right" :size="16" /><span class="hidden-text">, bientôt </span><DigitText :text="line.expected.value" size="m" :class="{ loss: line.expected.isAngry, plus: !line.expected.isAngry && line.expected.isBetter }" data-test="expected-morale" /></template>
      <span class="second cause">{{ line.cause }}</span>
    </p>
    <ChoiceRow :label="`Paie, ${line.name.toLowerCase()}`" :options="line.pays" :chosen="line.pay" :data-test="`pay-${line.trade}`" @choose="(pay) => setPay(line.trade, pay)" />
    <p v-if="line.payNote" class="second note" data-test="pay-note">{{ line.payNote }}</p>
  </li>
</template>

<style scoped>
.trade { padding: var(--s-m) 0; line-height: var(--lh-label); }
.trade + .trade { border-top: 1px solid var(--paper-line); }
.title { font-size: var(--t-title-s); }
.row > span { font-size: var(--t-legend); white-space: nowrap; }
.row > .loss { font-weight: 600; }
.morale { display: flex; align-items: baseline; gap: var(--s-xs); margin: var(--s-s) 0; }
.morale .icon { align-self: center; }
.cause { margin-left: auto; font-size: var(--t-legend); text-align: right; }
.note { margin-top: var(--s-xs); font-size: var(--t-legend); }
</style>
