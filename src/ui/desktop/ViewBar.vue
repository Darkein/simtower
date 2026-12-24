<script setup lang="ts">
import { useUi } from '../context.ts'
import ViewLegend from '../content/ViewLegend.vue'
import AppIcon from '../parts/AppIcon.vue'
import { OVERLAY_TEXTS } from '../../data/texts.ts'
import { OVERLAYS } from '../../worker/protocol.ts'

/** One bar chooses the view and explains its marks. */
const { game, vCover } = useUi()
function close(): void {
  game.setOverlay('none')
  game.openPanel(undefined)
}
</script>

<template>
  <section v-cover="'bottom'" class="walnut flat bar" aria-label="Vues" data-test="view-bar">
    <b class="title">Vue</b>
    <div class="choices" role="group" aria-label="Vue">
      <button v-for="overlay in OVERLAYS" :key="overlay" class="button" :data-test="`view-${overlay}`" :aria-pressed="game.ui.overlay === overlay" @click="game.setOverlay(overlay)">{{ OVERLAY_TEXTS[overlay].name }}</button>
    </div>
    <ViewLegend class="legend" />
    <button class="button bare" aria-label="Revenir à la vue normale" data-test="close-views" @click="close"><AppIcon name="close" /></button>
  </section>
</template>

<style scoped>
.bar { min-height: 64px; display: flex; align-items: center; gap: 18px; padding: 6px 10px 6px 22px; border-radius: 6px; }
.choices { display: flex; }
.choices [aria-pressed='true'], .choices [aria-pressed='true']:hover { background: var(--brass); color: var(--ink); }
.legend { margin-left: auto; padding: 0 6px 0 22px; min-height: 40px; border-left: 1px solid var(--line-strong); }
.legend:empty { border: 0; }
.compact .bar { gap: 10px; padding-left: 14px; }
.compact .bar > .title { display: none; }
.compact .choices .button { padding: 0 7px; }
.compact .legend { gap: 4px 10px; font-size: 15px; }
.compact .legend { padding-left: 10px; margin-left: 0; }
</style>
