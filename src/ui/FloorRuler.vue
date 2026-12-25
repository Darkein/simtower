<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { formatFloor } from '../data/texts.ts'
import type { FloorMark } from '../render/viewApi.ts'
import { useUi } from './context.ts'
import DigitText from './parts/DigitText.vue'
import ProblemSign from './parts/ProblemSign.vue'

/** The numbers of the floors on screen. The floor of what is chosen or about to be built stands out. */
const { game, view, vCover } = useUi()
const marks = ref<FloorMark[]>([])
const update = () => (marks.value = view.floorMarks())
let stop = () => {}
onMounted(() => {
  update()
  stop = view.onMove(update)
})
onBeforeUnmount(() => stop())

const aimedFloor = computed(() => {
  const { placement } = view
  if (placement.value) return placement.value.command?.type === 'buildShaft' ? placement.value.topFloor : placement.value.bottomFloor
  const detail = game.status.value?.detail
  return detail?.kind === 'room' && game.ui.selected ? detail.floor : undefined
})
</script>

<template>
  <div v-cover="'left'" class="ruler" aria-hidden="true">
    <span v-for="{ floor, bottom, height, isHall, problem } in marks"   :key="floor" class="mark" :class="{ hall: isHall, aimed: floor === aimedFloor }" :style="{ transform: `translateY(${bottom - height / 2}px)` }"><b><DigitText :text="formatFloor(floor)" /></b><ProblemSign v-if="problem" :kind="problem" :size="18" /></span>
  </div>
</template>

<style scoped>
.ruler { position: absolute; inset: 0 auto 0 0; width: var(--ruler); overflow: clip; overflow-clip-margin: 14px; background: linear-gradient(90deg, #120a06, #1e120b); pointer-events: none; }
.mark { position: absolute; left: 0; right: 0; top: 0; height: 0; display: flex; align-items: center; justify-content: flex-end; color: var(--soft); }
b { display: flex; align-items: center; height: 44px; padding-right: var(--s-s); }
.digits { --t: var(--n-s); }
.hall { color: var(--ivory); }
.hall .digits { --t: var(--n-m); }
.sign { position: absolute; left: -9px; top: -9px; }
:is(.hall, .aimed) .sign { left: -13px; }
.aimed b { position: absolute; left: 0; right: -7px; justify-content: flex-end; padding-right: var(--s-s); color: var(--ink); background: var(--brass); border-radius: 3px 16px 16px 3px; }
.aimed .digits { --t: var(--n-m); }
/* On the phone the numbers are written on the tower itself: their dark edge keeps them readable on any wall. */
.phone .ruler { background: none; }
.phone .mark { color: var(--ivory); }
.phone .digits { --t: var(--n-s); -webkit-text-stroke: 3.4px #1e120b; paint-order: stroke fill; }
.phone .aimed .digits { -webkit-text-stroke: 0; }
.phone b { padding-right: var(--s-xs); }
.phone :is(.hall, .aimed) .digits { --t: var(--n-m); }
.phone .aimed b { right: -14px; padding-right: 0; justify-content: center; }
.phone .sign, .phone :is(.hall, .aimed) .sign { left: auto; right: -13px; z-index: 1; }
</style>
