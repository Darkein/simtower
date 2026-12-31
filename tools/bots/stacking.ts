import { LINKED_ROOMS, roomSpec, type RoomType } from '../../src/data/catalog.ts'
import type { Building } from '../../src/sim/building.ts'
import { isForStaffOnly } from '../../src/sim/links.ts'
import { isSameOutline } from '../../src/sim/outlines.ts'
import type { Simulation } from '../../src/sim/simulation.ts'

/** The rooms that earn money and have stairs once linked in height. */
export const STACKED_ROOMS = LINKED_ROOMS.filter((type) => roomSpec(type).income > 0)

/** Where these stairs lead, without an elevator. */
export const FOOT_FLOORS = 3
/** Three blocks that climb there, a little apart on the floors that they share: from the left one, the columns and the floor of the lower room. */
export const FIRST_BLOCKS = [{ type: 'cafe', columns: 0, floor: 0 }, { type: 'office', columns: 5, floor: 1 }, { type: 'office', columns: 11, floor: 2 }] as const

/** The floors from which the stairs of a block lead everybody to the next one, in the building of this cell. */
export function climbedFloors(building: Building, column: number): Set<number> {
  return new Set([...building.innerStairs.values()].filter((stairs) => !isForStaffOnly(stairs) && isSameOutline(building, stairs.x, column)).map(({ bottom }) => building.toFloor(bottom)))
}

/** Would a new room here be linked to another floor? */
export function completesPair(simulation: Simulation, type: RoomType, x: number, floor: number): boolean {
  const side = simulation.quote({ type: 'buildRoom', room: type, x, floor }).link?.side
  return side === 'below' || side === 'above'
}

/**
 * The elevators pass the floors that a block links to the one below. Only as long as they all leave from the entrance:
 * a trip has three legs at most, and with several zones these stairs would be the fourth one.
 */
export function skipFloors(simulation: Simulation): void {
  const { building } = simulation.world
  const isSingleZone = building.publicShafts.every(({ bottom, isDemolished }) => isDemolished || bottom <= building.groundLevel)
  for (const { id, kind, x, bottom, top, skippedLevels, isDemolished } of building.publicShafts) {
    if (isDemolished || kind === 'express') continue
    const climbed = climbedFloors(building, x)
    const skippedFloors: number[] = []
    for (let floor = building.toFloor(bottom) + 1; isSingleZone && floor <= building.toFloor(top); floor++) {
      if (floor !== 0 && climbed.has(floor - 1) && !skippedFloors.includes(floor - 1)) skippedFloors.push(floor)
    }
    if (skippedFloors.join() !== skippedLevels.map((level) => building.toFloor(level)).join()) simulation.apply({ type: 'configureShaft', shaft: id, skippedFloors })
  }
}
