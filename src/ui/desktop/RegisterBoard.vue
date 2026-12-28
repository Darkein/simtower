<script setup lang="ts">
import { ref } from 'vue'
import { ROOMS } from '../../data/catalog.ts'
import FoldedTicket from '../content/FoldedTicket.vue'
import RequestTicket from '../content/RequestTicket.vue'
import ReviewLine from '../content/ReviewLine.vue'
import StaffPanel from '../content/StaffPanel.vue'
import { useUi } from '../context.ts'
import PastRequests from '../guide/PastRequests.vue'
import { useRequestList } from '../requestList.ts'
import { useRequests, type RequestCard, type ReviewCard } from '../requests.ts'
import RegisterTabs from './RegisterTabs.vue'

/** Requests, reviews in one or two columns, or the staff. */
const { isWide } = defineProps<{ isWide: boolean }>()
const emit = defineEmits<{ showRequest: [card: RequestCard] }>()
const { game, view, lookAt, vCover } = useUi()
const { cards, reviews, answer } = useRequests()
const { opened, unfold } = useRequestList()
const inColumns = <Item>(items: Item[]) => !isWide ? [items] : [items.filter((_, index) => index % 2 === 0), items.filter((_, index) => index % 2 === 1)].filter((column) => column.length > 0)

const chosenReview = ref<string>()
/** The board stays open: the player often reads several reviews in a row. */
function showRoom({ room, key }: ReviewCard): void {
  chosenReview.value = key
  const place = game.building.value?.rooms.find(({ id }) => id === room)
  if (!place) return
  game.select({ kind: 'room', id: room })
  game.ui.panel = 'reviews'
  lookAt(() => view.centerOn(place.x + ROOMS[place.type].width / 2, place.level))
}
</script>

<template>
  <aside v-cover="'right'" class="register" :class="{ wide: isWide }" aria-label="Demandes, avis et personnel" data-test="register">
    <RegisterTabs />
    <div v-if="game.ui.panel === 'requests'" class="tickets scrolls" role="tabpanel">
      <template v-for="card in cards" :key="card.id">
        <RequestTicket v-if="card.id === opened" :card="card" @answer="(accept) => answer(card.id, accept)" @show="emit('showRequest', card)" />
        <FoldedTicket v-else :card="card" @click="unfold($event, card.id)" />
      </template>
      <p v-if="cards.length === 0" class="paper empty">Rien pour le moment.</p>
      <PastRequests />
    </div>
    <div v-else-if="game.ui.panel === 'staff'" class="staff scrolls" role="tabpanel"><StaffPanel /></div>
    <div v-else class="paper reviews scrolls" role="tabpanel">
      <p v-if="reviews.length === 0">Les premiers avis arrivent après une journée de visites.</p>
      <template v-else>
        <p class="second">{{ reviews.length === 1 ? 'Le dernier avis, note' : `Les ${reviews.length} derniers avis, notes` }} sur 5. Un clic montre la pièce.</p>
        <div class="halves"><div v-for="(column, index) in inColumns(reviews)" :key="index" class="lines"><ReviewLine v-for="review in column" :key="review.key" :review="review" :is-chosen="chosenReview === review.key" @click="showRoom(review)" /></div></div>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.register { position: absolute; right: var(--plan-area); top: var(--below-bar); z-index: 2; width: var(--panel); max-height: var(--panel-height); display: flex; flex-direction: column; gap: var(--s-s); }
:is(.tickets, .staff) { min-height: 0; padding: var(--s-xs) var(--s-xs) var(--s-m); margin: 0 calc(-1 * var(--s-xs)); }
/* Without the height of its rows, a full list would press the tickets one over the other instead of scrolling. */
.tickets { display: grid; grid-template-columns: minmax(0, 1fr); grid-auto-rows: max-content; gap: var(--s-s); align-items: start; }
.empty { padding: var(--s-l) var(--s-xl) var(--s-l); font-size: var(--t-strong); }
.reviews { min-height: 0; padding: var(--s-m) var(--s-l) var(--s-s); }
.halves { display: grid; margin-top: var(--s-s); }
.wide .halves { grid-template-columns: 1fr 1fr; gap: var(--s-xl); }
</style>
