<script setup lang="ts">
import type { ProblemKind } from '../../render/viewApi.ts'

const { size = 26 } = defineProps<{ kind: ProblemKind; size?: number }>()
/** Below this size the drawing inside the shape is only a stain. */
const SMALLEST_DRAWN = 20
</script>

<template>
  <svg class="sign" :style="{ width: `${size}px`, height: `${size}px` }" aria-hidden="true"><use :href="`#sign-${kind}${size < SMALLEST_DRAWN ? '-small' : ''}`" /></svg>
</template>
