<script setup lang="ts">
import { computed } from 'vue'
import { OVERLAY_TEXTS, formatMoney, formatSigned } from '../../data/texts.ts'
import type { Panel } from '../../game.ts'
import { useStatus, useUi } from '../context.ts'
import { useShownMoney } from '../guide/celebrations.ts'
import { layout } from '../layout.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import ClockFace from '../parts/ClockFace.vue'
import DigitText from '../parts/DigitText.vue'
import { useRequests } from '../requests.ts'
import { useSummary } from '../summary.ts'
import { useWholeTower } from '../wholeTower.ts'
import AimBlock from './AimBlock.vue'
import KeyBoard from './KeyBoard.vue'
import OfferButtons from './OfferButtons.vue'
import SpeedButtons from './SpeedButtons.vue'

/** Three zones: the top and the bottom never move, only the aims in between stretch. */
const { game, vCover } = useUi()
const status = useStatus()
const { clock, day, place, weekPart, weather, dailyResult, otherGoals, aim } = useSummary()
const { canChoosePolicy, canTakeLoan } = useOffers()
const { cards, countLabel, newMark, placelessIncident } = useRequests()
const { toggleRequests, closeRequests } = useWholeTower()
const hasOffer = computed(() => canChoosePolicy.value || canTakeLoan.value)
const isTight = computed(() => hasOffer.value || (layout.isCompact && aim.value.details.length === 0 && otherGoals.value.length > 1))
/** From 1 000 000 €, the amount no longer fits at full size. */
const LONG_MONEY = 1_000_000
const money = useShownMoney()
const isMoneyLong = computed(() => Math.abs(money.value) >= LONG_MONEY)

function toggle(panel: Panel): void {
  const next = game.ui.panel === panel ? undefined : panel
  if (game.ui.panel === 'requests') closeRequests()
  game.openPanel(next)
}
const toggleDialog = (dialog: 'report' | 'menu') => (game.ui.dialog = game.ui.dialog === dialog ? undefined : dialog)
</script>

<template>
  <aside v-cover="'left'" class="walnut column" aria-label="Commandes">
    <div class="top">
      <div class="moment">
        <ClockFace :tick="status.tick" />
        <p class="date"><span>{{ place }},</span><span>{{ weekPart }}</span><span class="day" data-test="day">Jour {{ day }}</span></p>
        <p class="time" data-test="clock"><DigitText :text="clock" /></p>
        <p class="weather" :title="weather?.about" data-test="weather"><template v-if="weather"><AppIcon :name="weather.icon" />{{ weather.name }}</template></p>
      </div>
      <SpeedButtons />
      <div class="money" title="Argent disponible, et résultat du dernier jour complet hors travaux">
        <p data-test="money" :class="{ long: isMoneyLong }"><DigitText :text="formatMoney(money)" /></p>
        <p v-if="dailyResult !== undefined" :class="dailyResult < 0 ? 'loss-on-wood' : 'gain'">{{ formatSigned(dailyResult) }}&nbsp;€ par jour</p>
      </div>
    </div>
    <div class="aims" :class="{ tight: isTight }">
      <div class="goals scrolls"><AimBlock /></div>
      <OfferButtons v-if="hasOffer" :is-compact="layout.isCompact" />
    </div>
    <div class="bottom">
      <button class="button major" data-test="open-build" :aria-pressed="game.ui.panel === 'build'" @click="toggle('build')"><AppIcon name="plus" />Construire</button>
      <KeyBoard />
      <div>
        <div class="pile">
          <button class="rank" data-test="open-requests" :aria-pressed="game.ui.panel === 'requests'" :aria-label="`${countLabel}${placelessIncident ? `, dont un incident : ${placelessIncident}` : ''}`" @click="toggleRequests"><AppIcon name="requests" /><DigitText :text="cards.length" :class="newMark" data-test="request-count" /><span>{{ cards.length > 1 ? 'Demandes' : 'Demande' }}</span><span v-if="placelessIncident" class="placeless" :title="placelessIncident">!</span></button>
          <button class="rank" data-test="open-reviews" :aria-pressed="game.ui.panel === 'reviews'" @click="toggle('reviews')"><AppIcon name="reviews" /><span>Avis</span></button>
          <button class="rank" data-test="open-views" :aria-pressed="game.ui.panel === 'views'" @click="toggle('views')"><AppIcon name="views" /><span>Vue {{ OVERLAY_TEXTS[game.ui.overlay].name.toLowerCase() }}</span></button>
        </div>
        <div class="pair">
          <button class="button" data-test="open-report" :aria-pressed="game.ui.dialog === 'report'" @click="toggleDialog('report')">Bilan</button>
          <button class="button" data-test="open-menu" :aria-pressed="game.ui.dialog === 'menu'" @click="toggleDialog('menu')">Menu</button>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.column { position: absolute; inset: 0 auto 0 0; z-index: 3; width: var(--column); padding: var(--s-m) var(--s-l) var(--s-xs); display: flex; flex-direction: column; background: var(--column-glow), var(--walnut) 0 0 / 300px 1000px; }
.top { display: grid; gap: var(--s-s); }
.bottom { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-m); }
.aims { flex: 1; min-height: 0; padding: var(--s-xs) 0; display: flex; flex-direction: column; gap: var(--s-s); }
/* On a very low window the goals scroll: they never go under the buttons. */
.goals { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: space-evenly; }
.goals > :deep(*) { flex: none; }
.moment { display: grid; grid-template-columns: auto 1fr; gap: var(--s-m) var(--s-m); align-items: center; }
.date { position: relative; z-index: 1; font: 500 var(--t-text)/var(--lh-label) var(--text); }
.date span { display: block; }
.date .day { font: 400 var(--t-title-s)/var(--lh-title) var(--title); }
.time { grid-column: 1 / -1; margin-left: -3px; line-height: 0; }
.time .digits { --t: var(--n-3xl); }
/* Keeps its place when it is empty: nothing jumps below. */
.weather { grid-column: 1 / -1; display: flex; align-items: center; gap: var(--s-s); height: 22px; margin: -2px 0 0; font-weight: 600; }
.weather .icon { color: var(--lamp); }
.money { height: 60px; }
.money .digits { --t: var(--n-xl); margin: 0 0 var(--s-s) -1px; }
.money .long .digits { --t: var(--n-l); }
.money p { white-space: nowrap; }
.major { width: 100%; min-height: var(--h-tall); }
.pile { display: grid; grid-template-columns: minmax(0, 1fr); }
.rank { display: flex; align-items: center; gap: var(--s-s); width: 100%; min-height: var(--target); padding: 0 var(--s-s) 0 0; font-size: var(--t-strong); border-radius: var(--radius); }
.rank + .rank { border-top: 1px solid var(--line); }
.rank .digits { --t: var(--n-l); margin: -4px 0 0 2px; }
/* Until they are read. */
.rank :is(.new, .pressing) { padding: var(--s-xs); color: var(--ink); background: var(--brass); border-radius: var(--radius); }
.rank .pressing { color: var(--alert-ink); background: var(--alert-fill); box-shadow: 0 0 0 1.5px var(--rim); }
.rank > .icon { width: 26px; height: 26px; color: var(--lamp); }
.rank:hover { background: #ffe9c414; }
.rank:active { background: #0004; }
.rank[aria-pressed='true'] { color: var(--lamp); background: #0004; box-shadow: inset 3px 0 0 var(--lamp); width: calc(100% + 2 * var(--s-l)); margin: 0 calc(-1 * var(--s-l)); padding: 0 var(--s-l); border-radius: 0; }
.placeless { display: grid; place-items: center; flex: none; width: 20px; height: 20px; margin-left: auto; font: 700 var(--t-text)/var(--lh-title) var(--text); color: var(--alert-ink); background: var(--alert-fill); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--rim), 0 0 0 3px var(--outline); }
.pair { display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid var(--line); }
.pair .button { font-weight: 500; font-size: var(--t-strong); }
.pair [aria-pressed='true'] { color: var(--lamp); background: #0004; box-shadow: inset 0 -3px 0 var(--lamp); }

.compact .column { padding: var(--s-s) var(--s-m) var(--s-hair); }
.compact .top { gap: var(--s-hair); }
.compact .moment { gap: var(--s-s) var(--s-m); }
.compact .clock-face { width: 48px; height: 48px; }
.compact .date { font-size: var(--t-legend); line-height: var(--lh-title); }
.compact .date .day { font-size: var(--t-strong); line-height: var(--lh-title); }
.compact .time .digits { --t: var(--n-2xl); }
.compact .weather { height: 18px; margin: 0; }
.compact .weather .icon { width: 20px; height: 20px; }
.compact .money { height: 48px; }
.compact .money .digits { --t: var(--n-l); margin-bottom: var(--s-xs); }
.compact .money .long .digits { --t: var(--n-l); }
.compact .money p + p { line-height: var(--lh-title); }
.compact .aims { padding: 0; gap: var(--s-xs); }
.compact .bottom { gap: var(--s-xs); }
.compact .major { min-height: var(--target); font-size: var(--t-title); }
.compact .pile { grid-template-columns: 1fr 44px 1fr; margin: 0 calc(-1 * var(--s-s)); }
.compact .rank { position: relative; display: grid; justify-items: center; align-content: start; gap: var(--s-hair); min-height: var(--h-block); margin: 0; padding: var(--s-s) var(--s-xs) 0; font-size: var(--t-legend); line-height: var(--lh-title); text-align: center; font-stretch: var(--w-narrow); }
.compact .rank + .rank { border-top: 0; }
.compact .rank > .icon { width: 20px; height: 20px; }
.compact .rank .digits { --t: var(--n-s); position: absolute; right: var(--s-xs); top: var(--s-s); margin: 0; }
.compact .rank[aria-pressed='true'] { width: 100%; margin: 0; padding: var(--s-s) var(--s-xs) 0; box-shadow: inset 0 -3px 0 var(--lamp); }
.compact .placeless { position: absolute; left: 2px; top: var(--s-s); margin: 0; width: 18px; height: 18px; font-size: var(--t-legend); }
/* Some air around the money, as long as the aims leave it. */
@media (min-height: 720px) and (max-height: 759px) { .compact .top:not(:has(+ .tight)) .money { margin-top: var(--s-xs); } }
@media (min-height: 760px) { .compact .top { gap: var(--s-s); } }
@media (max-height: 719px) {
  .clock-face, .date span:first-child { display: none; }
  .compact .moment { grid-template-columns: auto 1fr; }
  .compact .time { grid-area: 1 / 1; }
  .compact .time .digits { --t: var(--n-xl); }
}
</style>
