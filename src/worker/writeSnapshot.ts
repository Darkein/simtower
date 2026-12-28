import { FURIOUS_AFTER_TICKS, IMPATIENT_AFTER_TICKS, PUBLICS } from '../data/catalog.ts'
import { isInLine, lineX } from '../sim/hall.ts'
import { MAX_LEGS, PersonState, Role, UNITS_PER_CELL, isStaff } from '../sim/people.ts'
import type { World } from '../sim/world.ts'
import { MAX_CARS_PER_SHAFT, STAFF_KIND, Y_UNITS_PER_LEVEL, packLook, type Snapshot } from './protocol.ts'

const RIDER_SPACING_UNITS = 2

export function writeSnapshot(world: World, snapshot: Snapshot): void {
  const { people, building, tick } = world
  const inLine: number[] = []
  for (let person = 0; person < people.count; person++) {
    const state = people.state[person]
    let y = people.level[person] * Y_UNITS_PER_LEVEL
    if (state === PersonState.Climbing) {
      const exit = people.legExit[person * MAX_LEGS + people.legIndex[person]]
      const progress = Y_UNITS_PER_LEVEL - people.climbLeft[person]
      y += exit > people.level[person] ? progress : -progress
    }
    const isAtReception = isInLine(people, person)
    if (isAtReception) inLine.push(person)
    const waited = state === PersonState.Waiting || isAtReception ? tick - people.waitStart[person] : 0
    const patience = waited > FURIOUS_AFTER_TICKS ? 2 : waited > IMPATIENT_AFTER_TICKS ? 1 : 0
    // The display lines people up itself: it needs their elevator, not their place in a queue that may reach another one.
    snapshot.x[person] = state === PersonState.Waiting ? building.shafts[people.legLink[person * MAX_LEGS + people.legIndex[person]]].x * UNITS_PER_CELL : people.x[person]
    snapshot.y[person] = y
    snapshot.look[person] = packLook(state, kindOf(world, person), patience)
  }
  placeLines(world, snapshot, inLine)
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

/** One behind the other in each hall, in the order of their turns. */
function placeLines({ people, building }: World, snapshot: Snapshot, inLine: number[]): void {
  const { destination, nextActionTick } = people
  const ranks: number[] = []
  inLine.sort((one, two) => nextActionTick[one] - nextActionTick[two] || one - two)
  for (const person of inLine) {
    const hall = destination[person]
    ranks[hall] = (ranks[hall] ?? -1) + 1
    snapshot.x[person] = lineX(building.rooms[hall], ranks[hall])
  }
}

function kindOf({ people }: World, person: number): number {
  const role = people.role[person]
  if (isStaff(role)) return STAFF_KIND + role - Role.Cleaner
  const figure = people.figure[person]
  return figure === 0 ? people.public[person] : PUBLICS.length + figure - 1
}
