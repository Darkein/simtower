<script setup lang="ts">
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import { useOpening } from '../opening.ts'
import AppIcon from '../parts/AppIcon.vue'
import DigitText from '../parts/DigitText.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import DeskDialog from './DeskDialog.vue'

const { view } = useUi()
const { room, title, ending, facts, policies, storyCount, stories, newPlace, keepPlaying, buildAnother } = useOpening()
</script>

<template>
  <DeskDialog label="Inauguration" :width="700">
    <div v-if="room" class="picture"><PaintedCanvas :subject="room" :paint="(canvas) => view.drawRoomPicture(canvas, room!)" :scale="layout.isCompact ? 1 : 2" /></div>
    <h1><FineText :text="title ?? ''" /></h1>
    <p class="ending">{{ ending }}</p>
    <ul><li v-for="{ value, label } in facts" :key="label"><DigitText :text="value" :size="34" /><span class="second">{{ label }}</span></li></ul>
    <dl>
      <div><dt>Politiques</dt><dd>{{ policies }}</dd></div>
      <div><dt>Histoires menées à terme</dt><dd>{{ storyCount }}<template v-if="stories"> : {{ stories }}.</template></dd></div>
    </dl>
    <p v-if="newPlace" class="new"><AppIcon name="key" /><FineText :text="`Un nouveau lieu s’ouvre : ${newPlace}.`" /></p>
    <footer><button class="button outlined" data-test="build-another" @click="buildAnother">Bâtir une autre tour</button><button class="button major medium" data-test="keep-playing" @click="keepPlaying">Continuer en jeu libre</button></footer>
  </DeskDialog>
</template>

<style scoped>
.picture { display: flex; justify-content: center; margin: -8px -6px 18px; padding: 6px; background: #150c07; overflow: hidden; }
h1 { font: 400 38px/1 var(--title); }
.ending { margin-top: 10px; font-size: 18px; line-height: 1.35; }
ul { display: grid; grid-template-columns: 90px 110px 170px 1fr; gap: 12px; margin-top: 13px; padding-top: 14px; border-top: 1px solid var(--gold); }
li .second { display: block; margin-top: 3px; }
dl { margin-top: 14px; }
dl div { display: grid; grid-template-columns: 200px 1fr; gap: 12px; padding: 7px 0; border-top: 1px solid var(--paper-line); line-height: 1.3; }
dt { color: var(--second); }
.new { display: flex; align-items: center; gap: 8px; padding-top: 12px; border-top: 4px double var(--gold); font: 400 25px/1.1 var(--title); }
.new .icon { color: var(--paper-edge); }
footer { display: flex; gap: 10px; margin-top: 18px; }
footer .button { flex: 1; }
</style>
