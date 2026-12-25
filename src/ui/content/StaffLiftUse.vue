<script setup lang="ts">
import { STAFF_ONLY, plural } from '../../data/texts.ts'
import type { ShaftDetail } from '../../worker/protocol.ts'

/** What replaces the waits and their settings for a service elevator: its queues spoil nobody's mood. */
defineProps<{ detail: ShaftDetail }>()
</script>

<template>
  <div class="staff-use" data-test="staff-only">
    <p>{{ STAFF_ONLY }}</p>
    <p class="second">{{ detail.boardings === 0 ? 'Pas encore de trajet mesuré.' : `${plural(detail.boardings, 'trajet')} hier.` }}</p>
  </div>
</template>

<style scoped>
.staff-use { display: grid; gap: var(--s-xs); line-height: var(--lh-label); }
</style>
