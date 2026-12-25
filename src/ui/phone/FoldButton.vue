<script setup lang="ts">
import AppIcon from '../parts/AppIcon.vue'

defineProps<{ foldedLabel: string }>()
const isUnfolded = defineModel<boolean>({ required: true })
</script>

<template>
  <button class="fold-button" data-test="fold" :aria-expanded="isUnfolded" @pointerdown.stop @click="isUnfolded = !isUnfolded">{{ isUnfolded ? 'Réduire' : foldedLabel }}<AppIcon :name="isUnfolded ? 'down' : 'up'" :size="18" /></button>
</template>

<style scoped>
.fold-button { min-width: 44px; min-height: var(--target); padding: 0 var(--s-s); display: flex; align-items: center; gap: var(--s-xs); font-weight: 600; font-size: var(--t-text); border-radius: var(--radius); }
</style>
