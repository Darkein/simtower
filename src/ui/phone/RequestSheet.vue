<script setup lang="ts">
import { computed, ref } from 'vue'
import { ROOMS } from '../../data/catalog.ts'
import RequestTicket from '../content/RequestTicket.vue'
import ReviewLine from '../content/ReviewLine.vue'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import StarIcon from '../parts/StarIcon.vue'
import { useRequests, type RequestCard, type ReviewCard } from '../requests.ts'
import BottomSheet from './BottomSheet.vue'
import FoldButton from './FoldButton.vue'
import FoldedTicket from './FoldedTicket.vue'

/** Requests and reviews. One ticket is open at a time, the first one to start with. */
const { game, view, lookAt } = useUi()
const { cards, reviews, answer } = useRequests()
const { canChoosePolicy, canTakeLoan, loanText, openPolicies, takeLoan } = useOffers()
const isUnfolded = ref(game.ui.panel === 'reviews')
const openedCard = ref<number>()
const opened = computed(() => (cards.value.some(({ id }) => id === openedCard.value) ? openedCard.value : cards.value[0]?.id))
const chosenReview = ref<string>()
const areRequests = computed(() => game.ui.panel === 'requests')

function showReviews(): void {
  game.openPanel('reviews')
  isUnfolded.value = true
}
function showPlace({ x, level }: RequestCard): void {
  isUnfolded.value = false
  if (x !== undefined && level !== undefined) lookAt(() => view.centerOn(x, level))
}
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
  <BottomSheet v-model:unfolded="isUnfolded" label="Demandes et avis" material="leather" @close="game.openPanel(undefined)">
    <template #head>
      <div class="heads">
        <div class="tabs" role="tablist">
          <button class="tab" role="tab" data-test="tab-requests" :aria-selected="areRequests" @click="game.openPanel('requests')">Demandes <DigitText :text="cards.length" :size="30" /></button>
          <button class="tab" role="tab" data-test="tab-reviews" :aria-selected="!areRequests" @click="showReviews">Avis</button>
        </div>
        <FoldButton v-if="!layout.isLandscape" v-model="isUnfolded" folded-label="Agrandir" />
      </div>
    </template>
    <div class="content" role="tabpanel">
      <template v-if="areRequests">
        <button v-if="canTakeLoan" class="paper offer" data-test="take-loan" @click="takeLoan">{{ loanText }}</button>
        <button v-if="canChoosePolicy" class="paper offer" data-test="open-policy" @click="openPolicies"><StarIcon />Choisir une politique<AppIcon name="right" :size="18" /></button>
        <template v-for="card in cards" :key="card.id">
          <RequestTicket v-if="card.id === opened" :card="card" @answer="(accept) => answer(card.id, accept)" @show="showPlace(card)" />
          <FoldedTicket v-else :card="card" @click="openedCard = card.id" />
        </template>
        <p v-if="cards.length === 0" class="empty">Rien pour le moment.</p>
      </template>
      <template v-else>
        <p v-if="reviews.length === 0" class="empty">Les premiers avis arrivent après une journée de visites.</p>
        <template v-else>
          <p class="help">{{ reviews.length === 1 ? 'Le dernier avis, note' : `Les ${reviews.length} derniers avis, notes` }} sur 5. Un appui montre la pièce.</p>
          <div class="paper lines"><ReviewLine v-for="review in reviews" :key="review.key" :review="review" :is-chosen="chosenReview === review.key" @click="showRoom(review)" /></div>
        </template>
      </template>
    </div>
  </BottomSheet>
</template>

<style scoped>
.heads { display: flex; align-items: center; justify-content: space-between; height: 56px; padding: 6px 12px 0; }
.tabs { display: flex; }
.tab { min-height: 48px; display: flex; align-items: center; gap: 8px; padding: 0 10px; font: 400 var(--t-title)/1 var(--title); border-radius: var(--radius); }
.tab[aria-selected='true'] { font-size: 28px; color: var(--lamp); }
.content { display: grid; grid-template-columns: minmax(0, 1fr); gap: 11px; padding: 6px 18px 22px; }
.offer { display: flex; align-items: center; gap: 9px; min-height: 54px; padding: 0 14px; font-weight: 600; }
.offer .star { width: 18px; height: 18px; color: #8a5a14; }
.offer .icon:last-child:not(.star) { margin-left: auto; }
.empty { padding: 14px 4px; color: var(--soft); font-size: 17px; }
.help { font-size: 15px; line-height: 1.2; font-stretch: 90%; }
.lines { padding: 2px 8px; }
</style>
