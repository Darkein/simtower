import type { PlaceId } from '../../data/places.ts'
import type { TowerAtlas } from './loadAtlas.ts'

/** The name of a part of the tower, in the materials of this place when it has its own. See README.md. */
export function partName(atlas: TowerAtlas, place: PlaceId, name: string, moment: 'day' | 'night'): string {
  const own = `${place}.${name}.${moment}`
  return atlas.part(own) ? own : `${name}.${moment}`
}
