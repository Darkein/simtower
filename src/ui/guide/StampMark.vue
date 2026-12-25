<script setup lang="ts">
/** Inked on the paper, a little askew. Green for a success, faded for what came too late. */
defineProps<{ word: string; isLate?: boolean; isSmall?: boolean }>()
</script>

<template><span class="stamp" :class="{ late: isLate, small: isSmall }">{{ word }}</span></template>

<style scoped>
.stamp { display: inline-block; padding: 5px 13px 6px; font: 700 21px/1 var(--text); letter-spacing: .09em; text-transform: uppercase; color: var(--plus); border: 3px solid currentColor; border-radius: 5px; outline: 1.5px solid var(--plus); outline-offset: 2px; rotate: -7deg; background: color-mix(in srgb, var(--tag), transparent 12%); animation: press .34s cubic-bezier(.2, 1.4, .4, 1) both; }
.late { color: var(--second); outline-color: var(--second); }
.small { padding: 3px 8px 4px; font-size: 15px; border-width: 2px; rotate: -4deg; animation: none; }
@keyframes press { from { scale: 2.1; opacity: 0; } 60% { opacity: 1; } to { scale: 1; opacity: 1; } }
</style>
