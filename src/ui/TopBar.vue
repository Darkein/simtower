<script setup lang="ts">
import { computed } from 'vue'
import { OVERLAY_TEXTS, PLACE_TEXTS, ROOM_TEXTS, SEASON_TEXTS, STORM_TEXTS, conditionText, formatMoney, formatRating, formatSigned } from '../data/texts.ts'
import type { Game } from '../game.ts'
import { dayOf, isWeekend, timeOfDay } from '../sim/time.ts'
import { PROJECT_DAYS } from '../data/policies.ts'
import { OVERLAYS, type GameStatus } from '../worker/protocol.ts'

const { game, status } = defineProps<{ game: Game; status: GameStatus }>()

const SPEEDS = [{ speed: 0, label: 'Pause', sign: '❚❚' }, { speed: 1, label: 'Vitesse 1', sign: '×1' }, { speed: 3, label: 'Vitesse 3', sign: '×3' }, { speed: 6, label: 'Vitesse 6', sign: '×6' }]

const clock = computed(() => {
  const time = timeOfDay(status.tick)
  return `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`
})
const day = computed(() => dayOf(status.tick))
const balance = computed(() => {
  const ledger = status.ledgers[1] ?? status.ledgers[0]
  return ledger.rents + ledger.hotel + ledger.clients + ledger.upkeep
})
const goals = computed(() => status.conditions.map((condition) => ({ ...conditionText(condition), isDone: condition.isDone })))
const title = computed(() => {
  if (status.isFinished) return 'Tour achevée, jeu libre'
  if (status.star < 5) return `Vers la ${status.star + 1}e étoile`
  const { project } = status
  if (!project) return 'Choisis tes trois politiques pour lancer le grand projet'
  const { name } = ROOM_TEXTS[project.room]
  return project.isStarted ? `${name} : jour ${project.days} sur ${PROJECT_DAYS} des travaux` : `${name} : à construire (onglet Grand projet)`
})
const weather = computed(() => (status.storm ? STORM_TEXTS[status.storm] : status.season && SEASON_TEXTS[status.season]))
</script>

<template>
  <header class="top panel">
    <div class="block" title="Argent disponible, et résultat du dernier jour complet hors travaux">
      <span class="label">Argent</span>
      <strong data-test="money" :class="{ bad: status.money < 0 }">{{ formatMoney(status.money) }}</strong>
      <span class="small">{{ formatSigned(balance) }} / jour</span>
    </div>
    <div class="block">
      <span class="label">{{ PLACE_TEXTS[status.place].name }}, {{ isWeekend(day) ? 'week-end' : 'semaine' }}</span>
      <strong data-test="clock">Jour {{ day + 1 }}, {{ clock }}</strong>
      <span v-if="weather" class="small" :title="weather.about" data-test="weather">{{ weather.name }}</span>
    </div>
    <div class="block" data-test="stars" :data-star="status.star">
      <span class="label">Étoiles</span>
      <strong :aria-label="`${status.star} étoiles sur 5`"><span v-for="star in 5" :key="star" :class="star <= status.star ? 'star' : 'no-star'">{{ star <= status.star ? '★' : '☆' }}</span></strong>
      <span class="small" title="Note moyenne de la tour sur 3 jours, selon le nombre de passages">Réputation {{ formatRating(status.reputation) }}</span>
    </div>
    <div class="block wide">
      <span class="label" data-test="goal-title">{{ title }}</span>
      <span class="goals">
        <span v-for="goal in goals" :key="goal.label" :class="{ done: goal.isDone }" :title="goal.about">{{ goal.label }} <b>{{ goal.amount }}</b></span>
        <span v-if="goals.length === 0" title="Habitants, employés, artistes, clients d'hôtel et un quart des visiteurs">Population <b>{{ status.population }}</b></span>
      </span>
    </div>
    <div class="group" role="group" aria-label="Vitesse">
      <button v-for="{ speed, label, sign } in SPEEDS" :key="speed" :aria-label="label" :title="label" :aria-pressed="game.ui.speed === speed" @click="game.setSpeed(speed)">{{ sign }}</button>
    </div>
    <label class="overlay">
      <span class="label">Vue</span>
      <select :value="game.ui.overlay" data-test="overlay" @change="game.setOverlay(($event.target as HTMLSelectElement).value as never)">
        <option v-for="overlay in OVERLAYS" :key="overlay" :value="overlay">{{ OVERLAY_TEXTS[overlay].name }}</option>
      </select>
    </label>
    <button @click="game.ui.dialog = 'report'">Bilan</button>
    <button @click="game.ui.dialog = 'menu'">Menu</button>
  </header>
</template>

<style scoped>
.top { grid-area: 1 / 1 / auto / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; padding: 6px 12px; }
.block { display: flex; flex-direction: column; min-width: 92px; }
.wide { flex: 1; }
.block strong { font-size: 18px; line-height: 1.2; font-variant-numeric: tabular-nums; white-space: nowrap; }
.star { color: var(--amber); }
.no-star { color: var(--steel); }
.goals { display: flex; flex-wrap: wrap; gap: 0 14px; font-variant-numeric: tabular-nums; }
.done::before { content: '✓ '; color: var(--lime); }
.group { display: flex; }
.group button { min-width: 42px; margin-left: -2px; }
.overlay { display: flex; flex-direction: column; }
</style>
