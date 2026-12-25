<script setup lang="ts">
import AppIcon from '../parts/AppIcon.vue'

/** The other way to change the size of a sheet, for those who do not pull it. */
defineProps<{ foldedLabel: string; isIconOnly?: boolean }>()
const isUnfolded = defineModel<boolean>({ required: true })
</script>

<template>
  <button class="fold-button" :class="{ alone: isIconOnly }" data-test="fold" :aria-expanded="isUnfolded" @click="isUnfolded = !isUnfolded"><span :class="{ 'hidden-text': isIconOnly }">{{ isUnfolded ? 'Réduire' : foldedLabel }}</span><AppIcon :name="isUnfolded ? 'down' : 'up'" :size="18" /></button>
</template>

<style scoped>
.fold-button { flex: none; min-width: 44px; min-height: var(--target); padding: 0 var(--s-s); display: flex; align-items: center; justify-content: center; gap: var(--s-xs); font-weight: 600; font-size: var(--t-text); border-radius: var(--radius); }
.alone { color: var(--lamp); }
</style>
