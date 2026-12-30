import { at } from '../sim/time.ts'
import { HOMES, roomSpec, type Public, type RoomType } from './catalog.ts'
import { RELAXED_RULES } from './demanding.ts'
import type { Vocation } from './policies.ts'

export const PLACE_IDS = ['city', 'sea', 'mountain', 'desert'] as const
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
  /** Highest floor reached by the noise of the street in a relaxed game, 0 when there is none. */
  streetNoiseUpTo: number
  upkeepPercent: number
  /** Tourists come in waves: one high season, then one low season. */
  hasSeasons?: boolean
  hasStorms?: boolean
  hotelViewMood?: number
  residentMood?: number
  /** Too hot while the sun is up: points of mood lost in a relaxed game, and share of the clients of the afternoon, in a room without any coolness. */
  heat?: { mood: number; lostClientsPercent: number }
  /** People come by car: points of mood lost by a car owner who looks for a place in vain, once car parks are unlocked. */
  cars?: { mood: number }
  /** Floors that the ground carries over the ground floor, then those that each foundation adds. */
  foundations?: { freeFloors: number; floorsEach: number }
  /** Rooms that cannot be built in the places that do not list them. */
  ownRooms?: readonly RoomType[]
  /** Towers to finish, anywhere, before building here. */
  opensAfter: number
  isHard?: boolean
}

export const PLACES: Record<PlaceId, Place> = {
  city: {
    id: 'city', width: 64, floors: 80, basements: 10, hallX: 23, streetNoiseUpTo: RELAXED_RULES.streetNoiseUpTo, upkeepPercent: 100, opensAfter: 0,
    favoredPercent: { executive: 130, student: 130 }, localVocation: 'business',
  },
  sea: {
    id: 'sea', width: 140, floors: 30, basements: 2, hallX: 65, streetNoiseUpTo: 0, upkeepPercent: 120, opensAfter: 0,
    favoredPercent: { tourist: 130, family: 130 }, localVocation: 'tourism', hasSeasons: true, hotelViewMood: 8,
  },
  mountain: {
    id: 'mountain', width: 100, floors: 45, basements: 5, hallX: 45, streetNoiseUpTo: 0, upkeepPercent: 115, opensAfter: 0,
    favoredPercent: { artist: 130, retiree: 130 }, localVocation: 'culture', hasStorms: true, residentMood: 5,
  },
  desert: {
    id: 'desert', width: 90, floors: 60, basements: 4, hallX: 40, streetNoiseUpTo: 0, upkeepPercent: 100, opensAfter: 1, isHard: true,
    favoredPercent: { executive: 130, tourist: 130 }, localVocation: 'business', ownRooms: ['cooling', 'foundation'],
    heat: { mood: RELAXED_RULES.heatMood, lostClientsPercent: 50 }, cars: { mood: 8 }, foundations: { freeFloors: 12, floorsEach: 12 },
  },
}

/** A room that a place keeps for itself exists nowhere else. */
export const hasRoomType = (place: Pick<Place, 'ownRooms'>, type: RoomType): boolean =>
  place.ownRooms?.includes(type) || !PLACE_IDS.some((id) => PLACES[id].ownRooms?.includes(type))

export const LOCAL_INCOME_PERCENT = 125

/** The sky and the heat follow the same sun. */
export const SUN_HOURS = { rise: at(5, 45), set: at(20, 30) }

/** When the heat keeps clients away. */
export const HOT_HOURS = { from: at(13), to: at(17) }
/** Cells of rooms that one cooling keeps at 100 %. */
export const COOLING_CELLS = 150
/** Those that the player may serve first. The rooms of a group always have the same coolness. */
export const COOLING_GROUPS = ['clients', 'offices', 'hotel', 'homes'] as const
export type CoolingGroup = (typeof COOLING_GROUPS)[number]
/** From these percents on, a room is mild, then cool. */
export const COOLNESS_LEVELS = { mild: 40, cool: 80 }
/** In a cool room, one happy review in so many is about it. */
export const COOL_REVIEW_ONE_IN = 4

/** Nothing for the rooms that need no coolness. */
export function coolingGroupOf(type: RoomType): CoolingGroup | undefined {
  const { use } = roomSpec(type)
  if (use === 'client') return 'clients'
  if (use === 'hotel') return 'hotel'
  if (use !== 'rental') return undefined
  return HOMES.includes(type) ? 'homes' : 'offices'
}

export const SEASON_DAYS = 15
export const HIGH_SEASON_PERCENT = 120
