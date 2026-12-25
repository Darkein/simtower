<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import { useStatus, useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import ClockFace from '../parts/ClockFace.vue'
import DigitText from '../parts/DigitText.vue'
import { useShownMoney } from '../guide/celebrations.ts'
import { useSummary } from '../summary.ts'

/** One thin line: the hour, the money, the reputation. A touch opens the rest. */
const { game, view, vCover } = useUi()
const status = useStatus()
const { clock, day, weather, reputation, aim } = useSummary()
/** Climbs when a gain arrives. */
const money = useShownMoney()
/** What would be left once the ghost is built. */
const left = computed(() => {
  const placement = view.placement.value
  return placement?.command && placement.canConfirm ? status.value.money - placement.cost : undefined
})
const label = computed(() => [
  `Jour ${day.value}, ${clock.value}`, formatMoney(status.value.money), reputation.value ? `réputation ${reputation.value} sur 5` : 'pas encore d’avis', weather.value?.name, aim.value.title, 'Voir les détails',
].filter(Boolean).join('. '))
</script>

<template>
  <header v-cover="'top'" class="walnut flat">
    <button data-test="open-goals" :aria-expanded="game.ui.panel === 'goals'" :aria-label="label" @click="game.openPanel(game.ui.panel === 'goals' ? undefined : 'goals')">
      <span class="hour"><ClockFace :tick="status.tick" /><DigitText :text="clock" data-test="clock" /></span>
      <DigitText :text="formatMoney(money)" :class="{ 'loss-on-wood': money < 0 }" data-test="money" />
      <span v-if="left !== undefined" class="left">Reste <b>{{ formatMoney(left) }}</b></span>
      <span v-else class="fame"><AppIcon v-if="weather" :name="weather.icon" :size="20" data-test="weather" /><template v-if="reputation"><DigitText :text="reputation" />sur 5</template><AppIcon name="down" :size="16" /></span>
    </button>
  </header>
</template>

<style scoped>
header { position: absolute; inset: 0 0 auto; z-index: 2; height: var(--head); padding-top: var(--safe-top); background: var(--header-glow), var(--walnut-flat) 0 0 / 1300px 300px; box-shadow: 0 1px #160c07, 0 2px 6px #0006; }
/* Taller than what it shows, for the finger. */
button { width: 100%; height: 44px; padding: 0 calc(var(--edge) + var(--safe-right)) 0 calc(var(--edge) + var(--safe-left)); display: grid; align-items: baseline; justify-content: space-between; gap: var(--s-s); white-space: nowrap; grid-auto-flow: column; align-content: center; }
.digits { --t: var(--n-m); padding-top: var(--s-hair); }
.hour, .fame { display: flex; align-items: baseline; gap: var(--s-xs); }
.clock-face { width: 28px; height: 28px; }
:is(.clock-face, .fame .icon) { align-self: center; }
.fame, .left { font-size: var(--t-legend); font-stretch: var(--w-snug); }
.fame .icon { color: var(--lamp); }
.landscape header { right: auto; border-radius: 0 0 var(--radius-l) 0; }
.landscape button { gap: var(--s-xl); }
/* An unfolded sheet needs this place. */
.landscape:has(.sheet.unfolded) .fame { display: none; }
.narrow button { gap: var(--s-xs); }
@media (max-width: 339px) { .clock-face { display: none; } }
</style>
