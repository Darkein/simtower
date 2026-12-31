import { MOOD } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { BREAK_ROOM, MORALE, NORMAL_WORK, PAY_LEVELS, type Job, type Trade } from '../data/staff.ts'
import type { MoraleFactor } from '../worker/protocol.ts'
import type { Room } from './building.ts'
import { Role } from './people.ts'
import { postsOf, teamOf } from './shifts.ts'
import { employees, isEmployed } from './tasks.ts'
import { membersOf, nextPayOf, tradeOf } from './trades.ts'
import type { World } from './world.ts'

/** The break room of each team, by id of the room where it works: the closest one with places for all of them. */
export function assignBreakRooms(world: World): Map<number, Room> {
  const { building } = world
  const places = building.activeRooms('breakRoom').filter(({ isReachable }) => isReachable).map((room) => ({ room, left: BREAK_ROOM.people }))
  const assigned = new Map<number, Room>()
  if (places.length === 0) return assigned
  for (const room of building.rooms) {
    const team = teamOf(building, room)
    if (!team || room.isDemolished) continue
    const posts = postsOf(room, team)
    let closest: (typeof places)[number] | undefined
    let fewestFloors = BREAK_ROOM.floors + 1
    for (const place of places) {
      const floors = Math.abs(place.room.level - room.level)
      if (place.left < posts || floors >= fewestFloors) continue
      closest = place
      fewestFloors = floors
    }
    if (!closest) continue
    closest.left -= posts
    assigned.set(room.id, closest.room)
  }
  return assigned
}

/** The rooms that share the work of this one. Itself even when nobody can go there: its team still complains. */
const roomsSharingWork = ({ building }: World, room: Room): Room[] =>
  roomSpec(room.type).use === 'client'
    ? [room]
    : building.activeRooms(room.type).filter((other) => other === room || (other.isReachable && teamOf(building, other)))

/** Work of yesterday, in percent of what so many people do in a normal day. */
function loadPercent(rooms: Room[], job: Job, usual: number, workers: number): number {
  const [{ type, clientsYesterday }] = rooms
  const { use, capacity } = roomSpec(type)
  if (workers === 0) return 0
  if (use === 'client') return (100 * clientsYesterday * usual) / (capacity * workers)
  const normal = (NORMAL_WORK as Partial<Record<Job, number>>)[job]
  return normal ? (100 * rooms.reduce((sum, { crew }) => sum + (crew?.load ?? 0), 0)) / (normal * workers) : 0
}

/**
 * What weighs on the morale of somebody. `isExpected`: with the pay chosen for the next morning, every post filled and
 * the work shared between all the rooms, so that a decision of the player shows at once.
 */
function moraleFactors(world: World, person: number, breakRooms: ReadonlyMap<number, Room>, isExpected: boolean): MoraleFactor[] {
  const { people, building, staffing } = world
  const room = building.rooms[people.home[person]]
  const team = teamOf(building, room)!
  const trade = tradeOf(world, person)
  const rooms = isExpected ? roomsSharingWork(world, room) : [room]
  const workers = isExpected ? rooms.reduce((sum, other) => sum + postsOf(other, team), 0) : employees(world).filter((other) => people.home[other] === room.id).length
  const overload = Math.max(0, Math.min(MORALE.overload, loadPercent(rooms, team.job, team.usual, workers)) - 100)
  return [
    { cause: 'pay', points: PAY_LEVELS[isExpected ? nextPayOf(world, trade) : staffing!.trades[trade].pay].morale },
    { cause: 'load', points: -Math.round((MORALE.loadMax * overload) / (MORALE.overload - 100)) },
    { cause: 'waits', points: -Math.min(MORALE.waitsMax, people.moodSum[person]) },
    { cause: 'breakRoom', points: breakRooms.has(room.id) ? MORALE.breakRoom : 0 },
    { cause: 'unpaid', points: staffing!.areWagesUnpaid ? MORALE.unpaid : 0 },
  ]
}

const moraleFrom = (factors: MoraleFactor[]): number =>
  Math.max(0, Math.min(100, factors.reduce<number>((sum, { points }) => sum + points, MORALE.start)))

/** At the end of a service, the morale goes a third of the way. Rounded up: it would otherwise stop just before its goal. */
export function reviewMorale(world: World, person: number): void {
  const { people } = world
  people.moodSum[person] = people.waitPenalty[person]
  people.waitPenalty[person] = 0
  const gap = moraleFrom(moraleFactors(world, person, assignBreakRooms(world), false)) - people.mood[person]
  people.mood[person] += Math.sign(gap) * Math.ceil((Math.abs(gap) * MORALE.stepPercent) / 100)
}

/** Whose morale is the one of the trade. At the front desk, the guards would hide that the receptionists have too much work. */
function spokesmenOf(world: World, trade: Trade): number[] {
  const members = membersOf(world, trade)
  const receptionists = members.filter((person) => world.people.role[person] === Role.Receptionist)
  return receptionists.length > 0 ? receptionists : members
}

/** Of a trade, or of everybody. Missing without anybody. */
export function averageMorale(world: World, trade?: Trade): number | undefined {
  const members = trade ? spokesmenOf(world, trade) : employees(world)
  return members.length === 0 ? undefined : Math.round(members.reduce((sum, person) => sum + world.people.mood[person], 0) / members.length)
}

/** Of the team of one room. Missing without anybody. Read at each departure of a client: hence no list of everybody. */
export function teamMorale({ people, staff }: World, room: Room): number | undefined {
  let [sum, count] = [0, 0]
  for (const person of staff) {
    if (people.home[person] !== room.id || !isEmployed(people, person)) continue
    sum += people.mood[person]
    count++
  }
  return count === 0 ? undefined : Math.round(sum / count)
}

/** What a team in good or bad spirits does to the mood of its clients. */
export function servicePoints(world: World, room: Room): number {
  if (roomSpec(room.type).use !== 'client') return 0
  const { max, moralePerPoint } = MOOD.service
  const points = Math.round(((teamMorale(world, room) ?? MORALE.start) - MORALE.start) / moralePerPoint)
  return Math.max(-max, Math.min(max, points))
}

export interface Forecast {
  morale: number
  /** The heaviest first, without the zeros. */
  factors: MoraleFactor[]
}

/** Where the morale of a trade goes, on average. The screen and the rules read the same figures. */
export function forecastMorale(world: World, trade: Trade, breakRooms: ReadonlyMap<number, Room> = assignBreakRooms(world)): Forecast {
  const lists = spokesmenOf(world, trade).map((person) => moraleFactors(world, person, breakRooms, true))
  if (lists.length === 0) return { morale: MORALE.start, factors: [] }
  const average = (valueOf: (factors: MoraleFactor[]) => number) => Math.round(lists.reduce((sum, factors) => sum + valueOf(factors), 0) / lists.length)
  const factors = lists[0].map(({ cause }, index) => ({ cause, points: average((list) => list[index].points) }))
  return {
    morale: average(moraleFrom),
    factors: factors.filter(({ points }) => points !== 0).sort((a, b) => Math.abs(b.points) - Math.abs(a.points)),
  }
}
