<script setup lang="ts">
import { computed } from 'vue'
import { FIGURES, STORY_STEPS } from '../data/figures.ts'
import { REQUEST_TEXTS } from '../data/requestTexts.ts'
import { FIGURE_TEXTS, PUBLIC_NAMES, REVIEW_TEXTS, ROOM_TEXTS, formatMoney, formatRating, reviewerName } from '../data/texts.ts'
import type { Game } from '../game.ts'
import type { Request, RequestKind } from '../sim/requestTypes.ts'
import type { Review } from '../sim/world.ts'
import type { GameStatus } from '../worker/protocol.ts'

const { game, status } = defineProps<{ game: Game; status: GameStatus }>()
const emit = defineEmits<{ show: [room: number]; showLevel: [level: number] }>()

const SHOWN_REVIEWS = 12
const rooms = computed(() => new Map(game.building.value?.rooms.map((room) => [room.id, room])))
const reviews = computed(() => status.reviews.filter(({ room }) => rooms.value.has(room)).slice(0, SHOWN_REVIEWS))
const basements = computed(() => game.building.value?.size.basements ?? 0)

const KIND_NAMES: Record<RequestKind, string> = { demand: 'Demande', desire: 'Envie', incident: 'Incident', opportunity: 'Opportunité', story: 'Histoire' }
const figureOf = ({ template }: Request) => FIGURES.find((name) => template.startsWith(name))

function senderOf(request: Request): string {
  const figure = request.kind === 'story' ? figureOf(request) : undefined
  if (figure) return FIGURE_TEXTS[figure].name
  const isFromPublic = request.kind === 'demand' || request.kind === 'desire'
  return isFromPublic && request.public ? `${KIND_NAMES[request.kind]}, ${PUBLIC_NAMES[request.public].toLowerCase()}` : KIND_NAMES[request.kind]
}

function describe({ template, room, level, amount, public: audience }: Request): string {
  const type = rooms.value.get(room)?.type
  return REQUEST_TEXTS[template].body
    .replace('{floor}', String(level - basements.value))
    .replace('{amount}', String(amount))
    .replace('{rating}', formatRating(amount / 10))
    .replace('{public}', audience ? PUBLIC_NAMES[audience].toLowerCase() : '')
    .replace('{room}', type ? ROOM_TEXTS[type].name.toLowerCase() : 'une pièce')
    .replace(/^./, (letter) => letter.toUpperCase())
}

function timeLeft({ expiresAt }: Request): string {
  if (expiresAt === -1) return ''
  const hours = Math.max(1, Math.ceil((expiresAt - status.tick) / 60))
  return hours > 24 ? `${Math.ceil(hours / 24)} jours` : `${hours} h`
}

function rewardOf(request: Request): string {
  const { kind, reward, template, public: audience } = request
  if (kind === 'incident') return ''
  const parts = reward.money > 0 ? [formatMoney(reward.money)] : []
  const group = audience ? ` (${PUBLIC_NAMES[audience].toLowerCase()}, ${reward.days} jours)` : ''
  if (reward.attendance) parts.push(`fréquentation +${reward.attendance} %${group}`)
  if (reward.mood) parts.push(`humeur +${reward.mood}${group}`)
  const figure = kind === 'story' && template.endsWith(String(STORY_STEPS)) ? figureOf(request) : undefined
  if (figure) parts.push(FIGURE_TEXTS[figure].bonus.toLowerCase())
  return `Gain : ${parts.join(', ')}`
}

function quote({ cause, variant, minutes }: Review): string {
  const texts = REVIEW_TEXTS[cause]
  return texts[variant % texts.length].replace('{minutes}', String(minutes))
}

const answer = (request: Request, accept: boolean) => game.command({ type: 'answerRequest', request: request.id, accept })
</script>

<template>
  <aside class="feed panel" aria-label="Demandes et avis">
    <button v-if="status.availablePolicies.length > 0" class="policy" data-test="open-policy" @click="game.ui.dialog = 'policy'">★ Choisir une politique</button>
    <button v-if="status.canTakeLoan" class="policy" @click="game.command({ type: 'takeLoan' })">Prêt de relance : revenir à 40 000 €</button>
    <h2>Demandes</h2>
    <p v-if="status.requests.length === 0" class="small">Rien pour le moment.</p>
    <article v-for="request in status.requests" :key="request.id" class="request" :class="request.kind">
      <header><b>{{ senderOf(request) }}</b><span class="small">{{ timeLeft(request) }}</span></header>
      <strong>{{ REQUEST_TEXTS[request.template].title }}</strong>
      <p>{{ describe(request) }}</p>
      <p v-if="request.isAccepted" class="small">Intervention en cours.</p>
      <p v-else-if="rewardOf(request)" class="small">{{ rewardOf(request) }}</p>
      <div class="answers">
        <button v-if="REQUEST_TEXTS[request.template].accept && !request.isAccepted" @click="answer(request, true)">{{ REQUEST_TEXTS[request.template].accept }}<template v-if="request.cost > 0"> ({{ formatMoney(request.cost) }})</template></button>
        <button v-if="REQUEST_TEXTS[request.template].decline" @click="answer(request, false)">{{ REQUEST_TEXTS[request.template].decline }}</button>
        <button v-if="request.kind === 'demand' || request.kind === 'desire'" @click="answer(request, false)">Ignorer</button>
        <button v-if="request.level > 0" @click="emit('showLevel', request.level)">Voir</button>
      </div>
    </article>
    <h2>Avis</h2>
    <p v-if="reviews.length === 0" class="small">Les premiers avis arrivent après une journée de visites.</p>
    <button v-for="review in reviews" :key="`${review.tick}-${review.variant}-${review.room}`" class="review" @click="emit('show', review.room)">
      <span class="head"><b>{{ formatRating(review.rating) }} ★</b> {{ reviewerName(review.public, review.figure, review.variant) }}</span>
      <span>{{ quote(review) }}</span>
      <span class="small">{{ ROOM_TEXTS[rooms.get(review.room)!.type].name }}, étage {{ rooms.get(review.room)!.level - basements }}</span>
    </button>
  </aside>
</template>

<style scoped>
.feed { grid-area: 2 / 3; align-self: start; max-height: 100%; padding: 10px; overflow-y: auto; }
.policy { width: 100%; margin-bottom: 8px; background: var(--amber); color: var(--ink); font-weight: 700; }
.request { border-left: 4px solid var(--sky); background: var(--night); padding: 6px 8px; margin-bottom: 6px; }
.request.incident { border-left: 4px dashed var(--coral); }
.request.opportunity { border-left: 4px double var(--amber); }
.request.story { border-left-color: var(--pink); }
.request.desire { border-left: 4px dotted var(--lime); }
.request header { display: flex; justify-content: space-between; }
.request header .small { white-space: nowrap; margin-left: 8px; }
.request p { margin: 2px 0; }
.answers { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
.review { display: flex; flex-direction: column; width: 100%; text-align: left; margin-bottom: 4px; padding: 6px 8px; background: var(--night); font-weight: 400; }
.review .head b { color: var(--amber); }
</style>
