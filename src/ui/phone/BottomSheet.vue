<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import SheetFoot from './SheetFoot.vue'

/**
 * A sheet above the thumb. Short, it leaves several floors in sight; unfolded, only one.
 * Its handle slides: up unfolds, down folds, and down again closes.
 */
const { canFold = true } = defineProps<{ label: string; material?: 'paper' | 'leather'; canFold?: boolean; closeLabel?: string }>()
const isUnfolded = defineModel<boolean>('unfolded', { default: false })
const emit = defineEmits<{ close: [] }>()
const { vCover } = useUi()

const SLIDE_PX = 36
const body = useTemplateRef('body')
let startY: number | undefined
const press = (event: PointerEvent) => (startY = event.clientY)
function release(event: PointerEvent): void {
  const distance = startY === undefined ? 0 : event.clientY - startY
  startY = undefined
  if (distance < -SLIDE_PX && canFold) isUnfolded.value = true
  if (distance <= SLIDE_PX) return
  if (canFold && isUnfolded.value) isUnfolded.value = false
  else emit('close')
}
defineExpose({ scrollToTop: () => body.value?.scrollTo({ top: 0 }) })
</script>

<template>
  <section v-cover="layout.isLandscape ? 'right' : 'bottom'" class="sheet" :class="[material ?? 'paper', isUnfolded || !canFold ? 'unfolded' : 'short']" :aria-label="label" data-test="sheet">
    <div class="grip" @pointerdown="press" @pointerup="release" @pointercancel="startY = undefined"><i class="handle" aria-hidden="true"></i><slot name="head" /></div>
    <div ref="body" class="body scrolls"><slot /></div>
  </section>
  <slot name="foot"><SheetFoot :close-label="closeLabel" @close="emit('close')" /></slot>
</template>

<style scoped>
.sheet { position: absolute; inset: auto 0 var(--foot); z-index: 3; max-width: 560px; margin: 0 auto; display: flex; flex-direction: column; border-radius: var(--radius-l) var(--radius-l) 0 0; }
.sheet.paper { box-shadow: inset 0 1px #fff6, 0 -10px 24px #0009; }
.sheet.leather { box-shadow: inset 0 1px #d9b26f99, 0 -2px #14060d, 0 -12px 26px #0009; }
.short { max-height: max(230px, calc(100% - var(--foot) - var(--head) - 48px - 4 * 64px)); }
.unfolded { top: calc(var(--head) + 114px); }
.grip { position: relative; flex: none; touch-action: none; }
.handle { position: absolute; left: 50%; top: 5px; width: 40px; height: 4px; margin-left: -20px; border-radius: 2px; background: var(--paper-edge); }
.leather .handle { background: #d9b26f99; }
.body { min-height: 0; }
.paper .body { padding: 8px 20px 9px; }
.paper.unfolded .body { padding: 12px 20px 26px; }
.unfolded .body { flex: 1; mask-image: linear-gradient(#000 calc(100% - 20px), #0003); }
.landscape .sheet { inset: var(--head) var(--bar) 0 auto; width: min(400px, 56vw); max-width: none; max-height: none; border-radius: var(--radius-l) 0 0 0; }
</style>
