import { CLEANING_MINUTES, DIRTY_FROM, HOME_CLEANING_HOURS, HOTEL_CLEANING_FROM, ROOMS_PER_CART } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { FIGURE_BONUS } from '../data/figures.ts'
import { isOnLevel, type Room } from './building.ts'
import { Role, UNITS_PER_CELL } from './people.ts'
import { tasksOf } from './tasks.ts'
import { at, timeOfDay } from './time.ts'
import type { Traffic } from './traffic.ts'
import type { World } from './world.ts'

/** A dirtier room is worth a longer trip: so many points of dirt for each minute. */
const DIRT_PER_MINUTE = 4
/** A shop is quiet when at most one seat out of so many is taken. */
const QUIET_SHARE = 4

const isBetween = (time: number, { from, to }: { from: number; to: number }) => time >= at(from) && time < at(to)

/** Without power, a floor is closed and empty: a good time to clean it. A kitchen closed by an inspection waits for just that. */
const mayEnterClosed = ({ requests }: World, room: Room) =>
  requests.some((request) => (request.template === 'powerCut' && isOnLevel(room, request.level)) || (request.template === 'inspection' && request.room === room.id))

const isOffLimits = (world: World, room: Room) => room.isDemolished || (room.closedUntil > world.tick && !mayEnterClosed(world, room))

/** How many usual rooms its cleaning is worth. */
export const cleaningsOf = ({ type }: Room): number => roomSpec(type).cleanings ?? 1

/** Cleanings that wait for somebody. */
export const countDirty = (world: World): number =>
  world.building.rooms
    .filter((room) => room.isReachable && room.dirt >= DIRTY_FROM && !isOffLimits(world, room))
    .reduce((sum, room) => sum + cleaningsOf(room), 0)

/** Dirty, and nobody there to disturb. */
export function isCleanable(world: World, room: Room): boolean {
  if (room.dirt === 0 || isOffLimits(world, room)) return false
  const time = timeOfDay(world.tick)
  const { use, seats = 0 } = roomSpec(room.type)
  if (use === 'hotel') return room.occupants === 0 && time >= at(HOTEL_CLEANING_FROM)
  if (use === 'client') return room.present * QUIET_SHARE <= seats
  const isHome = room.audience !== 'executive'
  return room.present === 0 || (isHome && isBetween(time, HOME_CLEANING_HOURS))
}

/** Odette knows how to sweep faster. */
export const cleaningMinutes = ({ bonuses }: World, room: Room): number =>
  Math.round((CLEANING_MINUTES * cleaningsOf(room) * 100) / (bonuses.includes('odette') ? 100 + FIGURE_BONUS.cleaningPercent : 100))

/** The best room for a cleaner to go to now. Nobody cleans without being paid. */
export function findRoomToClean(world: World, { router }: Traffic, person: number): number | undefined {
  const { people, building, staffing } = world
  if (staffing!.areWagesUnpaid) return undefined
  const taken = tasksOf(world, Role.Cleaner)
  const rooms = building.rooms.filter((room) => !taken.has(room.id) && isCleanable(world, room))
  const roomsAt = countByLevel(rooms)
  const agentsAt = countByLevel([...taken.keys()].map((id) => building.rooms[id]))
  const roomsInCart = ROOMS_PER_CART - people.moodDays[person]
  /** By level. The trip to its first room stands for the others: working out every route would be too slow. */
  const travelTo: number[] = []
  let best: number | undefined
  let bestScore = Infinity
  for (const { id, level, x, dirt } of rooms) {
    const isHere = level === people.level[person]
    const travel = (!isHere && travelTo[level]) || router.travelTicks(people, person, level, x * UNITS_PER_CELL)
    travelTo[level] = travel
    // One trip serves for all the rooms that are left to this agent on that floor.
    const roomsForTrip = isHere ? 1 : Math.min(roomsInCart, roomsAt[level] / ((agentsAt[level] ?? 0) + 1))
    const score = travel / roomsForTrip - dirt / DIRT_PER_MINUTE
    if (score >= bestScore) continue
    best = id
    bestScore = score
  }
  return best
}

function countByLevel(rooms: Room[]): number[] {
  const counts: number[] = []
  for (const { level } of rooms) counts[level] = (counts[level] ?? 0) + 1
  return counts
}
