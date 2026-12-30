<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watchEffect } from 'vue'
import { useUi } from '../context.ts'
import { isSheetLarge, layout } from '../layout.ts'
import { usePulledSheet } from './pulledSheet.ts'
import SheetFoot from './SheetFoot.vue'
import UndoButton from './UndoButton.vue'

/**
 * A sheet above the thumb. Short, it leaves more than half of the screen to the tower; large, only one or two floors.
 * It follows the finger that pulls its head. The handle is there when it has both sizes.
 */
const { size = 'both', isStill } = defineProps<{ label: string; material?: 'paper' | 'leather'; size?: 'both' | 'short' | 'large'; isStill?: boolean }>()
const isUnfolded = defineModel<boolean>('unfolded', { default: false })
/** `settled`: the sheet has reached its size. */
const emit = defineEmits<{ close: []; settled: []; scroll: [] }>()
const { view, vCover } = useUi()
/** On a narrow screen, « Défaire » would hide the end of the label under a ghost. */
const SHORT_UNDO_UNDER_PX = 390
const isUndoShort = computed(() => layout.width < SHORT_UNDO_UNDER_PX && !layout.isLandscape && view.placement.value?.command !== undefined)

const sheet = useTemplateRef('sheet')
const limit = useTemplateRef('limit')
const body = useTemplateRef('body')
defineExpose({ body })
const isLarge = computed(() => size === 'large' || isUnfolded.value)
const { height, forgetPull, pressDown, move, release, stopClick } = usePulledSheet({ sheet, limit, isUnfolded, hasTwoSizes: () => size === 'both', close: () => emit('close'), onSettled: () => emit('settled') })
const pulledStyle = computed(() => (height.value === undefined ? undefined : { height: `${height.value}px`, maxHeight: `${height.value}px` }))

/** Short, such a sheet is as tall as what it holds: its content moves the sheet, and never scrolls. */
const isStillNow = computed(() => isStill && !isLarge.value)
function pressBody(event: PointerEvent): void {
  if (isStillNow.value) pressDown(event, false)
  else if (canFoldFromBody.value) pressDown(event, true)
}

/** At the top of what it holds, there is nothing left to scroll: a finger that goes down folds the sheet. */
const isAtTop = ref(true)
const canFoldFromBody = computed(() => size === 'both' && isUnfolded.value && isAtTop.value)
function noteScroll(): void {
  // The browser may still tell of a scroll once the sheet is closed.
  if (!body.value) return
  isAtTop.value = body.value.scrollTop <= 0
  emit('scroll')
}

watchEffect(() => (isSheetLarge.value = isLarge.value))
onBeforeUnmount(() => (isSheetLarge.value = false))
</script>

<template>
  <i ref="limit" class="limit" aria-hidden="true"></i>
  <section ref="sheet" v-cover="layout.isLandscape ? 'right' : 'bottom'" class="sheet" :class="[material ?? 'paper', isLarge ? 'unfolded' : 'short']" :style="pulledStyle" :aria-label="label" data-test="sheet" @pointerdown.capture="forgetPull" @pointermove="move" @pointerup="release" @pointercancel="release">
    <UndoButton v-if="!isLarge" class="undo" :is-short="isUndoShort" />
    <div class="grip" data-test="sheet-head" @pointerdown="pressDown($event, false)" @click.capture="stopClick"><i v-if="size === 'both'" class="handle" aria-hidden="true" data-test="handle"></i><slot name="head" /></div>
    <div ref="body" class="body scrolls" :class="{ 'folds-from-top': canFoldFromBody, still: isStillNow }" @scroll.passive="noteScroll" @pointerdown="pressBody" @click.capture="stopClick"><slot /></div>
  </section>
  <slot name="foot"><SheetFoot @close="emit('close')" /></slot>
</template>

<style scoped>
.limit, .unfolded { height: var(--large); --large: calc(100% - var(--head) - 64px - var(--foot)); }
.limit { position: absolute; bottom: 0; visibility: hidden; }
.sheet { position: absolute; inset: auto 0 var(--foot); z-index: 3; max-width: 560px; margin: 0 auto; display: flex; flex-direction: column; border-radius: var(--radius-l) var(--radius-l) 0 0; }
.sheet.paper { box-shadow: inset 0 1px #fff6, 0 -3px 12px #0007; }
.sheet.leather { box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d, 0 -3px 12px #0007; }
.short { max-height: max(192px, 45% - var(--head) - var(--foot)); }
.short:has(.still) { max-height: none; }
.undo { position: absolute; right: 8px; bottom: calc(100% + 8px); }
.grip { position: relative; flex: none; touch-action: none; }
.handle { position: absolute; left: 50%; top: 4px; width: 36px; height: 3px; margin-left: -18px; border-radius: 2px; background: var(--paper-edge); }
.leather .handle { background: #d9b26f99; }
.body { flex: 1 1 auto; min-height: 0; }
/* The browser keeps the way up only. One that does not know this rule keeps both. */
.folds-from-top { touch-action: pan-down; }
.paper .body { padding: var(--s-s) var(--pad-sheet); }
.paper.unfolded .body { padding: var(--s-m) var(--pad-sheet) var(--s-xl); }
/* What goes on below fades out; at the end, only the empty margin does. */
.body { mask-image: linear-gradient(#000 calc(100% - var(--s-s)), #0000); }
.body.still { overflow: hidden; touch-action: none; mask-image: none; }
.unfolded .body { mask-image: linear-gradient(#000 calc(100% - var(--s-xl)), #0000); }
.landscape .limit, .landscape .unfolded { --large: 100%; }
.landscape .sheet { inset: auto var(--bar) 0 auto; width: var(--side-sheet); max-width: none; border-radius: var(--radius-l) 0 0 0; transition: width .2s; }
.landscape .short:not(:has(.still)) { max-height: 74%; }
.landscape .unfolded { width: min(380px, 52vw); }
.landscape .undo { right: calc(100% + 8px); bottom: 8px; }
</style>
