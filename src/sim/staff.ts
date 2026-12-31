import { ROOMS_PER_CART } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import {
  BREAK_MINUTES, CALM_DAYS, FIRST_ARRIVAL, HIRING_DAYS, MORALE, NORMAL_WORK, RESIGN_PERCENT, TRADE_OF_JOB, shiftsOf, type Job, type TeamSpec, type Trade,
} from '../data/staff.ts'
import type { Room } from './building.ts'
import { cleaningMinutes, cleaningsOf, findRoomToClean, isCleanable } from './cleaning.ts'
import { openRoom } from './demand.ts'
import { assignBreakRooms, reviewMorale } from './morale.ts'
import { waitPenalty } from './moods.ts'
import { NOBODY, OUTSIDE_ROOM, PersonState, Role, jobOf, roleOf } from './people.ts'
import { findIncident, findRepair, startRepair } from './repairs.ts'
import { postsOf, postsOnShift, serviceOn, teamOf, type Service } from './shifts.ts'
import { StaffPhase, changePhase, countStaff, teams } from './tasks.ts'
import { TICKS_PER_DAY } from './time.ts'
import { isOnStrike, newStaffing, tradeOf } from './trades.ts'
import type { Traffic } from './traffic.ts'
import { startWear } from './wear.ts'
import type { World } from './world.ts'

/** Before another try, for somebody whom no elevator takes to work. */
const RETRY_MINUTES = 30

interface Errands {
  find: (world: World, traffic: Traffic, person: number) => number | undefined
  /** Between two looks for something to do. */
  idleMinutes: number
}

/** Who leaves the room to work. Technicians and guards must hear of an incident at once; cleaners leave when several rooms are free. */
const ERRANDS: Partial<Record<Job, Errands>> = {
  cleaner: { find: findRoomToClean, idleMinutes: 30 },
  technician: { find: findRepair, idleMinutes: 10 },
  guard: { find: findIncident, idleMinutes: 10 },
}

/** Fills the empty posts whose time has come, as far as there are people left to add. */
export function hireStaff(world: World): void {
  countStaff(world)
  // The order of the list must not depend on when each one was hired: a loaded game counts them again.
  if (fillTeams(world)) countStaff(world)
}

/** Returns true when somebody has been hired. */
function fillTeams(world: World): boolean {
  const { people, building, tick } = world
  const members = teams(world)
  let hasHired = false
  for (const room of building.rooms) {
    const team = teamOf(building, room)
    if (!team || room.isDemolished || !room.isReachable || (room.hireAt ?? 0) > tick) continue
    for (const person of hireTeam(world, room, team, members.get(room.id) ?? [])) {
      if (person === NOBODY) return hasHired
      people.actAt(person, firstArrival(world, person))
      hasHired = true
    }
    delete room.hireAt
  }
  return hasHired
}

/** Those who take the empty posts. The last one is NOBODY when the tower is full. */
function hireTeam(world: World, room: Room, team: TeamSpec, members: readonly number[]): number[] {
  const { people } = world
  const posts = postsOf(room, team)
  room.crew ??= { jobs: [0, 0], workMinutes: [0, 0], travelMinutes: [0, 0] }
  const hired: number[] = []
  shiftsOf(room.type).forEach((_, shift, shifts) => {
    const filled = members.filter((person) => people.public[person] === shift).length
    for (let count = filled; count < postsOnShift(posts, shift, shifts.length) && hired.at(-1) !== NOBODY; count++) {
      const person = world.addPerson(roleOf(team.job), shift, room.id)
      hired.push(person)
      if (person === NOBODY) return
      people.mood[person] = MORALE.start
      people.phase[person] = StaffPhase.Off
    }
  })
  return hired
}

const serviceOf = ({ people, building, tick }: World, person: number): Service =>
  serviceOn(building.rooms[people.home[person]].type, people.public[person], person, tick)

/** Soon when the shift is under way, otherwise with the next one. */
function firstArrival(world: World, person: number): number {
  const { start, end } = serviceOf(world, person)
  const soon = world.tick + world.rng.between(FIRST_ARRIVAL.min, FIRST_ARRIVAL.max)
  return soon < end ? Math.max(soon, start) : start + TICKS_PER_DAY
}

/** When somebody who is outside comes in, or tries again. */
function nextVisit(world: World, person: number): number {
  const { staffing, tick } = world
  const trade = tradeOf(world, person)
  const { start, end } = serviceOf(world, person)
  if (isOnStrike(world, trade)) return staffing!.trades[trade].strike!.until
  if (tick < start) return start
  return tick < end ? tick + RETRY_MINUTES : start + TICKS_PER_DAY
}

const isBreakTime = ({ breakAt = Infinity }: Service, tick: number) => tick >= breakAt

/** The next thing to do for somebody who has just finished, or who waits: come in, a task, a break, the way back or the way out. */
export function directStaff(world: World, traffic: Traffic, person: number): void {
  const { people, building, tick } = world
  const home = building.rooms[people.home[person]]
  const isOutside = people.state[person] === PersonState.Outside
  if (people.phase[person] === StaffPhase.Working) finishTask(world, person, home)
  if (home.isDemolished) changePhase(world, person, StaffPhase.Leaving)
  if (people.phase[person] === StaffPhase.Leaving) {
    if (isOutside) people.remove(person)
    else traffic.sendTo(person, OUTSIDE_ROOM)
    return
  }
  const service = serviceOf(world, person)
  const isWorkTime = tick >= service.start && tick < service.end && !isOnStrike(world, tradeOf(world, person))
  if (isOutside) {
    people.parking[person] = Number(isBreakTime(service, tick))
    if (isWorkTime && home.isReachable) traffic.sendTo(person, home.id)
    else people.actAt(person, nextVisit(world, person))
    return
  }
  if (!isWorkTime) {
    const isResigning = tick >= service.end && endService(world, person, home)
    changePhase(world, person, isResigning ? StaffPhase.Leaving : StaffPhase.Off)
    traffic.sendTo(person, OUTSIDE_ROOM)
    return
  }
  const isAtHome = people.state[person] === PersonState.InRoom && people.destination[person] === home.id
  if (people.phase[person] === StaffPhase.Resting && !isAtHome) {
    traffic.sendTo(person, home.id)
    return
  }
  if (isBreakTime(service, tick) && !people.parking[person]) {
    changePhase(world, person, StaffPhase.Resting)
    const place = assignBreakRooms(world).get(home.id) ?? home
    if (isAtHome && place === home) startBreak(world, person)
    else traffic.sendTo(person, place.id)
    return
  }
  changePhase(world, person, StaffPhase.Idle)
  if (isAtHome) people.moodDays[person] = 0
  const errands = ERRANDS[jobOf(people.role[person])]
  const task = people.moodDays[person] >= ROOMS_PER_CART ? undefined : errands?.find(world, traffic, person)
  if (task !== undefined) {
    changePhase(world, person, StaffPhase.OnTheWay)
    traffic.sendTo(person, task)
  } else if (isAtHome) {
    const boundary = people.parking[person] ? service.end : Math.min(service.end, service.breakAt ?? Infinity)
    people.actAt(person, Math.min(boundary, tick + (errands?.idleMinutes ?? Infinity)))
  } else traffic.sendTo(person, home.id)
}

function startBreak({ people, tick }: World, person: number): void {
  people.parking[person] = 1
  people.actAt(person, tick + BREAK_MINUTES)
}

/** In a room, or beside a broken elevator. */
export function startTask(world: World, person: number, room: Room | undefined): void {
  const { people, building, tick } = world
  const home = building.rooms[people.home[person]]
  const { workMinutes, travelMinutes } = home.crew!
  people.waitPenalty[person] += waitPenalty(people.tripOverwait[person])
  people.actAt(person, tick)
  switch (people.phase[person]) {
    case StaffPhase.Leaving:
      return
    case StaffPhase.Off:
      changePhase(world, person, StaffPhase.Idle)
      openAwaited(world, home)
      return
    case StaffPhase.Resting:
      if (people.parking[person]) changePhase(world, person, StaffPhase.Idle)
      else startBreak(world, person)
      return
  }
  travelMinutes[0] += tick - people.tripStart[person]
  if (people.phase[person] !== StaffPhase.OnTheWay) return
  // Somebody may have come in, or repaired it, in the meantime: there is nothing to do then.
  const job = jobOf(people.role[person])
  const minutes = job !== 'cleaner' ? startRepair(world, job, people.destination[person]) : isCleanable(world, room!) ? cleaningMinutes(world, room!) : 0
  changePhase(world, person, minutes > 0 ? StaffPhase.Working : StaffPhase.Idle)
  people.actAt(person, tick + minutes)
  workMinutes[0] += minutes
}

/** A new room opens with the first member of its team. */
function openAwaited(world: World, room: Room): void {
  if (room.builtAt === -1 || room.isDemolished) return
  room.builtAt = -1
  openRoom(world, room)
}

function finishTask(world: World, person: number, home: Room): void {
  const { people, building } = world
  if (people.role[person] !== Role.Cleaner) {
    home.crew!.jobs[0]++
    return
  }
  const room = building.rooms[people.destination[person]]
  home.crew!.jobs[0] += cleaningsOf(room)
  room.dirt = 0
  people.moodDays[person]++
}

const hiringTicks = ({ staffing }: World, trade: Trade): number =>
  (staffing!.trades[trade].pay === 'low' ? HIRING_DAYS.lowPay : HIRING_DAYS.usual) * TICKS_PER_DAY

/**
 * True for somebody who has had enough. Nobody else leaves a team that still waits for a replacement, nor a trade between
 * its notice and the end of its strike: with the angriest gone, peace would come for nothing.
 */
function endService(world: World, person: number, home: Room): boolean {
  reviewMorale(world, person)
  const { calmUntil, trades } = world.staffing!
  const isAngry = world.people.mood[person] < MORALE.angry
  const canResign = isAngry && home.hireAt === undefined && world.tick >= calmUntil && !trades[tradeOf(world, person)].strike
  if (!canResign || !world.rng.chance(RESIGN_PERCENT)) return false
  resign(world, person)
  world.events.push({ type: 'resigned', trade: tradeOf(world, person), count: 1 })
  return true
}

/** Leaves an empty post. The way out is up to the caller. */
export function resign(world: World, person: number): void {
  world.building.rooms[world.people.home[person]].hireAt ??= world.tick + hiringTicks(world, tradeOf(world, person))
}

/** Out of the tower: for good when they have no job left, otherwise after work, or because no way was left. */
export function onStaffOut(world: World, person: number): void {
  const { people, building } = world
  if (building.rooms[people.home[person]].isDemolished) changePhase(world, person, StaffPhase.Leaving)
  if (people.phase[person] === StaffPhase.Leaving) {
    people.remove(person)
    return
  }
  people.waitPenalty[person] += waitPenalty(people.tripOverwait[person])
  changePhase(world, person, StaffPhase.Off)
  people.actAt(person, nextVisit(world, person))
}

/** The player chooses the size of some teams. New posts are filled like those of people who resigned. Returns false when it is not possible. */
export function setTeam(world: World, id: number, size: number): boolean {
  const { building, people, staffing, tick } = world
  const room = building.rooms[id]
  const team = room && !room.isDemolished ? teamOf(building, room) : undefined
  if (team?.min === undefined || !Number.isInteger(size) || size < team.min || size > team.max!) return false
  const lockedUntil = staffing?.trades[TRADE_OF_JOB[team.job]].payLockedUntil ?? 0
  if (size < postsOf(room, team) && lockedUntil > tick) return false
  room.teamSize = size
  // Nobody has been hired yet: the whole team comes at once.
  if (!room.crew) return true
  const members = teams(world).get(id) ?? []
  let kept = 0
  shiftsOf(room.type).forEach((_, shift, shifts) => {
    const onShift = members.filter((person) => people.public[person] === shift)
    const posts = postsOnShift(size, shift, shifts.length)
    kept += Math.min(posts, onShift.length)
    for (const person of onShift.slice(posts)) dismiss(world, person)
  })
  if (size > kept) room.hireAt ??= tick + hiringTicks(world, TRADE_OF_JOB[team.job])
  else delete room.hireAt
  return true
}

/** They leave at once, or as soon as they arrive where they are going. */
function dismiss(world: World, person: number): void {
  const { people, tick } = world
  changePhase(world, person, StaffPhase.Leaving)
  people.actAt(person, tick)
}

/** A game saved before the staff was paid: every team is there at once, each at its place at this hour. */
export function adoptStaff(world: World, traffic: Traffic): void {
  const { people, building, tick } = world
  for (const ledger of world.ledgers) ledger.wages ??= 0
  world.staffing = newStaffing(tick + CALM_DAYS * TICKS_PER_DAY)
  sizeReceptions(world)
  startWear(world)
  const members = teams(world)
  for (const room of building.rooms) {
    const team = teamOf(building, room)
    // A room built in the last minutes waits for its team like in any other game.
    if (!team || room.isDemolished || !room.isReachable || room.builtAt !== -1) continue
    const former = members.get(room.id) ?? []
    former.forEach((person, index) => (people.public[person] = index % shiftsOf(room.type).length))
    for (const person of hireTeam(world, room, team, former)) if (person !== NOBODY) seat(world, traffic, person, room)
  }
  countStaff(world)
}

function seat(world: World, traffic: Traffic, person: number, room: Room): void {
  const { people, tick } = world
  const service = serviceOf(world, person)
  people.actAt(person, nextVisit(world, person))
  if (tick < service.start || tick >= service.end) return
  people.parking[person] = Number(isBreakTime(service, tick))
  people.phase[person] = StaffPhase.Idle
  people.actAt(person, tick)
  traffic.place(person, room)
}

/** Enough receptionists for the people of yesterday. */
function sizeReceptions({ building }: World): void {
  const halls = building.activeRooms('hall').filter((hall) => teamOf(building, hall))
  const visitors = building.rooms.reduce((sum, { type, clientsYesterday, occupants }) => sum + clientsYesterday + (roomSpec(type).use === 'hotel' ? occupants : 0), 0)
  for (const hall of halls) {
    const { usual, max } = teamOf(building, hall)!
    const wanted = Math.min(max!, Math.ceil(visitors / (halls.length * NORMAL_WORK.receptionist)))
    if (wanted > usual) hall.teamSize = wanted
  }
}
