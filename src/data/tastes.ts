import { REACHABLE_FLOORS } from './balance.ts'
import type { Public, RoomType } from './catalog.ts'

/** Things that people like to have in the tower: rooms that offer them, and how many floors away they still count. */
export const AMENITIES = {
  cafe: { rooms: ['cafe', 'bakery'], floors: 10 },
  restaurant: { rooms: ['restaurant'], floors: REACHABLE_FLOORS },
  garden: { rooms: ['garden'], floors: REACHABLE_FLOORS },
  shop: { rooms: ['shop', 'departmentStore'], floors: REACHABLE_FLOORS },
  workspace: { rooms: ['coworking', 'library'], floors: REACHABLE_FLOORS },
  gallery: { rooms: ['gallery'], floors: REACHABLE_FLOORS },
  skyBar: { rooms: ['skyBar'], floors: REACHABLE_FLOORS },
  show: { rooms: ['theater'], floors: REACHABLE_FLOORS },
} as const satisfies Record<string, { rooms: readonly RoomType[]; floors: number }>

export type Amenity = keyof typeof AMENITIES
export const AMENITY_NAMES = Object.keys(AMENITIES) as Amenity[]
export type Sought = Amenity | 'shortTrips' | 'parking' | 'highRoom' | 'calm' | 'lowPrice'
export type Rejected = 'wait' | 'noise' | 'dirt' | 'walk' | 'highPrice' | 'heat'

export const TASTES: Record<Public, { seeks: readonly Sought[]; rejects: readonly Rejected[] }> = {
  executive: { seeks: ['shortTrips', 'cafe', 'parking'], rejects: ['wait', 'noise'] },
  tourist: { seeks: ['highRoom', 'restaurant', 'skyBar'], rejects: ['dirt'] },
  retiree: { seeks: ['calm', 'garden', 'show'], rejects: ['wait', 'walk', 'heat'] },
  student: { seeks: ['lowPrice', 'workspace', 'cafe'], rejects: ['highPrice'] },
  family: { seeks: ['garden', 'shop', 'parking'], rejects: ['noise', 'heat'] },
  artist: { seeks: ['gallery', 'cafe', 'garden'], rejects: ['highPrice'] },
}
