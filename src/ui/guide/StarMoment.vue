<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { ROOM_TYPES, SHAFTS, roomSpec } from '../../data/catalog.ts'
import { WORKS_PERCENT } from '../../data/balance.ts'
import { ROOM_TEXTS, SHAFT_NAMES, wageRiseText } from '../../data/texts.ts'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import StarRow from '../parts/StarRow.vue'
import GoldRain from './GoldRain.vue'
import { closeStarMoment, starMoment } from './celebrations.ts'

/** A star is worth a real moment: short, beside the game, closed with one touch. */
const { game } = useUi()
const { canChoosePolicy, openPolicies } = useOffers()
const star = computed(() => starMoment.value?.star ?? 1)
const moreWages = computed(() => starMoment.value?.moreWages ?? 0)
const openings = computed(() => [
  ...ROOM_TYPES.filter((type) => roomSpec(type).star === star.value && !roomSpec(type).policy && roomSpec(type).use !== 'project').map((type) => ROOM_TEXTS[type].name),
  ...(SHAFTS.express.star === star.value ? [SHAFT_NAMES.express] : []),
])
/** Works cost more with each star. */
const worksRise = computed(() => WORKS_PERCENT[star.value - 1] - 100)

function choosePolicy(): void {
  closeStarMoment()
  openPolicies()
}
function pressKey(event: KeyboardEvent): void {
  if (event.code !== 'Escape' || game.ui.dialog) return
  event.preventDefault()
  event.stopImmediatePropagation()
  closeStarMoment()
}
onMounted(() => window.addEventListener('keydown', pressKey, { capture: true }))
onBeforeUnmount(() => window.removeEventListener('keydown', pressKey, { capture: true }))
</script>

<template>
  <div class="moment" :class="{ small: layout.kind === 'phone', low: layout.isLandscape }">
    <GoldRain />
    <section class="paper sheet" role="status" data-test="star-moment">
      <div class="leather head"><StarRow :star="star" /></div>
      <h2><FineText :text="`${star}e étoile !`" /></h2>
      <p class="lead">La tour change de rang. On en parle en ville.</p>
      <template v-if="openings.length > 0">
        <p class="second">S’ouvrent maintenant</p>
        <ul><li v-for="name in openings" :key="name"><AppIcon name="key" :size="18" />{{ name }}</li></ul>
      </template>
      <p class="second"><FineText :text="`Les travaux coûtent désormais ${worksRise} % de plus qu’au premier jour.`" /></p>
      <p v-if="moreWages > 0" class="second" data-test="more-wages">{{ wageRiseText(moreWages) }}</p>
      <footer>
        <button class="button outlined" data-test="close-moment" @click="closeStarMoment">Continuer</button>
        <button v-if="canChoosePolicy" class="button strong" data-test="moment-policy" @click="choosePolicy">Choisir une politique</button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.moment { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; overflow: hidden; pointer-events: none !important; }
.sheet { position: relative; width: min(440px, calc(100% - 28px)); margin-left: 200px; padding: 0 var(--s-xl) var(--s-xl); text-align: center; text-wrap-style: balance; pointer-events: auto; animation: rise .45s cubic-bezier(.2, 1.3, .4, 1) both; box-shadow: 0 0 0 3px var(--lamp), 0 0 0 5px #14060d, 0 18px 44px #000c, 0 0 70px #ffc77a73; }
.small .sheet { margin-left: 0; padding: 0 var(--s-l) var(--s-l); }
@keyframes rise { from { transform: translateY(40px) scale(.92); opacity: 0; } }
.head { margin: 0 calc(-1 * var(--s-xl)) var(--s-l); padding: var(--s-l); display: grid; place-items: center; border-radius: 3px 3px 0 0; border-bottom: 4px double var(--gold); }
.small .head { margin: 0 calc(-1 * var(--s-l)) var(--s-s); padding: var(--s-m); }
.head :deep(svg) { width: 40px; height: 40px; }
.sheet .head :deep(.star-row) { gap: var(--s-s); color: var(--lamp); }
.sheet .head :deep(.missing) { color: var(--soft); }
h2 { font: 400 var(--t-title-xl)/var(--lh-title) var(--title); }
.small h2 { font-size: var(--t-title-xl); }
.lead { margin: var(--s-s) 0 var(--s-m); font-size: var(--t-strong); line-height: var(--lh-text); }
.small .lead { margin: var(--s-xs) 0 var(--s-s); font-size: var(--t-text); }
ul { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--s-s) var(--s-l); margin: var(--s-xs) 0 var(--s-m); font-weight: 600; font-size: var(--t-strong); }
li { display: flex; align-items: center; gap: var(--s-xs); }
li .icon { color: var(--paper-edge); }
footer { display: flex; gap: var(--s-s); margin-top: var(--s-l); }
footer .button { flex: 1; }
.small:not(.low) footer { flex-direction: column-reverse; gap: var(--s-s); }
.small:not(.low) footer .button { flex: none; }
/* The seven rooms of the second star on two lines. */
.low .sheet { width: min(620px, calc(100% - 28px)); }
.low .head { padding: var(--s-xs); margin-bottom: var(--s-xs); }
.low .head :deep(svg) { width: 26px; height: 26px; }
.low h2 { font-size: var(--t-title); }
.low .lead, .low ul { margin: var(--s-xs) 0; }
.small ul { gap: var(--s-xs) var(--s-m); font-size: var(--t-text); }
.low footer { margin-top: var(--s-s); }
</style>
