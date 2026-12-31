import { BREAKDOWN_HOURS } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { FIGURE_BONUS } from '../data/figures.ts'
import { WEAR } from '../data/staff.ts'
import { isOnLevel, type Room } from './building.ts'
import { pickOne } from './goals.ts'
import { breakdownOf } from './moods.ts'
import { isCalm, isInBuildingOf, openTrouble } from './requests.ts'
import type { Shaft } from './shaft.ts'
import { TICKS_PER_DAY, timeOfDay } from './time.ts'
import type { Traffic } from './traffic.ts'
import { BREAKDOWN_KINDS, type Breakdown, type World } from './world.ts'

/** What a small breakdown becomes when it is left alone. */
const WORSE: Record<Breakdown['kind'], 'waterLeak' | 'powerCut'> = { tap: 'waterLeak', heating: 'waterLeak', bulb: 'powerCut', socket: 'powerCut' }

const WATER = BREAKDOWN_KINDS.filter((kind) => WORSE[kind] === 'waterLeak')

const wearsOut = ({ type, isDemolished }: Room): boolean => !isDemolished && (roomSpec(type).isMachine || ['rental', 'hotel', 'client'].includes(roomSpec(type).use))

/** For an older game, from 0 to 49 and different for each neighbour: the whole tower must not break down in the same week. */
export function startWear({ building }: World): void {
  const wearOf = (id: number) => (id * 37) % WEAR.maintainFrom
  for (const room of building.rooms) if (wearsOut(room)) room.wear = wearOf(room.id)
  for (const shaft of building.shafts) if (!shaft.isDemolished) shaft.wear = wearOf(shaft.id)
}

/** At midnight, from the figures of the day that ends. */
export function addWear(world: World): void {
  if (isCalm(world)) return
  const { rooms, shafts } = world.building
  const wearOut = (worn: Room | Shaft, points: number) => (worn.wear = Math.min(WEAR.max, (worn.wear ?? 0) + points))
  for (const room of rooms) {
    if (!wearsOut(room)) continue
    const { use, capacity, isWet, isMachine } = roomSpec(room.type)
    const isUsed = isMachine ? room.isReachable : room.occupants > 0
    wearOut(room, ((WEAR.roomPerDay * (isWet ? WEAR.wetPercent : 100)) / 100) * (use === 'client' ? room.clientsToday / capacity : Number(isUsed)))
  }
  for (const shaft of shafts) if (!shaft.isDemolished) wearOut(shaft, shaft.boardingsToday / (shaft.carCount * WEAR.boardingsPerPoint))
}

/** Called with the requests: forgets what is repaired, makes worse what is left alone, and breaks what is too worn. */
export function runWear(world: World, traffic: Traffic): void {
  const { building, tick } = world
  world.breakdowns = world.breakdowns?.filter(({ room, until = Infinity }) => until > tick && !building.rooms[room].isDemolished)
  if (isCalm(world)) return
  worsenBreakdowns(world, traffic)
  startBreakdowns(world, traffic)
}

/** Once a day for each, from the second one. */
function worsenBreakdowns(world: World, traffic: Traffic): void {
  const { building, rng, tick } = world
  for (const breakdown of [...(world.breakdowns ?? [])]) {
    const { since = tick, until, contractorAt, kind } = breakdown
    const isDue = tick > since && (tick - since) % TICKS_PER_DAY === 0 && until === undefined && contractorAt === undefined
    const worn = building.rooms[breakdown.room]
    const { id: room, level } = worn
    const isFloorTroubled = world.requests.some((request) => request.kind === 'incident' && isOnLevel(worn, request.level) && isInBuildingOf(world, request, worn))
    if (!isDue || isFloorTroubled || !rng.chance(WEAR.worsenPercent)) continue
    world.breakdowns = world.breakdowns!.filter((other) => other !== breakdown)
    // The ground floor and the basements never lose their power.
    openTrouble(world, traffic, level > building.groundLevel ? WORSE[kind] : 'waterLeak', { room, level })
  }
}

/** Each room and each elevator has its hour, so that they do not all break at the same time. */
function startBreakdowns(world: World, traffic: Traffic): void {
  const { building, bonuses, rng, tick } = world
  const { from, to } = BREAKDOWN_HOURS
  const hour = timeOfDay(tick) / 60
  if (!Number.isInteger(hour) || hour < from || hour >= to) return
  const luck = bonuses.includes('nour') ? FIGURE_BONUS.breakdownPercent : 100
  const breaksDown = ({ id, wear = 0 }: Room | Shaft) =>
    from + (id % (to - from)) === hour && wear > WEAR.breakFrom && rng.chance(((wear - WEAR.breakFrom) * luck) / 100)
  for (const room of building.rooms) {
    const canBreak = !room.isDemolished && room.isReachable && room.closedUntil <= tick && !breakdownOf(world, room.id)
    if (!canBreak || !breaksDown(room)) continue
    world.breakdowns = [...(world.breakdowns ?? []), { room: room.id, kind: pickOne(world, roomSpec(room.type).isWet ? WATER : BREAKDOWN_KINDS)!, since: tick }]
  }
  for (const shaft of building.shafts) {
    if (shaft.brokenCars === 0 && shaft.activeCars >= 2 && breaksDown(shaft)) openTrouble(world, traffic, 'brokenCar', { shaft: shaft.id })
  }
}
