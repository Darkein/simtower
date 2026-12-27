<script setup lang="ts">
import type { RoomDetail } from '../../worker/protocol.ts'
import FactList from '../parts/FactList.vue'
import { useRoom } from '../rooms.ts'

/** The desk of a hall on the ground floor: its queue, and what it can take in a day. Nothing in the other rooms. */
const { detail } = defineProps<{ detail: RoomDetail }>()
const { hallFacts } = useRoom(() => detail)
</script>

<template>
  <FactList :facts="hallFacts" data-test="hall-facts" />
</template>
