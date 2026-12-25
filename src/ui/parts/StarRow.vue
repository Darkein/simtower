<script setup lang="ts">
defineProps<{ star: number }>()
</script>

<template>
  <span class="star-row" role="img" :aria-label="`${star} étoile${star > 1 ? 's' : ''} sur 5`" data-test="stars" :data-star="star">
    <svg v-for="index in 5" :key="index" :class="{ missing: index > star }"><use href="#object-star" /></svg>
  </span>
</template>

<style scoped>
.star-row { display: flex; gap: var(--s-hair); color: var(--lamp); }
svg { width: 17px; height: 17px; }
.missing { --star-fill: none; --star-line: 1.8; color: var(--soft); }
.paper .star-row { color: #8a5a14; }
.paper .missing { color: var(--second); }
</style>
