<script setup lang="ts">
import { BUILD_FOUNDATION, formatMoney } from '../../data/texts.ts'
import AppIcon from '../parts/AppIcon.vue'

/** What would carry the floor that has just been refused. On a phone, the label of the ghost already says why. */
defineProps<{ offer: { text: string; price?: number; build: () => void } }>()
</script>

<template>
  <div class="offer" data-test="foundation-offer">
    <p>{{ offer.text }}</p>
    <button class="button outlined" data-test="offer-foundation" @click="offer.build()"><AppIcon name="plus" :size="18" />{{ BUILD_FOUNDATION }}<span v-if="offer.price">{{ formatMoney(offer.price) }}</span></button>
  </div>
</template>

<style scoped>
.offer { display: flex; align-items: center; gap: var(--s-xs) var(--s-l); }
p { line-height: var(--lh-label); font-weight: 600; }
.button { padding: 0 var(--s-m); }
.button span { font-weight: 500; }
.phone .offer { flex: 1; margin-right: var(--s-s); font-size: var(--t-legend); }
.phone p { display: none; }
.phone .button { flex: 1; padding: 0 var(--s-s); }
.landscape .button { column-gap: var(--s-xs); font-stretch: var(--w-tight); }
@media (max-width: 339px) { .button { font-stretch: var(--w-narrow); } }
</style>
