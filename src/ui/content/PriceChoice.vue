<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import { PRICE_ABOUT } from '../../data/texts.ts'
import type { RoomDetail } from '../../worker/protocol.ts'
import ChoiceRow from '../parts/ChoiceRow.vue'
import FineText from '../parts/FineText.vue'
import { reveal } from '../reveal.ts'
import { PRICE_OPTIONS, usePrice, useRoom } from '../rooms.ts'

const { detail } = defineProps<{ detail: RoomDetail; isShort?: boolean }>()
const { linkedText } = useRoom(() => detail)
const { doubt, setPrice } = usePrice(() => detail)
const question = useTemplateRef('question')
watch(doubt, () => reveal(question.value), { flush: 'post' })
</script>

<template>
  <div class="price" data-test="price" :class="isShort ? 'short' : 'section'">
    <p class="row"><span>Prix</span><span v-if="!isShort && detail.price === 'normal'" class="second">{{ PRICE_ABOUT.normal }}</span></p>
    <ChoiceRow label="Prix" :options="PRICE_OPTIONS" :chosen="detail.price" @choose="setPrice" />
    <p v-if="!isShort && detail.price !== 'normal'" class="second about">{{ PRICE_ABOUT[detail.price] }}</p>
    <p v-if="doubt" ref="question" class="loss about linked doubt" role="alert" data-test="price-doubt"><FineText :text="doubt" /></p>
    <p v-else-if="linkedText" class="second about linked" data-test="linked-price"><FineText :text="linkedText" /></p>
  </div>
</template>

<style scoped>
.short { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: var(--s-l); }
.short :deep(.choice-row) { margin: 0; }
.about { margin-top: var(--s-s); line-height: var(--lh-label); }
.short .linked { grid-column: 1 / -1; margin-top: calc(var(--s-xs) - var(--s-l)); }
.short .second.linked { font-size: var(--t-legend); font-stretch: var(--w-narrow); }
.doubt { font-weight: 600; }
</style>
