import type { Place } from '../data/places.ts'
import { levelsOf, type Building, type Room } from './building.ts'
import type { World } from './world.ts'

const countFoundations = (building: Building) => building.activeRooms('foundation').length

/** Highest floor that may be built with so many foundations: the last one of the place, where the ground carries everything. */
export const carriedFloor = ({ foundations }: Pick<Place, 'foundations'>, last: number, count: number): number =>
  foundations ? Math.min(last, foundations.freeFloors + count * foundations.floorsEach) : last

export const highestFloor = ({ config, building }: World, count = countFoundations(building)): number => carriedFloor(config.place, building.size.floors - 1, count)

/** Highest floor where something stands. */
function topFloor(building: Building): number {
  const levels = [
    ...building.rooms.filter(({ isDemolished }) => !isDemolished).map((room) => levelsOf(room).at(-1)!),
    ...building.shafts.filter(({ isDemolished }) => !isDemolished).map(({ top }) => top),
    ...building.stairs.filter(({ isDemolished }) => !isDemolished).map(({ bottom }) => bottom + 1),
  ]
  return building.toFloor(levels.reduce((highest, level) => Math.max(highest, level), building.groundLevel))
}

/** Highest floor that would still be carried without one of the foundations. */
export const highestFloorWithoutOne = (world: World): number => highestFloor(world, countFoundations(world.building) - 1)

/** A foundation that the tower cannot do without. */
export const holdsTower = (world: World, { type }: Pick<Room, 'type'>): boolean => type === 'foundation' && needsEveryFoundation(world)

/** Something stands higher than the ground would carry with one foundation less. */
export const needsEveryFoundation = (world: World): boolean => countFoundations(world.building) > 0 && topFloor(world.building) > highestFloorWithoutOne(world)
