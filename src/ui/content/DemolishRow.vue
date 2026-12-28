<script setup lang="ts">
import { formatMoney } from '../../data/texts.ts'
import AppIcon from '../parts/AppIcon.vue'

defineProps<{ refund: number; isConfirming: boolean; warning?: string }>()
const emit = defineEmits<{ demolish: [] }>()
</script>

<template>
  <p v-if="warning" class="loss warning" role="alert" data-test="cut-off">{{ warning }}</p>
  <button v-if="isConfirming" class="button destructive wide" data-test="demolish-confirm" @click="emit('demolish')">Confirmer : démolir et récupérer {{ formatMoney(refund) }}</button>
  <button v-else class="button demolish" data-test="demolish-selected" @click="emit('demolish')"><AppIcon name="demolish" />Démolir…<span class="second">rend {{ formatMoney(refund) }}</span></button>
</template>

<style scoped>
.demolish { width: 100%; justify-content: flex-start; padding: 0; font-weight: 500; margin-top: var(--s-xs); }
.second { margin-left: auto; }
.warning { margin-top: var(--s-s); font-weight: 600; line-height: var(--lh-label); }
.destructive { margin-top: var(--s-s); }
</style>
