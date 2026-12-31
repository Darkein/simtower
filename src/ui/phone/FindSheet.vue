<script setup lang="ts">
import type { FindDetail } from '../../worker/protocol.ts'
import FindChoice from '../content/FindChoice.vue'
import { useUi } from '../context.ts'
import { useFind } from '../finds.ts'
import BottomSheet from './BottomSheet.vue'
import SheetHead from './SheetHead.vue'

const { detail } = defineProps<{ detail: FindDetail }>()
const { game } = useUi()
const { name, place, floorNumber } = useFind(() => detail)
</script>

<template>
  <BottomSheet :label="name" size="short" is-still @close="game.select(undefined)">
    <template #head><SheetHead :title="name" :subtitle="place" :floor="floorNumber" /></template>
    <FindChoice :detail="detail" />
  </BottomSheet>
</template>
