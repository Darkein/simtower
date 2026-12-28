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
