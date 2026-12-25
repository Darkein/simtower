<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatMoney } from '../../data/texts.ts'
import { OUTCOME_WORDS } from '../../data/guideTexts.ts'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { FLIGHT, celebrate, celebration, guideCardCount } from './celebrations.ts'
import StampMark from './StampMark.vue'

/** Stamps what has just succeeded, sends the gain to the till and lights up the place. It never takes a click. */
const { game, view } = useUi()
const isLate = computed(() => celebration.value?.event.type === 'expired')
/** Odette stamps her own card. */
const hasTicket = computed(() => celebration.value && !(celebration.value.step && guideCardCount.value > 0))
const top = ref(0)
const flight = ref<{ id: number; gain: number; x: number; y: number; dx: number; dy: number }>()

const PILL_FROM_RIGHT = 90
const PILL_GAP = 34

const boxOf = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()

watch(celebration, async (shown) => {
  flight.value = undefined
  if (!shown) return
  const { event } = shown
  game.sound.play(event.type === 'answered' ? { type: 'success', request: event.request, target: undefined } : event)
  if (shown.target) view.glow(shown.target)
  const till = boxOf('[data-test="money"]')
  // Under the header of a phone; beside the column of a desktop, under Odette when a sheet has pushed her there.
  const pushed = boxOf('.guide-card.short')
  top.value = layout.kind === 'phone' ? (boxOf('header')?.bottom ?? 0) + 8 : pushed ? pushed.bottom + 14 : 14
  await nextTick()
  const card = boxOf('[data-test="celebration"]') ?? boxOf('[data-test="odette"]')
  if (!till || !card || !shown.isFlying) return
  // Beside the card, never over its words, and down to the side of the amount.
  const x = card.right - PILL_FROM_RIGHT
  const isCardHigh = card.y + card.height / 2 < window.innerHeight / 2
  // The ticket is still on its way down: its own place is known already.
  const bottom = hasTicket.value ? top.value + card.height : card.bottom
  const y = isCardHigh ? bottom + PILL_GAP : card.y - PILL_GAP
  flight.value = { id: shown.id, gain: shown.gain, x, y, dx: till.x + till.width / 2 - x, dy: till.bottom + PILL_GAP / 2 - y }
}, { flush: 'post' })

/** Kept answered while paused: they pay later, and the player hears about it now. */
let answered = new Set<number>()
watch(() => game.status.value?.answeredRequests, (requests = []) => {
  const news = requests.filter(({ id }) => !answered.has(id))
  answered = new Set(requests.map(({ id }) => id))
  if (game.ui.speed === 0) for (const request of news) celebrate({ type: 'answered', request })
})
const beat = ref(false)
let timer = 0
watch(flight, (sent) => {
  if (!sent) return
  timer = window.setTimeout(() => (beat.value = !beat.value), FLIGHT.startMs + FLIGHT.durationMs)
})
/** The till jumps when the money lands. */
watch(beat, () => {
  document.querySelector('[data-test="money"]')?.animate([{ filter: 'none' }, { filter: 'brightness(1.6) drop-shadow(0 0 8px #ffc77a)' }, { filter: 'none' }], { duration: 700, easing: 'ease-out' })
})
onMounted(() => (answered = new Set(game.status.value?.answeredRequests.map(({ id }) => id))))
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="celebrations" :class="{ phone: layout.kind === 'phone' }">
    <article v-if="celebration && hasTicket" :key="celebration.id" class="paper ticket" :class="{ late: isLate }" role="status" data-test="celebration" :style="{ top: `${top}px` }">
      <span class="stub"><AppIcon :name="celebration.icon" :size="28" /></span>
      <div>
        <StampMark :word="isLate ? OUTCOME_WORDS.expired : OUTCOME_WORDS.done" :is-late="isLate" class="stamped" />
        <p class="kind">{{ celebration.from }}</p>
        <p class="title"><FineText :text="celebration.title" /></p>
        <p v-if="celebration.gain > 0" class="outcome gained">+{{ formatMoney(celebration.gain) }}</p>
        <p v-if="celebration.note" class="outcome"><FineText :text="celebration.note" /></p>
      </div>
    </article>
    <span v-if="flight" :key="flight.id" class="flight" aria-hidden="true" data-test="gain" :style="{ left: `${flight.x}px`, top: `${flight.y}px`, '--dx': `${flight.dx}px`, '--dy': `${flight.dy}px`, animationDelay: `${FLIGHT.startMs}ms`, animationDuration: `${FLIGHT.durationMs}ms` }"><DigitText :text="`+${formatMoney(flight.gain)}`" /></span>
  </div>
</template>

<style scoped>
.celebrations { position: absolute; inset: 0; z-index: 7; overflow: hidden; pointer-events: none !important; }
.ticket { position: absolute; left: 270px; width: min(430px, calc(100% - 24px)); display: grid; grid-template-columns: 44px 1fr; border-radius: 4px; box-shadow: 0 0 0 3px var(--lamp), 0 0 0 4.5px #14060d, 0 14px 26px #000b, 0 0 34px #ffc77a66; animation: drop .32s ease-out both; }
.phone .ticket { left: 50%; translate: -50%; }
.ticket.late { box-shadow: 0 0 0 1px var(--outline), 0 14px 26px #000b; }
@keyframes drop { from { transform: translateY(-24px); opacity: 0; } }
.stub { align-self: stretch; display: grid; place-items: center; color: var(--ivory); background: var(--leather) 0 0 / 256px; border-radius: 4px 0 0 4px; border-right: 2px dotted #e3d3b0; }
.late .stub { filter: grayscale(.6); }
/* The stamp beside the title, and the gain below both. */
.ticket > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: var(--s-m); min-width: 0; padding: var(--s-s) var(--s-m) var(--s-m); }
.kind { font-size: var(--t-legend); line-height: var(--lh-label); font-weight: 600; }
.title { margin: var(--s-xs) 0; font-size: var(--t-title-s); line-height: var(--lh-title); }
.outcome { grid-column: 1 / -1; font-size: var(--t-text); line-height: var(--lh-label); font-weight: 600; color: var(--plus); }
.phone .outcome { font-size: var(--t-legend); }
.outcome.gained { font-size: var(--t-strong); font-weight: 700; }
.late .outcome { color: var(--second); }
.stamped { grid-area: 1 / 2 / 3; }
.phone .stamped { font-size: var(--t-text); padding: var(--s-xs) var(--s-s) var(--s-xs); }
.flight { position: absolute; --t: var(--n-xl); padding: var(--s-s) var(--s-l) var(--s-s); color: var(--ink); background: var(--brass); border-radius: 22px; box-shadow: 0 0 0 1.5px #14060d, 0 0 24px #ffc77a; translate: -50% -50%; opacity: 0; animation: fly cubic-bezier(.5, 0, .7, 1) both; }
.flight :deep(.digits) { --t: var(--n-l); }
@keyframes fly {
  0% { transform: none; opacity: 0; }
  15% { transform: translateY(-14px) scale(1.12); opacity: 1; }
  80% { opacity: 1; }
  100% { transform: translate(var(--dx), var(--dy)) scale(.5); opacity: 0; }
}
</style>
