<script setup lang="ts">
/** « Ouvert » or « Fermé », after the name of a room. Whole, on the next line when the name is long. */
defineProps<{ text: string; isOpen: boolean }>()
</script>

<template><span class="open-tag" :class="{ open: isOpen }" data-test="open-tag">{{ text }}</span></template>

<style scoped>
.open-tag { display: inline-block; padding: 0 var(--s-xs); font: 600 var(--t-legend)/1.35 var(--text); vertical-align: middle; white-space: nowrap; color: var(--second); border: 1px solid currentColor; border-radius: var(--radius); }
.phone .open-tag { font-stretch: var(--w-narrow); }
.open { color: var(--plus); }
</style>
