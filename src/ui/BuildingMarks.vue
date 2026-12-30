<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SHAFTS } from '../data/catalog.ts'
import type { ScreenRect } from '../render/viewApi.ts'
import { nearestOutline, wallsOf, type Area } from '../sim/outlines.ts'
import { freeColumns } from './building.ts'
import { useUi } from './context.ts'

/** Where there are several buildings, and a tool in hand: a thin line around the one aimed at. With an elevator, the free columns that go through a whole building light up. */
const { game, view } = useUi()

const columns = computed((): Area[] => {
  const { tool } = game.ui
  return tool?.kind === 'shaft' && game.building.value ? freeColumns(game.building.value, SHAFTS[tool.shaft].width) : []
})
const walls = ref<ScreenRect>()
const lights = ref<ScreenRect[]>([])

/** In cells: the middle of what is being placed, or the pointer. */
function aimedCell(): number | undefined {
  const { tool, hint } = game.ui
  const ghost = tool && view.ghostRect()
  const x = ghost ? ghost.x + ghost.width / 2 : tool && hint?.x
  const start = view.screenOf(0, 0).x
  const cell = view.screenOf(1, 0).x - start
  return x === undefined ? undefined : Math.floor((x - start) / cell + 0.5)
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
}
let stop = () => {}
onMounted(() => {
  update()
  stop = view.onMove(update)
})
onBeforeUnmount(() => stop())
watch([columns, () => game.ui.tool, () => game.ui.hint?.x], update)
</script>

<template>
  <div v-if="walls || lights.length > 0" class="building-marks" aria-hidden="true">
    <i v-if="walls" class="walls" :style="styleOf(walls)" data-test="aimed-building"></i>
    <i v-for="(light, index) in lights" :key="index" class="light" :style="styleOf(light)" data-test="free-column"></i>
  </div>
</template>

<style scoped>
.building-marks { position: absolute; inset: 0; overflow: clip; pointer-events: none; }
i { position: absolute; }
.walls { border: 1.5px solid var(--lamp); box-shadow: 0 0 0 1px #14060d99, inset 0 0 0 1px #14060d99; }
.light { background: #ffc77a40; border: 1px solid var(--lamp-light); box-shadow: 0 0 14px 2px #ffc77a80, inset 0 0 0 1px #14060d66; animation: shine 1.6s ease-in-out infinite alternate; }
@keyframes shine { from { background-color: #ffc77a30; } to { background-color: #ffc77a73; } }
</style>
