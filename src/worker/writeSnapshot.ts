import { FURIOUS_AFTER_TICKS, IMPATIENT_AFTER_TICKS, PUBLICS } from '../data/catalog.ts'
import { MAX_LEGS, PersonState, Role, UNITS_PER_CELL } from '../sim/people.ts'
import type { World } from '../sim/world.ts'
import { CLEANER_KIND, MAX_CARS_PER_SHAFT, TECHNICIAN_KIND, Y_UNITS_PER_LEVEL, packLook, type Snapshot } from './protocol.ts'

const RIDER_SPACING_UNITS = 2

export function writeSnapshot(world: World, snapshot: Snapshot): void {
  const { people, building, tick } = world
  for (let person = 0; person < people.count; person++) {
    const state = people.state[person]
    let y = people.level[person] * Y_UNITS_PER_LEVEL
    if (state === PersonState.Climbing) {
      const exit = people.legExit[person * MAX_LEGS + people.legIndex[person]]
      const progress = Y_UNITS_PER_LEVEL - people.climbLeft[person]
      y += exit > people.level[person] ? progress : -progress
    }
    const waited = state === PersonState.Waiting ? tick - people.waitStart[person] : 0
    const patience = waited > FURIOUS_AFTER_TICKS ? 2 : waited > IMPATIENT_AFTER_TICKS ? 1 : 0
    snapshot.x[person] = people.x[person]
    snapshot.y[person] = y
    snapshot.look[person] = packLook(state, kindOf(world, person), patience)
  }
  building.shafts.forEach((shaft, index) => {
    const seatsAcross = shaft.kind === 'express' ? 8 : 4
    for (let car = 0; car < shaft.carCount; car++) {
      const level = shaft.carLevel[car]
      snapshot.carLevel[index * MAX_CARS_PER_SHAFT + car] = level
      for (let seat = 0; seat < shaft.carLoad[car]; seat++) {
        const person = shaft.passengers[car * shaft.capacity + seat]
        snapshot.x[person] = shaft.x * UNITS_PER_CELL + (seat % seatsAcross) * RIDER_SPACING_UNITS
        snapshot.y[person] = level * Y_UNITS_PER_LEVEL
      }
    }
  })
}

function kindOf({ people }: World, person: number): number {
  const role = people.role[person]
  if (role === Role.Cleaner) return CLEANER_KIND
  if (role === Role.Technician) return TECHNICIAN_KIND
  const figure = people.figure[person]
  return figure === 0 ? people.public[person] : PUBLICS.length + figure - 1
}
