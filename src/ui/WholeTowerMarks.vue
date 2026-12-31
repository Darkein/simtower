<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { LAST_STAR } from '../data/balance.ts'
import { HALL_LEVEL_STEP } from '../data/catalog.ts'
import { PROJECT_DAYS } from '../data/policies.ts'
import { PROBLEM_NAMES, ROOM_TEXTS, floorName, formatFloor, plural } from '../data/texts.ts'
import type { FloorMark, ProblemGroup } from '../render/viewApi.ts'
import { isWideGround } from '../render/wideGround.ts'
import { useStatus, useUi } from './context.ts'
import { TOP_BAR, layout } from './layout.ts'
import AppIcon from './parts/AppIcon.vue'
import DigitText from './parts/DigitText.vue'
import ProblemSign from './parts/ProblemSign.vue'
import { describeShortly, groupLabel, useProblems } from './problems.ts'
import { useRequests, type RequestCard } from './requests.ts'

/** Labels beside the whole tower: floors, named problems, the great project, and the places of the requests. */
const emit = defineEmits<{ showRequest: [card: RequestCard] }>()
const { game, view, vCover } = useUi()
const status = useStatus()
const { groups, show } = useProblems()
const { cards } = useRequests()

const isPhone = computed(() => layout.kind === 'phone')
/** The board of the requests takes the right side: the problems go to the left. */
const areRequestsOpen = computed(() => !isPhone.value && game.ui.panel === 'requests')
/** Below this width, the tower needs the place of the problem labels. The keys and the board name them too. */
const FLAGS_BESIDE_BOARD_FROM_PX = 1480
const hasFlags = computed(() => !areRequestsOpen.value || (layout.width >= FLAGS_BESIDE_BOARD_FROM_PX && groups.value.length > 0))
const FLAG_GAP = 14
/** A wide town has no place at its side: its problems are named over its roofs. */
const isWide = computed(() => game.building.value !== undefined && isWideGround(game.building.value.size))
/** Room kept for the aim above the labels, and for the buttons below. */
const PHONE_MARGINS = { top: 190, bottom: 190 }
const LANDSCAPE_MARGINS = { top: 70, bottom: 34 }
const DESKTOP_MARGINS = { top: TOP_BAR + 40, bottom: 95 }
const flagHeight = computed(() => (isPhone.value ? 50 : 58))

const edges = ref({ left: 0, right: 0, ground: 0, floorHeight: 1, roofs: 0 })
const floors = ref<FloorMark[]>([])
function update(): void {
  const building = game.building.value
  if (!building) return
  const spans = building.spans.flat()
  const start = Math.min(...spans.map((span) => span.start))
  const end = Math.max(...spans.map((span) => span.end))
  const [ground, above] = [view.screenOf(0, 0).y, view.screenOf(0, 1).y]
  const cell = view.screenOf(1, 0).x - view.screenOf(0, 0).x
  edges.value = { left: view.screenOf(start, 0).x - cell / 2, right: view.screenOf(end, 0).x - cell / 2, ground, floorHeight: ground - above, roofs: view.screenOf(0, building.spans.findLastIndex((onLevel) => onLevel.length > 0) + 1).y }
  floors.value = view.floorMarks().filter(({ floor }) => floor % HALL_LEVEL_STEP === 0)
}
let stop = () => {}
onMounted(() => {
  view.hasOwnFarLabels = true
  update()
  stop = view.onMove(update)
})
onBeforeUnmount(() => {
  view.hasOwnFarLabels = false
  stop()
})

const yOf = (level: number) => edges.value.ground - level * edges.value.floorHeight

/** Pushes the labels apart, from top to bottom, and tells how far each one is from its floor. */
function spread<Item extends { level: number }>(items: Item[], height: number) {
  const { top, bottom } = layout.isLandscape ? LANDSCAPE_MARGINS : isPhone.value ? PHONE_MARGINS : DESKTOP_MARGINS
  const limit = window.innerHeight - bottom
  let last = status.value.star === LAST_STAR ? top - height : -Infinity
  const placed = items.toSorted((one, two) => two.level - one.level).map((item) => {
    const wanted = yOf(item.level)
    last = Math.max(wanted, last + height)
    return { ...item, y: last, shift: wanted - last }
  })
  const overflow = (placed.at(-1)?.y ?? 0) - limit
  return overflow > 0 ? placed.map((item) => ({ ...item, y: item.y - overflow, shift: item.shift + overflow })) : placed
}
/** Middle of a label over the roofs of a wide town, from the lowest up. */
const overRoofs = (rank: number) => edges.value.roofs - (rank + 0.5) * flagHeight.value
const flags = computed(() => {
  const named = groups.value.map((group: ProblemGroup) => ({ group, level: group.problems[0].level }))
  if (!isWide.value || areRequestsOpen.value) return spread(named, flagHeight.value)
  return named.map((flag, index) => ({ ...flag, y: overRoofs(named.length - index - 1), shift: 0 }))
})
const TICKET = { width: 66, height: 44, gap: 4 }
const asked = computed(() => cards.value.flatMap((card) => (card.kind !== 'incident' && card.kind !== 'conflict' && card.level !== undefined ? [{ card, level: card.level }] : [])))
/** At the side of a tower, on its floor. In a wide town, over the roof of its own building: the side is only next to the last one. */
const tickets = computed(() => {
  const building = game.building.value
  if (!isWide.value || !building) return spread(asked.value, TICKET.height + TICKET.gap).map(({ card, y }) => ({ card, y, x: edges.value.right + 6 }))
  const placed: { card: RequestCard; x: number; y: number }[] = []
  const cell = (edges.value.right - edges.value.left) / building.size.width
  for (const { card } of asked.value.toSorted((one, two) => (one.card.x ?? 0) - (two.card.x ?? 0))) {
    const middle = card.x ?? building.size.width / 2
    const isOver = ({ start, end }: { start: number; end: number }) => middle >= start && middle < end
    const roof = building.spans.findLastIndex((onLevel) => onLevel.some(isOver))
    const { start, end } = building.spans[roof]?.find(isOver) ?? { start: 0, end: building.size.width }
    const [first, last] = [edges.value.left + start * cell, edges.value.left + end * cell - TICKET.width]
    const x = Math.max(first, Math.min(last, edges.value.left + middle * cell - TICKET.width / 2))
    let y = yOf(roof + 0.5) - TICKET.height / 2 - TICKET.gap * 2
    while (placed.some((other) => Math.abs(other.x - x) < TICKET.width + TICKET.gap && Math.abs(other.y - y) < TICKET.height + TICKET.gap)) y -= TICKET.height + TICKET.gap
    placed.push({ card, x, y })
  }
  return placed
})
const flagSide = computed(() => (areRequestsOpen.value ? { right: `${layout.width - edges.value.left + 60}px` } : { '--left': `${edges.value.right + (isPhone.value ? 8 : FLAG_GAP)}px` }))

const project = computed(() => {
  const { project: current, isFinished } = status.value
  const site = current?.isStarted && !isFinished ? game.building.value?.rooms.find(({ type }) => type === current.room) : undefined
  return current && site && { name: ROOM_TEXTS[current.room].name, days: current.days, y: isWide.value ? overRoofs(groups.value.length) : yOf(site.level + 1), room: site }
})
</script>

<template>
  <div class="marks">
    <template v-if="areRequestsOpen">
      <i v-cover="'left'" class="room at-start" :class="{ slim: !hasFlags }"></i>
      <i v-cover="'right'" class="room at-end"></i>
    </template>
    <i v-if="!isPhone" v-cover="'bottom'" class="at-foot"></i>
    <span v-for="{ floor, bottom, height } in isPhone ? floors : []" :key="floor" class="floor" :style="{ left: `${edges.left - 34}px`, top: `${bottom - height / 2}px` }" aria-hidden="true"><DigitText :text="formatFloor(floor)" /></span>
    <div v-if="hasFlags" role="group" aria-label="Problèmes">
      <button v-for="{ group, y, shift } in flags" :key="group.kind" class="paper flag" :class="[areRequestsOpen ? (isWide ? 'at-left bare' : 'at-left') : isWide ? 'over' : 'at-right', { urgent: group.isUrgent }]" :style="{ ...flagSide, top: `${y}px`, '--shift': `${shift}px` }" :aria-label="groupLabel(group, group.problems[0])" :data-test="`flag-${group.kind}`" @click="show(group.problems[0])">
        <ProblemSign :kind="group.kind" :size="isPhone ? 24 : 28" /><DigitText :text="formatFloor(group.problems[0].floor)" /><span><b>{{ PROBLEM_NAMES[group.kind] }}</b><span>{{ describeShortly(group) }}</span></span>
      </button>
    </div>
    <button v-if="project && !isPhone && !areRequestsOpen" class="walnut flat flag site" :class="isWide ? 'over' : 'at-left'" :style="{ ...(!isWide && { right: `${layout.width - edges.left + 60}px` }), top: `${project.y}px`, '--shift': '0px' }" data-test="flag-project" @click="view.centerOn(project.room.x + 5, project.room.level + 1)"><AppIcon name="project" :size="28" /><span><b>{{ project.name }}</b><span>Travaux, {{ plural(project.days, 'jour') }} sur {{ PROJECT_DAYS }}</span></span></button>
    <div v-if="areRequestsOpen" role="group" aria-label="Lieux des demandes">
      <button v-for="{ card, x, y } in tickets" :key="card.id" class="walnut flat ticket" :style="{ left: `${x}px`, top: `${y}px`, width: `${TICKET.width}px`, height: `${TICKET.height}px` }" data-test="ticket" :aria-label="`${card.title}, ${floorName(card.floor!).toLowerCase()}`" @click="emit('showRequest', card)"><AppIcon :name="card.icon" :size="22" /><DigitText :text="formatFloor(card.floor!)" /></button>
    </div>
  </div>
</template>

<style scoped>
.marks { position: absolute; inset: 0; pointer-events: none; }
button { pointer-events: auto; }
.floor { position: absolute; width: 34px; display: flex; justify-content: flex-end; transform: translateY(-50%); color: var(--ivory); }
.floor .digits { --t: var(--n-s); padding: 0 var(--s-s); background: #150c07b8; border-radius: 3px; }
.room { position: absolute; top: 0; height: 1px; }
/* Beside the board there is little room: the tower leaves a place for the labels on both sides. */
.at-start { left: 0; width: 262px; }
.at-start.slim { width: 62px; }
.at-end { right: 0; width: calc(var(--float-right) + 80px); }
/* The pause and the return are told under the tower, not over its basements. */
.at-foot { position: absolute; left: 0; bottom: 0; width: 1px; height: 68px; }
.flag { position: absolute; transform: translateY(-50%); min-height: 50px; display: flex; align-items: center; gap: var(--s-s); padding: var(--s-xs) var(--s-m) var(--s-xs) var(--s-s); white-space: nowrap; overflow: visible; }
.flag .digits { --t: var(--n-m); }
.flag b { display: block; font: 400 var(--t-title-s)/var(--lh-title) var(--title); }
.flag > span > span { display: block; line-height: var(--lh-label); }
.flag::before { content: ''; position: absolute; top: calc(50% - 7px + clamp(-20px, var(--shift), 20px)); width: 14px; height: 14px; background: inherit; rotate: 45deg; }
.over { left: 50%; transform: translate(-50%, -50%); }
:is(.over, .bare)::before { content: none; }
/* Beside the tower, or over its edge rather than out of the screen. */
.at-right { left: var(--left); transform: translate(min(0px, 100vw - var(--float-right, 8px) - var(--left) - 100%), -50%); }
.at-right::before { left: -6px; }
.at-left::before { right: -6px; }
.urgent { background: var(--alert-fill); color: var(--alert-ink); box-shadow: 0 0 0 1.5px var(--rim), 0 0 0 3px var(--outline), var(--shadow-raised); }
.site .icon { color: var(--lamp); }
.ticket { position: absolute; transform: translateY(-50%); display: flex; align-items: center; justify-content: center; gap: var(--s-xs); border-radius: 3px; }
.ticket .digits { --t: var(--n-m); }
.ticket .icon { color: var(--lamp); }
/* Lying down, the labels come as low as the way back and as high as the aim: they stay on the left of both. */
.landscape .marks { --float-right: calc(var(--bar) + 158px); }
.phone .flag { min-height: var(--target); gap: var(--s-s); padding: 0 var(--s-s); }
.phone .flag .digits { --t: var(--n-l); }
.phone .flag b { font-size: var(--t-strong); line-height: var(--lh-title); }
.phone .flag > span > span { font-stretch: var(--w-narrow); font-size: var(--t-legend); line-height: var(--lh-label); }
</style>
