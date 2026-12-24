<script setup lang="ts">
import { useStatus, useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import { useSummary } from '../summary.ts'
import { useWholeTower } from '../wholeTower.ts'

/** Beside the whole tower: the aim, how to go somewhere, and the way back. */
const { vCover } = useUi()
const { toggle } = useWholeTower()
const status = useStatus()
const { aim } = useSummary()
</script>

<template>
  <i v-cover="'left'" class="room at-start"></i>
  <i v-cover="'right'" class="room at-end"></i>
  <section v-if="status.star === 5" class="walnut flat aim">
    <p class="title"><FineText :text="aim.title" /></p>
    <p v-for="(detail, index) in aim.details" :key="detail" :class="index > 0 && aim.isReady ? 'ready' : 'soft'"><AppIcon v-if="index > 0 && aim.isReady" name="check" :size="18" />{{ detail }}</p>
  </section>
  <p v-if="!layout.isLandscape" class="help">Touche un étage<br />pour y aller.</p>
  <button v-if="!layout.isLandscape" class="walnut flat back" data-test="leave-whole-tower" @click="toggle"><AppIcon name="magnifier" /><span>Revenir au<br />zoom de jeu</span></button>
</template>

<style scoped>
/* The tower leaves a place for its labels. */
.room { position: absolute; top: 0; height: 1px; pointer-events: none !important; }
.at-start { left: 0; width: 38px; }
.at-end { right: 0; width: 162px; }
.landscape .at-end { width: calc(var(--bar) + 162px); }
.aim { position: absolute; right: 0; top: var(--head); width: 152px; padding: 11px 8px 12px 12px; font-size: 15px; line-height: 1.2; white-space: nowrap; font-stretch: 90%; }
.aim .title { white-space: normal; font-size: 22px; margin-bottom: 6px; }
.ready { display: flex; align-items: center; gap: 5px; margin: 5px 0 0 -3px; font-weight: 600; font-stretch: 92%; }
.ready .icon { color: var(--gain); }
.help { position: absolute; right: 12px; bottom: calc(136px + var(--safe-bottom)); padding: 6px 10px; font-weight: 600; font-size: 15px; line-height: 1.25; background: #150c07d9; border-radius: 3px; pointer-events: none !important; }
.back { position: absolute; right: 0; bottom: calc(62px + var(--safe-bottom)); z-index: 2; width: 152px; height: 62px; display: flex; align-items: center; gap: 10px; padding: 0 12px; font-weight: 600; line-height: 1.15; border-radius: 5px 0 0 0; }
.back .icon { color: var(--lamp); }
.landscape .aim { right: var(--bar); }
</style>
