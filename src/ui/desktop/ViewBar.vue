<script setup lang="ts">
import { useStatus, useUi } from '../context.ts'
import CoolingChoice from '../content/CoolingChoice.vue'
import ViewLegend from '../content/ViewLegend.vue'
import { passFocus } from '../keyboardFocus.ts'
import AppIcon from '../parts/AppIcon.vue'
import { OVERLAY_TEXTS } from '../../data/texts.ts'
import { overlaysOf } from '../../worker/protocol.ts'

/** One bar chooses the view and explains its marks. */
const { game, vCover } = useUi()
const status = useStatus()
function close(event: MouseEvent): void {
  game.setOverlay('none')
  game.openPanel(undefined)
  passFocus(event, '[data-test="open-views"]')
}
</script>

<template>
  <section v-cover="'bottom'" class="walnut flat view-bar" aria-label="Vues" data-test="view-bar">
    <CoolingChoice v-if="game.ui.overlay === 'cool'" class="share" />
    <div class="bar">
    <b class="title">Vue</b>
    <div class="choices" role="group" aria-label="Vue">
      <button v-for="overlay in overlaysOf(status)" :key="overlay" class="button" :data-test="`view-${overlay}`" :aria-pressed="game.ui.overlay === overlay" @click="game.setOverlay(overlay)">{{ OVERLAY_TEXTS[overlay].name }}</button>
    </div>
    <ViewLegend class="legend" />
    <button class="button bare" aria-label="Revenir à la vue normale" data-test="close-views" @click="close"><AppIcon name="close" /></button>
    </div>
  </section>
</template>

<style scoped>
.view-bar { align-self: center; border-radius: 6px; }
.bar { min-height: 52px; display: flex; align-items: center; gap: var(--s-l); padding: var(--s-xs) var(--s-s) var(--s-xs) var(--s-l); }
.share { padding: var(--s-s) var(--s-l); border-bottom: 1px solid var(--line-strong); }
.share :deep(.options) { display: flex; }
.share :deep(.option) { flex: 1; justify-content: center; padding: 0 var(--s-m); font-size: var(--t-text); font-stretch: normal; white-space: nowrap; }
.choices { display: flex; }
.choices [aria-pressed='true'], .choices [aria-pressed='true']:hover { background: var(--brass); color: var(--ink); }
.share :deep(b) { display: inline; }
.legend { padding: 0 var(--s-s) 0 var(--s-xl); min-height: var(--target); border-left: 1px solid var(--line-strong); }
.legend:empty { border: 0; }
.compact .bar { gap: var(--s-m); padding-left: var(--s-l); }
.compact .bar > .title { display: none; }
.compact .choices .button { padding: 0 var(--s-s); }
.compact .legend { gap: var(--s-xs) var(--s-m); font-size: var(--t-legend); }
.compact .legend { padding-left: var(--s-m); }
</style>
