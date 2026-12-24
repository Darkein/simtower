<script setup lang="ts">
import { computed } from 'vue'
import { DEMOLISH_TEXTS, OVERLAY_TEXTS, STAIRS_TEXTS, floorName } from '../data/texts.ts'
import type { Game } from '../game.ts'
import BuildBar from './BuildBar.vue'
import Dialogs from './Dialogs.vue'
import Feed from './Feed.vue'
import RoomPanel from './RoomPanel.vue'
import ShaftPanel from './ShaftPanel.vue'
import TopBar from './TopBar.vue'

const { game } = defineProps<{ game: Game }>()
const emit = defineEmits<{ centerOn: [x: number, level: number] }>()

const status = computed(() => (game.ui.dialog === 'title' ? undefined : game.status.value))
const detail = computed(() => status.value?.detail)
const SIGNS = ['+', '~', '!']

function showRoom(id: number): void {
  const room = game.building.value?.rooms.find((other) => other.id === id)
  if (!room) return
  game.setTool(undefined)
  game.select({ kind: 'room', id })
  emit('centerOn', room.x, room.level)
}

function showLevel(level: number): void {
  const slab = game.building.value?.slabs[level]
  if (slab) emit('centerOn', (slab.start + slab.end) / 2, level)
}

async function demolishStairs(id: number): Promise<void> {
  if (!(await game.command({ type: 'demolish', target: { kind: 'stairs', id } }))) game.select(undefined)
}
</script>

<template>
  <div v-if="status" class="layout">
    <TopBar :game="game" :status="status" />
    <Feed :game="game" :status="status" @show="showRoom" @show-level="showLevel" />
    <aside v-if="detail" class="detail panel" aria-label="Détail">
      <button class="close" aria-label="Fermer" @click="game.select(undefined)">✕</button>
      <RoomPanel v-if="detail.kind === 'room'" :game="game" :detail="detail" />
      <ShaftPanel v-else-if="detail.kind === 'shaft'" :game="game" :detail="detail" />
      <template v-else>
        <h2>{{ STAIRS_TEXTS.name }}</h2>
        <p class="small">{{ floorName(detail.bottom) }} à {{ floorName(detail.bottom + 1).toLowerCase() }}. {{ STAIRS_TEXTS.about }}</p>
        <button @click="demolishStairs(detail.id)">{{ DEMOLISH_TEXTS.name }}</button>
      </template>
    </aside>
    <button v-if="game.ui.speed === 0 && !game.ui.dialog" class="paused" @click="game.togglePause()">En pause. Espace pour reprendre</button>
    <div v-if="game.ui.overlay !== 'none'" class="legend panel">
      <b>{{ OVERLAY_TEXTS[game.ui.overlay].name }}</b>
      <span v-for="(text, index) in OVERLAY_TEXTS[game.ui.overlay].levels" :key="text"><i :class="`level${index}`">{{ SIGNS[index] }}</i>{{ text }}</span>
    </div>
    <BuildBar :game="game" :status="status" />
    <div v-if="game.ui.hint" class="hint panel" :class="{ error: game.ui.hint.isError }" :style="{ left: `${game.ui.hint.x + 18}px`, top: `${game.ui.hint.y + 14}px` }">{{ game.ui.hint.isError ? '✕ ' : '' }}{{ game.ui.hint.text }}</div>
  </div>
  <Dialogs :game="game" />
  <div class="toasts" role="status">
    <p v-for="toast in game.ui.toasts" :key="toast.id" class="panel" :class="{ error: toast.isError }">{{ toast.isError ? '✕ ' : '' }}{{ toast.text }}</p>
  </div>
</template>

<style scoped>
.layout { position: fixed; inset: 8px; display: grid; grid-template: auto minmax(0, 1fr) auto / 280px minmax(0, 1fr) 290px; gap: 8px; pointer-events: none; }
.layout > * { pointer-events: auto; box-sizing: border-box; }
.detail { grid-area: 2 / 1; align-self: start; max-height: 100%; padding: 10px; overflow-y: auto; }
.close { float: right; }
.legend { grid-area: 2 / 2; place-self: start center; display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; padding: 6px 12px; }
@media (max-width: 1000px) {
  .layout { grid-template-columns: 0 minmax(0, 1fr) min(290px, 45%); }
  .detail { grid-column: 2; }
}
.paused { grid-area: 2 / 2; place-self: end center; background: var(--ink); }
.legend span { display: flex; align-items: center; gap: 6px; }
.legend i { width: 20px; text-align: center; font-style: normal; font-weight: 800; color: var(--ink); }
.level0 { background: var(--leaf); }
.level1 { background: var(--amber); }
.level2 { background: var(--coral); }
.hint { position: fixed; padding: 4px 8px; pointer-events: none; max-width: 260px; z-index: 4; }
.hint.error, .toasts .error { border-color: var(--coral); }
.toasts { position: fixed; top: 84px; left: 50%; transform: translateX(-50%); display: grid; gap: 6px; z-index: 9; pointer-events: none; }
.toasts p { margin: 0; padding: 8px 14px; }
</style>
