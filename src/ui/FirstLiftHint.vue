<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { PLACES } from '../data/places.ts'
import { SHAFTS } from '../data/catalog.ts'
import { useStatus, useUi } from './context.ts'
import { layout } from './layout.ts'

/** Shows where the very first lift may go, beside the hall. */
const { game, view, lookAt } = useUi()
const status = useStatus()
const request = computed(() => status.value.requests.find(({ template }) => template === 'odette1'))
const isShown = computed(() => request.value && game.building.value?.shafts.length === 0)
const PLACE_LEFT_OF_HALL = SHAFTS.standard.width

const area = ref({ x: 0, y: 0, width: 0, height: 0 })
function update(): void {
  if (!request.value || !game.building.value) return
  const { basements } = game.building.value.size
  const left = PLACES[status.value.place].hallX - PLACE_LEFT_OF_HALL
  const [bottom, top] = [view.screenOf(left, basements), view.screenOf(left + 1, basements + request.value.amount)]
  const cell = top.x - bottom.x
  const floorHeight = (bottom.y - top.y) / request.value.amount
  area.value = { x: bottom.x - cell / 2, y: top.y - floorHeight / 2, width: cell * SHAFTS.standard.width, height: bottom.y - top.y + floorHeight }
}
let stop = () => {}
onMounted(() => {
  /** On a phone the hall alone would fill the screen. */
  const { basements } = game.building.value!.size
  const middleFloor = (request.value?.amount ?? 0) / 2
  if (isShown.value && layout.kind === 'phone') lookAt(() => view.centerOn(PLACES[status.value.place].hallX + 4, basements + middleFloor))
  update()
  stop = view.onMove(update)
})
onBeforeUnmount(() => stop())
</script>

<template>
  <div v-if="isShown && request" class="first-lift" aria-hidden="true">
    <i :style="{ left: `${area.x}px`, top: `${area.y}px`, width: `${area.width}px`, height: `${area.height}px` }"></i>
    <span class="paper" :style="{ left: `${area.x + area.width + 14}px`, top: `${area.y + area.height / 2}px` }">Jusqu’à l’étage {{ request.amount }} au moins</span>
  </div>
</template>

<style scoped>
.first-lift { position: absolute; inset: 0; pointer-events: none; }
i { position: absolute; border: 3px dashed var(--lamp-light); border-radius: 3px; background: #ffc77a1f; box-shadow: 0 0 0 1px var(--outline), inset 0 0 0 1px var(--outline); }
span { position: absolute; translate: 0 -50%; padding: 5px 10px; font-weight: 600; font-size: var(--t-note); white-space: nowrap; box-shadow: 0 0 0 1px var(--outline), var(--shadow-raised); }
</style>
