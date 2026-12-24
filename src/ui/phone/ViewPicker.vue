<script setup lang="ts">
import { OVERLAY_TEXTS } from '../../data/texts.ts'
import type { Overlay } from '../../worker/protocol.ts'
import ViewLegend from '../content/ViewLegend.vue'
import { useUi } from '../context.ts'
import type { IconName } from '../icons.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'

const { game, vCover } = useUi()
const VIEWS: { id: Overlay; icon: IconName }[] = [{ id: 'none', icon: 'views' }, { id: 'traffic', icon: 'move' }, { id: 'mood', icon: 'mood' }, { id: 'noise', icon: 'noise' }, { id: 'dirt', icon: 'cleanliness' }]
</script>

<template>
  <section v-cover="'bottom'" class="leather picker" :class="{ landscape: layout.isLandscape }" aria-label="Vue de la tour" data-test="view-bar">
    <ViewLegend class="legend" />
    <div class="views" role="group" aria-label="Vue"><button v-for="{ id, icon } in VIEWS" :key="id" :aria-pressed="game.ui.overlay === id" :data-test="`view-${id}`" @click="game.setOverlay(id)"><AppIcon :name="icon" :size="28" />{{ OVERLAY_TEXTS[id].name }}</button></div>
  </section>
</template>

<style scoped>
.picker { position: absolute; inset: auto 0 calc(62px + var(--safe-bottom)); z-index: 2; padding: 4px 6px 8px; border-radius: var(--radius-l) var(--radius-l) 0 0; box-shadow: inset 0 1px #d9b26f99, 0 -2px #14060d, 0 -10px 22px #0008; }
.legend { width: 100%; padding: 8px 0 7px; border-bottom: 1px solid var(--line); }
.legend:empty { display: none; }
.views { display: grid; grid-template-columns: repeat(5, 1fr); margin-top: 5px; }
button { min-height: 60px; display: grid; justify-items: center; align-content: center; gap: 5px; font-size: 15px; line-height: 1; border-radius: var(--radius); }
button .icon { color: var(--lamp); }
[aria-pressed='true'] { background: var(--brass); color: var(--ink); font-weight: 700; }
[aria-pressed='true'] .icon { color: inherit; }
.picker.landscape { inset: auto var(--bar) 0 73px; }
</style>
