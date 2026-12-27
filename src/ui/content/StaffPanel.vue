<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import { useUi } from '../context.ts'
import DigitText from '../parts/DigitText.vue'
import { useRequests } from '../requests.ts'
import { useStaff } from '../staff.ts'
import RequestTicket from './RequestTicket.vue'
import TradeRow from './TradeRow.vue'

/** What the staff costs and how it feels, the trades in conflict first. */
const { game } = useUi()
const { cards } = useRequests()
const { lines, payroll, employees, unpaid, withoutBreakRoom } = useStaff()
const conflicts = computed(() => cards.value.filter(({ conflict }) => conflict))

/** A conflict sends the player to the pay of its trade. The panel has first gone back to its top. */
const panel = useTemplateRef('panel')
onMounted(async () => {
  const trade = game.ui.staffTrade
  if (!trade) return
  game.ui.staffTrade = undefined
  await nextTick()
  const row = panel.value?.querySelector(`[data-test="trade-${trade}"]`)
  const scrolled = panel.value?.closest('.scrolls')
  if (row && scrolled) scrolled.scrollTop += row.getBoundingClientRect().top - scrolled.getBoundingClientRect().top
})
</script>

<template>
  <div ref="panel" class="staff-panel" data-test="staff-panel">
    <RequestTicket v-for="card in conflicts" :key="card.id" :card="card" />
    <section class="paper wages">
      <p class="total"><span><b class="title">Salaires par jour</b><span class="second">{{ employees }}, payés à minuit</span></span><DigitText :text="payroll" size="m" data-test="payroll" /></p>
      <p v-if="unpaid" class="loss warning" data-test="wages-unpaid">{{ unpaid }}</p>
      <p v-if="withoutBreakRoom" class="warning" data-test="without-break-room">{{ withoutBreakRoom }}</p>
      <p class="second legend">Moral, puis moral prévu. Sous 40 : démissions et préavis de grève.</p>
      <ul><TradeRow v-for="line in lines" :key="line.trade" :line="line" /></ul>
    </section>
  </div>
</template>

<style scoped>
.staff-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-m); }
.wages { padding: var(--pad-card) var(--pad-card) 0; }
.total { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: var(--s-s); padding-bottom: var(--s-s); border-bottom: 4px double var(--gold); }
.total .title { display: block; font-size: var(--t-title-s); }
.warning { margin-top: var(--s-s); font-weight: 600; line-height: var(--lh-label); }
.legend { margin-top: var(--s-s); font-size: var(--t-legend); line-height: var(--lh-label); }
</style>
