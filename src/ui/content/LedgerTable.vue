<script setup lang="ts">
import DigitText from '../parts/DigitText.vue'
import { useReport } from '../report.ts'

const { days, lines, totals, debt } = useReport()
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
  <p v-if="debt" class="debt">Dette restante : {{ debt }} (20 % des revenus la remboursent).</p>
</template>

<style scoped>
td, thead th + th { text-align: right; }
tbody tr { height: 46px; border-top: 1px solid var(--paper-line); }
td .digits { --t: 26px; }
tbody .total { height: 62px; border-top: 4px double var(--gold); }
.total th { font: 400 28px/1 var(--title); }
.total .digits { --t: 34px; }
.debt { margin-top: 12px; }
.compact .total .digits { --t: 28px; }
.phone table { table-layout: fixed; }
.phone th:first-child { width: 82px; }
.phone tbody tr { height: 34px; }
.phone tbody th { line-height: 1.1; padding: 4px 0; }
.phone thead th { font-size: 15px; font-weight: 600; }
.phone td .digits { --t: 21px; }
.phone tbody .total { height: 44px; }
.phone .total th { font: 700 16px/1 var(--text); }
.phone .total .digits { --t: 22px; letter-spacing: -.02em; }
</style>
