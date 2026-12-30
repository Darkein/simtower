import { ROOMS, roomSpec, type RoomType } from '../data/catalog.ts'
import { rulesOf } from '../data/demanding.ts'
import { COOLING_CELLS, COOLING_GROUPS, COOLNESS_LEVELS, HOT_HOURS, SUN_HOURS, coolingGroupOf, type CoolingGroup } from '../data/places.ts'
import { heightOf, type Room } from './building.ts'
import { timeOfDay } from './time.ts'
import type { World } from './world.ts'

export type ByGroup = Record<CoolingGroup, number>

/** The cold of the whole tower, and how it is shared. */
export interface Cooling {
  /** Coolings that give cold now. */
  atWork: ReadonlySet<number>
  /** Cells that they can keep at 100 %, out of those of each group. */
  supply: number
  cells: ByGroup
  /** From 0 to 100. */
  coolness: ByGroup
}

const cellsOf = (type: RoomType) => ROOMS[type].width * heightOf(type)
const byGroup = (read: (group: CoolingGroup) => number) => Object.fromEntries(COOLING_GROUPS.map((group) => [group, read(group)])) as ByGroup

/** Rounded down: 100 is only for those that lack nothing. */
const percentOf = (supply: number, cells: number) => (supply === 0 ? 0 : Math.min(100, Math.floor((100 * supply) / cells)))

/** The first group takes what it needs, the others share what is left. Without a first one, everybody shares. */
export function share(supply: number, cells: ByGroup, first: CoolingGroup | undefined): ByGroup {
  const isFirst = (group: CoolingGroup) => !first || group === first
  const sum = (groups: readonly CoolingGroup[]) => groups.reduce((total, group) => total + cells[group], 0)
  const needed = sum(COOLING_GROUPS.filter(isFirst))
  const served = percentOf(supply, needed)
  const left = percentOf(Math.max(0, supply - needed), sum(COOLING_GROUPS.filter((group) => !isFirst(group))))
  return byGroup((group) => (isFirst(group) ? served : left))
}

/** Served first today. Tenants judge at 22:00, guests in the morning, clients in between: with a choice that counts at once, the same cold would serve them all. */
const firstToday = ({ coolingFirst, coolingUntilSunrise }: World) => (coolingUntilSunrise ? coolingUntilSunrise.first : coolingFirst)

function measure(world: World): Cooling {
  const { building, breakdowns = [], requests } = world
  // A leak closes its room until it is repaired. Read from what is open and not from the clock: a loaded game finds the same.
  const stopped = new Set([...breakdowns.map(({ room }) => room), ...requests.filter(({ template }) => template === 'waterLeak').map(({ room }) => room)])
  const atWork = new Set<number>()
  const cells = byGroup(() => 0)
  for (const { id, type, isDemolished, isReachable } of building.rooms) {
    if (isDemolished) continue
    const group = coolingGroupOf(type)
    if (group) cells[group] += cellsOf(type)
    else if (type === 'cooling' && isReachable && !stopped.has(id)) atWork.add(id)
  }
  const supply = atWork.size * COOLING_CELLS
  return { atWork, supply, cells, coolness: share(supply, cells, firstToday(world)) }
}

/** Worked out once, until something changes: see forgetCooling(). */
export const coolingOf = (world: World): Cooling => (world.cooling ??= measure(world))

/** After a change of the building, of a breakdown or of a leak, and at the sunrise that brings another first group. */
export const forgetCooling = (world: World) => {
  world.cooling = undefined
}

/** What each group will have from the next sunrise on. Missing when no choice waits for it. */
export const coolnessFromSunrise = (world: World, { supply, cells }: Pick<Cooling, 'supply' | 'cells'> = coolingOf(world)): ByGroup | undefined =>
  world.coolingUntilSunrise && share(supply, cells, world.coolingFirst)

/** What a room of this type would change, once built. */
export function coolingWith(world: World, type: RoomType, isReachable: boolean): Pick<Cooling, 'supply' | 'cells' | 'coolness'> {
  const now = coolingOf(world)
  const group = coolingGroupOf(type)
  const supply = now.supply + (type === 'cooling' && isReachable ? COOLING_CELLS : 0)
  const cells = byGroup((each) => now.cells[each] + (each === group ? cellsOf(type) : 0))
  return { supply, cells, coolness: share(supply, cells, firstToday(world)) }
}

/** Counts from the next sunrise. Until then, the choice can still be taken back. */
export function setCoolingFirst(world: World, group: CoolingGroup | undefined): boolean {
  if (!world.config.place.heat || (group && !COOLING_GROUPS.includes(group))) return false
  const first = firstToday(world)
  world.coolingFirst = group
  world.coolingUntilSunrise = group === first ? undefined : { ...(first && { first }) }
  return true
}

/** At SUN_HOURS.rise: the choice of the day before counts. */
export function startSunnyDay(world: World): void {
  if (!world.coolingUntilSunrise) return
  world.coolingUntilSunrise = undefined
  forgetCooling(world)
}

/** Missing where the heat changes nothing: in the other places, and in the rooms that need no coolness. */
export function coolnessOf(world: World, { type }: Pick<Room, 'type'>): number | undefined {
  const group = world.config.place.heat && coolingGroupOf(type)
  return group && coolingOf(world).coolness[group]
}

/** Clients come and go with the sun. The others remember their whole day at any hour. */
function isFelt({ tick }: World, { type }: Room): boolean {
  const time = timeOfDay(tick)
  return roomSpec(type).use !== 'client' || (time >= SUN_HOURS.rise && time < SUN_HOURS.set)
}

/** Points of mood that the heat of this room takes now. */
export function heatPenalty(world: World, room: Room): number {
  const { config } = world
  const { heat } = config.place
  const coolness = coolnessOf(world, room)
  if (!heat || coolness === undefined || !isFelt(world, room)) return 0
  const mood = config.isDemanding ? rulesOf(config).heatMood : heat.mood
  return Math.round((mood * (100 - coolness)) / 100)
}

/** A cool room, when it is hot elsewhere. */
export const isPleasantlyCool = (world: World, room: Room): boolean => (coolnessOf(world, room) ?? 0) >= COOLNESS_LEVELS.cool && isFelt(world, room)

/** Somebody from outside gives up at the door, in the heat of the afternoon. The place that they had booked is free again. */
export function isKeptAway(world: World, room: Room, hasBooked = true): boolean {
  const { heat } = world.config.place
  const time = timeOfDay(world.tick)
  const heatPercent = 100 - (coolnessOf(world, room) ?? 100)
  if (!heat || heatPercent === 0 || roomSpec(room.type).use !== 'client' || time < HOT_HOURS.from || time >= HOT_HOURS.to) return false
  if (!world.rng.chance((heat.lostClientsPercent * heatPercent) / 100)) return false
  if (hasBooked) room.bookedToday--
  room.lostToHeatToday = (room.lostToHeatToday ?? 0) + 1
  return true
}
