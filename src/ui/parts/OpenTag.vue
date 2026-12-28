<script setup lang="ts">
/** « Ouvert » or « Fermé », at the start of the line under the name of a room: it never takes a line, nor makes the name longer. */
defineProps<{ text: string; isOpen: boolean }>()
</script>

<template><span class="open-tag" :class="{ open: isOpen }" data-test="open-tag">{{ text }}</span></template>

<style scoped>
.open-tag { display: inline-block; margin-right: var(--s-hair); padding: 0 calc(var(--s-xs) + var(--s-hair)); font-weight: 600; line-height: 1.15; white-space: nowrap; border: 1px solid currentColor; border-radius: var(--radius); }
.open { color: var(--plus); }
</style>
