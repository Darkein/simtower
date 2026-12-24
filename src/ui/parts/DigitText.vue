<script setup lang="ts">
import { computed } from 'vue'

const { text } = defineProps<{ text: string | number; size?: number }>()
/** Commas and colons are narrower than the digits, which all have the same width. */
const pieces = computed(() => String(text).split(/([:,])/))
</script>

<template><span class="digits" :style="size ? { '--t': `${size}px` } : undefined"><template v-for="(piece, index) in pieces" :key="index"><i v-if="index % 2" class="point">{{ piece }}</i><template v-else>{{ piece }}</template></template></span></template>

<style>
.digits { display: inline-block; font: 600 var(--t, 20px)/.8 var(--digits); font-variant-numeric: lining-nums tabular-nums; white-space: nowrap; letter-spacing: -.005em; word-spacing: -.05em; }
.digits .point { font-variant-numeric: lining-nums proportional-nums; }
</style>
