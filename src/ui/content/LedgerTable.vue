<script setup lang="ts">
import { debtText } from '../../data/texts.ts'
import { useStatus } from '../context.ts'
import DigitText from '../parts/DigitText.vue'
import { useReport } from '../report.ts'

const { days, lines, totals, debt } = useReport()
const status = useStatus()
</script>

<template>
  <p v-if="days.length === 0" class="empty">Le premier bilan arrive à minuit.</p>
  <table v-else>
    <thead><tr><th><span class="hidden-text">Ligne</span></th><th v-for="day in days" :key="day" scope="col">Jour {{ day }}</th></tr></thead>
    <tbody>
      <tr v-for="{ name, amounts } in lines" :key="name"><th scope="row">{{ name }}</th><td v-for="(amount, index) in amounts" :key="index"><DigitText :text="amount.text" :class="{ loss: amount.isLoss }" /></td></tr>
      <tr class="total"><th scope="row">Total</th><td v-for="(amount, index) in totals" :key="index"><DigitText :text="amount.text" :class="{ loss: amount.isLoss }" /></td></tr>
    </tbody>
  </table>
  <p v-if="debt" class="debt">{{ debtText(debt, status) }}</p>
</template>

<style scoped>
td, thead th + th { padding-left: var(--s-m); text-align: right; }
tbody th { white-space: nowrap; }
tbody tr { height: 46px; border-top: 1px solid var(--paper-line); }
td .digits { --t: var(--n-m); }
tbody .total { height: 62px; border-top: 4px double var(--gold); }
.total th { font: 400 var(--t-title)/var(--lh-title) var(--title); }
.total .digits { --t: var(--n-l); }
.debt { margin-top: var(--s-m); }
.compact .total .digits { --t: var(--n-m); }
/* The name above its amounts: millions do not fit beside it. */
.phone tr { display: flex; flex-wrap: wrap; }
.phone td, .phone thead th + th { flex: 1 1 0; padding-left: 0; }
.phone tbody th { flex: 0 0 100%; }
.phone thead th:first-child { display: none; }
.phone tbody tr { height: auto; padding: var(--s-xs) 0 var(--s-s); }
.phone tbody th { line-height: var(--lh-title); padding: 0 0 var(--s-xs); font-size: var(--t-legend); }
.phone thead th { font-size: var(--t-legend); font-weight: 600; }
.phone td .digits { --t: var(--n-s); }
.phone tbody .total { height: auto; }
.phone .total th { font: 700 var(--t-text)/var(--lh-title) var(--text); }
.phone .total .digits { --t: var(--n-s); }
</style>
