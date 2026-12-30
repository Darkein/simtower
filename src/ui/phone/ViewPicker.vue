<script setup lang="ts">
import { OVERLAY_TEXTS } from '../../data/texts.ts'
import { overlaysOf, type Overlay } from '../../worker/protocol.ts'
import CoolingChoice from '../content/CoolingChoice.vue'
import ViewLegend from '../content/ViewLegend.vue'
import { useStatus, useUi } from '../context.ts'
import type { IconName } from '../icons.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'

const { game, vCover } = useUi()
const status = useStatus()
const ICONS: Record<Overlay, IconName> = { none: 'views', traffic: 'move', mood: 'mood', rating: 'reviews', profit: 'profit', noise: 'noise', dirt: 'cleanliness', cool: 'cool' }
</script>

<template>
  <section v-cover="'bottom'" class="leather picker" :class="{ landscape: layout.isLandscape, wide: game.ui.overlay === 'cool' }" aria-label="Vue de la tour" data-test="view-bar">
    <div class="read"><ViewLegend class="legend" /><CoolingChoice v-if="game.ui.overlay === 'cool'" class="share" /></div>
    <div class="views" role="group" aria-label="Vue"><button v-for="id in overlaysOf(status)" :key="id" :aria-pressed="game.ui.overlay === id" :data-test="`view-${id}`" @click="game.setOverlay(id)"><AppIcon :name="ICONS[id]" :size="20" />{{ OVERLAY_TEXTS[id].name }}</button></div>
  </section>
</template>

<style scoped>
.picker { position: absolute; inset: auto 0 var(--foot); z-index: 2; padding: var(--s-hair) var(--edge) var(--s-xs); border-radius: var(--radius-l) var(--radius-l) 0 0; box-shadow: inset 0 1px #d9b26f99, 0 -1px #14060d, 0 -3px 12px #0007; }
.legend { width: 100%; padding: var(--s-s) 0 var(--s-xs); border-bottom: 1px solid var(--line); }
.share { padding: var(--s-s) 0; border-bottom: 1px solid var(--line); }
.legend:empty { display: none; }
.views { display: grid; grid-template-columns: repeat(4, 1fr); margin-top: var(--s-hair); }
button { min-height: var(--target); display: grid; justify-items: center; align-content: center; gap: var(--s-hair); font-size: var(--t-legend); line-height: var(--lh-title); border-radius: var(--radius); font-stretch: var(--w-narrow); }
button .icon { color: var(--lamp); }
[aria-pressed='true'] { background: var(--brass); color: var(--ink); font-weight: 700; }
[aria-pressed='true'] .icon { color: inherit; }
.picker.landscape { inset: auto var(--bar) 0 auto; width: 356px; border-radius: var(--radius-l) 0 0; }
/* Lying down, there is no height for both: the cold beside the views. */
.landscape.wide { width: min(100% - var(--bar), 640px); display: grid; grid-template-columns: 1.15fr 1fr; align-items: center; gap: var(--s-m); }
.landscape .share { border: 0; padding-bottom: 0; }
@media (max-width: 339px) { button { font-stretch: var(--w-tight); } }
</style>
