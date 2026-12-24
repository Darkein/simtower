<script setup lang="ts">
import { computed, ref } from 'vue'
import { ROOM_TYPES, SHAFTS, STAIRS, roomSpec, type RoomType, type ShaftKind } from '../data/catalog.ts'
import { PROJECTS, VOCATIONS } from '../data/policies.ts'
import { DEMOLISH_TEXTS, POLICY_TEXTS, ROOM_TEXTS, SHAFT_ABOUT, SHAFT_NAMES, STAIRS_TEXTS, VOCATION_NAMES, formatMoney } from '../data/texts.ts'
import type { Game, Tool } from '../game.ts'
import { Pixels } from '../render/art/pixels.ts'
import { drawRoom } from '../render/art/rooms.ts'
import { drawCar, drawShaftLevel, drawStairs } from '../render/art/structure.ts'
import { worksPrice } from '../sim/economy.ts'
import type { GameStatus } from '../worker/protocol.ts'
import Thumbnail from './Thumbnail.vue'

const { game, status } = defineProps<{ game: Game; status: GameStatus }>()

interface Item {
  tool: Tool
  name: string
  about: string
  price: string
  lock?: string
  demand?: string
  draw: () => Pixels
}

const TABS = [
  { id: 'move', name: 'Circulation' },
  { id: 'rental', name: 'Habiter et travailler' },
  { id: 'client', name: 'Commerces' },
  { id: 'service', name: 'Services' },
  { id: 'project', name: 'Grand projet' },
] as const
const tab = ref<(typeof TABS)[number]['id']>('move')

const priceOf = (value: number) => formatMoney(worksPrice(value, status.star))
const stairs = (): Item => ({ tool: { kind: 'stairs' }, name: STAIRS_TEXTS.name, about: STAIRS_TEXTS.about, price: priceOf(STAIRS.cost), draw: () => new Pixels(32, 34).draw(drawStairs(), 0, -30) })
const lockBefore = (star: number) => (star > status.star ? `Dès la ${star}e étoile` : undefined)

function shaftItem(kind: ShaftKind): Item {
  const { cost, costPerCar, costPerFloor, star } = SHAFTS[kind]
  return {
    tool: { kind: 'shaft', shaft: kind },
    name: SHAFT_NAMES[kind],
    about: SHAFT_ABOUT[kind],
    price: `${priceOf(cost + 2 * costPerCar)} + ${priceOf(costPerFloor)} par étage`,
    lock: lockBefore(star),
    draw: () => drawShaftLevel(kind, true).draw(drawCar(kind, false), 0, 0),
  }
}

const items = computed<Item[]>(() => {
  if (tab.value === 'move') return [shaftItem('standard'), shaftItem('express'), stairs(), roomItem('hall')]
  return ROOM_TYPES.filter((type) => type !== 'hall' && tabOf(type) === tab.value).map(roomItem)
})

function tabOf(type: RoomType): string {
  const { use } = roomSpec(type)
  return use === 'hotel' ? 'rental' : use
}

function roomItem(type: RoomType): Item {
  const { star, cost } = roomSpec(type)
  const demand = status.demand.find((other) => other.type === type)
  return {
    tool: { kind: 'room', room: type },
    name: ROOM_TEXTS[type].name,
    about: ROOM_TEXTS[type].about,
    price: priceOf(cost),
    lock: status.unlocked.includes(type) ? undefined : (lockBefore(star) ?? lockReason(type)),
    demand: demand && `Demande ${demand.wanted}, places ${demand.offered}`,
    draw: () => drawRoom(type, 'calm', 0),
  }
}

function lockReason(type: RoomType): string {
  const { policy, use } = roomSpec(type)
  if (policy) return `Politique ${POLICY_TEXTS[policy].name}`
  if (use !== 'project') return ''
  if (status.project?.room === type) return 'Déjà en place'
  return `Vocation ${VOCATION_NAMES[VOCATIONS.find((vocation) => PROJECTS[vocation].room === type)!].toLowerCase()}`
}

const isActive = ({ tool }: Item) => JSON.stringify(tool) === JSON.stringify(game.ui.tool)
const choose = (tool: Tool) => game.setTool(JSON.stringify(tool) === JSON.stringify(game.ui.tool) ? undefined : tool)
</script>

<template>
  <nav class="build panel" aria-label="Construire">
    <div class="tabs" role="tablist">
      <button v-for="{ id, name } in TABS" :key="id" role="tab" :aria-selected="tab === id" :data-test="`tab-${id}`" @click="tab = id">{{ name }}</button>
      <button class="demolish" :aria-pressed="game.ui.tool?.kind === 'demolish'" :title="DEMOLISH_TEXTS.about" @click="choose({ kind: 'demolish' })">{{ DEMOLISH_TEXTS.name }}</button>
      <button :disabled="!status.canUndo" title="Annuler la dernière construction, tant que la partie est en pause (Ctrl ou Cmd + Z)" @click="game.command({ type: 'undo' })">Annuler</button>
    </div>
    <div class="items">
      <button v-for="item in items" :key="item.name" class="item" :disabled="Boolean(item.lock)" :aria-pressed="isActive(item)" :title="item.about" :data-test="`build-${item.tool.kind === 'room' ? item.tool.room : item.tool.kind === 'shaft' ? item.tool.shaft : item.tool.kind}`" @click="choose(item.tool)">
        <Thumbnail :draw="item.draw" />
        <strong>{{ item.name }}</strong>
        <span v-if="item.lock" class="small">🔒 {{ item.lock }}</span>
        <template v-else>
          <span class="price">{{ item.price }}</span>
          <span v-if="item.demand" class="small">{{ item.demand }}</span>
        </template>
      </button>
      <p v-if="status.availablePolicies.length > 0 && (tab === 'client' || tab === 'rental')" class="small note">Choisis une politique pour débloquer une de ces pièces.</p>
    </div>
  </nav>
</template>

<style scoped>
.build { grid-area: 3 / 1 / auto / -1; justify-self: center; width: min(980px, 100%); padding: 8px; }
.tabs { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
.demolish { margin-left: auto; }
.items { display: flex; gap: 6px; overflow-x: auto; min-height: 112px; }
.item { flex: 1 0 118px; max-width: 200px; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 5px 4px; text-align: center; }
.item strong { font-size: 14px; line-height: 1.2; }
.price { color: var(--amber); }
.note { align-self: center; max-width: 150px; }
</style>
