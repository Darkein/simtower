import type { Public } from './catalog.ts'
import type { Vocation } from './policies.ts'

export const PLACE_IDS = ['city', 'sea', 'mountain'] as const
export type PlaceId = (typeof PLACE_IDS)[number]

export interface Place {
  id: PlaceId
  width: number
  floors: number
  basements: number
  /** Position of the entrance hall. */
  hallX: number
  favoredPercent: Partial<Record<Public, number>>
  /** The rooms unlocked by the policies of this vocation earn more here. */
  localVocation: Vocation
  /** Highest floor reached by the noise of the street, 0 when there is none. */
  streetNoiseUpTo: number
  upkeepPercent: number
  /** Tourists come in waves: one high season, then one low season. */
  hasSeasons?: boolean
  hasStorms?: boolean
  hotelViewMood?: number
  residentMood?: number
}

export const PLACES: Record<PlaceId, Place> = {
  city: {
    id: 'city', width: 56, floors: 80, basements: 10, hallX: 23, streetNoiseUpTo: 5, upkeepPercent: 100,
    favoredPercent: { executive: 130, student: 130 }, localVocation: 'business',
  },
  sea: {
    id: 'sea', width: 140, floors: 30, basements: 2, hallX: 65, streetNoiseUpTo: 0, upkeepPercent: 100,
    favoredPercent: { tourist: 130, family: 130 }, localVocation: 'tourism', hasSeasons: true, hotelViewMood: 8,
  },
  mountain: {
    id: 'mountain', width: 100, floors: 45, basements: 5, hallX: 45, streetNoiseUpTo: 0, upkeepPercent: 115,
    favoredPercent: { artist: 130, retiree: 130 }, localVocation: 'culture', hasStorms: true, residentMood: 5,
  },
}

export const LOCAL_INCOME_PERCENT = 125

export const SEASON_DAYS = 15
export const HIGH_SEASON_PERCENT = 140
export const LOW_SEASON_PERCENT = 60
/** Days between two storms. */
export const STORM_INTERVAL = { min: 8, max: 16 }
export const STORM_VISITORS_PERCENT = 50
