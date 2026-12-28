<script setup lang="ts">
import { useUi } from '../context.ts'
import type { IconName } from '../icons.ts'
import AppIcon from '../parts/AppIcon.vue'
import KeyTag from '../parts/KeyTag.vue'
import OpenTag from '../parts/OpenTag.vue'

/** A paper sheet tied to what is selected, at the right of the tower. */
defineProps<{ title: string; tag?: { text: string; isOpen: boolean }; subtitle: string; floor?: string; icon?: IconName }>()
const { game, vCover } = useUi()
</script>

<template>
  <aside v-cover="'right'" class="paper sheet" :aria-label="title" data-test="sheet">
    <header>
      <KeyTag :floor="floor" :icon="icon" />
      <div><h2>{{ title }}</h2><p class="second" :class="{ narrow: tag }"><template v-if="tag"><OpenTag v-bind="tag" />{{ ' ' }}</template>{{ subtitle }}</p></div>
      <button class="button bare close" aria-label="Fermer" data-test="close-sheet" @click="game.select(undefined)"><AppIcon name="close" /></button>
    </header>
    <div class="body scrolls"><slot /></div>
    <footer v-if="$slots.foot"><slot name="foot" /></footer>
  </aside>
</template>

<style scoped>
footer { flex: none; margin: 0 var(--pad-sheet); padding-bottom: var(--s-s); border-top: 1px solid var(--paper-line); }
.sheet { --pad-sheet: 16px; position: absolute; right: var(--plan-area); top: var(--below-bar); z-index: 2; width: var(--panel); max-height: var(--panel-height); display: flex; flex-direction: column; }
header { position: relative; flex: none; display: grid; grid-template-columns: auto 1fr; gap: var(--s-m); align-items: center; margin: 0 var(--pad-sheet); padding: var(--s-m) 28px var(--s-m) 0; border-bottom: 4px double var(--gold); }
h2 { font: 400 var(--t-title)/var(--lh-title) var(--title); overflow-wrap: break-word; }
h2 + p { margin-top: var(--s-hair); line-height: var(--lh-label); }
/* Under the button that closes. */
.narrow { margin-right: -28px; font-stretch: var(--w-narrow); }
.close { position: absolute; right: -12px; top: var(--s-xs); }
.body { padding: 0 var(--pad-sheet) var(--s-s); }
.body > :slotted(.about) { padding-top: var(--s-m); color: var(--second); }
</style>
