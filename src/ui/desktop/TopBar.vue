<script setup lang="ts">
import { computed } from 'vue'
import { DEMANDING_GAME, OVERLAY_TEXTS, formatMoney, formatSigned } from '../../data/texts.ts'
import type { Panel } from '../../game.ts'
import { useStatus, useUi } from '../context.ts'
import { useShownMoney } from '../guide/celebrations.ts'
import type { IconName } from '../icons.ts'
import { passFocus } from '../keyboardFocus.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import StarRow from '../parts/StarRow.vue'
import { useRequests } from '../requests.ts'
import { useStaff } from '../staff.ts'
import { useSummary } from '../summary.ts'
import { useWholeTower } from '../wholeTower.ts'
import AimPanel from './AimPanel.vue'
import OfferButtons from './OfferButtons.vue'
import ProblemKeys from './ProblemKeys.vue'
import SpeedButtons from './SpeedButtons.vue'
import { isRegisterOpen } from './register.ts'

/** One line: the state of the tower on the left, what opens on the right. */
const { game, vCover } = useUi()
const status = useStatus()
const { clock, day, place, weekPart, weather, dailyResult, reputation, neededReputation, aim } = useSummary()
const { canChoosePolicy, canTakeLoan } = useOffers()
const { cards, countLabel, newMark, placelessIncident } = useRequests()
const { summary: staffSummary } = useStaff()
const { toggleRequests, closeRequests } = useWholeTower()
const money = useShownMoney()
const areAimsOpen = computed(() => game.ui.panel === 'goals' && !game.ui.dialog)
/** Sheets, boards and dialogs may come as far as the stars: the offers wait behind them. */
const hasOffer = computed(() => (canChoosePolicy.value || canTakeLoan.value) && !game.ui.dialog && !game.ui.selected && !isRegisterOpen(game.ui.panel))
const moneyNote = computed(() => `Argent disponible${dailyResult.value === undefined ? '' : `. Résultat du dernier jour complet, hors travaux : ${formatSigned(dailyResult.value)} €`}`)
const reputationNote = computed(() => `Avis des visiteurs. Note moyenne de la tour sur 3 jours, selon le nombre de passages${neededReputation.value ? `. Il faut ${neededReputation.value}` : ''}`)
const requestsNote = computed(() => `${countLabel.value}${placelessIncident.value ? `. Urgent : ${placelessIncident.value}` : ''}`)

function toggle(panel: Panel): void {
  const next = game.ui.panel === panel ? undefined : panel
  if (isRegisterOpen(game.ui.panel)) closeRequests()
  game.openPanel(next)
}
function closeAims(event: MouseEvent): void {
  toggle('goals')
  passFocus(event, '[data-test="open-goals"]')
}
const toggleDialog = (dialog: 'report' | 'menu') => (game.ui.dialog = game.ui.dialog === dialog ? undefined : dialog)

/** The narrowest bars only keep the drawings, then the tooltip has the name. */
const doors = computed((): { name: string; icon: IconName; label: string; title: string; isOpen: boolean; toggle: () => void }[] => [
  { name: 'open-staff', icon: 'staff', label: 'Personnel', title: `Personnel : ${staffSummary.value}`, isOpen: game.ui.panel === 'staff', toggle: () => toggle('staff') },
  { name: 'open-views', icon: 'views', label: 'Vue', title: `Vue ${OVERLAY_TEXTS[game.ui.overlay].name.toLowerCase()}`, isOpen: game.ui.panel === 'views' || game.ui.overlay !== 'none', toggle: () => toggle('views') },
  { name: 'open-report', icon: 'report', label: 'Bilan', title: 'Bilan', isOpen: game.ui.dialog === 'report', toggle: () => toggleDialog('report') },
  { name: 'open-menu', icon: 'menu', label: 'Menu', title: 'Menu', isOpen: game.ui.dialog === 'menu', toggle: () => toggleDialog('menu') },
])
</script>

<template>
  <header v-cover="'top'" class="walnut flat bar" aria-label="Commandes" data-test="top-bar">
    <div class="line">
      <p class="group moment" :title="[place, status.isDemanding && DEMANDING_GAME.name.toLowerCase(), weekPart].filter(Boolean).join(', ')">
        <DigitText :text="clock" data-test="clock" />
        <span class="day"><span data-test="day">Jour {{ day }}</span><span class="soft week">, {{ weekPart }}</span></span>
        <span v-if="status.isDemanding" class="demanding" data-test="demanding"><AppIcon name="demanding" :size="20" /><span class="hidden-text">{{ DEMANDING_GAME.name }}</span></span>
      </p>
      <SpeedButtons class="group" />
      <p class="group money" :title="moneyNote">
        <span data-test="money"><DigitText :text="formatMoney(money)" /></span>
        <span v-if="dailyResult !== undefined" class="result" :class="dailyResult < 0 ? 'loss-on-wood' : 'gain'">{{ formatSigned(dailyResult) }}&nbsp;€/j<span class="long">our</span></span>
      </p>
      <button class="group fame door" data-test="open-reviews" :aria-pressed="game.ui.panel === 'reviews'" :aria-label="reputation ? `Avis. Réputation ${reputation} sur 5` : 'Avis. Aucun pour le moment'" :title="reputationNote" @click="toggle('reviews')">
        <AppIcon name="reviews" :size="22" />
        <span class="soft label">Réputation</span>
        <template v-if="reputation"><DigitText :text="reputation" /><span class="soft">/5</span></template>
        <span v-else>pas d’avis</span>
      </button>
      <div class="group rank">
        <button class="door" data-test="open-goals" :aria-pressed="areAimsOpen" :aria-expanded="areAimsOpen" :title="`Objectifs. ${aim.title}`" @click="toggle('goals')"><StarRow :star="status.star" /><AppIcon :name="areAimsOpen ? 'up' : 'down'" :size="16" /><span class="hidden-text">, objectifs</span></button>
        <div class="hanging">
          <AimPanel v-if="areAimsOpen" @close="closeAims" />
          <OfferButtons v-if="hasOffer" />
        </div>
      </div>
      <div class="middle">
        <p v-if="weather" class="group weather" :title="`${weather.name}. ${weather.about}`" data-test="weather"><AppIcon :name="weather.icon" :size="22" /><span>{{ weather.name }}</span></p>
        <ProblemKeys />
      </div>
      <div class="doors">
        <button class="door" data-test="open-requests" :aria-pressed="game.ui.panel === 'requests'" :aria-label="requestsNote" :title="requestsNote" @click="toggleRequests"><span class="bell"><AppIcon name="requests" /><span v-if="placelessIncident" class="placeless">!</span></span><DigitText :text="cards.length" class="count" :class="newMark" data-test="request-count" /><span class="word requests">Demandes</span></button>
        <button v-for="door in doors" :key="door.name" class="door" :data-test="door.name" :aria-pressed="door.isOpen" :aria-label="door.title" :title="door.title" @click="door.toggle"><AppIcon :name="door.icon" class="drawing" /><span class="word other">{{ door.label }}</span></button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.bar { position: absolute; inset: 0 0 auto; z-index: 5; height: var(--top-bar); container-type: inline-size; box-shadow: inset 0 -1px var(--line-strong), 0 1px #160c07, var(--shadow-raised); }
.line { height: 100%; display: flex; align-items: stretch; padding: 0 var(--s-xs) 0 var(--s-l); white-space: nowrap; }
.group { flex: none; display: flex; align-items: center; gap: var(--s-s); padding: 0 var(--s-m); }
.moment { padding-left: 0; }
.group + .group { box-shadow: inset 1px 0 var(--line); }
/* All on one baseline, itself in the middle of the bar: only a flex box that may wrap does both. */
.moment, .money, .door.fame, .weather, .doors .door { flex-wrap: wrap; align-items: baseline; align-content: center; line-height: 1; }
.group > .digits, .money .digits { --t: var(--n-m); }
.moment > .digits { --t: var(--n-l); }
.day { font: 400 var(--t-title-xs)/1 var(--title); }
.week { font: 500 var(--t-text)/1 var(--text); }
.demanding { align-self: center; color: var(--lamp); }
.weather { font-weight: 600; }
/* Without any large digit, a hidden one gives the same baseline as the money. */
.fame::before, .weather::before, .doors .door::before, .bar :deep(.face)::before { content: '0'; width: 0; margin-right: calc(-1 * var(--s-s)); visibility: hidden; font: 600 var(--n-m)/var(--lh-digits) var(--digits); }
.weather .icon, .fame .icon, .bell, .drawing { align-self: center; }
.weather .icon { color: var(--lamp); }
.fame { gap: var(--s-xs); }
.fame::before { margin-right: calc(-1 * var(--s-xs)); }
.fame > .label { margin-right: var(--s-hair); }
.rank { position: relative; padding: 0; }
.rank .door { height: 100%; }
.hanging { position: absolute; left: 0; top: calc(100% + var(--s-s)); display: grid; justify-items: start; gap: var(--s-s); }
/* What comes and goes stays in this place: nothing else moves in the bar. */
.middle { flex: 1; min-width: 0; display: flex; align-items: stretch; }
.middle:not(:empty) { box-shadow: inset 1px 0 var(--line); }
.doors { flex: none; display: flex; align-items: stretch; padding-left: var(--s-s); }
.door { position: relative; display: flex; align-items: center; justify-content: center; gap: var(--s-s); min-width: var(--target); padding: 0 var(--s-s); font-weight: 600; }
.door:hover { background: #ffe9c414; }
.door:active { background: #0004; }
.door[aria-pressed='true'] { color: var(--lamp); background: #0004; box-shadow: inset 0 -3px var(--lamp); }
.door .icon { color: var(--lamp); }
.count { min-width: 28px; margin: 0 -2px; padding: var(--s-xs) 0; text-align: center; }
/* Until they are read. */
.door :is(.new, .pressing) { color: var(--ink); background: var(--brass); border-radius: var(--radius); }
.door .pressing { color: var(--alert-ink); background: var(--alert-fill); box-shadow: 0 0 0 1.5px var(--rim); }
.bell { position: relative; display: grid; }
.placeless { position: absolute; right: -8px; top: -7px; display: grid; place-items: center; width: 18px; height: 18px; font: 700 var(--t-text)/1 var(--text); color: var(--alert-ink); background: var(--alert-fill); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--rim); }
/* What a tooltip says too goes away when the room is short: only the width of the bar decides. */
@container (max-width: 1899px) {
  .weather span, .week { display: none; }
  .doors .drawing { display: none; }
}
@container (max-width: 1579px) {
  .label, .long { display: none; }
  .line { padding-left: var(--s-m); }
  .group { padding: 0 var(--s-s); }
  .group.rank { padding: 0; }
  .doors .door { padding: 0 6px; }
}
@container (max-width: 1365px) {
  .doors .drawing { display: block; }
  .word { display: none; }
}
@container (max-width: 1199px) {
  .result { display: none; }
}
</style>
