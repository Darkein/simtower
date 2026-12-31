import type { BuildCommand } from '../sim/commands.ts'
import { at } from '../sim/time.ts'
import { HOMES, roomSpec, type Public, type RoomType } from './catalog.ts'
import { RELAXED_RULES } from './demanding.ts'
import type { Vocation } from './policies.ts'

export const PLACE_IDS = ['city', 'sea', 'mountain', 'desert', 'oldTown'] as const
export type PlaceId = (typeof PLACE_IDS)[number]

type StartOf<Type extends BuildCommand['type']> = Omit<Extract<BuildCommand, { type: Type }>, 'type'>

/** One of the buildings of a place. They stand from left to right, with a street of at least one cell between two of them. */
export interface Outline {
  /** Where all of these are, and what its rooms and its shafts have too, are counted from the left of the ground. */
  x: number
  width: number
  /** Over the ground floor. */
  floors: number
  basements: number
  /** Cell of the entrance: those who live or work here come in and leave by it. */
  doorX: number
  /** Floors already there at the start, from wall to wall and free of charge. Missing: none. */
  standing?: { bottom: number; top: number }
  /** No floor may be added to those that stand. */
  isFixed?: boolean
  /** Already there at the start. */
  rooms?: readonly StartOf<'buildRoom'>[]
  shafts?: readonly StartOf<'buildShaft'>[]
}

/** In cells from the left of the ground, and in floors. */
export interface FloorArea {
  x: number
  width: number
  bottom: number
  top: number
}

/** What something does to the rooms on its left and on its right, never to those above or below. */
export interface TouchEffect {
  /** How far it reaches on each side, inside the walls. Missing: only the rooms right beside it. */
  cells?: number
  /** Points for each heap that reaches a room. Those of a find count once, however many are there, like all that follows. */
  mood: number
  /** Share of the usual demand of these publics. */
  demandPercent?: Partial<Record<Public, number>>
  /** Share of the usual sales of a room that receives clients. */
  salesPercent?: number
}

/** Heaps one floor high that fill the ground and the floors that stand at the start, except where something is built. Nothing is built on them. */
export interface Rubble {
  width: { min: number; max: number }
  /** To clear a cell on the ground floor or lower, then for each floor above. The star changes nothing: it would pay to clear all before the next one. */
  costPerCell: number
  costPerFloor: number
  /** In a relaxed game. */
  effect: TouchEffect
  /** Without rubble at the start. */
  free: readonly FloorArea[]
}

export const FIND_KINDS = ['fresco', 'fireplace', 'vault'] as const
export type FindKind = (typeof FIND_KINDS)[number]

/** Hidden under some heaps. All kinds do the same. */
export interface Finds {
  count: number
  minPerOutline: number
  /** One of them is under one of so many heaps, the nearest to the entrance from the ground floor up: where a player begins. */
  nearEntrance: number
  /** What the town gives for one of them, whatever the star. */
  gift: number
  effect: TouchEffect
}

export interface Place {
  id: PlaceId
  width: number
  floors: number
  basements: number
  /** The buildings of this place, inside this ground: nothing is built out of their walls. Missing: a single one, over the whole ground. */
  outlines?: readonly Outline[]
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
  rubble?: Rubble
  /** Only under rubble. */
  finds?: Finds
  /** Rooms that cannot be built in the places that do not list them. */
  ownRooms?: readonly RoomType[]
  /** Towers to finish, anywhere, before building here. */
  opensAfter: number
  isHard?: boolean
}

/** An old building, whole and closed: its walls take nothing more. */
const oldBuilding = (x: number, width: number, floors: number, basements: number, doorX = x + width / 2): Outline => ({
  x, width, floors, basements, doorX, standing: { bottom: -basements, top: floors }, isFixed: true,
})

/** As wide as an elevator. */
const stairwell = (x: number, floors: number, basements: number): FloorArea => ({ x, width: 2, bottom: -basements, top: floors })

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
  oldTown: {
    id: 'oldTown', width: 205, floors: 15, basements: 3, hallX: 97, streetNoiseUpTo: 0, upkeepPercent: 100, opensAfter: 1, isHard: true,
    favoredPercent: { tourist: 130, artist: 130 }, localVocation: 'culture',
    outlines: [
      // Market halls, merchant's house, bell tower.
      oldBuilding(0, 44, 4, 1), oldBuilding(49, 24, 10, 1), oldBuilding(78, 12, 14, 0),
      // Palazzo, with the entrance hall, then hospice and convent.
      oldBuilding(95, 30, 11, 3, 102), oldBuilding(130, 30, 12, 2), oldBuilding(165, 40, 9, 2),
    ],
    rubble: {
      width: { min: 4, max: 6 }, costPerCell: 1_700, costPerFloor: 400, effect: RELAXED_RULES.rubble,
      free: [
        // The old stairwells, on the side of the palazzo, then its ground floor.
        stairwell(42, 4, 1), stairwell(71, 10, 1), stairwell(88, 14, 0), stairwell(95, 11, 3), stairwell(130, 12, 2), stairwell(165, 9, 2),
        { x: 97, width: 28, bottom: 0, top: 0 },
      ],
    },
    // To look for a find costs more than its gift, even in the smallest building: a dearer gift needs a dearer rubble.
    finds: { count: 15, minPerOutline: 2, nearEntrance: 2, gift: 120_000, effect: { cells: 12, mood: 8, salesPercent: 200 } },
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
