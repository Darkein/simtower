<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useUi } from '../context.ts'
import { useDialogFocus } from '../dialogFocus.ts'
import AppIcon from '../parts/AppIcon.vue'

/** The veil covers the tower, never the column nor its keys. */
defineProps<{ label: string; width: number; title?: string }>()
const { game } = useUi()
const dialog = useTemplateRef('dialog')
useDialogFocus(dialog)
const close = () => (game.ui.dialog = undefined)
</script>

<template>
  <div class="veil" @click.self="close">
    <section ref="dialog" class="paper dialog scrolls" role="dialog" aria-modal="true" tabindex="-1" :aria-label="label" :style="{ '--width': `${width}px` }" data-test="dialog">
      <h1 v-if="title">{{ title }}</h1>
      <button v-if="title" class="button bare close" aria-label="Fermer" data-test="close-dialog" @click="close"><AppIcon name="close" /></button>
      <slot />
    </section>
  </div>
</template>

<style scoped>
.veil { position: absolute; inset: 0 0 0 var(--column); z-index: 4; display: grid; place-items: center; background: #0c0603a6; }
.dialog { position: relative; width: min(var(--width), calc(100% - 32px)); max-height: calc(100% - 32px); padding: var(--pad-sheet); }
h1 { font: 400 var(--t-title-xl)/var(--lh-title) var(--title); padding-bottom: var(--s-l); border-bottom: 4px double var(--gold); }
.close { position: absolute; right: 10px; top: 12px; }
.dialog :deep(h2) { font: 400 var(--t-title)/var(--lh-title) var(--title); margin: var(--s-xl) 0 var(--s-xs); }
.dialog :deep(h2:first-child) { margin-top: 0; }
</style>
