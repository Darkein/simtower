<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney, formatSigned } from '../../data/texts.ts'
import { useStatus, useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import ClockFace from '../parts/ClockFace.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import { useSummary } from '../summary.ts'
import { useWholeTower } from '../wholeTower.ts'

/** Two lines: the hour, the money, and one key for the reputation and the aim. */
const { game, view, vCover } = useUi()
const status = useStatus()
const { clock, day, weather, dailyResult, reputation, aim } = useSummary()
const { toggle } = useWholeTower()
/** What would be left once the ghost is built. */
const left = computed(() => {
  const placement = view.placement.value
  return placement?.command && placement.canConfirm ? status.value.money - placement.cost : undefined
})
const result = computed(() => dailyResult.value ?? 0)
const LONG_MONEY = 10_000_000
</script>

<template>
  <header v-cover="'top'" class="walnut flat header">
    <ClockFace :tick="status.tick" />
    <p><DigitText :text="clock" :size="34" data-test="clock" /><span class="soft" data-test="day">Jour {{ day }}</span></p>
    <p>
      <DigitText :text="formatMoney(status.money)" :size="Math.abs(status.money) >= LONG_MONEY ? 25 : 29" class="money" data-test="money" />
      <span v-if="left !== undefined">Reste <b>{{ formatMoney(left) }}</b></span>
      <span v-else :class="result < 0 ? 'loss-on-wood' : result > 0 ? 'gain' : 'soft'">{{ formatSigned(result) }}&nbsp;€ par jour</span>
    </p>
    <button class="aim" data-test="open-goals" :aria-expanded="game.ui.panel === 'goals'" :aria-label="`${reputation ? `Réputation ${reputation} sur 5` : `Réputation, pas encore d'avis`}. ${aim.title}. Voir les objectifs`" @click="game.openPanel(game.ui.panel === 'goals' ? undefined : 'goals')">
      <span class="fame"><template v-if="reputation"><DigitText :text="reputation" :size="30" />Réputation</template><template v-else>Pas encore d'avis</template></span>
      <span class="target" data-test="goal-title"><FineText :text="aim.short" /><AppIcon name="right" :size="11" /></span>
    </button>
    <p v-if="weather" class="weather" :title="weather.about" data-test="weather"><AppIcon :name="weather.icon" :size="20" />{{ layout.isLandscape ? weather.name : weather.short }}</p>
    <button v-if="layout.isLandscape" class="button whole" data-test="whole-tower" :aria-pressed="view.isWholeTower.value" @click="toggle"><AppIcon name="tower" /><span>Tour<br />entière</span></button>
  </header>
</template>

<style scoped>
header.header { position: absolute; inset: 0 0 auto; z-index: 2; height: var(--head); padding: calc(var(--safe-top) + 3px) calc(8px + var(--safe-right)) 0 calc(9px + var(--safe-left)); display: grid; grid-template-columns: 36px auto auto 1fr; grid-template-rows: 46px; column-gap: 7px; white-space: nowrap; background: var(--header-glow), var(--walnut-flat) 0 0 / 1300px 300px; }
.clock-face { width: 36px; height: 36px; margin-top: 2px; }
p:not(.weather) { display: grid; align-content: start; gap: 5px; }
.header .digits { line-height: 26px; }
p > span:not(.digits), .target { font-size: 14px; line-height: 14px; font-stretch: 86%; }
b { font-weight: 600; }
.aim { justify-self: end; display: grid; align-content: start; justify-items: end; gap: 5px; height: 46px; padding: 0 1px 0 3px; border-radius: var(--radius); }
.fame { display: flex; align-items: baseline; gap: 5px; height: 26px; font-size: 14px; line-height: 26px; font-weight: 600; font-stretch: 86%; }
.target { display: flex; align-items: center; color: var(--lamp); font-weight: 600; }
.weather { grid-column: 1 / -1; display: flex; align-items: center; gap: 7px; height: 18px; font-size: 15px; line-height: 18px; font-weight: 600; overflow: hidden; }
.weather .icon { color: var(--lamp); }
.whole { gap: 7px; padding: 0 6px; font-size: 15px; line-height: 1.1; justify-self: end; }
.whole .icon { color: var(--lamp); }
.landscape header.header { right: var(--bar); padding: 4px 6px 0 calc(47px + var(--safe-left)); grid-template-columns: 38px auto auto auto 1fr auto; column-gap: 14px; }
.landscape p:not(.weather), .landscape .aim { gap: 2px; }
.landscape .weather { grid-column: 5; height: 44px; }
.landscape .whole { grid-column: 6; }
.narrow header.header { column-gap: 5px; padding-left: 5px; padding-right: 5px; grid-template-columns: 30px auto auto 1fr; }
.narrow .clock-face { width: 30px; height: 30px; margin-top: 5px; }
.narrow .header .digits { --t: 28px !important; }
.narrow .header .money { --t: 25px !important; }
</style>
