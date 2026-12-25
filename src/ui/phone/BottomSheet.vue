<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import SheetFoot from './SheetFoot.vue'
import UndoButton from './UndoButton.vue'

/**
 * A sheet above the thumb. Short, it leaves more than half of the screen to the tower; unfolded, only one or two floors.
 * Its handle slides: up unfolds, down folds, and down again closes.
 */
/** `canFold` false: always unfolded. `isLow`: never unfolded. */
const { canFold = true, isLow = false } = defineProps<{ label: string; material?: 'paper' | 'leather'; canFold?: boolean; isLow?: boolean }>()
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
  if (distance < -SLIDE_PX && canFold && !isLow) isUnfolded.value = true
  if (distance <= SLIDE_PX) return
  if (canFold && isUnfolded.value) isUnfolded.value = false
  else emit('close')
}
defineExpose({ scrollToTop: () => body.value?.scrollTo({ top: 0 }) })
</script>

<template>
  <section v-cover="layout.isLandscape ? 'right' : 'bottom'" class="sheet" :class="[material ?? 'paper', isUnfolded || !canFold ? 'unfolded' : 'short']" :aria-label="label" data-test="sheet">
    <UndoButton class="undo" />
    <div class="grip" @pointerdown="press" @pointerup="release" @pointercancel="startY = undefined"><i class="handle" aria-hidden="true"></i><slot name="head" /></div>
    <div ref="body" class="body scrolls"><slot /></div>
  </section>
  <slot name="foot"><SheetFoot @close="emit('close')" /></slot>
</template>

<style scoped>
.sheet { position: absolute; inset: auto 0 var(--foot); z-index: 3; max-width: 560px; margin: 0 auto; display: flex; flex-direction: column; border-radius: var(--radius-l) var(--radius-l) 0 0; }
.sheet.paper { box-shadow: inset 0 1px #fff6, 0 -3px 12px #0007; }
.sheet.leather { box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d, 0 -3px 12px #0007; }
.short { max-height: max(192px, 45% - var(--head) - var(--foot)); }
.unfolded { top: calc(var(--head) + 64px); }
.undo { position: absolute; right: 8px; bottom: calc(100% + 8px); }
.grip { position: relative; flex: none; touch-action: none; }
.handle { position: absolute; left: 50%; top: 4px; width: 36px; height: 3px; margin-left: -18px; border-radius: 2px; background: var(--paper-edge); }
.leather .handle { background: #d9b26f99; }
.body { min-height: 0; }
.paper .body { padding: var(--s-s) var(--pad-sheet); }
.paper.unfolded .body { padding: var(--s-m) var(--pad-sheet) var(--s-xl); }
.unfolded .body { flex: 1; }
/* What goes on below fades out; at the end, only the empty margin does. */
.body { mask-image: linear-gradient(#000 calc(100% - var(--s-s)), #0000); }
.unfolded .body { mask-image: linear-gradient(#000 calc(100% - var(--s-xl)), #0000); }
.landscape .sheet { inset: auto var(--bar) 0 auto; width: var(--side-sheet); max-width: none; border-radius: var(--radius-l) 0 0 0; }
.landscape .short { max-height: 74%; }
.landscape .unfolded { top: 0; width: min(380px, 52vw); }
.landscape .undo { right: calc(100% + 8px); bottom: 8px; }
</style>
