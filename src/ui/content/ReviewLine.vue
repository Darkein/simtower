<script setup lang="ts">
import DigitText from '../parts/DigitText.vue'
import ProblemSign from '../parts/ProblemSign.vue'
import type { ReviewCard } from '../requests.ts'

defineProps<{ review: ReviewCard; isChosen: boolean }>()
</script>

<template>
  <button class="review" data-test="review" :aria-pressed="isChosen">
    <DigitText :text="review.rating" :class="{ loss: review.isBad }" />
    <span><b>{{ review.author }}</b><span class="quote">{{ review.quote }}</span><span class="second">{{ review.where }}</span></span>
    <ProblemSign v-if="review.sign" :kind="review.sign" />
  </button>
</template>

<style scoped>
.review { display: grid; grid-template-columns: 44px 1fr auto; gap: 0 var(--s-m); align-items: start; padding: var(--s-s); text-align: left; }
.digits { --t: var(--n-l); margin-top: var(--s-xs); }
b, .quote { display: block; line-height: var(--lh-label); }
.sign { margin-top: var(--s-hair); }
.review[aria-pressed='true'] { background: #5a1f4512; box-shadow: inset 4px 0 0 #5a1f45; padding-left: var(--s-m); }
.phone .review { grid-template-columns: 40px 1fr auto; }
</style>
