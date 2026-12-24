<script setup lang="ts">
import type { IconName } from '../icons.ts'

defineProps<{ name: IconName; size?: number }>()
</script>

<template>
  <svg class="icon" :style="size ? { width: `${size}px`, height: `${size}px` } : undefined" aria-hidden="true"><use :href="`#icon-${name}`" /></svg>
</template>

<style>
.icon { width: 24px; height: 24px; }
</style>
