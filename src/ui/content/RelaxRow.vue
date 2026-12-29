<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { RELAX_TEXTS } from '../../data/texts.ts'
import { useStatus, useUi } from '../context.ts'
import { reveal } from '../reveal.ts'

/** In the menu of a demanding game: the way to the usual rules, without return. */
const { game } = useUi()
const status = useStatus()
const isConfirming = ref(false)
const row = useTemplateRef('row')
async function relax(): Promise<void> {
  if (isConfirming.value) await game.command({ type: 'relax' })
  isConfirming.value = !isConfirming.value
  await nextTick()
  // The warning pushes the button down.
  reveal(row.value)
}
</script>

<template>
  <div v-if="status.isDemanding" ref="row" class="relax">
    <p v-if="isConfirming" class="second" role="alert" data-test="relax-about">{{ RELAX_TEXTS.about }}</p>
    <button class="button wide centered" :class="isConfirming ? 'strong' : 'outlined'" :data-test="isConfirming ? 'relax-confirm' : 'relax'" @click="relax">{{ isConfirming ? RELAX_TEXTS.confirm : RELAX_TEXTS.name }}</button>
  </div>
</template>

<style scoped>
.relax { display: grid; gap: var(--s-s); margin-top: var(--s-s); }
p { line-height: var(--lh-label); }
</style>
