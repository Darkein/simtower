import type { PlaceId } from '../../../src/data/places.ts'
import { paintCity } from './city.ts'
import { paintDesert } from './desert.ts'
import type { NewPicture, Pictures } from './inkPixels.ts'
import { paintMountain } from './mountain.ts'
import { paintOldTown } from './oldTown.ts'
import { paintSea } from './sea.ts'

export const PAINTERS: Record<PlaceId, (picture: NewPicture) => Pictures> = { city: paintCity, sea: paintSea, mountain: paintMountain, desert: paintDesert, oldTown: paintOldTown }
