import { roomSpec, type Public } from '../data/catalog.ts'
import { rulesOf } from '../data/demanding.ts'
import { FIND_KINDS, type Finds, type Place, type Rubble, type TouchEffect } from '../data/places.ts'
import { areaOfHeap, areaOfRoom, isKeptFind, isRubble, type Building, type Heap, type Room } from './building.ts'
import type { CommandError, Touched, TouchedView } from './commands.ts'
import { earn, spend } from './economy.ts'
import { countOutlines, overlaps, spanAround, wallsOf, type Area } from './outlines.ts'
import { Rng } from './rng.ts'
import type { MoodCause, World, WorldConfig } from './world.ts'

/** Two seeds that follow one another must not give the same heaps. */
const SEED_MIX = 0x9e3779b1
/** A floor away is as far as so many cells. */
const CELLS_PER_FLOOR = 5

/** At the very start, once what the place has already is built. Drawn apart: nothing else in the game depends on it. */
export function layRubble({ building, config }: World): void {
  const { rubble, finds } = config.place
  if (!rubble) return
  const rng = new Rng(Math.imul(config.seed + 1, SEED_MIX))
  const heaps = Array.from({ length: countOutlines(building) }, (_, outline) => rowsOf(building, config.place, outline).flatMap((row) => cutRow(row, rubble, rng)))
  if (finds) hideFinds(building, heaps, finds, rng)
  building.layHeaps(heaps.flat())
}

type Row = Pick<Heap, 'x' | 'level' | 'width'>

/** What rubble fills in a building: each row of cells that nothing interrupts, in the ground and on the floors that stand. */
function rowsOf(building: Building, { outlines, rubble }: Place, outline: number): Row[] {
  const { x: left, width, bottom, top: highest } = wallsOf(building, outline)
  const top = Math.min(highest, building.toLevel(outlines?.[outline].standing?.top ?? 0))
  const isFree = (x: number, floor: number) => rubble!.free.some((area) => x >= area.x && x < area.x + area.width && floor >= area.bottom && floor <= area.top)
  const rows: Row[] = []
  for (let level = bottom; level <= top; level++) {
    let row: Row | undefined
    for (let x = left; x < left + width; x++) {
      if (!building.isCellFree(x, level) || isFree(x, building.toFloor(level))) row = undefined
      else if (row) row.width++
      else rows.push((row = { x, level, width: 1 }))
    }
  }
  return rows
}

function cutRow({ x, level, width }: Row, { width: { min, max } }: Rubble, rng: Rng): Heap[] {
  /** Can heaps of the right sizes fill this exactly? */
  const isDivisible = (cells: number) => Math.ceil(cells / max) * min <= cells
  const heaps: Heap[] = []
  for (let left = width; left > 0; left -= heaps.at(-1)!.width) {
    const sizes = Array.from({ length: max - min + 1 }, (_, more) => min + more).filter((size) => size <= left && isDivisible(left - size))
    heaps.push({ x: x + width - left, level, width: sizes.length > 0 ? sizes[rng.next() % sizes.length] : Math.min(max, left) })
  }
  return heaps
}

/** A building has its share of them, so that none is worth digging more than the others. */
function hideFinds(building: Building, byOutline: Heap[][], { count, minPerOutline, nearEntrance }: Finds, rng: Rng): void {
  const heaps = byOutline.flat()
  const countIn = (some: Heap[]) => some.filter(({ find }) => find).length
  /** Under one of these cells: a wide heap costs more to clear, and hides more. */
  const hideUnder = (some: Heap[]) => {
    const bare = some.filter(({ find }) => !find)
    let cell = rng.next() % cellsOf(bare)
    bare.find(({ width }) => (cell -= width) < 0)!.find = FIND_KINDS[rng.next() % FIND_KINDS.length]
  }
  const distance = ({ x, width, level }: Heap) => Math.abs(level - building.groundLevel) * CELLS_PER_FLOOR + Math.abs(x + width / 2 - building.entranceX)
  const near = heaps.filter(({ level }) => level >= building.groundLevel).toSorted((one, other) => distance(one) - distance(other)).slice(0, nearEntrance)
  if (near.length > 0) hideUnder(near)
  for (const own of byOutline) while (countIn(own) < Math.min(minPerOutline, own.length)) hideUnder(own)
  while (countIn(heaps) < Math.min(count, heaps.length)) {
    const open = byOutline.filter((own) => countIn(own) < own.length)
    hideUnder(open.reduce((rarest, own) => (countIn(own) / cellsOf(own) < countIn(rarest) / cellsOf(rarest) ? own : rarest)))
  }
}

const cellsOf = (heaps: Heap[]): number => heaps.reduce((sum, { width }) => sum + width, 0)

/** To clear a heap. Below zero for a find: what the town gives. */
export function clearingCost({ building, config }: World, heap: Heap): number {
  const { rubble, finds } = config.place
  if (isKeptFind(heap)) return -finds!.gift
  return heap.width * (rubble!.costPerCell + rubble!.costPerFloor * Math.max(0, building.toFloor(heap.level)))
}

/** Clears a heap, or gives up the find that stands there. For good: otherwise the player would look under all of them for nothing. */
export function demolishHeap(world: World, id: number): CommandError | undefined {
  const { building } = world
  const heap = building.heaps?.[id]
  if (!heap || !(isRubble(heap) || isKeptFind(heap))) return 'invalid-target'
  const cost = clearingCost(world, heap)
  if (isKeptFind(heap)) {
    building.giveFind(heap)
    earn(world, 'rewards', -cost)
    world.events.push({ type: 'findGiven', heap: id })
    return undefined
  }
  if (cost > world.money) return 'not-enough-money'
  building.clearHeap(heap)
  spend(world, 'construction', cost)
  world.events.push({ type: 'cleared', heap: id, ...(heap.find && { find: heap.find }) })
  return undefined
}

/** Rubble and finds only matter to those who pay. */
const isPaid = ({ type }: Pick<Room, 'type'>): boolean => roomSpec(type).income > 0

/** Where a heap bothers people, or a find pleases them. */
export function reachOf({ building, config: { place } }: World, heap: Heap): Area {
  const { effect } = isKeptFind(heap) ? place.finds! : place.rubble!
  return spanAround(building, areaOfHeap(heap), effect.cells)
}

/** The heaps and the finds that reach this area, by their ids. */
function heapsAround(world: World, area: Area): number[] {
  const { building } = world
  const ids: number[] = []
  for (let level = area.bottom; level <= area.top; level++) {
    for (const id of building.heapsOn(level)) if (overlaps(area, reachOf(world, building.heaps![id]))) ids.push(id)
  }
  return ids
}

/** Nothing for a room that none reaches, or that nobody pays for. */
export function touchedBy(world: World, room: Pick<Room, 'type' | 'x' | 'level'>): Touched | undefined {
  if (!isPaid(room)) return undefined
  const around = heapsAround(world, areaOfRoom(room)).map((id) => world.building.heaps![id])
  if (around.length === 0) return undefined
  return { heaps: around.filter(isRubble).length, finds: around.filter(isKeptFind).map(({ find }) => find!) }
}

/** For each heap, how many rooms that people pay for it reaches. */
export function countNeighbours(world: World): number[] {
  const { building } = world
  const counts = building.heaps!.map(() => 0)
  for (const room of building.rooms) if (!room.isDemolished && isPaid(room)) for (const id of heapsAround(world, areaOfRoom(room))) counts[id]++
  return counts
}

/** The rooms that people pay for, and that this heap or this find reaches. */
export function neighboursOf(world: World, heap: Heap): Room[] {
  const reach = reachOf(world, heap)
  return world.building.rooms.filter((room) => !room.isDemolished && isPaid(room) && overlaps(areaOfRoom(room), reach))
}

const NONE: TouchEffect = { mood: 0 }

function effectsOf({ place, isDemanding }: WorldConfig): { rubble: TouchEffect; find: TouchEffect } {
  const rubble = place.rubble?.effect ?? NONE
  return { rubble: isDemanding ? { ...rubble, ...rulesOf({ isDemanding }).rubble } : rubble, find: place.finds?.effect ?? NONE }
}

export function describeTouched(world: World, room: Pick<Room, 'type' | 'touched'>): TouchedView | undefined {
  const { touched } = room
  if (!touched) return undefined
  const { rubble, find } = effectsOf(world.config)
  const moreSales = touchedSalesPercent(world, room) - 100
  return { ...touched, rubbleMood: touched.heaps > 0 ? rubble.mood * touched.heaps : 0, findMood: touched.finds.length > 0 ? find.mood : 0, ...(moreSales !== 0 && { moreSales }) }
}

export function touchFactors(world: World, room: Room): { cause: MoodCause; points: number }[] {
  const view = describeTouched(world, room)
  return view ? [{ cause: 'rubble', points: view.rubbleMood }, { cause: 'find', points: view.findMood }] : []
}

/** Share of the usual demand of a public. */
export function touchPercent({ config }: World, { touched }: Pick<Room, 'touched'>, audience: Public): number {
  if (!touched) return 100
  const { rubble, find } = effectsOf(config)
  const percentOf = ({ demandPercent }: TouchEffect, count: number) => (count > 0 ? (demandPercent?.[audience] ?? 100) : 100)
  return (percentOf(rubble, touched.heaps) * percentOf(find, touched.finds.length)) / 100
}

/** Share of the usual sales of a room. The others have rents or nights, and it is 100 for them. */
export function touchedSalesPercent({ config }: World, { type, touched }: Pick<Room, 'type' | 'touched'>): number {
  if (!touched || roomSpec(type).use !== 'client') return 100
  const { rubble, find } = effectsOf(config)
  const percentOf = ({ salesPercent = 100 }: TouchEffect, count: number) => (count > 0 ? salesPercent : 100)
  return (percentOf(rubble, touched.heaps) * percentOf(find, touched.finds.length)) / 100
}

/** For each building, the part of its rubble that is cleared, from 0 to 100. */
export function clearedPercents(building: Building): number[] {
  return Array.from({ length: countOutlines(building) }, (_, outline) => {
    const { x, width } = wallsOf(building, outline)
    const own = building.heaps!.filter((heap) => heap.x >= x && heap.x < x + width)
    return own.length === 0 ? 100 : Math.round((100 * cellsOf(own.filter(({ isCleared }) => isCleared))) / cellsOf(own))
  })
}
