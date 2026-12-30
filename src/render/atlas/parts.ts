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

/** Pieces of a heap of rubble, one cell each, between its two ends. */
export const RUBBLE_MIDDLES = 3
/** A find is painted for the narrowest heap, and stands in the middle of its own. */
export const FIND_CELLS = 4
export const FIND_GLOW_PX = { width: 192, height: 90 }
