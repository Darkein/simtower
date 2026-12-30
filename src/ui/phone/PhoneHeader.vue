<script setup lang="ts">
import { computed } from 'vue'
import { DEMANDING_GAME, formatMoney } from '../../data/texts.ts'
import { useStatus, useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import ClockFace from '../parts/ClockFace.vue'
import DigitText from '../parts/DigitText.vue'
import { useShownMoney } from '../guide/celebrations.ts'
import { useSummary } from '../summary.ts'

/** One thin line: the hour and the money open the aims, the reputation opens the reviews. */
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
const toggle = (panel: 'goals' | 'reviews') => game.openPanel(game.ui.panel === panel ? undefined : panel)
const label = computed(() => [
  `Jour ${day.value}, ${clock.value}`, formatMoney(status.value.money), status.value.isDemanding && DEMANDING_GAME.name, weather.value?.name, aim.value.title, 'Voir les détails',
].filter(Boolean).join('. '))
</script>

<template>
  <header v-cover="'top'" class="walnut flat">
    <button class="aims" data-test="open-goals" :aria-expanded="game.ui.panel === 'goals'" :aria-label="label" @click="toggle('goals')">
      <span class="hour"><ClockFace :tick="status.tick" /><DigitText :text="clock" data-test="clock" /><AppIcon v-if="status.isDemanding" name="demanding" :size="18" class="demanding" data-test="demanding" /></span>
      <DigitText :text="formatMoney(money)" :class="{ 'loss-on-wood': money < 0 }" data-test="money" />
      <span v-if="left !== undefined" class="left">Reste <b>{{ formatMoney(left) }}</b></span>
      <span v-else class="more"><AppIcon v-if="weather" :name="weather.icon" :size="20" data-test="weather" /><AppIcon name="down" :size="16" /></span>
    </button>
    <button v-if="left === undefined" class="fame" data-test="open-reviews" :aria-expanded="game.ui.panel === 'reviews'" :aria-label="reputation ? `Avis. Réputation ${reputation} sur 5` : 'Avis. Aucun pour le moment'" @click="toggle('reviews')">
      <span class="plate"><AppIcon name="reviews" :size="20" />Avis<DigitText v-if="reputation" :text="reputation" /></span>
    </button>
  </header>
</template>

<style scoped>
header { position: absolute; inset: 0 0 auto; z-index: 2; display: flex; align-items: start; height: var(--head); padding-top: var(--safe-top); background: var(--header-glow), var(--walnut-flat) 0 0 / 1300px 300px; box-shadow: 0 1px #160c07, 0 2px 6px #0006; }
/* Taller than what it shows, for the finger. */
button { height: 44px; white-space: nowrap; }
.aims { flex: 1; padding: 0 var(--s-s) 0 calc(var(--edge) + var(--safe-left)); display: grid; align-items: baseline; justify-content: space-between; gap: var(--s-s); grid-auto-flow: column; align-content: center; }
.fame { min-width: 44px; padding-right: calc(var(--edge) + var(--safe-right)); }
/* The only raised part of the header: it leads somewhere. */
.plate { display: flex; align-items: baseline; gap: var(--s-xs); height: 32px; margin-bottom: 4px; padding: var(--s-xs) var(--s-s) 0; background: var(--leather) 0 0 / 256px; border-radius: var(--radius-l); box-shadow: inset 0 0 0 1px var(--line-strong), 0 1px 3px #0008; }
/* Without a number, there is no line of writing to share with it. */
.plate:not(:has(.digits)) { align-items: center; padding-top: 0; }
.fame[aria-expanded='true'] .plate { color: var(--lamp); box-shadow: inset 0 0 0 1.5px var(--lamp); }
.digits { --t: var(--n-m); padding-top: var(--s-hair); }
.hour, .more { display: flex; align-items: baseline; gap: var(--s-xs); }
.clock-face { width: 28px; height: 28px; }
:is(.clock-face, .icon) { align-self: center; }
.fame, .left { font-size: var(--t-legend); font-stretch: var(--w-snug); }
.fame { font-weight: 600; }
.icon { color: var(--lamp); }
.landscape header { right: auto; border-radius: 0 0 var(--radius-l) 0; }
.landscape .aims { gap: var(--s-xl); }
/* An unfolded sheet needs this place. */
.landscape:has(.sheet.unfolded) .fame, .landscape:has(.sheet.unfolded) .left { display: none; }
.narrow .aims { gap: var(--s-xs); }
/* The weather needs this place. */
.narrow .more .icon + .icon { display: none; }
/* The sheet that it opens says it too. */
@media (max-width: 429px) { .hour .demanding { display: none; } }
@media (max-width: 339px) { .clock-face { display: none; } }
</style>
