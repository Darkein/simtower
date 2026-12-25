<script setup lang="ts">
import type { IconName } from '../icons.ts'
import KeyTag from '../parts/KeyTag.vue'
import FineText from '../parts/FineText.vue'
import FoldButton from './FoldButton.vue'

defineProps<{ title: string; subtitle?: string; floor?: string; icon?: IconName; canFold?: boolean }>()
const isUnfolded = defineModel<boolean>('unfolded', { default: false })
</script>

<template>
  <header :class="{ tagged: floor || icon }">
    <KeyTag v-if="floor || icon" :floor="floor" :icon="icon" />
    <h2><FineText :text="title" /></h2>
    <FoldButton v-if="canFold" v-model="isUnfolded" folded-label="Détails" class="fold" />
    <p v-if="subtitle" class="second">{{ subtitle }}</p>
    <div class="side"><slot /></div>
  </header>
</template>

<style scoped>
header { margin: 0 var(--pad-sheet); padding: var(--s-m) 0 var(--s-xs); display: grid; grid-template-columns: 1fr auto; align-items: center; column-gap: var(--s-m); border-bottom: 3px double var(--gold); }
h2 { font: 400 var(--t-title)/var(--lh-title) var(--title); }
.second { grid-column: 1; margin-top: var(--s-xs); font-size: var(--t-legend); line-height: var(--lh-label); white-space: pre-line; }
.side { grid-column: 2; grid-row: 1 / 3; align-self: end; }
.tagged { grid-template-columns: auto 1fr auto; align-items: start; padding: 0 0 var(--s-xs); }
.tagged .key-tag { grid-row: 1 / 3; }
.tagged h2 { margin-top: var(--s-s); }
.short .tagged h2 { font-size: var(--t-title-s); }
.tagged .second { grid-column: 2 / 4; }
.fold { margin: calc(-1 * var(--s-xs)) calc(-1 * var(--s-s)) calc(-1 * var(--s-xs)) 0; }
.tagged .fold { margin: var(--s-xs) calc(-1 * var(--s-s)) calc(-1 * var(--s-l)) 0; }
.side:empty { display: none; }
/* Beside the large tag, the subtitle stays under its title. */
.unfolded .tagged { grid-template-rows: auto 1fr; }
.unfolded .tagged h2 { margin-top: var(--s-l); }
.unfolded .tagged .fold { margin-top: var(--s-s); }
@media (max-width: 339px) {
  .tagged h2 { font-size: var(--t-title-s); }
  .short .tagged h2 { font-size: var(--t-title-xs); }
  .short .second { font-stretch: var(--w-tight); }
}
.landscape header { column-gap: var(--s-s); }
.landscape .short h2 { font-size: var(--t-title-s); }
@media (max-height: 320px) { .landscape .short h2 { font-size: var(--t-title-xs); } }
.landscape .second { font-stretch: var(--w-narrow); }
.landscape .short .second { font-stretch: var(--w-tight); }
</style>
