<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import type { GameEvent } from '../../sim/world.ts'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import FineText from '../parts/FineText.vue'
import GoldRain from './GoldRain.vue'
import { closeMoment, isHeardFirst } from './celebrations.ts'

/** A great moment: short, beside the game, closed with one touch. It waits while something larger is open. */
const { event, title } = defineProps<{ event: GameEvent; title: string }>()
const { game } = useUi()
const SHOWN_MS = 12_000
let timer = 0

function pressKey(key: KeyboardEvent): void {
  if (key.code !== 'Escape') return
  key.preventDefault()
  key.stopImmediatePropagation()
  closeMoment()
}
onMounted(() => {
  if (isHeardFirst()) game.sound.play(event)
  timer = window.setTimeout(closeMoment, SHOWN_MS)
  window.addEventListener('keydown', pressKey, { capture: true })
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('keydown', pressKey, { capture: true })
})
</script>

<template>
  <div class="moment" :class="[event.type, { small: layout.kind === 'phone', low: layout.isLandscape }]">
    <GoldRain />
    <section class="paper sheet" role="status" :data-test="`${event.type}-moment`">
      <div class="leather head"><slot name="head" /></div>
      <h2><FineText :text="title" /></h2>
      <slot />
      <footer>
        <button class="button outlined" data-test="close-moment" @click="closeMoment">Continuer</button>
        <slot name="action" />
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
h2 { font: 400 var(--t-title-xl)/var(--lh-title) var(--title); }
footer { display: flex; gap: var(--s-s); margin-top: var(--s-l); }
footer > :deep(.button) { flex: 1; }
.small:not(.low) footer { flex-direction: column-reverse; gap: var(--s-s); }
.small:not(.low) footer > :deep(.button) { flex: none; }
.small.feat h2 { font-size: var(--t-title-l); }
.low .sheet { width: min(620px, calc(100% - 28px)); padding-bottom: var(--s-m); }
.low .head { padding: var(--s-xs); margin-bottom: var(--s-xs); }
.small.low h2 { font-size: var(--t-title); }
.low footer { margin-top: var(--s-s); }
</style>
