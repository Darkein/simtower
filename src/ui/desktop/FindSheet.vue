<script setup lang="ts">
import type { FindDetail } from '../../worker/protocol.ts'
import FindChoice from '../content/FindChoice.vue'
import { useFind } from '../finds.ts'
import SideSheet from './SideSheet.vue'

const { detail } = defineProps<{ detail: FindDetail }>()
const { name, place, floorNumber } = useFind(() => detail)
</script>

<template>
  <SideSheet :title="name" :subtitle="place" :floor="floorNumber"><FindChoice :detail="detail" /></SideSheet>
</template>
