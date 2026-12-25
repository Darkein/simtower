<script setup lang="ts">
import { computed } from 'vue'
import { useRequests } from '../requests.ts'
import ReviewLine from './ReviewLine.vue'

/** What people have just said of this room. */
const { room } = defineProps<{ room: number }>()
const { reviewsOf } = useRequests()
const reviews = computed(() => reviewsOf(room))
</script>

<template>
  <div v-if="reviews.length > 0" class="section" data-test="room-reviews">
    <p class="title">{{ reviews.length > 1 ? 'Derniers avis' : 'Dernier avis' }}</p>
    <div class="lines"><ReviewLine v-for="review in reviews" :key="review.key" :review="review" is-read-only /></div>
  </div>
</template>
