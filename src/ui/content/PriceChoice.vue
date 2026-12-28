<script setup lang="ts">
import { PRICE_ABOUT, linkedPriceText } from '../../data/texts.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
import ChoiceRow from '../parts/ChoiceRow.vue'
import { PRICE_OPTIONS, useRoom } from '../rooms.ts'

const { detail } = defineProps<{ detail: RoomDetail; isShort?: boolean }>()
const { setPrice } = useRoom(() => detail)
</script>

<template>
  <div class="price" data-test="price" :class="isShort ? 'short' : 'section'">
    <p class="row"><span v-if="isShort && detail.linkedRooms > 0" data-test="linked-price">Prix des {{ detail.linkedRooms + 1 }}</span><span v-else>Prix</span><span v-if="!isShort && detail.price === 'normal'" class="second">{{ PRICE_ABOUT.normal }}</span></p>
    <ChoiceRow label="Prix" :options="PRICE_OPTIONS" :chosen="detail.price" @choose="setPrice" />
    <p v-if="!isShort && detail.price !== 'normal'" class="second about">{{ PRICE_ABOUT[detail.price] }}</p>
    <p v-if="!isShort && detail.linkedRooms > 0" class="second about linked" data-test="linked-price">{{ linkedPriceText(detail.type, detail.linkedRooms) }}</p>
  </div>
</template>

<style scoped>
.short { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: var(--s-l); }
.short :deep(.choice-row) { margin: 0; }
.about { margin-top: var(--s-s); line-height: var(--lh-label); }
</style>
