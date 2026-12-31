import { HALL_LEVEL_STEP, ROOMS, SHAFTS, type RoomType } from '../data/catalog.ts'
import type { Outline } from '../data/places.ts'
import type { WorldSize } from './commands.ts'

/** What the simulation and the interface both know of the ground: its size, and the buildings that stand on it. */
export interface Ground {
  size: WorldSize
  /** Missing: a single building over the whole ground. */
  outlines?: readonly Outline[]
}

/** In cells and levels. */
export interface Area {
  x: number
  width: number
  bottom: number
  top: number
}

/** The floors of a building on one level. */
export interface Span {
  start: number
  end: number
}

/** A fixed building that says nothing of what stands. */
const NO_FLOOR = { bottom: 0, top: -1 }

export const countOutlines = ({ outlines }: Ground): number => outlines?.length ?? 1

const countLevels = ({ size }: Ground) => size.floors + size.basements

/** The building that holds this cell, by its rank from the left. -1 in a street. */
export function outlineAt({ outlines }: Ground, x: number): number {
  if (!outlines) return 0
  for (let index = 0; index < outlines.length; index++) {
    const { x: left, width } = outlines[index]
    if (x >= left && x < left + width) return index
  }
  return -1
}

/** For somebody in a street, the nearest building. */
export function nearestOutline(ground: Ground, x: number): number {
  const { outlines } = ground
  if (!outlines) return 0
  const inside = outlineAt(ground, x)
  if (inside !== -1) return inside
  const distances = outlines.map((outline) => Math.max(outline.x - x, x - outline.x - outline.width))
  return distances.indexOf(Math.min(...distances))
}

export const isSameOutline = (ground: Ground, one: number, other: number): boolean => !ground.outlines || outlineAt(ground, one) === outlineAt(ground, other)

/** Where one may build in a building: its walls, and the levels that it has or may have. */
export function wallsOf({ size, outlines }: Ground, outline: number): Area {
  if (!outlines) return { x: 0, width: size.width, bottom: 0, top: size.floors + size.basements - 1 }
  const { x, width, floors, basements, isFixed, standing = NO_FLOOR } = outlines[outline]
  const { bottom, top } = isFixed ? standing : { bottom: -basements, top: floors }
  return { x, width, bottom: bottom + size.basements, top: top + size.basements }
}

/** Is all of this area inside one building? */
export function isInsideWalls(ground: Ground, { x, width, bottom, top }: Area): boolean {
  const outline = outlineAt(ground, x)
  if (outline === -1) return false
  const walls = wallsOf(ground, outline)
  return x >= walls.x && x + width <= walls.x + walls.width && bottom >= walls.bottom && top <= walls.top
}

/** An area and the cells on its left and on its right: right beside it, or up to so many, no farther than the walls. */
export function spanAround(ground: Ground, area: Area, cells = 1): Area {
  const walls = wallsOf(ground, nearestOutline(ground, area.x))
  const x = Math.max(walls.x, area.x - cells)
  return { ...area, x, width: Math.min(walls.x + walls.width, area.x + area.width + cells) - x }
}

export const overlaps = (one: Area, other: Area): boolean =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.bottom <= other.top && other.bottom <= one.top

/** Highest floor that the building of this cell has or may have. */
export const topFloorAt = (ground: Ground, x: number): number => wallsOf(ground, nearestOutline(ground, x)).top - ground.size.basements

/** One number for each level of each building. Without outlines, the level itself. */
export const storeyAt = (ground: Ground, x: number, level: number): number => (ground.outlines ? nearestOutline(ground, x) * countLevels(ground) + level : level)

/** One number for each place where people walk freely: a level of a building, or the whole ground level with its streets. Without outlines, the level itself. */
export const zoneAt = (ground: Ground, x: number, level: number): number => (level === ground.size.basements ? level : storeyAt(ground, x, level))

/** The level of a storey or of a zone. */
export const levelOfZone = (ground: Ground, zone: number): number => zone % countLevels(ground)

/** Where people come in, in cells. Nothing without outlines: they then come in by the first hall. */
export function doorAt(ground: Ground, x: number): number | undefined {
  const door = ground.outlines?.[nearestOutline(ground, x)].doorX
  return door === undefined ? undefined : door + 0.5
}

/** Highest floor where this room could be in one building or another, beside an elevator. */
export function highestFloorFor(ground: Ground, room: RoomType): number {
  if (!ground.outlines) return ground.size.floors - 1
  const wide = ground.outlines.filter(({ width }) => width >= ROOMS[room].width + SHAFTS.standard.width)
  return Math.max(-Infinity, ...wide.map(({ x }) => topFloorAt(ground, x)))
}

/** Halls upstairs, and the express elevators that stop there, need a building high enough. */
export const hasUpperHallsAt = (ground: Ground, x: number): boolean => topFloorAt(ground, x) >= HALL_LEVEL_STEP
export const hasUpperHalls = (ground: Ground): boolean => (ground.outlines ?? [{ x: 0 }]).some(({ x }) => hasUpperHallsAt(ground, x))
