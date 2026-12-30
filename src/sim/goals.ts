import { DIRTY_FROM, STAR_RULES } from '../data/balance.ts'
import { roomSpec, type RoomType } from '../data/catalog.ts'
import { coolingGroupOf, type CoolingGroup } from '../data/places.ts'
import { roomsMeeting, type Goal } from '../data/requests.ts'
import type { Room } from './building.ts'
import { coolingOf } from './cooling.ts'
import { highestFloor } from './foundations.ts'
import { highestFloorFor } from './outlines.ts'
import { isUnlocked, reachableRooms, tenantsOf } from './progress.ts'
import type { Request } from './requestTypes.ts'
import { dayOf } from './time.ts'
import type { World } from './world.ts'

export type Details = Partial<Pick<Request, 'public' | 'room' | 'shaft' | 'level' | 'amount'>>

const MIN_BOARDINGS = 40
const MIN_WAIT_MINUTES = 3

/** Average minutes waited over the previous day, all shafts together. */
export function averageWaitYesterday(world: World): { minutes: number; boardings: number } {
  let minutes = 0
  let boardings = 0
  for (const { slotWait, slotBoardings } of world.building.publicShafts) {
    for (let index = slotWait.length / 2; index < slotWait.length; index++) {
      minutes += slotWait[index]
      boardings += slotBoardings[index]
    }
  }
  return { minutes: boardings === 0 ? 0 : minutes / boardings, boardings }
}

export const pickOne = <Item>(world: World, items: readonly Item[]): Item | undefined =>
  items.length === 0 ? undefined : items[world.rng.next() % items.length]

const isInhabited = ({ type, occupants }: Room) => occupants > 0 || roomSpec(type).use !== 'rental'
/** Somebody would enjoy the coolness of this group. */
const isGroupUsed = ({ building }: World, group: CoolingGroup) =>
  building.rooms.some((room) => coolingGroupOf(room.type) === group && !room.isDemolished && room.isReachable && isInhabited(room))
const inhabited = (world: World, type: RoomType) => reachableRooms(world, type).filter(isInhabited)
const hasNear = (world: World, type: RoomType, level: number, floors: number) =>
  roomsMeeting(type).some((other) => reachableRooms(world, other).some((room) => Math.abs(room.level - level) <= floors))
const countMeeting = (world: World, type: RoomType) => roomsMeeting(type).reduce((sum, other) => sum + reachableRooms(world, other).length, 0)
const countTotal = (world: World, types: readonly RoomType[]) => types.reduce((sum, type) => sum + reachableRooms(world, type).length, 0)
const locationOf = (room: Room): Details => ({ room: room.id, level: room.level })
const hasDirtyRoom = (world: World) => world.building.rooms.some((room) => !room.isDemolished && room.isReachable && room.dirt >= DIRTY_FROM)

function bestRating(world: World, type: RoomType): number | undefined {
  const ratings = reachableRooms(world, type).filter((room) => world.establishmentOf(room).reviewCount > 0).map((room) => world.ratingOf(room))
  return ratings.length === 0 ? undefined : Math.max(...ratings)
}

/**
 * Rooms and thresholds of a new request, or undefined when it makes no sense now.
 * A story may ask for something already done: it then moves on by itself.
 */
export function createGoal(world: World, goal: Goal, mayBeDone: boolean): Details | undefined {
  const { building } = world
  switch (goal.kind) {
    case 'near': {
      if (!isUnlocked(world, goal.wanted)) return undefined
      const homes = inhabited(world, goal.homes)
      for (const amount of goal.floors) {
        const home = pickOne(world, homes.filter(({ level }) => !hasNear(world, goal.wanted, level, amount)))
        if (home) return { ...locationOf(home), amount }
      }
      const home = mayBeDone ? pickOne(world, homes) : undefined
      return home && { ...locationOf(home), amount: goal.floors.at(-1)! }
    }
    case 'floor': {
      if (!isUnlocked(world, goal.room)) return undefined
      const highest = highestFloorFor(building, goal.room)
      if (!goal.isHigher) return goal.floor > highest ? undefined : { amount: goal.floor }
      const rooms = reachableRooms(world, goal.room)
      const amount = Math.max(goal.floor, ...rooms.map(({ level }) => building.toFloor(level) + 2))
      return rooms.length === 0 || amount > Math.min(highest, highestFloor(world)) ? undefined : { amount }
    }
    case 'more':
      return isUnlocked(world, goal.room) ? { amount: countMeeting(world, goal.room) + goal.count } : undefined
    case 'total':
      return goal.rooms.some((type) => isUnlocked(world, type)) && (mayBeDone || countTotal(world, goal.rooms) < goal.count) ? { amount: goal.count } : undefined
    case 'price': {
      const room = pickOne(world, goal.rooms.flatMap((type) => inhabited(world, type)).filter(({ price }) => price !== 'low'))
      return room && locationOf(room)
    }
    case 'wait': {
      const { minutes, boardings } = averageWaitYesterday(world)
      if (boardings < MIN_BOARDINGS) return undefined
      if (goal.minutes) return { amount: goal.minutes }
      if (minutes < MIN_WAIT_MINUTES && !mayBeDone) return undefined
      return { amount: Math.max(mayBeDone ? MIN_WAIT_MINUTES : 2, Math.floor((minutes * goal.percent!) / 100)) }
    }
    case 'rating': {
      const best = bestRating(world, goal.room)
      const isPointless = best === undefined || (!mayBeDone && best * 10 >= goal.tenths)
      return isPointless ? undefined : { amount: goal.tenths }
    }
    case 'people':
      return goal.count * 2 <= STAR_RULES[Math.min(5, world.star + 1)].population ? { amount: goal.count } : undefined
    case 'clean':
      return mayBeDone || hasDirtyRoom(world) ? {} : undefined
    case 'cool': {
      const { supply, cells, coolness } = coolingOf(world)
      // Never without enough cold for them: the player only has to serve them first.
      return isGroupUsed(world, goal.group) && coolness[goal.group] < 100 && supply >= cells[goal.group] ? {} : undefined
    }
  }
}

export function isGoalDone(world: World, goal: Goal, { createdAt, level, room, amount }: Request): boolean {
  const { building, tick } = world
  switch (goal.kind) {
    case 'near':
      return hasNear(world, goal.wanted, level, amount)
    case 'floor':
      return inhabited(world, goal.room).some((other) => building.toFloor(other.level) >= amount)
    case 'more':
      return countMeeting(world, goal.room) >= amount
    case 'total':
      return countTotal(world, goal.rooms) >= amount
    case 'price':
      return building.rooms[room].price === 'low' && dayOf(tick) > dayOf(createdAt)
    case 'wait': {
      const { minutes, boardings } = averageWaitYesterday(world)
      return dayOf(tick) > dayOf(createdAt) + 1 && boardings > 0 && minutes <= amount
    }
    case 'rating':
      return (bestRating(world, goal.room) ?? 0) * 10 >= amount
    case 'people':
      return tenantsOf(world, goal.public) >= amount
    case 'clean':
      return !hasDirtyRoom(world)
    case 'cool':
      return isGroupUsed(world, goal.group) && coolingOf(world).coolness[goal.group] === 100 && dayOf(tick) > dayOf(createdAt)
  }
}
