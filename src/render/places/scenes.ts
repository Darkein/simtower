import type { PlaceId } from '../../data/places.ts'
import { CITY_SCENE } from './city.ts'
import { DESERT_SCENE } from './desert.ts'
import { MOUNTAIN_SCENE } from './mountain.ts'
import { OLD_TOWN_SCENE } from './oldTown.ts'
import type { PlaceScene } from './scenery.ts'
import { SEA_SCENE } from './sea.ts'

export const SCENES: Record<PlaceId, PlaceScene> = {
  city: CITY_SCENE, sea: SEA_SCENE, mountain: MOUNTAIN_SCENE, desert: DESERT_SCENE, oldTown: OLD_TOWN_SCENE,
}
