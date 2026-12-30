import { GARDEN_FLOORS, NOISE_CELLS } from '../data/balance.ts'
import { ROOMS, roomSpec, type Noise } from '../data/catalog.ts'
import { rulesOf } from '../data/demanding.ts'
import { AMENITIES, AMENITY_NAMES } from '../data/tastes.ts'
import { isCrossed, isOnLevel, levelsOf, type Room } from './building.ts'
import type { Router } from './routing.ts'
import { touchedBy } from './rubble.ts'
import type { World, WorldConfig } from './world.ts'

const NOISE_LEVELS: Noise[] = ['low', 'medium', 'high']

/** Refreshes what each room gets from its surroundings. Needed after any change of the building. */
export function surveyRooms(world: World, router: Router): void {
  const { building } = world
  const byLevel: Room[][] = Array.from({ length: building.levels }, () => [])
  for (const room of building.rooms) if (!room.isDemolished) for (const level of levelsOf(room)) byLevel[level].push(room)
  const levelsWith = (type: Room['type']) => building.activeRooms(type).filter((room) => router.isReachable(room)).map((room) => room.level)
  const gardens = levelsWith('garden')
  const offers = AMENITY_NAMES.map((name) => ({ name, floors: AMENITIES[name].floors, levels: AMENITIES[name].rooms.flatMap(levelsWith) }))
  const isWithin = (levels: number[], level: number, distance: number) =>
    levels.some((other) => Math.abs(other - level) <= distance)

  for (const room of building.rooms) {
    if (room.isDemolished) continue
    room.isReachable = router.isReachable(room)
    room.amenities = offers.filter(({ levels, floors }) => isWithin(levels, room.level, floors)).map(({ name }) => name)
    room.noise = noiseAround(world, room, byLevel, isWithin(gardens, room.level, GARDEN_FLOORS))
    if (building.heaps) room.touched = touchedBy(building, room)
  }
}

/** Highest floor that suffers from the street, 0 when no floor does. */
export const streetNoiseUpTo = (config: Pick<WorldConfig, 'place' | 'isDemanding'>): number =>
  config.isDemanding && config.place.streetNoiseUpTo > 0 ? rulesOf(config).streetNoiseUpTo : config.place.streetNoiseUpTo

/** Loudest neighbour, the street or the stairs in front, one step lower when a garden is near. Only quiet rooms suffer from noise. */
function noiseAround(world: World, room: Room, byLevel: Room[][], hasGardenNear: boolean): Noise {
  if (roomSpec(room.type).noise !== 'low') return 'low'
  const { building, config } = world
  const { width } = ROOMS[room.type]
  const levels = levelsOf(room)
  const [bottom, top] = [room.level, levels.at(-1)!]
  const hasStreet = levels.map((level) => building.toFloor(level)).some((floor) => floor >= 1 && floor <= streetNoiseUpTo(config))
  const hasStairs = isCrossed(building.stairs, { x: room.x, width, bottom, top })
  let loudest = hasStreet || hasStairs ? 1 : 0
  const end = room.x + width
  for (const level of [bottom - 1, ...levels, top + 1]) {
    const margin = levels.includes(level) ? NOISE_CELLS : 0
    for (const other of byLevel[level] ?? []) {
      const isNear = other !== room && other.x < end + margin && other.x + ROOMS[other.type].width > room.x - margin && building.isTogether(room, other)
      if (isNear) loudest = Math.max(loudest, NOISE_LEVELS.indexOf(roomSpec(other.type).noise))
    }
  }
  return NOISE_LEVELS[Math.max(0, loudest - (hasGardenNear ? 1 : 0))]
}

export function currentNoise(world: World, room: Room): Noise {
  const { building, loudLevels } = world
  const isLoud = loudLevels.some(({ level, room: source }) => isOnLevel(room, level) && (source === undefined || building.isTogether(room, building.rooms[source])))
  return isLoud && roomSpec(room.type).noise === 'low' ? 'high' : room.noise
}
