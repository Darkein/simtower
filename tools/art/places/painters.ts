import type { PlaceId } from '../../../src/data/places.ts'
import { paintCity } from './city.ts'
import { paintDesert } from './desert.ts'
import type { NewPicture, Pictures } from './inkPixels.ts'
import { paintMountain } from './mountain.ts'
import { paintSea } from './sea.ts'

// Borrowed from the city until the old town is drawn.
export const PAINTERS: Record<PlaceId, (picture: NewPicture) => Pictures> = { city: paintCity, sea: paintSea, mountain: paintMountain, desert: paintDesert, oldTown: paintCity }
