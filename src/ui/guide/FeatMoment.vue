<script setup lang="ts">
import type { FeatRoom } from '../../data/feats.ts'
import { FEAT_DONE, ROOM_TEXTS, featDoneText, openingsTitle } from '../../data/texts.ts'
import { useBuildItems } from '../building.ts'
import { useUi } from '../context.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import PaintedCanvas from '../parts/PaintedCanvas.vue'
import { closeMoment } from './celebrations.ts'
import MomentSheet from './MomentSheet.vue'

/** The great places that open tonight, with what the tower has done for each. */
const { rooms } = defineProps<{ rooms: FeatRoom[] }>()
const { view } = useUi()
const { offer } = useBuildItems()
const title = rooms.length > 1 ? `${rooms.length} exploits réussis !` : `${FEAT_DONE} !`

function build(): void {
  closeMoment()
  offer(rooms)
}
</script>

<template>
  <MomentSheet :event="{ type: 'feat', rooms }" :title="title">
    <template #head><AppIcon name="key" :size="34" /></template>
    <p class="second lead">{{ openingsTitle(rooms.length) }}</p>
    <ul :class="{ several: rooms.length > 1 }">
      <li v-for="room in rooms" :key="room">
        <span class="window"><PaintedCanvas :subject="room" :paint="(canvas) => view.drawRoomPicture(canvas, room)" /></span>
        <span class="title">{{ ROOM_TEXTS[room].name }}</span>
        <span class="done"><FineText :text="featDoneText(room)" /></span>
      </li>
    </ul>
    <template #action><button class="button strong" data-test="moment-build" @click="build">Construire</button></template>
  </MomentSheet>
</template>

<style scoped>
.lead { margin-top: var(--s-s); }
.low .lead { margin-top: var(--s-xs); }
ul { display: grid; gap: var(--s-m); margin: var(--s-s) 0 0; }
li { display: grid; justify-items: center; align-content: start; row-gap: var(--s-xs); }
.window { max-width: 100%; height: 128px; margin-bottom: var(--s-xs); display: flex; justify-content: center; overflow: hidden; background: #1a120c; border-radius: 3px; }
/* As high as its window, whatever its floors. */
.window :deep(.painted) { width: auto !important; height: 100% !important; image-rendering: auto; }
.title { font-size: var(--t-title); }
.done { line-height: var(--lh-label); }
.several li { grid-template-columns: 112px 1fr; justify-items: start; column-gap: var(--s-m); text-align: left; }
.several .window { grid-row: 1 / 3; width: 112px; height: 52px; margin: 0; }
.several .title { font-size: var(--t-title-s); }
.several .done { font-size: var(--t-legend); }
.small .window { height: 104px; }
/* No room for four pictures. */
.small .several { gap: var(--s-s); }
.small .several li { grid-template-columns: 1fr; }
.small .several .window { display: none; }
.low ul { margin: var(--s-xs) 0; }
.low li { grid-template-columns: auto 1fr; justify-items: start; column-gap: var(--s-l); text-align: left; }
.low .window { grid-row: 1 / 3; height: 72px; margin: 0; }
.low .title { align-self: end; }
.low .several { grid-template-columns: 1fr 1fr; gap: var(--s-xs) var(--s-xl); }
</style>
