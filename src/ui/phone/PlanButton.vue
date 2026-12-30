<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { isWideGround } from '../../render/wideGround.ts'
import { useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import { widePlanSize } from '../planSize.ts'
import TowerPlan from '../TowerPlan.vue'

/** The plan of the tower waits behind a small tab. It opens beside it, and closes as soon as the player touches the tower. */
const { game } = useUi()
const isOpen = ref(false)
const holder = useTemplateRef('holder')
const WIDTH = 40
const LARGEST_FLOOR_PX = 3
/** Header, bar, tab and « Tour entière ». */
const TAKEN = { portrait: 260, landscape: 130 }
/** Ruler, bar and tab, beside a plan wider than high. */
const TAKEN_BESIDE = { portrait: 0, landscape: 170 }
const MARGIN = 12
const isWide = computed(() => isWideGround(game.building.value!.size))
const plan = computed(() => {
  const { size } = game.building.value!
  if (isWide.value) return widePlanSize(size, layout.width - (layout.isLandscape ? TAKEN_BESIDE.landscape : TAKEN_BESIDE.portrait) - 2 * MARGIN, true)
  const free = layout.height - (layout.isLandscape ? TAKEN.landscape : TAKEN.portrait)
  return { width: WIDTH, height: Math.min(free, (size.floors + size.basements) * LARGEST_FLOOR_PX) }
})

const closeOutside = ({ target }: PointerEvent) => {
  if (!holder.value?.contains(target as Node)) isOpen.value = false
}
onMounted(() => window.addEventListener('pointerdown', closeOutside, { capture: true }))
onBeforeUnmount(() => window.removeEventListener('pointerdown', closeOutside, { capture: true }))
</script>

<template>
  <div ref="holder" class="plan-place" @keydown.esc.stop="isOpen = false">
    <TowerPlan v-if="isOpen" class="opened" :width="plan.width" :height="plan.height" is-bare :is-wide="isWide" :style="{ width: `${plan.width + 2 * MARGIN}px` }" />
    <button class="walnut flat tab" data-test="open-plan" :aria-expanded="isOpen" aria-label="Plan de la tour" @click="isOpen = !isOpen"><AppIcon :name="isOpen ? 'close' : 'tower'" :size="22" />Plan</button>
  </div>
</template>

<style scoped>
.plan-place { position: relative; }
.tab { width: 46px; height: 46px; display: grid; justify-items: center; align-content: center; gap: var(--s-hair); font-size: var(--t-legend); line-height: var(--lh-title); border-radius: var(--radius-l) 0 0 0; box-shadow: 0 0 0 1px #160c07, 0 0 6px #0006; }
.tab .icon { color: var(--lamp); }
.opened { position: absolute; right: 0; bottom: 100%; border-radius: var(--radius-l) 0 0; }
.landscape .opened { right: 100%; bottom: 0; }
</style>
