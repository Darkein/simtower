<script setup lang="ts">
import { computed } from 'vue'
import { OVERLAY_TEXTS, plural } from '../../data/texts.ts'
import { TINTED_OVERLAYS } from '../../worker/protocol.ts'
import { useStatus, useUi } from '../context.ts'

/** The shapes say as much as the colours: nothing, a wave, a mark. */
const { game } = useUi()
const status = useStatus()
const levels = computed(() => (game.ui.overlay === 'none' ? undefined : OVERLAY_TEXTS[game.ui.overlay].levels))
const isTinted = computed(() => TINTED_OVERLAYS.includes(game.ui.overlay))
const BAD = 3
const badRooms = computed(() => status.value.overlayLevels.reduce((count, level) => count + Number(level === BAD), 0))
</script>

<template>
  <div class="view-legend">
    <template v-if="levels">
      <span><i class="good" :class="{ tinted: isTinted }"></i>{{ levels[0] }}{{ isTinted ? '' : ' : sans marque' }}</span>
      <span><i class="average">~</i>{{ levels[1] }}</span>
      <span class="worst"><i class="bad"><b>!</b></i>{{ levels[2] }} : {{ plural(badRooms, 'pièce') }}</span>
    </template>
  </div>
</template>

<style scoped>
.view-legend { display: inline-flex; flex-wrap: wrap; align-items: center; gap: var(--s-s) var(--s-l); }
span { display: inline-flex; align-items: center; gap: var(--s-s); }
i { width: 22px; height: 22px; display: grid; place-items: center; font: 700 var(--t-text)/var(--lh-title) var(--text); color: var(--ink); }
.good { background: #1a120c; box-shadow: inset 0 0 0 1.5px var(--soft); border-radius: 2px; }
.good.tinted { background: #5fa84f; box-shadow: none; border-radius: 4px; }
.average { background: #dba24c; border-radius: 4px; }
.bad { width: 19px; height: 19px; margin: 0 2px; color: var(--alert-ink); background: var(--alert-fill); rotate: 45deg; }
.bad b { rotate: -45deg; }
.phone .view-legend { justify-content: center; gap: var(--s-xs) var(--s-l); font-size: var(--t-legend); }
.phone .worst { order: -1; flex-basis: 100%; justify-content: center; font-weight: 600; }
</style>
