<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { groundLineText } from '../data/texts.ts'
import { useStatus, useUi } from './context.ts'
import { highestFloorIn } from './ground.ts'
import { layout } from './layout.ts'

/** The highest floor that the ground carries: a thin line on the tower, only while something is placed near it. */
const { game, view, freeWidth, freeHeight } = useUi()
const status = useStatus()
const SHOWN_WITHIN_FLOORS = 5
/** Beyond the numbers of the floors, that a phone has in its ruler. */
const LABEL_LEFT = { desktop: 52, phone: 16 }

const line = ref<{ y: number; left: number; right: number; labelX: number }>()
const highest = computed(() => (status.value.ground && game.building.value ? highestFloorIn(game.building.value) : undefined))
/** Top of what is being placed or pulled. */
function aimedFloor(): number | undefined {
  const pulled = view.pulledShaft.value
  if (pulled) return pulled.end === 'top' ? pulled.top : undefined
  const { tool } = game.ui
  const area = tool && tool.kind !== 'demolish' ? view.ghostRect() : undefined
  if (!area) return undefined
  const [ground, above] = [view.screenOf(0, 0).y, view.screenOf(0, 1).y]
  return Math.round((ground - area.y) / (ground - above) - 0.5) - game.building.value!.size.basements
}
function update(): void {
  const building = game.building.value
  const aimed = aimedFloor()
  line.value = undefined
  if (!building || highest.value === undefined || highest.value >= building.size.floors - 1 || aimed === undefined || aimed < highest.value - SHOWN_WITHIN_FLOORS) return
  const { width, basements } = building.size
  const level = highest.value + basements
  const [start, end, over] = [view.screenOf(0, level), view.screenOf(width - 1, level), view.screenOf(0, level + 1)]
  const half = (view.screenOf(1, level).x - start.x) / 2
  const y = (start.y + over.y) / 2
  const { top, bottom } = freeHeight()
  if (y < top || y > bottom) return
  line.value = { y, left: start.x - half, right: end.x + half, labelX: Math.max(freeWidth().left + LABEL_LEFT[layout.kind], start.x - half) }
}
let stop = () => {}
onMounted(() => {
  update()
  stop = view.onMove(update)
})
onBeforeUnmount(() => stop())
</script>

<template>
  <div v-if="line && highest !== undefined" class="ground-line" aria-hidden="true" data-test="ground-line">
    <i :style="{ left: `${line.left}px`, width: `${line.right - line.left}px`, top: `${line.y}px` }"></i>
    <span class="leather" :style="{ left: `${line.labelX}px`, top: `${line.y}px` }">{{ groundLineText(highest) }}</span>
  </div>
</template>

<style scoped>
.ground-line { position: absolute; inset: 0; z-index: 1; overflow: clip; pointer-events: none; }
i { position: absolute; height: 2px; margin-top: -1px; background: repeating-linear-gradient(90deg, var(--lamp) 0 10px, #0000 10px 16px); filter: drop-shadow(0 0 1px #000) drop-shadow(0 0 1px #000); }
span { position: absolute; translate: 0 calc(-100% - 4px); padding: var(--s-hair) var(--s-s); font-size: var(--t-legend); font-weight: 600; line-height: var(--lh-label); white-space: nowrap; border-radius: var(--radius); box-shadow: 0 0 0 1px #14060d; }
</style>
