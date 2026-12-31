import type { RoomType } from '../../data/catalog.ts'
import type { PlaceId } from '../../data/places.ts'
import type { TowerAtlas } from './loadAtlas.ts'

/** The name of a part of the tower, in the materials of this place when it has its own. See README.md. */
export function partName(atlas: TowerAtlas, place: PlaceId, name: string, moment: 'day' | 'night'): string {
  const own = `${place}.${name}.${moment}`
  return atlas.part(own) ? own : `${name}.${moment}`
}

export const INNER_STAIRS_STYLES = ['wood', 'glass', 'concrete'] as const
export type InnerStairsStyle = (typeof INNER_STAIRS_STYLES)[number]

const WOODEN: readonly RoomType[] = ['cafe', 'bakery', 'restaurant', 'library', 'skyBar']
const CONCRETE: readonly RoomType[] = ['parking', 'janitor', 'technical', 'security', 'breakRoom']

/** The stairs between two linked floors go with their rooms. */
export const innerStairsStyle = (type: RoomType): InnerStairsStyle => (WOODEN.includes(type) ? 'wood' : CONCRETE.includes(type) ? 'concrete' : 'glass')

/** The fans of a cooling, from the left and top of the room: painted still in the room, their moving pictures are laid over them. */
export const COOLING_FANS = [12, 68, 135, 191].map((x) => ({ x, y: 50 }))
export const COOLING_FAN_PX = 50
/** Pictures of a fan, from one blade to the next. */
export const COOLING_FAN_TURNS = 4

/** A heap of rubble: an end of two cells, pieces of one cell, then another end, mirrored. */
export const RUBBLE = { ends: 5, endCells: 2, middles: 3 }
/** What the display lays on a heap and behind it. */
export const RUIN = { scars: 4, things: 7, thingPx: 40, weeds: 2, ivies: 2 }
/** Rows of the floor left free in front of a heap, and height of the heap in its middle. */
export const HEAP_PX = { foot: 53, height: 21 }
/** Where the sun comes in, from the left of a bare floor of two cells, and how far it goes. */
export const RAY_PX = { left: 19, width: 92 }
/** Pictures of the old fronts. */
export const FRONTS = { cracks: 3, ivies: 3, linen: 6, tiles: 2, statues: 2 }
/** Each pixel of a crown stands for a square of so many in the far view. */
export const FAR_CROWN_STEP = 8
export const CATS = 3
export const PARTITION_PX = 6
/** Where repairs stop on a bare floor: by kind of wall, and by the side of the ruined cell that has been repaired. */
export const EDGE_BAYS = ['window', 'arch', 'cellar', 'blank'] as const
export type EdgeBay = (typeof EDGE_BAYS)[number]
export const EDGE_SIDES = ['left', 'right'] as const
export type EdgeSide = (typeof EDGE_SIDES)[number]
/** A find is painted for the narrowest heap, and stands in the middle of its own. */
export const FIND_CELLS = 4
export const FIND_GLOW_PX = { width: 176, height: 76 }
/** The face of a clock on a roof, from the left and top of its crown, and the length of its hands. */
export const CLOCK = { x: 230, y: 104, hour: 13, minute: 20 }
