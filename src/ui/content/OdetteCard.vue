<script setup lang="ts">
import { computed, ref } from 'vue'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import { useRequests } from '../requests.ts'

/** The first steps: the concierge says what to do next, until the player folds her card. */
const { view } = useUi()
const { odette } = useRequests()
const foldedRequest = ref<number>()
const isShown = computed(() => odette.value && odette.value.id !== foldedRequest.value)
const FIGURE_SCALE = 2
</script>

<template>
  <article v-if="odette && isShown" class="paper odette" data-test="odette" aria-live="polite">
    <span class="portrait"><PaintedCanvas subject="odette" :paint="(canvas) => view.drawFigurePicture(canvas, 'odette')" :scale="FIGURE_SCALE" /></span>
    <div>
      <p class="kind"><b>{{ odette.from }}</b></p>
      <h3>{{ odette.title }}</h3>
      <p><FineText :text="odette.body" /></p>
      <p v-if="odette.reward" class="reward">{{ odette.reward }}</p>
    </div>
    <button class="button bare fold" aria-label="Replier" data-test="fold-odette" @click="foldedRequest = odette.id"><AppIcon name="close" /></button>
  </article>
</template>

<style scoped>
.odette { position: relative; display: grid; grid-template-columns: 96px 1fr; border-radius: 4px; }
.portrait { display: grid; align-content: end; justify-content: center; overflow: hidden; background: var(--walnut) 0 0 / 300px 1000px; border-radius: 4px 0 0 4px; border-right: 2px solid var(--gold); }
.odette > div { padding: 12px 14px 14px; }
.kind { font-size: var(--t-note); line-height: 1.2; padding-right: 36px; }
h3 { font: 400 var(--t-title)/1.05 var(--title); margin: 7px 0 6px; }
.reward { margin-top: 7px; font-size: var(--t-note); font-weight: 600; color: var(--plus); }
@media (max-width: 599px) {
  .odette { grid-template-columns: 68px 1fr; }
  .odette > div { padding: 9px 12px 10px; }
  h3 { margin: 3px 0 4px; }
  .reward { margin-top: 4px; }
}
.fold { position: absolute; right: 0; top: 0; }
</style>
