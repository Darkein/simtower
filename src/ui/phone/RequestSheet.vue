<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { centerOf } from '../building.ts'
import FoldedTicket from '../content/FoldedTicket.vue'
import RequestTicket from '../content/RequestTicket.vue'
import ReviewLine from '../content/ReviewLine.vue'
import StaffPanel from '../content/StaffPanel.vue'
import { useUi } from '../context.ts'
import PastRequests from '../guide/PastRequests.vue'
import { useOffers } from '../offers.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import StarIcon from '../parts/StarIcon.vue'
import { useRequestList } from '../requestList.ts'
import { useRequests, type RequestCard, type ReviewCard } from '../requests.ts'
import BottomSheet from './BottomSheet.vue'
import FoldButton from './FoldButton.vue'

/** Requests, reviews and staff. */
const { game, view, lookAt } = useUi()
const { cards, reviews, answer } = useRequests()
const { opened, unfold } = useRequestList()
const { canChoosePolicy, canTakeLoan, loanText, openPolicies, takeLoan } = useOffers()
const isUnfolded = ref(false)
const chosenReview = ref<string>()
const areRequests = computed(() => game.ui.panel === 'requests')

const sheet = useTemplateRef('sheet')
/** Each tab is read from its top. */
watch(() => game.ui.panel, () => sheet.value?.body?.scrollTo({ top: 0 }), { flush: 'post' })
/** Beside its room, the review stays in full above the edge of the short sheet. */
function revealChosen(): void {
  const body = sheet.value?.body
  const line = body?.querySelector('[aria-pressed="true"]')
  if (body && line && !isUnfolded.value) body.scrollTop += line.getBoundingClientRect().top - body.getBoundingClientRect().top
}

function showPlace({ x, level, subject }: RequestCard): void {
  isUnfolded.value = false
  if (x !== undefined && level !== undefined) lookAt(() => view.centerOn(x, level))
  if (subject) view.pointAt(subject)
}
function showRoom({ room, key }: ReviewCard): void {
  chosenReview.value = key
  isUnfolded.value = false
  void nextTick(revealChosen)
  const place = centerOf({ kind: 'room', id: room }, game.building.value!, 0)
  if (!place) return
  game.select({ kind: 'room', id: room })
  game.ui.panel = 'reviews'
  lookAt(() => view.centerOn(place.x, place.level))
}
</script>

<template>
  <BottomSheet ref="sheet" v-model:unfolded="isUnfolded" label="Demandes, avis et personnel" material="leather" @settled="revealChosen" @close="game.openPanel(undefined)">
    <template #head>
      <div class="heads">
        <div class="tabs" role="tablist">
          <button class="tab" role="tab" data-test="tab-requests" :aria-selected="areRequests" @click="game.openPanel('requests')">Demandes <DigitText :text="cards.length" size="m" /></button>
          <button class="tab" role="tab" data-test="tab-reviews" :aria-selected="game.ui.panel === 'reviews'" @click="game.openPanel('reviews')">Avis</button>
          <button class="tab" role="tab" data-test="tab-staff" :aria-selected="game.ui.panel === 'staff'" @click="game.openPanel('staff')">Personnel</button>
        </div>
        <FoldButton v-model="isUnfolded" folded-label="Agrandir" is-icon-only />
      </div>
    </template>
    <div class="content" role="tabpanel">
      <template v-if="areRequests">
        <button v-if="canTakeLoan" class="paper offer" data-test="take-loan" @click="takeLoan">{{ loanText }}</button>
        <button v-if="canChoosePolicy" class="paper offer" data-test="open-policy" @click="openPolicies"><StarIcon />Choisir une politique<AppIcon name="right" :size="18" /></button>
        <template v-for="card in cards" :key="card.id">
          <RequestTicket v-if="card.id === opened" :card="card" @answer="(accept) => answer(card.id, accept)" @show="showPlace(card)" />
          <FoldedTicket v-else :card="card" @click="unfold($event, card.id)" />
        </template>
        <p v-if="cards.length === 0" class="empty">Rien pour le moment.</p>
        <PastRequests />
      </template>
      <StaffPanel v-else-if="game.ui.panel === 'staff'" />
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
.heads { display: flex; align-items: center; justify-content: space-between; height: 50px; padding: var(--s-s) var(--s-s) 0; }
.tabs { display: flex; }
.tab { min-width: var(--target); min-height: var(--target); display: grid; grid-auto-flow: column; align-items: baseline; place-content: center; gap: var(--s-s); padding: 0 var(--s-s); font: 400 var(--t-title-s)/var(--lh-title) var(--title); border-radius: var(--radius); }
.tab[aria-selected='true'] { color: var(--lamp); box-shadow: inset 0 -2px var(--lamp); }
@media (max-width: 359px) { .tab { font-size: var(--t-title-xs); padding: 0 calc(var(--s-xs) + var(--s-hair)); } }
.landscape .tab { font-size: var(--t-title-xs); padding: 0 calc(var(--s-xs) + var(--s-hair)); }
.content { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s-s); padding: var(--s-xs) var(--edge) var(--s-m); }
.offer { display: flex; align-items: center; gap: var(--s-s); min-height: var(--h-tall); padding: 0 var(--pad-card); font-weight: 600; }
.offer .star { width: 18px; height: 18px; color: #8a5a14; }
.offer .icon:last-child:not(.star) { margin-left: auto; }
.empty { padding: var(--s-m) var(--s-s); color: var(--soft); font-size: var(--t-text); }
.help { font-size: var(--t-legend); line-height: var(--lh-label); font-stretch: var(--w-snug); padding: 0 var(--s-s); }
.lines { padding: var(--s-hair) var(--s-xs); }
</style>
