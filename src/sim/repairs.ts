import { BREAKDOWN_DAYS, BREAKDOWN_HOURS, BREAKDOWN_STAR, REPAIR_MINUTES, ROOMS_PER_BREAKDOWN } from '../data/balance.ts'
import type { Room } from './building.ts'
import { pickOne } from './goals.ts'
import { breakdownOf } from './moods.ts'
import { Role, UNITS_PER_CELL, shaftDestination } from './people.ts'
import { isRoomUsed } from './progress.ts'
import { REQUEST_CHECK_MINUTES, shortenIncident } from './requests.ts'
import type { Request, RequestTemplate } from './requestTypes.ts'
import { tasksOf } from './tasks.ts'
import { TICKS_PER_DAY, at, timeOfDay } from './time.ts'
import type { Traffic } from './traffic.ts'
import { BREAKDOWN_KINDS, type World } from './world.ts'

const REPAIRED_INCIDENTS: RequestTemplate[] = ['waterLeak', 'powerCut', 'brokenCar']

/** planned: a technician will come as soon as one is free. */
export type RepairState = 'nobody' | 'planned' | 'coming' | 'repairing'

/** Called with the requests: ends the breakdowns that are repaired or too old, and every hour maybe starts a new one. */
export function runBreakdowns(world: World): void {
  const { building, rng, tick, star } = world
  world.breakdowns = world.breakdowns?.filter(({ room, until }) => until > tick && !building.rooms[room].isDemolished)
  const time = timeOfDay(tick)
  const { from, to } = BREAKDOWN_HOURS
  if (star < BREAKDOWN_STAR || time % 60 !== 0 || time < at(from) || time >= at(to)) return
  const rooms = building.rooms.filter((room) => isRoomUsed(room) && !breakdownOf(world, room.id))
  if (rng.next() % (ROOMS_PER_BREAKDOWN * (to - from)) >= rooms.length) return
  const breakdown = { room: pickOne(world, rooms)!.id, kind: pickOne(world, BREAKDOWN_KINDS)!, until: tick + BREAKDOWN_DAYS * TICKS_PER_DAY }
  world.breakdowns = [...(world.breakdowns ?? []), breakdown]
}

/** Where a technician must go for an incident, or nothing when it is not for him, or already paid for. */
export function repairPlace({ template, room, shaft, isAccepted }: Request): number | undefined {
  if (isAccepted || !REPAIRED_INCIDENTS.includes(template)) return undefined
  return template === 'brokenCar' ? shaftDestination(shaft) : room
}

/** The incidents first, then the small breakdowns by day; the closest of each. */
export function findRepair(world: World, { router }: Traffic, person: number): number | undefined {
  const { people, building, requests, tick } = world
  const closest = (places: { place: number; level: number; x: number }[]) => {
    if (places.length === 0) return undefined
    const taken = tasksOf(world, Role.Technician)
    let best: number | undefined
    let bestTravel = Infinity
    for (const { place, level, x } of places) {
      const travel = taken.has(place) ? Infinity : router.travelTicks(people, person, level, x * UNITS_PER_CELL)
      if (travel >= bestTravel) continue
      best = place
      bestTravel = travel
    }
    return best
  }
  const inRoom = ({ id, level, x }: Room) => ({ place: id, level, x })
  const incidents = requests.flatMap((request) => {
    const place = repairPlace(request)
    if (place === undefined || request.expiresAt <= tick) return []
    const shaft = building.shafts[request.shaft]
    return [shaft ? { place, level: shaft.repairLevel, x: shaft.x } : inRoom(building.rooms[place])]
  })
  const time = timeOfDay(tick)
  const isDay = time >= at(BREAKDOWN_HOURS.from) && time < at(BREAKDOWN_HOURS.to)
  return closest(incidents) ?? (isDay ? closest((world.breakdowns ?? []).map(({ room }) => inRoom(building.rooms[room]))) : undefined)
}

/** From now on, the trouble ends like after an urgent fix. Returns the minutes of work, 0 when there is nothing left to repair. */
export function startRepair(world: World, place: number): number {
  // Troubles only end at the next check: the technician stays until then.
  const until = Math.ceil((world.tick + REPAIR_MINUTES) / REQUEST_CHECK_MINUTES) * REQUEST_CHECK_MINUTES
  const request = world.requests.find((other) => repairPlace(other) === place)
  const breakdown = breakdownOf(world, place)
  if (request) shortenIncident(world, request, Math.min(request.expiresAt, until))
  if (breakdown) breakdown.until = Math.min(breakdown.until, until)
  return request || breakdown ? until - world.tick : 0
}

/** Somebody is at work on it: an urgent fix would come too late. */
export function isUnderRepair(world: World, id: number): boolean {
  const request = world.requests.find((other) => other.id === id)
  const place = request && repairPlace(request)
  return place !== undefined && tasksOf(world, Role.Technician).get(place) === true
}

/** What is being done about a trouble at this place, from the tasks of the technicians. */
export function repairState(world: World, place: number, tasks: ReadonlyMap<number, boolean>): RepairState {
  const isAtWork = tasks.get(place)
  if (isAtWork !== undefined) return isAtWork ? 'repairing' : 'coming'
  return world.staff.some((person) => world.people.role[person] === Role.Technician) ? 'planned' : 'nobody'
}
