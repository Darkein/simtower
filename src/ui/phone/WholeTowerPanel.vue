<script setup lang="ts">
import { isWideGround } from '../../render/wideGround.ts'
import { useStatus, useUi } from '../context.ts'
import { layout } from '../layout.ts'
import AppIcon from '../parts/AppIcon.vue'
import FineText from '../parts/FineText.vue'
import { useSummary } from '../summary.ts'
import { useWholeTower } from '../wholeTower.ts'

/** Beside the whole tower: the aim, how to go somewhere, and the way back. */
const { game, vCover } = useUi()
const { toggle } = useWholeTower()
const status = useStatus()
const { aim } = useSummary()
</script>

<template>
  <i v-cover="'left'" class="room at-start"></i>
  <i v-cover="'right'" class="room at-end" :class="{ slim: isWideGround(game.building.value!.size) }"></i>
  <section v-if="status.star === 5" class="walnut flat aim">
    <p class="title"><FineText :text="aim.title" /></p>
    <p v-for="(detail, index) in aim.details" :key="detail" :class="index > 0 && aim.isReady ? 'ready' : 'soft'"><AppIcon v-if="index > 0 && aim.isReady" name="check" :size="18" />{{ detail }}</p>
  </section>
  <p v-if="!layout.isLandscape" class="help">Touche un étage<br />pour y aller.</p>
  <button class="walnut flat back" data-test="leave-whole-tower" @click="toggle"><AppIcon name="magnifier" :size="22" /><span>Revenir au jeu</span></button>
</template>

<style scoped>
/* The tower leaves a place for its labels. */
.room { position: absolute; top: 0; height: 1px; pointer-events: none !important; }
.at-start { left: 0; width: 38px; }
.at-end { right: 0; width: 162px; }
.landscape .at-end { width: calc(var(--bar) + 162px); }
/* A wide town has its labels over its roofs. */
.at-end.slim { width: 8px; }
.landscape .at-end.slim { width: calc(var(--bar) + 8px); }
.aim { position: absolute; right: 0; top: var(--head); width: 152px; padding: var(--s-m); font-size: var(--t-legend); line-height: var(--lh-label); font-stretch: var(--w-snug); }
.aim .title { font-size: var(--t-title-s); margin-bottom: var(--s-s); }
.ready { display: flex; align-items: center; gap: var(--s-xs); margin: var(--s-xs) 0 0 -3px; font-weight: 600; font-stretch: var(--w-snug); }
.ready .icon { color: var(--gain); }
.help { position: absolute; right: 12px; bottom: calc(var(--foot) + 56px); padding: var(--s-s) var(--s-s); font-weight: 600; font-size: var(--t-legend); line-height: var(--lh-label); background: #150c07d9; border-radius: 3px; pointer-events: none !important; }
.back { position: absolute; right: 0; bottom: var(--foot); z-index: 2; height: 46px; display: flex; align-items: center; gap: var(--s-s); padding: 0 var(--pad-button); font-weight: 600; line-height: var(--lh-label); border-radius: var(--radius-l) 0 0 0; }
.back .icon { color: var(--lamp); }
.landscape .aim, .landscape .back { right: var(--bar); }
</style>
