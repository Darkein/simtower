<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue'
import { useUi } from '../context.ts'

/** Shows a drawing of the atlas. It is painted again when the subject changes and when the pictures are loaded. */
const { paint, subject, scale = 1 } = defineProps<{ paint: (canvas: HTMLCanvasElement) => void; subject: string; scale?: number }>()
const { view } = useUi()
const canvas = useTemplateRef('canvas')

function draw(): void {
  if (!canvas.value) return
  paint(canvas.value)
  canvas.value.style.width = `${canvas.value.width * scale}px`
  canvas.value.style.imageRendering = scale < 1 ? 'auto' : ''
  canvas.value.style.height = `${canvas.value.height * scale}px`
}
onMounted(draw)
watch([() => subject, view.loadProgress], draw, { flush: 'post' })
</script>

<template><canvas ref="canvas" class="painted" width="1" height="1" aria-hidden="true"></canvas></template>

<style>
.painted { display: block; flex: none; image-rendering: pixelated; }
</style>
