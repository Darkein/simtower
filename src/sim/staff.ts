import { CLEANING_MINUTES, CREW_SIZE, ROOMS_PER_CART } from '../data/balance.ts'
import { isStaffRoom, type Room } from './building.ts'
import { findRoomToClean, isCleanable } from './cleaning.ts'
import { NOBODY, OUTSIDE_ROOM, PersonState, Role } from './people.ts'
import { findRepair, startRepair } from './repairs.ts'
import { StaffPhase, countStaff } from './tasks.ts'
import type { Traffic } from './traffic.ts'
import type { World } from './world.ts'

/** Between two looks for something to do. Technicians must hear of an incident at once; cleaners leave when several rooms are free. */
const idleMinutes = (role: number) => (role === Role.Technician ? 10 : 30)
const ROLES = { janitor: Role.Cleaner, technical: Role.Technician } as const

/** Fills the teams of every staff room, as far as there are people left to add. */
export function hireStaff(world: World, traffic: Traffic): void {
  const { people, building, tick } = world
  countStaff(world)
  const hired = new Map<number, number>()
  for (const person of world.staff) hired.set(people.home[person], (hired.get(people.home[person]) ?? 0) + 1)
  for (const room of building.rooms) {
    const { type } = room
    if (!isStaffRoom(type) || room.isDemolished || !room.isReachable) continue
    room.crew ??= { jobs: [0, 0], workMinutes: [0, 0], travelMinutes: [0, 0] }
    for (let count = hired.get(room.id) ?? 0; count < CREW_SIZE[type]; count++) {
      const person = world.addPerson(ROLES[type], 0, room.id)
      if (person === NOBODY) return
      world.staff.push(person)
      traffic.place(person, room)
      people.nextActionTick[person] = tick
    }
  }
}

/** The next thing to do for somebody who has just finished, or who waits: a task, the way back, or the way out once the room is demolished. */
export function directStaff(world: World, traffic: Traffic, person: number): void {
  const { people, building, tick } = world
  const home = building.rooms[people.home[person]]
  const isOutside = people.state[person] === PersonState.Outside
  if (people.phase[person] === StaffPhase.Working) finishTask(world, person, home)
  people.phase[person] = StaffPhase.Idle
  if (home.isDemolished) {
    if (isOutside) people.remove(person)
    else traffic.sendTo(person, OUTSIDE_ROOM)
    return
  }
  const isAtHome = people.state[person] === PersonState.InRoom && people.destination[person] === home.id
  if (isAtHome) people.moodDays[person] = 0
  const mustGoHome = isOutside || people.moodDays[person] >= ROOMS_PER_CART
  const find = people.role[person] === Role.Cleaner ? findRoomToClean : findRepair
  const task = mustGoHome ? undefined : find(world, traffic, person)
  if (task !== undefined) {
    people.phase[person] = StaffPhase.OnTheWay
    traffic.sendTo(person, task)
  } else if (isAtHome || (isOutside && !home.isReachable)) people.nextActionTick[person] = tick + idleMinutes(people.role[person])
  else traffic.sendTo(person, home.id)
}

export function startTask(world: World, person: number, room: Room | undefined): void {
  const { people, building, tick } = world
  const { workMinutes, travelMinutes } = building.rooms[people.home[person]].crew!
  travelMinutes[0] += tick - people.tripStart[person]
  people.nextActionTick[person] = tick
  if (people.phase[person] !== StaffPhase.OnTheWay) return
  // Somebody may have come in, or paid for the repair, in the meantime: there is nothing to do then.
  const minutes = people.role[person] === Role.Technician ? startRepair(world, people.destination[person]) : isCleanable(world, room!) ? CLEANING_MINUTES : 0
  people.phase[person] = minutes > 0 ? StaffPhase.Working : StaffPhase.Idle
  people.nextActionTick[person] += minutes
  workMinutes[0] += minutes
}

function finishTask(world: World, person: number, home: Room): void {
  const { people, building } = world
  home.crew!.jobs[0]++
  if (people.role[person] !== Role.Cleaner) return
  building.rooms[people.destination[person]].dirt = 0
  people.moodDays[person]++
}

/** Out of the tower: for good when their room is gone, otherwise because no way was left. */
export function onStaffOut(world: World, person: number): void {
  const { people, building, tick } = world
  if (building.rooms[people.home[person]].isDemolished) {
    people.remove(person)
    return
  }
  people.phase[person] = StaffPhase.Idle
  people.nextActionTick[person] = tick + idleMinutes(people.role[person])
}
