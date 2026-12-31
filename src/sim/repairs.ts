import { REPAIR_MINUTES } from '../data/balance.ts'
import { JOB_OF_INCIDENT, TRADE_OF_JOB, WEAR, type Job } from '../data/staff.ts'
import type { Room } from './building.ts'
import { breakdownOf } from './moods.ts'
import { storeyAt } from './outlines.ts'
import { Role, UNITS_PER_CELL, jobOf, roleOf, shaftDestination, shaftOfDestination } from './people.ts'
import { nextRequestCheck, shortenIncident } from './requests.ts'
import type { Request } from './requestTypes.ts'
import type { Shaft } from './shaft.ts'
import { employees, tasksOf } from './tasks.ts'
import { isOnStrike } from './trades.ts'
import type { Traffic } from './traffic.ts'
import type { Breakdown, World } from './world.ts'

/** planned: somebody will come as soon as one is free. */
export type RepairState = 'nobody' | 'planned' | 'coming' | 'repairing'

/** Already paid for, in an older game: nobody needs to come. */
export const helperOf = ({ template, isAccepted }: Request): Job | undefined => (isAccepted ? undefined : JOB_OF_INCIDENT[template])

/** Where somebody must go for an incident, or nothing when it ends by itself. */
export function repairPlace(request: Request): number | undefined {
  if (!helperOf(request)) return undefined
  return request.template === 'brokenCar' ? shaftDestination(request.shaft) : request.room
}

const incidentAt = ({ requests }: World, job: Job, place: number): Request | undefined =>
  requests.find((request) => helperOf(request) === job && repairPlace(request) === place)

/** What is broken there: an incident before a small breakdown. */
export const brokenAt = (world: World, place: number): Request | Breakdown | undefined =>
  incidentAt(world, 'technician', place) ?? breakdownOf(world, place)

/** The room or the elevator of a place. */
export const wornAt = ({ building }: World, place: number): Room | Shaft => building.rooms[place] ?? building.shafts[shaftOfDestination(place)]

interface Place {
  place: number
  level: number
  x: number
  /** Points that make it worth a longer trip: one for each minute. */
  wear: number
}

const inRoom = ({ id, level, x }: Room, wear = 0): Place => ({ place: id, level, x, wear })
const atShaft = ({ id, repairLevel: level, x }: Shaft, wear = 0): Place => ({ place: shaftDestination(id), level, x, wear })

/** The most worn, then the closest, where nobody of the same job goes yet. */
function choosePlace(world: World, { router }: Traffic, person: number, places: Place[]): number | undefined {
  if (places.length === 0) return undefined
  const { people, building } = world
  const taken = tasksOf(world, people.role[person])
  const here = storeyAt(building, people.x[person] / UNITS_PER_CELL, people.level[person])
  /** By storey: working out every route would be too slow. */
  const travelTo: number[] = []
  let best: number | undefined
  let bestScore = -Infinity
  for (const { place, level, x, wear } of places) {
    if (taken.has(place)) continue
    const storey = storeyAt(building, x, level)
    const isHere = storey === here
    const travel = (!isHere && travelTo[storey]) || router.travelTicks(people, person, level, x * UNITS_PER_CELL)
    travelTo[storey] = travel
    if (wear - travel <= bestScore) continue
    best = place
    bestScore = wear - travel
  }
  return best
}

/** The closest incident for somebody of this job. */
export function findIncident(world: World, traffic: Traffic, person: number): number | undefined {
  const { people, building, requests, tick } = world
  const job = jobOf(people.role[person])
  const mine = requests.filter((request) => helperOf(request) === job && request.expiresAt > tick && !isContractorAtWork(world, request))
  return choosePlace(world, traffic, person, mine.map(({ template, room, shaft }) =>
    template === 'brokenCar' ? atShaft(building.shafts[shaft]) : inRoom(building.rooms[room])))
}

const needsCare = ({ isDemolished, wear = 0 }: Room | Shaft) => !isDemolished && wear > WEAR.maintainFrom

/** Rooms and elevators that wait for a technician. */
export const countWorn = ({ building }: World): number =>
  building.rooms.filter((room) => room.isReachable && needsCare(room)).length + building.shafts.filter(needsCare).length

/** For a technician: the incidents, then the small breakdowns, then what is worn. */
export function findRepair(world: World, traffic: Traffic, person: number): number | undefined {
  const { building, breakdowns = [] } = world
  return (
    findIncident(world, traffic, person) ??
    choosePlace(world, traffic, person, breakdowns.filter((breakdown) => !isContractorAtWork(world, breakdown)).map(({ room }) => inRoom(building.rooms[room]))) ??
    choosePlace(world, traffic, person, [
      ...building.rooms.filter(needsCare).map((room) => inRoom(room, room.wear)), ...building.shafts.filter(needsCare).map((shaft) => atShaft(shaft, shaft.wear)),
    ])
  )
}

/** From now on, what is wrong there ends after the time of a repair. Returns the minutes of work, 0 when there is nothing left to do. */
export function endTroubles(world: World, job: Job, place: number): number {
  // Troubles only end at a check: whoever repairs stays until then.
  const until = nextRequestCheck(world.tick + REPAIR_MINUTES)
  const request = incidentAt(world, job, place)
  const breakdown = job === 'technician' ? breakdownOf(world, place) : undefined
  if (request) shortenIncident(world, request, Math.min(request.expiresAt, until))
  if (breakdown) breakdown.until = Math.min(breakdown.until ?? until, until)
  return request || breakdown ? until - world.tick : 0
}

/** A technician also leaves the place as good as new. */
export function startRepair(world: World, job: Job, place: number): number {
  const minutes = endTroubles(world, job, place)
  if (job !== 'technician') return minutes
  const worn = wornAt(world, place)
  if (minutes === 0 && (worn.wear ?? 0) <= WEAR.maintainFrom) return 0
  worn.wear = 0
  return minutes || WEAR.maintenanceMinutes
}

const isContractorAtWork = ({ tick }: World, { contractorAt = Infinity }: Request | Breakdown): boolean => contractorAt <= tick

/** Too late for anybody else. */
export function isUnderRepair(world: World, place: number, tasks: ReadonlyMap<number, boolean> = tasksOf(world, Role.Technician)): boolean {
  const broken = brokenAt(world, place)
  return tasks.get(place) === true || (broken !== undefined && isContractorAtWork(world, broken))
}

/** Somebody of this job works in the tower, now or in a later shift. */
const hasHelpers = (world: World, job: Job): boolean =>
  !isOnStrike(world, TRADE_OF_JOB[job]) && employees(world).some((person) => world.people.role[person] === roleOf(job))

/** Rooms with a small breakdown that nobody will come for. */
export function neglectedRooms(world: World, tasks: ReadonlyMap<number, boolean>): Set<number> {
  const alone = hasHelpers(world, 'technician') ? [] : (world.breakdowns ?? [])
  return new Set(alone.filter(({ room, contractorAt }) => contractorAt === undefined && !tasks.has(room)).map(({ room }) => room))
}

/** What is being done about a trouble at this place, from the tasks of those who have this job. */
export function repairState(world: World, place: number, tasks: ReadonlyMap<number, boolean>, job: Job = 'technician'): RepairState {
  if (tasks.get(place) || (job === 'technician' && isUnderRepair(world, place, tasks))) return 'repairing'
  if (tasks.has(place)) return 'coming'
  return hasHelpers(world, job) ? 'planned' : 'nobody'
}
