<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Price } from '../data/balance.ts'
import { DIRTY_FROM } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { CAUSE_NAMES, PRICE_ABOUT, PRICE_NAMES, PUBLIC_NAMES, ROOM_TEXTS, floorName, formatMoney, formatRating, formatSigned } from '../data/texts.ts'
import { PROJECT_DAYS } from '../data/policies.ts'
import type { Game } from '../game.ts'
import { refundFor } from '../sim/economy.ts'
import type { RoomDetail } from '../worker/protocol.ts'

const { game, detail } = defineProps<{ game: Game; detail: RoomDetail }>()

const PRICES: Price[] = ['low', 'normal', 'high']
const isConfirming = ref(false)
watch(() => detail.id, () => (isConfirming.value = false))

const project = computed(() => game.status.value?.project)
const spec = computed(() => roomSpec(detail.type))
const cleanliness = computed(() => (detail.dirt >= DIRTY_FROM ? 'Sale' : detail.dirt > 0 ? 'À nettoyer bientôt' : 'Propre'))

async function demolish(): Promise<void> {
  if (!isConfirming.value) {
    isConfirming.value = true
    return
  }
  const error = await game.command({ type: 'demolish', target: { kind: 'room', id: detail.id } })
  if (!error) game.select(undefined)
}
</script>

<template>
  <h2>{{ ROOM_TEXTS[detail.type].name }}</h2>
  <p class="small">{{ floorName(detail.floor) }}. {{ ROOM_TEXTS[detail.type].about }}</p>
  <p v-if="!detail.isReachable" class="warning">! Personne ne peut venir ici : il manque un ascenseur ou un escalier.</p>
  <p v-if="detail.closedMinutes > 0" class="warning">! Fermé encore {{ Math.ceil(detail.closedMinutes / 60) }} h.</p>
  <template v-if="project && spec.use === 'project'">
    <h3>{{ game.status.value?.isFinished ? 'Inauguré' : `Travaux : jour ${project.days} sur ${PROJECT_DAYS}` }}</h3>
    <p v-if="!game.status.value?.isFinished" class="small">Le chantier avance chaque nuit où toutes les conditions affichées en haut sont remplies.</p>
  </template>
  <dl>
    <template v-if="spec.use === 'rental' || spec.use === 'hotel'"><dt>{{ detail.audience ? PUBLIC_NAMES[detail.audience] : 'Occupants' }}</dt><dd>{{ detail.occupants }} / {{ spec.capacity }}</dd></template>
    <template v-if="spec.use === 'client'"><dt>Clients</dt><dd>{{ detail.clientsToday }} (hier {{ detail.clientsYesterday }} / {{ spec.capacity }})</dd></template>
    <template v-if="spec.income > 0">
      <dt>Revenus</dt><dd>{{ formatMoney(detail.revenueToday) }} (hier {{ formatMoney(detail.revenueYesterday) }})</dd>
      <dt>Note</dt><dd>{{ formatRating(detail.rating) }} / 5 ({{ detail.reviewCount }} avis)</dd>
    </template>
    <template v-if="spec.upkeep > 0"><dt>Charges</dt><dd>{{ formatMoney(spec.upkeep) }} / jour</dd></template>
    <template v-if="spec.income > 0"><dt>Propreté</dt><dd>{{ cleanliness }}</dd></template>
  </dl>
  <template v-if="spec.income > 0">
    <h3>Prix</h3>
    <div class="group" role="group" aria-label="Prix">
      <button v-for="price in PRICES" :key="price" :aria-pressed="detail.price === price" :title="PRICE_ABOUT[price]" @click="game.command({ type: 'setPrice', room: detail.id, price })">{{ PRICE_NAMES[price] }}</button>
    </div>
    <p class="small">{{ PRICE_ABOUT[detail.price] }}</p>
  </template>
  <template v-if="detail.mood !== undefined">
    <h3>Humeur : {{ detail.mood }} / 100</h3>
    <ul class="factors">
      <li v-for="{ cause, points } in detail.factors" :key="cause"><span>{{ CAUSE_NAMES[cause] }}</span><b :class="points < 0 ? 'bad' : 'good'">{{ formatSigned(points) }}</b></li>
      <li v-if="detail.factors.length === 0">{{ CAUSE_NAMES.neutral }}</li>
    </ul>
  </template>
  <button v-if="detail.id !== 0" class="danger" @click="demolish">{{ isConfirming ? `Confirmer : démolir et récupérer ${formatMoney(refundFor(spec.cost))}` : 'Démolir…' }}</button>
</template>

<style scoped>
.factors { list-style: none; margin: 0; padding: 0; }
.factors li { display: flex; justify-content: space-between; }
.group { display: flex; }
.group button { flex: 1; margin-left: -2px; }
.danger { margin-top: 10px; width: 100%; }
</style>
