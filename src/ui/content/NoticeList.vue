<script setup lang="ts">
import type { Notice } from '../../game.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'

defineProps<{ notices: Notice[] }>()
</script>

<template>
  <div class="notices" role="status">
    <p v-for="{ id, text, isError } in notices" :key="id" class="notice" :class="isError ? 'paper error' : 'leather'"><AppIcon :name="isError ? 'close' : 'check'" /><FineText :text="text" /></p>
  </div>
</template>

<style scoped>
.notices { display: grid; justify-items: inherit; gap: var(--s-s); }
.notice { display: inline-flex; align-items: center; gap: var(--s-s); max-width: 520px; min-height: var(--target); padding: var(--s-s) var(--s-l) var(--s-s) var(--s-l); font-weight: 600; line-height: var(--lh-label); border-radius: var(--radius); box-shadow: inset 0 0 0 1px #14060d, 0 0 0 1px #d9b26f99, var(--shadow-panel); }
.leather .icon { color: var(--lamp); }
.error { color: var(--loss); box-shadow: inset 0 0 0 2px var(--loss), 0 0 0 1px var(--outline), var(--shadow-panel); }
</style>
