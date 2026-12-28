import { PersonState, isStaff, type People } from './people.ts'
import type { World } from './world.ts'

/** The values are saved: only add some at the end. */
export const StaffPhase = {
  Idle: 0, OnTheWay: 1, Working: 2,
  /** On a break, trips to the break room included. */
  Resting: 3,
  /** Not at work: outside, on the way in or on the way out. */
  Off: 4,
  /** On the way out for good. */
  Leaving: 5,
} as const

/** Looks for the staff among all the people: too long to be done at each of their decisions. */
export function countStaff(world: World): void {
  const { role, state, count } = world.people
  world.staff = []
  for (let person = 0; person < count; person++) if (isStaff(role[person]) && state[person] !== PersonState.Free) world.staff.push(person)
}

/** Not yet replaced by somebody else in the same slot, nor on the way out for good. */
export const isEmployed = ({ role, state, phase }: People, person: number): boolean =>
  isStaff(role[person]) && state[person] !== PersonState.Free && phase[person] !== StaffPhase.Leaving

/** Those who have a job in the tower, wherever they are now. A slot may have changed hands since the last count. */
export const employees = ({ people, staff, building }: World): number[] =>
  staff.filter((person) => isEmployed(people, person) && !building.rooms[people.home[person]].isDemolished)

/** The people hired for each room. */
export function teams(world: World): Map<number, number[]> {
  const byRoom = new Map<number, number[]>()
  for (const person of employees(world)) {
    const home = world.people.home[person]
    byRoom.set(home, [...(byRoom.get(home) ?? []), person])
  }
  return byRoom
}

/** Serves in the room of the team. A break counts too, wherever it is taken: it never closes a place. */
const isAtPost = ({ state, phase, home, destination }: People, person: number): boolean =>
  phase[person] === StaffPhase.Resting || (state[person] === PersonState.InRoom && destination[person] === home[person])

/** Keeps world.staffIn right. The arrivals and the departures are counted by the traffic. */
export function changePhase({ people, staffIn }: World, person: number, phase: number): void {
  const wasAtPost = isAtPost(people, person)
  people.phase[person] = phase
  staffIn[people.home[person]] += Number(isAtPost(people, person)) - Number(wasAtPost)
}

export function countStaffIn({ people, staff, staffIn }: World): void {
  staffIn.fill(0)
  for (const person of staff) if (isAtPost(people, person)) staffIn[people.home[person]]++
}

/** Where the staff of this role works, or is going to: true once at work. */
export function tasksOf(world: World, role: number): Map<number, boolean> {
  const { people } = world
  const tasks = new Map<number, boolean>()
  for (const person of employees(world)) {
    const phase = people.phase[person]
    const isBusy = phase === StaffPhase.OnTheWay || phase === StaffPhase.Working
    if (isBusy && people.role[person] === role) tasks.set(people.destination[person], phase === StaffPhase.Working)
  }
  return tasks
}
