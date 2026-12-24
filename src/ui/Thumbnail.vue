<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import type { Pixels } from '../render/art/pixels.ts'
import { toCanvas } from '../render/textures.ts'

const { draw } = defineProps<{ draw: () => Pixels }>()
const holder = useTemplateRef('holder')
onMounted(() => holder.value!.append(toCanvas(draw())))
</script>

<template><span ref="holder" class="thumbnail" aria-hidden="true"></span></template>

<style scoped>
.thumbnail { display: flex; align-items: center; justify-content: center; height: 34px; overflow: hidden; }
.thumbnail :deep(canvas) { flex: none; image-rendering: pixelated; }
</style>
