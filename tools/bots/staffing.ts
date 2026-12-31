import { DIRTY_FROM, TECHNICAL_ROOM_CARS } from '../../src/data/balance.ts'
import { roomSpec } from '../../src/data/catalog.ts'
import { NORMAL_WORK, STRIKE, TEAMS, TRADES, WEAR } from '../../src/data/staff.ts'
import type { Room } from '../../src/sim/building.ts'
import { groundHalls } from '../../src/sim/hall.ts'
import { assignBreakRooms, forecastMorale } from '../../src/sim/morale.ts'
import { postsOf, teamOf } from '../../src/sim/shifts.ts'
import type { Simulation } from '../../src/sim/simulation.ts'
import { employees } from '../../src/sim/tasks.ts'
import { TICKS_PER_DAY } from '../../src/sim/time.ts'
import type { World } from '../../src/sim/world.ts'

/** Room kept for the visitors of the next days. */
const VISITORS_MARGIN = 1.15
/** From so many people without a break room, a careful player builds one. */
const PEOPLE_PER_BREAK_ROOM = 12
/** The usual pay comes back once the morale can do without the high one. */
const PAY_MARGIN = 5

/** The rooms whose staff goes out to work, and what one person does there in a normal day. */
const WORKSHOPS = { janitor: NORMAL_WORK.cleaner, technical: NORMAL_WORK.technician }
type Workshop = keyof typeof WORKSHOPS

const postsIn = ({ building }: World, room: Room): number => postsOf(room, teamOf(building, room)!)

/** Receptionists needed for the people who came today. To read in the evening. */
function receptionistsFor(halls: Room[]): number {
  const visitors = halls.reduce((sum, { clientsToday, leftToday = 0 }) => sum + clientsToday + leftToday, 0)
  return Math.ceil((visitors * VISITORS_MARGIN) / NORMAL_WORK.receptionist)
}

/** A second one is enough for the largest tower. */
const GROUND_HALLS = 2

/** The only hall is at its largest team, and the visitors still wait. */
export function lacksGroundHall(world: World): boolean {
  const halls = groundHalls(world)
  return halls.length < GROUND_HALLS && receptionistsFor(halls) > TEAMS.hall!.max!
}

const workOf = ({ crew }: Room): number => crew?.load ?? 0

/** One more person where the work of yesterday was too much. */
export function relieveTeams(simulation: Simulation): void {
  const { world } = simulation
  for (const type of Object.keys(WORKSHOPS) as Workshop[]) {
    for (const room of world.building.activeRooms(type)) {
      const posts = postsIn(world, room)
      if (posts < TEAMS[type]!.max! && workOf(room) > WORKSHOPS[type] * posts) simulation.apply({ type: 'setTeam', room: room.id, size: posts + 1 })
    }
  }
}

/** Enough receptionists for the visitors. `isLate`: only where some of them have left, tired of waiting. */
export function sizeHalls(simulation: Simulation, isLate = false): void {
  const { world } = simulation
  const halls = groundHalls(world)
  for (const hall of halls) {
    if (isLate && !hall.leftToday) continue
    // Among several buildings, visitors take the hall on their way: each one needs a team of its own size.
    const needed = world.building.outlines ? receptionistsFor([hall]) : Math.ceil(receptionistsFor(halls) / halls.length)
    const size = Math.min(TEAMS.hall!.max!, needed)
    if (size > postsIn(world, hall)) simulation.apply({ type: 'setTeam', room: hall.id, size })
  }
}

/** The high pay is the last remedy: only while the rest is not enough. */
export function setPays(simulation: Simulation): void {
  const { world } = simulation
  for (const trade of TRADES) {
    const { morale, factors } = forecastMorale(world, trade)
    const pay = factors.find(({ cause }) => cause === 'pay')?.points ?? 0
    if (morale < STRIKE.peace) simulation.apply({ type: 'setPay', trade, pay: 'high' })
    else if (morale - pay >= STRIKE.peace + PAY_MARGIN) simulation.apply({ type: 'setPay', trade, pay: 'normal' })
  }
}

export function payTheLeast(simulation: Simulation): void {
  for (const trade of TRADES) simulation.apply({ type: 'setPay', trade, pay: 'low' })
}

/** Their teams have reached their largest size, and still have too much work. */
export function areOverworked({ building }: World, type: Workshop): boolean {
  const rooms = building.activeRooms(type)
  return rooms.reduce((sum, room) => sum + workOf(room), 0) > rooms.length * TEAMS[type]!.max! * WORKSHOPS[type]
}

/** For those who only see what has been wrong for a day. The last workshop built must have had its first day. */
export function needsWorkshop({ building, breakdowns = [], tick }: World, type: Workshop): boolean {
  if (building.activeRooms(type).some(({ crew }) => crew?.load === undefined)) return false
  if (type === 'technical') return breakdowns.some(({ since = tick }) => tick - since >= TICKS_PER_DAY)
  const isLongDirty = ({ dirt, isDemolished }: Room) => dirt > DIRTY_FROM && !isDemolished
  return building.rooms.some(isLongDirty)
}

export function lacksTechnicalRoom({ building }: World): boolean {
  const count = building.activeRooms('technical').length
  const cars = building.publicShafts.reduce((sum, { carCount }) => sum + carCount, 0)
  const rooms = building.rooms.filter(({ type, isDemolished }) => !isDemolished && ['rental', 'hotel', 'client'].includes(roomSpec(type).use)).length
  return cars > count * TECHNICAL_ROOM_CARS || rooms > count * WEAR.roomsPerTechnicalRoom
}

/** Where most of those without a break room work, once they are enough to fill one. */
export function floorWithoutBreakRoom(world: World): number | undefined {
  const { building, people } = world
  const breakRooms = assignBreakRooms(world)
  const levels = employees(world).map((person) => building.rooms[people.home[person]]).filter(({ id }) => !breakRooms.has(id)).map(({ level }) => level)
  if (levels.length < PEOPLE_PER_BREAK_ROOM) return undefined
  return building.toFloor(levels.toSorted((a, b) => a - b)[Math.floor(levels.length / 2)])
}
