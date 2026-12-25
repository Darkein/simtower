import { PersonState, isStaff } from './people.ts'
import type { World } from './world.ts'

export const StaffPhase = { Idle: 0, OnTheWay: 1, Working: 2 } as const

/** Looks for the staff among all the people: too long to be done at each of their decisions. */
export function countStaff(world: World): void {
  const { role, state, count } = world.people
  world.staff = []
  for (let person = 0; person < count; person++) if (isStaff(role[person]) && state[person] !== PersonState.Free) world.staff.push(person)
}

/** Where the staff of this role works, or is going to: true once at work. */
export function tasksOf(world: World, role: number): Map<number, boolean> {
  const { people } = world
  const tasks = new Map<number, boolean>()
  for (const person of world.staff) {
    const isBusy = people.role[person] === role && people.state[person] !== PersonState.Free && people.phase[person] !== StaffPhase.Idle
    if (isBusy) tasks.set(people.destination[person], people.phase[person] === StaffPhase.Working)
  }
  return tasks
}
