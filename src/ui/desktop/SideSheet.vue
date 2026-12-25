<script setup lang="ts">
import { useUi } from '../context.ts'
import type { IconName } from '../icons.ts'
import AppIcon from '../parts/AppIcon.vue'
import KeyTag from '../parts/KeyTag.vue'

/** A paper sheet tied to what is selected, at the right of the tower. */
defineProps<{ title: string; subtitle: string; floor?: string; icon?: IconName; isWide?: boolean }>()
const { game, vCover } = useUi()
</script>

<template>
  <aside v-cover="'right'" class="paper sheet" :class="{ wide: isWide }" :aria-label="title" data-test="sheet">
    <header>
      <KeyTag :floor="floor" :icon="icon" />
      <div><h2>{{ title }}</h2><p class="second">{{ subtitle }}</p></div>
      <button class="button bare close" aria-label="Fermer" data-test="close-sheet" @click="game.select(undefined)"><AppIcon name="close" /></button>
    </header>
    <div class="body scrolls"><slot /></div>
    <footer v-if="$slots.foot"><slot name="foot" /></footer>
  </aside>
</template>

<style scoped>
footer { flex: none; margin: 0 var(--pad-sheet); padding-bottom: var(--s-s); border-top: 1px solid var(--paper-line); }
.sheet { position: absolute; right: 86px; top: 12px; z-index: 2; width: 322px; max-height: calc(100% - 24px); display: flex; flex-direction: column; }
.sheet.wide { width: 744px; }
header { position: relative; flex: none; display: grid; grid-template-columns: auto 1fr; gap: var(--s-l); align-items: center; margin: 0 var(--pad-sheet); padding-bottom: var(--s-l); border-bottom: 4px double var(--gold); }
h2 { font: 400 var(--t-title-l)/var(--lh-title) var(--title); margin-top: var(--s-xl); overflow-wrap: break-word; }
h2 + p { margin-top: var(--s-s); font-size: var(--t-strong); line-height: var(--lh-label); }
.close { position: absolute; right: -20px; top: 4px; }
.body { padding: 0 var(--pad-sheet) var(--s-s); }
.body > :slotted(.about) { padding-top: var(--s-m); color: var(--second); }
.compact .sheet.wide { width: 700px; }
</style>
