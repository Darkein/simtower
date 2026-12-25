import { CLEANING_HOURS, CLEANING_MINUTES_PER_DAY, HOME_CLEANING_HOURS, HOTEL_CLEANING_FROM, ROOMS_PER_CART } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { FIGURE_BONUS } from '../data/figures.ts'
import type { Room } from './building.ts'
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

/** Without power, a floor is closed and empty: a good time to clean it. The other incidents leave no place for that. */
const isDark = ({ requests }: World, room: Room) => requests.some(({ template, level }) => template === 'powerCut' && level === room.level)

/** Dirty, and nobody there to disturb. */
export function isCleanable(world: World, room: Room): boolean {
  if (room.dirt === 0 || room.isDemolished || (room.closedUntil > world.tick && !isDark(world, room))) return false
  const time = timeOfDay(world.tick)
  const { use, seats = 0 } = roomSpec(room.type)
  if (use === 'hotel') return room.occupants === 0 && time >= at(HOTEL_CLEANING_FROM)
  if (use === 'client') return room.present * QUIET_SHARE <= seats
  const isHome = room.audience !== 'executive'
  return room.present === 0 || (isHome && isBetween(time, HOME_CLEANING_HOURS))
}

/** The best room for a cleaner to go to now, unless the day of the team is over. */
export function findRoomToClean(world: World, { router }: Traffic, person: number): number | undefined {
  const { people, building, tick } = world
  const { workMinutes, travelMinutes } = building.rooms[people.home[person]].crew!
  const bonus = world.bonuses.includes('odette') ? FIGURE_BONUS.cleaningPercent : 0
  const isDayOver = (workMinutes[0] + travelMinutes[0]) * 100 >= CLEANING_MINUTES_PER_DAY * (100 + bonus)
  if (world.isCleaningUnpaid || isDayOver || !isBetween(timeOfDay(tick), CLEANING_HOURS)) return undefined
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
