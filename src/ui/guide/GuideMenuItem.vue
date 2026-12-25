<script setup lang="ts">
import { computed } from 'vue'
import { GUIDE_WORDS } from '../../data/guideTexts.ts'
import { useUi } from '../context.ts'
import { useGuide } from './guide.ts'

/** In the menu: stops the guide, or takes it back where it was. */
const { game } = useUi()
const { guide, isActive, act } = useGuide()
const isOver = computed(() => isActive.value && !guide.value?.step)

function toggle(): void {
  void act(isActive.value ? 'stop' : 'resume')
  if (!isActive.value) game.ui.dialog = undefined
}
</script>

<template>
  <button v-if="!isOver" class="button outlined" data-test="guide-toggle" :title="GUIDE_WORDS.about" @click="toggle">{{ isActive ? GUIDE_WORDS.stop : GUIDE_WORDS.resume }}</button>
</template>
