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
.decision { grid-template-columns: 68px 76px 1fr; }
.narrow .decision { grid-template-columns: 68px 72px 1fr; gap: var(--s-xs); }
.decision > :deep(.button) { height: 44px; min-height: 0; padding: 0 var(--s-s); font-size: var(--t-text); }
/* A name and an amount, on one baseline. */
.decision > :deep(.major) { display: grid; grid-auto-flow: column; align-items: baseline; align-content: center; justify-content: space-between; gap: var(--s-s); padding-top: var(--s-xs); font-size: var(--t-title-s); }
.decision > :deep(.major:not(:has(.digits))) { justify-content: center; padding-top: 0; }
.decision > :deep(.major .digits) { --t: var(--n-m); }
.decision > :deep(.major.long-price) { font-size: var(--t-title-xs); }
.decision > :deep(.major.medium) { font-size: var(--t-text); text-align: center; white-space: normal; }
.decision > :deep(.destructive) { padding: 0 var(--s-m); font-weight: 700; }
.decision > :deep(.destructive .icon) { width: 20px; height: 20px; }
.decision > :deep(.destructive .digits) { --t: var(--n-s); margin-left: auto; }
@media (max-width: 339px) {
  .decision > :deep(.major:not(.medium)) { grid-auto-flow: row; justify-content: center; justify-items: center; gap: 0; padding: 0 0 var(--s-hair); font-size: var(--t-title-xs); }
  .decision > :deep(.major .digits) { --t: var(--n-s); }
  .decision > :deep(.destructive) { font-size: var(--t-legend); }
  .decision > :deep(.destructive .icon) { display: none; }
}
.landscape .decision { grid-template-columns: minmax(0, 1fr); }
.landscape .decision > :deep(.button) { height: auto; white-space: normal; text-align: center; font-size: var(--t-legend); }
.landscape .decision > :deep(.major) { grid-auto-flow: row; justify-content: center; justify-items: center; padding: 0 var(--s-hair); font-size: var(--t-legend); }
.landscape .decision > :deep(.major .digits) { --t: var(--t-text); }
.landscape .decision > :deep(.destructive) { flex-direction: column; padding: 0 var(--s-s); font-stretch: var(--w-narrow); }
.landscape .decision > :deep(.destructive .icon) { display: none; }
.landscape .decision > :deep(.destructive .digits) { margin-left: 0; }
.landscape .decision > :deep(:is(.long-price, .destructive) .digits) { --t: var(--t-legend); }
</style>
