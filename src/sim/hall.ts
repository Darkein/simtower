import { NORMAL_WORK, RECEPTION } from '../data/staff.ts'
import type { Room } from './building.ts'
import { maybeReview, moodFrom, type MoodFactor } from './moods.ts'
import { OUTSIDE_ROOM, PersonState, Phase, Role, UNITS_PER_CELL, type People } from './people.ts'
import { countOutlines, doorAt } from './outlines.ts'
import { WALK_UNITS_PER_TICK } from './routing.ts'
import { postsOf, teamOf } from './shifts.ts'
import { isOnStrike } from './trades.ts'
import type { World } from './world.ts'

/** Where the desk stands in a hall, then the room of each person of the line. The last ones stand together. */
const DESK_UNITS = 32
const LINE_SPACING_UNITS = 2
const LINE_PLACES = 6
/** Thirds of a minute never add up exactly to a minute. */
const ROUNDING = 1e-6

/** Those with a desk. Upstairs, a hall only serves to change elevators. */
export const groundHalls = ({ building }: World): Room[] => building.activeRooms('hall').filter(({ level }) => level === building.groundLevel)

/** Minutes before somebody who comes now is at the desk. */
export const deskWait = ({ tick }: World, { deskFreeAt = 0 }: Room): number => Math.max(0, deskFreeAt - tick)

const receptionistsAt = (world: World, hall: Room): number => (isOnStrike(world, 'front') ? 0 : world.staffIn[hall.id])

/** People received in a minute. */
export function deskRate(world: World, hall: Room): number {
  const receptionists = receptionistsAt(world, hall)
  return receptionists === 0 ? RECEPTION.alonePerMinute : receptionists * RECEPTION.perMinute
}

/** What the chosen team can receive in a normal day. */
export function dailyReception(world: World, hall: Room): number {
  const posts = isOnStrike(world, 'front') ? 0 : postsOf(hall, teamOf(world.building, hall)!)
  return Math.round(NORMAL_WORK.receptionist * (posts || RECEPTION.alonePerMinute / RECEPTION.perMinute))
}

/** Visitors and hotel guests, until they have been received. */
export const isNewcomer = ({ role, phase }: People, person: number): boolean =>
  (role[person] === Role.Visitor || role[person] === Role.Guest) && phase[person] === Phase.Away

export const isInLine = (people: People, person: number): boolean => people.state[person] === PersonState.InRoom && isNewcomer(people, person)

export const lineX = ({ x }: Room, rank: number): number => x * UNITS_PER_CELL + DESK_UNITS - LINE_SPACING_UNITS * Math.min(rank, LINE_PLACES)

/** From the door to the desk, then across the street. Nothing where there is a single building. */
function walkBy({ building, people }: World, person: number, hall: Room): number {
  if (countOutlines(building) === 1) return 0
  const desk = lineX(hall, 0)
  const door = (doorAt(building, hall.x) ?? building.entranceX) * UNITS_PER_CELL
  const goal = building.rooms[people.home[person]].x * UNITS_PER_CELL
  return (Math.abs(desk - door) + Math.abs(goal - desk)) / WALK_UNITS_PER_TICK
}

/** Takes a place in the line that costs the least time and gives its hall, or OUTSIDE_ROOM for those who find it too long. The wait is known from the start. */
export function joinLine(world: World, person: number): number {
  const { people, tick, staffing } = world
  const costOf = (each: Room) => deskWait(world, each) + walkBy(world, person, each)
  const hall = groundHalls(world).reduce((best, other) => (costOf(other) < costOf(best) ? other : best))
  const wait = deskWait(world, hall)
  const [longest, yesterday] = hall.deskWaits ?? [0, 0]
  hall.deskWaits = [Math.max(longest, wait), yesterday]
  if (wait > RECEPTION.leaveAfterMinutes && tick >= staffing!.calmUntil) {
    giveUp(world, person, hall)
    return OUTSIDE_ROOM
  }
  hall.deskFreeAt = tick + wait + 1 / deskRate(world, hall)
  people.moodSum[person] += Math.round(wait)
  people.waitStart[person] = tick
  people.actAt(person, Math.ceil(hall.deskFreeAt - ROUNDING))
  return hall.id
}

function giveUp(world: World, person: number, hall: Room): void {
  hall.leftToday = (hall.leftToday ?? 0) + 1
  const factors: MoodFactor[] = [{ cause: 'reception', points: -RECEPTION.moodMax }]
  maybeReview(world, person, world.building.rooms[world.people.home[person]], moodFrom(factors), factors)
}

/** Leaves the desk for the tower. */
export function receive(world: World, person: number, hall: Room): void {
  world.people.x[person] = lineX(hall, 0)
  hall.clientsToday++
  if (receptionistsAt(world, hall) > 0) hall.crew!.jobs[0]++
}
