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
.review { display: grid; grid-template-columns: 44px 1fr auto; gap: 0 12px; align-items: start; min-height: 100px; padding: 9px 4px; text-align: left; }
.digits { --t: 31px; margin-top: 4px; }
b, .quote { display: block; line-height: 1.25; }
.sign { margin-top: 2px; }
.review[aria-pressed='true'] { background: #5a1f4512; box-shadow: inset 4px 0 0 #5a1f45; padding-left: 12px; }
.phone .review { grid-template-columns: 40px 1fr auto; min-height: 0; }
</style>
