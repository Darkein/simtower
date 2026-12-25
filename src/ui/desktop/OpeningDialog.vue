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
    <ul><li v-for="{ value, label } in facts" :key="label"><DigitText :text="value" size="l" /><span class="second">{{ label }}</span></li></ul>
    <dl>
      <div><dt>Politiques</dt><dd>{{ policies }}</dd></div>
      <div><dt>Histoires menées à terme</dt><dd>{{ storyCount }}<template v-if="stories"> : {{ stories }}.</template></dd></div>
    </dl>
    <p v-if="newPlace" class="new"><AppIcon name="key" /><FineText :text="`Un nouveau lieu s’ouvre : ${newPlace}.`" /></p>
    <footer><button class="button outlined" data-test="build-another" @click="buildAnother">Bâtir une autre tour</button><button class="button major medium" data-test="keep-playing" @click="keepPlaying">Continuer en jeu libre</button></footer>
  </DeskDialog>
</template>

<style scoped>
.picture { display: flex; justify-content: center; margin: calc(-1 * var(--s-s)) calc(-1 * var(--s-s)) var(--s-l); padding: var(--s-s); background: #150c07; overflow: hidden; }
h1 { font: 400 var(--t-title-xl)/var(--lh-title) var(--title); }
.ending { margin-top: var(--s-m); font-size: var(--t-strong); line-height: var(--lh-text); }
ul { display: grid; grid-template-columns: 90px 110px 170px 1fr; gap: var(--s-m); margin-top: var(--s-m); padding-top: var(--s-l); border-top: 1px solid var(--gold); }
li .second { display: block; margin-top: var(--s-hair); }
dl { margin-top: var(--s-l); }
dl div { display: grid; grid-template-columns: 200px 1fr; gap: var(--s-m); padding: var(--s-s) 0; border-top: 1px solid var(--paper-line); line-height: var(--lh-text); }
dt { color: var(--second); }
.new { display: flex; align-items: center; gap: var(--s-s); padding-top: var(--s-m); border-top: 4px double var(--gold); font: 400 var(--t-title)/var(--lh-title) var(--title); }
.new .icon { color: var(--paper-edge); }
footer { display: flex; gap: var(--s-m); margin-top: var(--s-l); }
footer .button { flex: 1; }
</style>
