<script setup lang="ts">
import { computed } from 'vue'
import { useStatus, useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'

/** Only right after some works, while the game is paused. An elevator just pulled can be undone a little longer. Short, only its picture is left. */
const { isShort = false } = defineProps<{ isShort?: boolean }>()
const { game } = useUi()
const status = useStatus()
const canUndo = computed(() => status.value.undoable === 'any-time' || (status.value.undoable === 'in-pause' && game.ui.speed === 0))
</script>

<template>
  <button v-if="canUndo" class="leather undo" data-test="undo" @click="game.command({ type: 'undo' })"><AppIcon name="undo" :size="20" /><span :class="{ 'hidden-text': isShort }">Défaire</span></button>
</template>

<style scoped>
.undo { height: 44px; display: flex; align-items: center; gap: var(--s-s); padding: 0 var(--pad-button); font-weight: 600; font-size: var(--t-text); border-radius: 22px; box-shadow: inset 0 0 0 1px #d9b26f99, 0 0 0 1px #14060d, 0 2px 6px #0008; }
.icon { color: var(--lamp); }
</style>
