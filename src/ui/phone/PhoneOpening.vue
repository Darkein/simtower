<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { useUi } from '../context.ts'
import { useDialogFocus } from '../dialogFocus.ts'
import { layout } from '../layout.ts'
import { useOpening } from '../opening.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'

const { view } = useUi()
const { room, title, ending, facts, policies, storyCount, stories, newPlace, keepPlaying, buildAnother } = useOpening()
const dialog = useTemplateRef('dialog')
useDialogFocus(dialog)
</script>

<template>
  <div class="veil">
    <div v-if="room && !layout.isLandscape" class="picture"><PaintedCanvas :subject="room" :paint="(canvas) => view.drawRoomPicture(canvas, room!)" /></div>
    <section ref="dialog" class="paper party scrolls" role="dialog" aria-modal="true" tabindex="-1" aria-label="Inauguration" data-test="dialog">
      <h1><FineText :text="title ?? ''" /></h1>
      <p>{{ ending }}</p>
      <ul><li v-for="{ value, label } in facts" :key="label"><DigitText :text="value" :size="34" /><span class="second">{{ label }}</span></li></ul>
      <p class="story"><span class="second">Politiques</span><b>{{ policies }}</b></p>
      <p class="story"><span class="second">Histoires menées à terme : {{ storyCount }}</span><b v-if="stories">{{ stories }}.</b></p>
      <p v-if="newPlace" class="new"><AppIcon name="key" /><b><FineText :text="`Un nouveau lieu s'ouvre : ${newPlace}.`" /></b></p>
      <button class="button major medium wide centered" data-test="keep-playing" @click="keepPlaying">Continuer en jeu libre</button>
      <button class="button outlined wide centered" data-test="build-another" @click="buildAnother">Bâtir une autre tour</button>
    </section>
  </div>
</template>

<style scoped>
.veil { position: absolute; inset: 0; z-index: 5; display: grid; grid-template-rows: 1fr auto; background: #0c0603b8; }
.picture { place-self: center; overflow: hidden; max-width: 100%; box-shadow: 0 0 0 3px var(--lamp-light), 0 0 60px 10px #ffc77a80; }
.party { grid-row: 2; max-height: calc(100dvh - var(--safe-top) - 12px); max-width: 560px; margin: 0 auto; width: 100%; padding: 16px 22px calc(12px + var(--safe-bottom)); border-radius: var(--radius-l) var(--radius-l) 0 0; }
h1 { font: 400 33px/1.02 var(--title); padding-bottom: 10px; border-bottom: 4px double var(--gold); }
p { margin-top: 10px; line-height: 1.3; }
ul { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 12px; margin-top: 12px; }
li .digits { line-height: 30px; }
li .second { display: block; }
.story { font-size: 15px; line-height: 1.25; margin-top: 8px; }
.story .second { display: block; }
.new { display: flex; align-items: center; gap: 10px; }
.button { margin-top: 10px; }
</style>
