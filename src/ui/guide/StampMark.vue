<script setup lang="ts">
/** Inked on the paper, a little askew. Green for a success, faded for what came too late. */
defineProps<{ word: string; isLate?: boolean; isSmall?: boolean }>()
</script>

<template><span class="stamp" :class="{ late: isLate, small: isSmall }">{{ word }}</span></template>

<style scoped>
.stamp { display: inline-block; padding: var(--s-xs) var(--s-m); font: 700 var(--t-strong)/var(--lh-title) var(--text); letter-spacing: var(--ls-stamp); text-transform: uppercase; color: var(--plus); border: 3px solid currentColor; border-radius: 5px; outline: 1.5px solid var(--plus); outline-offset: 2px; rotate: -7deg; background: color-mix(in srgb, var(--tag), transparent 12%); animation: press .34s cubic-bezier(.2, 1.4, .4, 1) both; }
.late { color: var(--second); outline-color: var(--second); }
.small { padding: var(--s-hair) var(--s-s); font-size: var(--t-legend); border-width: 2px; rotate: -4deg; animation: none; }
@keyframes press { from { scale: 2.1; opacity: 0; } 60% { opacity: 1; } to { scale: 1; opacity: 1; } }
</style>
