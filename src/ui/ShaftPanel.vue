<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { HALL_LEVEL_STEP, SHAFTS } from '../data/catalog.ts'
import { PRIORITY_NAMES, SHAFT_NAMES, SLOT_HOURS, SLOT_NAMES, adviceText, floorName, formatMoney } from '../data/texts.ts'
import type { Game } from '../game.ts'
import type { Priorities, Priority } from '../sim/commands.ts'
import { worksPrice } from '../sim/economy.ts'
import type { ShaftDetail } from '../worker/protocol.ts'

const { game, detail } = defineProps<{ game: Game; detail: ShaftDetail }>()

const PRIORITIES: Priority[] = ['balanced', 'up', 'down']
const isConfirming = ref(false)
watch(() => detail.id, () => (isConfirming.value = false))

const spec = computed(() => SHAFTS[detail.shaftKind])
/** An express elevator only stops at halls: it grows from one possible hall to the next. */
const step = computed(() => (detail.shaftKind === 'express' ? HALL_LEVEL_STEP : 1))
const floors = computed(() => Array.from({ length: detail.top - detail.bottom + 1 }, (_, index) => detail.bottom + index).filter((floor) => floor % step.value === 0))
const higherTop = computed(() => (Math.floor(detail.top / step.value) + 1) * step.value)
const lowerBottom = computed(() => (Math.ceil(detail.bottom / step.value) - 1) * step.value)
const longestWait = computed(() => Math.max(10, ...detail.slotWait))
const advice = computed(() => (game.ui.advice?.shaft === detail.id ? game.ui.advice : undefined))
const waitingText = computed(() => (detail.waiting === 0 ? "Personne n'attend." : detail.waiting === 1 ? '1 personne attend.' : `${detail.waiting} personnes attendent.`))
const minutes = (value: number) => `${value.toFixed(1).replace('.', ',')} min`

const setCars = (cars: number) => game.command({ type: 'configureShaft', shaft: detail.id, cars })
const extend = (bottom: number, top: number) => game.command({ type: 'extendShaft', shaft: detail.id, bottom, top })

function toggleFloor(floor: number): void {
  const isSkipped = detail.skippedFloors.includes(floor)
  const skippedFloors = isSkipped ? detail.skippedFloors.filter((other) => other !== floor) : [...detail.skippedFloors, floor]
  void game.command({ type: 'configureShaft', shaft: detail.id, skippedFloors })
}

function setPriority(slot: number, priority: string): void {
  const priorities: Priorities = [...detail.priorities]
  priorities[slot] = priority as Priority
  void game.command({ type: 'configureShaft', shaft: detail.id, priorities })
}

async function applyAdvice(): Promise<void> {
  const command = advice.value?.command
  if (command && !(await game.command(JSON.parse(JSON.stringify(command))))) game.ui.advice = undefined
}

async function demolish(): Promise<void> {
  if (!isConfirming.value) {
    isConfirming.value = true
    return
  }
  if (!(await game.command({ type: 'demolish', target: { kind: 'shaft', id: detail.id } }))) game.select(undefined)
}
</script>

<template>
  <h2>{{ SHAFT_NAMES[detail.shaftKind] }}</h2>
  <p class="small">{{ floorName(detail.bottom) }} à {{ floorName(detail.top).toLowerCase() }}. {{ waitingText }}</p>
  <p v-if="detail.brokenCars > 0" class="warning">! Une cabine est en panne.</p>

  <h3>Attente moyenne, dernier jour complet</h3>
  <p v-if="detail.boardings === 0" class="small">Pas encore de trajet mesuré.</p>
  <template v-else>
    <div v-for="(wait, slot) in detail.slotWait" :key="slot" class="slot" :title="SLOT_HOURS[slot]">
      <span>{{ SLOT_NAMES[slot] }}</span>
      <span class="bar"><span :style="{ width: `${(wait / longestWait) * 100}%` }"></span></span>
      <span class="value">{{ minutes(wait) }}</span>
    </div>
    <p v-if="detail.busiestFloor !== undefined" class="small">Étage le plus chargé : {{ floorName(detail.busiestFloor).toLowerCase() }} ({{ minutes(detail.busiestWait) }}).</p>
  </template>

  <h3>Conseil</h3>
  <p v-if="advice" class="advice">{{ adviceText(advice) }}</p>
  <button v-if="advice?.command" @click="applyAdvice">Appliquer</button>
  <button v-else :disabled="game.ui.isAdvising" title="Joue la journée suivante avec plusieurs réglages et compare" @click="game.advise(detail.id)">{{ game.ui.isAdvising ? 'Étude en cours…' : 'Étudier cet ascenseur' }}</button>

  <h3>Cabines</h3>
  <div class="stepper">
    <button aria-label="Retirer une cabine" :disabled="detail.cars <= 1" @click="setCars(detail.cars - 1)">−</button>
    <strong data-test="cars">{{ detail.cars }}</strong>
    <button aria-label="Ajouter une cabine" data-test="add-car" :disabled="detail.cars >= spec.maxCars" @click="setCars(detail.cars + 1)">+</button>
    <span class="small">{{ formatMoney(worksPrice(spec.costPerCar, game.status.value?.star ?? 1)) }} l'unité, 8 au plus</span>
  </div>

  <h3>Priorité des cabines libres</h3>
  <label v-for="(name, slot) in SLOT_NAMES" :key="slot" class="slot" :title="SLOT_HOURS[slot]">
    <span>{{ name }}</span>
    <select :value="detail.priorities[slot]" :data-test="`priority-${slot}`" @change="setPriority(slot, ($event.target as HTMLSelectElement).value)">
      <option v-for="priority in PRIORITIES" :key="priority" :value="priority">{{ PRIORITY_NAMES[priority] }}</option>
    </select>
  </label>

  <h3>Étages desservis</h3>
  <div class="floors">
    <button v-for="floor in floors" :key="floor" :aria-pressed="!detail.skippedFloors.includes(floor)" :aria-label="`Desservir ${floorName(floor).toLowerCase()}`" @click="toggleFloor(floor)">{{ floor }}</button>
  </div>
  <div class="stepper">
    <button :disabled="detail.top - detail.bottom >= spec.maxSpan" data-test="extend-up" @click="extend(detail.bottom, higherTop)">Prolonger jusqu'au {{ higherTop }}</button>
    <button v-if="detail.shaftKind === 'standard'" :disabled="detail.top - detail.bottom >= spec.maxSpan" @click="extend(lowerBottom, detail.top)">Prolonger jusqu'au {{ lowerBottom }}</button>
  </div>
  <button class="danger" @click="demolish">{{ isConfirming ? 'Confirmer la démolition (moitié du prix rendue)' : 'Démolir…' }}</button>
</template>

<style scoped>
.slot { display: grid; grid-template-columns: 52px 1fr 64px; align-items: center; gap: 6px; margin: 2px 0; }
label.slot { grid-template-columns: 52px 1fr; }
.bar { height: 10px; background: var(--night); }
.bar span { display: block; height: 100%; background: var(--amber); }
.value { text-align: right; font-variant-numeric: tabular-nums; }
.stepper { display: flex; align-items: center; gap: 6px; margin: 4px 0; }
.stepper strong { min-width: 20px; text-align: center; font-size: 18px; }
.floors { display: grid; grid-template-columns: repeat(8, 1fr); gap: 2px; }
.floors button { padding: 3px 0; min-width: 0; }
.floors button[aria-pressed='false'] { text-decoration: line-through; opacity: 0.6; }
.advice { color: var(--lemon); }
.danger { margin-top: 10px; width: 100%; }
</style>
