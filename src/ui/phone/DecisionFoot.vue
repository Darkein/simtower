<script setup lang="ts">
import SpeedKey from './SpeedKey.vue'

/** The foot of a decision: speed, give up, confirm (in the slot). */
defineProps<{ cancelLabel: string }>()
const emit = defineEmits<{ cancel: [] }>()
</script>

<template>
  <nav class="leather sheet-foot decision" aria-label="Commandes" data-test="decision">
    <SpeedKey />
    <button class="button outlined" data-test="ghost-cancel" @click="emit('cancel')">{{ cancelLabel }}</button>
    <slot />
  </nav>
</template>

<style scoped>
.decision { grid-template-columns: 58px 76px 1fr; }
.decision > :deep(.button) { height: 44px; min-height: 0; padding: 0 10px; font-size: 16px; }
.decision > :deep(.major) { justify-content: space-between; gap: 6px; font-size: 23px; }
.decision > :deep(.major .digits) { --t: 29px; }
.decision > :deep(.major.long-price) { font-size: 20px; padding: 0 8px; }
.decision > :deep(.long-price .digits) { --t: 26px; }
.decision > :deep(.major.medium) { justify-content: center; font-size: 19px; line-height: 1; text-align: center; white-space: normal; }
.decision > :deep(.destructive) { gap: 8px; font-weight: 700; text-align: left; }
.landscape .decision > :deep(.button) { height: auto; white-space: normal; text-align: center; font-size: 15px; }
.landscape .decision > :deep(.major) { flex-direction: column; justify-content: center; }
.landscape .decision > :deep(.major .digits) { --t: 19px; }
.landscape .decision > :deep(.long-price .digits) { --t: 15px; }
.landscape .decision > :deep(.major), .landscape .decision > :deep(.major.long-price) { padding: 0 2px; font-size: 16px; }
.landscape .decision > :deep(.major.medium) { padding: 0 1px; font-size: 14px; }
.landscape .decision > :deep(.destructive) { padding: 0 8px; font-size: 14px; flex-direction: column; }
.landscape .decision { grid-template-columns: minmax(0, 1fr); }
.narrow .decision { grid-template-columns: 58px 72px 1fr; gap: 5px; }
.narrow .decision > :deep(.major) { font-size: 20px; padding: 0 8px; }
.narrow .decision > :deep(.major .digits) { --t: 25px; }
.narrow .decision > :deep(.long-price .digits) { --t: 25px; }
</style>
