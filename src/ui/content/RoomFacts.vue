<script setup lang="ts">
import type { RoomDetail } from '../../worker/protocol.ts'
import FactList from '../parts/FactList.vue'
import { useRoom } from '../rooms.ts'

const { detail } = defineProps<{ detail: RoomDetail }>()
const { facts } = useRoom(() => detail)
</script>

<template>
  <FactList :facts="facts" />
</template>
