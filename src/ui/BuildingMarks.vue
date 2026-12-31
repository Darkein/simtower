<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ROOMS, SHAFTS, roomSpec } from '../data/catalog.ts'
import { PLACES } from '../data/places.ts'
import type { ScreenRect } from '../render/viewApi.ts'
import { heightOf } from '../sim/building.ts'
import { nearestOutline, overlaps, spanAround, wallsOf, type Area } from '../sim/outlines.ts'
import { freeColumns } from './building.ts'
import { useUi } from './context.ts'

/**
 * Where there are several buildings, and a tool in hand: a thin line around the one aimed at. With an elevator, the free columns that go through a whole building light up.
 * And how far a find reaches: the one that is chosen, or those that a room in hand would be near.
 */
const { game, view } = useUi()

const columns = computed((): Area[] => {
  const { tool } = game.ui
  return tool?.kind === 'shaft' && game.building.value ? freeColumns(game.building.value, SHAFTS[tool.shaft].width) : []
})
const walls = ref<ScreenRect>()
const lights = ref<ScreenRect[]>([])
const reaches = ref<ScreenRect[]>([])

/** In cells: the middle of what is being placed, or the pointer. */
function aimedCell(): number | undefined {
  const { tool, hint } = game.ui
  const ghost = tool && view.ghostRect()
  const x = ghost ? ghost.x + ghost.width / 2 : tool && hint?.x
  const start = view.screenOf(0, 0).x
  const cell = view.screenOf(1, 0).x - start
  return x === undefined ? undefined : Math.floor((x - start) / cell + 0.5)
}
/** A find, and the cells that it reaches. */
const finds = computed(() => {
  const building = game.building.value
  const { cells } = (building && PLACES[building.place].finds?.effect) ?? {}
  return (building?.heaps ?? []).filter(({ find }) => find).map(({ id, x, width, level }) => ({ id, area: spanAround(building!, { x, width, bottom: level, top: level }, cells) }))
})
function shownReaches(): Area[] {
  const { tool, selected } = game.ui
  if (selected?.kind === 'heap') return finds.value.filter(({ id }) => id === selected.id).map(({ area }) => area)
  const place = tool?.kind === 'room' && roomSpec(tool.room).income > 0 && finds.value.length > 0 ? view.ghostRect() : undefined
  if (!place || tool?.kind !== 'room') return []
  const [origin, next] = [view.screenOf(0, 0), view.screenOf(1, 1)]
  const [cell, floor] = [next.x - origin.x, origin.y - next.y]
  const bottom = Math.round((origin.y - place.y - place.height) / floor + 0.5)
  const room: Area = { x: Math.round((place.x - origin.x) / cell + 0.5), width: ROOMS[tool.room].width, bottom, top: bottom + heightOf(tool.room) - 1 }
  return finds.value.filter(({ area }) => overlaps(area, room)).map(({ area }) => area)
}
function rectOf({ x, width, bottom, top }: Area): ScreenRect {
  const [start, next] = [view.screenOf(x, top), view.screenOf(x + 1, top - 1)]
  const [cell, floor] = [next.x - start.x, next.y - start.y]
  return { x: start.x - cell / 2, y: start.y - floor / 2, width: width * cell, height: (top - bottom + 1) * floor }
}
const styleOf = ({ x, y, width, height }: ScreenRect) => ({ left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` })

function update(): void {
  const building = game.building.value
  const cell = building?.outlines && aimedCell()
  walls.value = building && cell !== undefined ? rectOf(wallsOf(building, nearestOutline(building, cell))) : undefined
  lights.value = columns.value.map(rectOf)
  reaches.value = shownReaches().map(rectOf)
}
let stop = () => {}
onMounted(() => {
  update()
  stop = view.onMove(update)
})
onBeforeUnmount(() => stop())
watch([columns, finds, () => game.ui.tool, () => game.ui.selected, () => game.ui.hint], update)
</script>

<template>
  <div v-if="walls || lights.length > 0 || reaches.length > 0" class="building-marks" aria-hidden="true">
    <i v-for="(reach, index) in reaches" :key="`reach ${index}`" class="reach" :style="styleOf(reach)" data-test="find-reach"></i>
    <i v-if="walls" class="walls" :style="styleOf(walls)" data-test="aimed-building"></i>
    <i v-for="(light, index) in lights" :key="index" class="light" :style="styleOf(light)" data-test="free-column"></i>
  </div>
</template>

<style scoped>
.building-marks { position: absolute; inset: 0; overflow: clip; pointer-events: none; }
i { position: absolute; }
.walls { border: 1.5px solid var(--lamp); box-shadow: 0 0 0 1px #14060d99, inset 0 0 0 1px #14060d99; }
/* Dark and light at once: it is seen on the pale walls of a repaired floor as well as among the rubble. */
.reach { background: #ffc77a40; border: 2.5px solid var(--lamp-light); box-shadow: 0 0 0 2px #14060dcc, inset 0 0 0 1.5px #14060dcc, 0 0 16px 5px #ffc77a99; }
.light { background: #ffc77a40; border: 1px solid var(--lamp-light); box-shadow: 0 0 14px 2px #ffc77a80, inset 0 0 0 1px #14060d66; animation: shine 1.6s ease-in-out infinite alternate; }
@keyframes shine { from { background-color: #ffc77a30; } to { background-color: #ffc77a73; } }
</style>
