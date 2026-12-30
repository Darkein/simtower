import type { PolicyId } from './policies.ts'

export const PUBLICS = ['executive', 'tourist', 'retiree', 'student', 'family', 'artist'] as const
export type Public = (typeof PUBLICS)[number]

export type Noise = 'low' | 'medium' | 'high'
/** rental: tenants pay every day; hotel: guests pay per night; client: visitors pay per visit; project: ends the game. */
export type RoomUse = 'hall' | 'rental' | 'hotel' | 'client' | 'service' | 'project'
/** `ground`: from the ground floor up. `above`: from the first floor. */
export type FloorRule = 'any' | 'ground' | 'above' | 'basement' | 'hall'

export interface RoomSpec {
  width: number
  /** Floors taken, 1 when missing. */
  height?: number
  cost: number
  upkeep: number
  star: number
  use: RoomUse
  floors: FloorRule
  noise: Noise
  /** Tenants, guests or clients per day. */
  capacity: number
  /** Clients inside at the same time. */
  seats?: number
  /** Full rent per day, or price per guest or client. */
  income: number
  policy?: PolicyId
  /** Hotels: demand on a weekend night, in percent. 100 when missing. */
  weekendPercent?: number
  /** Hotels: the guests of a room come in together. */
  isGroup?: boolean
  /** How many usual rooms its cleaning is worth. 1 when missing. */
  cleanings?: number
  isFood?: boolean
  /** Opening periods in hours, picked with equal chances. */
  openings?: readonly (readonly [number, number])[]
  stayMinutes?: readonly [number, number]
  /** Shows: how long one lasts once the doors are closed. Everybody leaves at its end. */
  showMinutes?: number
  /** Full of water: it wears out faster, and always by its pipes. */
  isWet?: boolean
  /** Runs all day: it wears out like a home where people live, although nobody uses it. */
  isMachine?: boolean
  /** Nobody ever goes there: it needs no access. */
  isBuried?: boolean
}

const service = { use: 'service', noise: 'low', capacity: 0, income: 0 } as const
const project = { use: 'project', floors: 'above', noise: 'low', capacity: 0, income: 0, width: 10, height: 3, cost: 1_600_000, upkeep: 0, star: 5 } as const

export const ROOMS = {
  hall: { ...service, use: 'hall', floors: 'hall', width: 10, cost: 60_000, upkeep: 400, star: 1 },
  janitor: { ...service, floors: 'any', width: 4, cost: 30_000, upkeep: 300, star: 1 },
  technical: { ...service, floors: 'any', width: 4, cost: 40_000, upkeep: 300, star: 2 },
  security: { ...service, floors: 'any', width: 4, cost: 50_000, upkeep: 300, star: 2 },
  breakRoom: { ...service, floors: 'any', width: 4, cost: 30_000, upkeep: 400, star: 2 },
  garden: { ...service, floors: 'above', width: 6, cost: 30_000, upkeep: 300, star: 1 },
  parking: { ...service, floors: 'basement', width: 4, cost: 20_000, upkeep: 100, star: 2 },
  /** Entered by its lower floor. What it gives is in places.ts, like what a foundation carries. */
  cooling: { ...service, floors: 'basement', width: 10, height: 2, cost: 50_000, upkeep: 1_000, star: 1, isMachine: true },
  foundation: { ...service, floors: 'basement', width: 12, height: 2, cost: 50_000, upkeep: 0, star: 1, isBuried: true },
  office: { use: 'rental', floors: 'above', noise: 'low', width: 4, cost: 24_000, upkeep: 300, star: 1, capacity: 6, income: 1_900 },
  apartment: { use: 'rental', floors: 'above', noise: 'low', width: 4, cost: 22_000, upkeep: 200, star: 1, capacity: 3, income: 1_650 },
  headquarters: { use: 'rental', floors: 'above', noise: 'low', width: 12, cost: 160_000, upkeep: 2_000, star: 4, capacity: 40, income: 15_500, policy: 'businessDistrict' },
  /** Entered by its lower floor. */
  duplex: { use: 'rental', floors: 'ground', noise: 'low', width: 4, height: 2, cost: 52_000, upkeep: 450, star: 3, capacity: 5, income: 4_000 },
  studio: { use: 'rental', floors: 'above', noise: 'medium', width: 4, cost: 19_000, upkeep: 150, star: 1, capacity: 2, income: 1_450 },
  hotelRoom: { use: 'hotel', floors: 'above', noise: 'low', width: 3, cost: 18_000, upkeep: 350, star: 1, capacity: 2, income: 800 },
  suite: { use: 'hotel', floors: 'above', noise: 'low', width: 5, cost: 42_000, upkeep: 600, star: 3, capacity: 2, income: 1_850, policy: 'grandStanding' },
  familyRoom: { use: 'hotel', floors: 'above', noise: 'low', width: 4, cost: 26_000, upkeep: 450, star: 2, capacity: 4, income: 520, weekendPercent: 250, isGroup: true },
  hostel: { use: 'hotel', floors: 'above', noise: 'medium', width: 7, cost: 36_000, upkeep: 600, star: 3, capacity: 10, income: 290, isGroup: true, cleanings: 3 },
  cafe: {
    use: 'client', floors: 'any', noise: 'medium', width: 4, cost: 28_000, upkeep: 500, star: 1, capacity: 80, seats: 18, income: 30,
    isFood: true, openings: [[8, 10], [12, 14], [15, 18]], stayMinutes: [15, 35],
  },
  bakery: {
    use: 'client', floors: 'any', noise: 'medium', width: 4, cost: 26_000, upkeep: 450, star: 1, capacity: 110, seats: 16, income: 22,
    isFood: true, openings: [[7, 10], [11, 14], [16, 19]], stayMinutes: [5, 20],
  },
  restaurant: {
    use: 'client', floors: 'any', noise: 'high', width: 8, cost: 70_000, upkeep: 1_200, star: 2, capacity: 80, seats: 48, income: 70,
    isFood: true, openings: [[12, 14], [19, 21]], stayMinutes: [45, 80],
  },
  shop: {
    use: 'client', floors: 'any', noise: 'medium', width: 6, cost: 48_000, upkeep: 850, star: 1, capacity: 90, seats: 20, income: 45,
    openings: [[10, 13], [14, 19]], stayMinutes: [15, 40],
  },
  /** Suffers from a noisy neighbour. */
  clinic: {
    use: 'client', floors: 'any', noise: 'low', width: 5, cost: 45_000, upkeep: 800, star: 2, capacity: 50, seats: 12, income: 75,
    openings: [[9, 12], [14, 18]], stayMinutes: [20, 45],
  },
  coworking: {
    use: 'client', floors: 'above', noise: 'low', width: 8, cost: 75_000, upkeep: 1_200, star: 2, capacity: 100, seats: 64, income: 60,
    policy: 'innovation', openings: [[8, 11], [13, 15]], stayMinutes: [90, 200],
  },
  spa: {
    use: 'client', floors: 'any', noise: 'low', width: 8, cost: 80_000, upkeep: 1_400, star: 2, capacity: 60, seats: 28, income: 110,
    policy: 'wellness', openings: [[10, 13], [14, 19]], stayMinutes: [60, 120],
  },
  gallery: {
    use: 'client', floors: 'any', noise: 'low', width: 8, cost: 70_000, upkeep: 1_000, star: 2, capacity: 120, seats: 34, income: 45,
    policy: 'openTower', openings: [[10, 13], [14, 18]], stayMinutes: [30, 70],
  },
  conference: {
    use: 'client', floors: 'above', noise: 'medium', width: 16, cost: 185_000, upkeep: 2_400, star: 3, capacity: 120, seats: 80, income: 140,
    policy: 'connectedTower', openings: [[9, 11], [14, 16]], stayMinutes: [100, 180],
  },
  library: {
    use: 'client', floors: 'any', noise: 'low', width: 10, cost: 75_000, upkeep: 1_150, star: 3, capacity: 170, seats: 66, income: 32,
    policy: 'sharedKnowledge', openings: [[9, 12], [13, 18]], stayMinutes: [45, 120],
  },
  skyBar: {
    use: 'client', floors: 'above', noise: 'high', width: 10, cost: 125_000, upkeep: 2_000, star: 4, capacity: 100, seats: 72, income: 100,
    isFood: true, policy: 'skyView', openings: [[17, 22]], stayMinutes: [50, 100],
  },
  theater: {
    use: 'client', floors: 'any', noise: 'high', width: 20, cost: 260_000, upkeep: 5_200, star: 4, capacity: 200, seats: 120, income: 95,
    policy: 'livingStage', openings: [[14, 16], [19, 21]], stayMinutes: [90, 130],
  },
  /** The four great places also wait for a feat: see feats.ts. */
  cinema: {
    use: 'client', floors: 'ground', noise: 'high', width: 12, height: 2, cost: 170_000, upkeep: 3_400, star: 3, capacity: 220, seats: 110, income: 60,
    openings: [[14, 15], [17, 18], [20, 21]], showMinutes: 100,
  },
  pool: {
    use: 'client', floors: 'ground', noise: 'medium', width: 12, height: 2, cost: 190_000, upkeep: 4_200, star: 4, capacity: 200, seats: 80, income: 75,
    openings: [[9, 12], [14, 19]], stayMinutes: [60, 120], isWet: true,
  },
  departmentStore: {
    use: 'client', floors: 'ground', noise: 'medium', width: 10, height: 3, cost: 220_000, upkeep: 4_000, star: 4, capacity: 380, seats: 120, income: 48,
    openings: [[10, 13], [14, 20]], stayMinutes: [20, 55],
  },
  museum: {
    use: 'client', floors: 'ground', noise: 'low', width: 14, height: 2, cost: 240_000, upkeep: 3_600, star: 4, capacity: 240, seats: 110, income: 72,
    openings: [[10, 13], [14, 18]], stayMinutes: [50, 110],
  },
  worldSeat: project,
  palace: project,
  opera: project,
} as const satisfies Record<string, RoomSpec>

export type RoomType = keyof typeof ROOMS
export const ROOM_TYPES = Object.keys(ROOMS) as RoomType[]
export const roomSpec = (type: RoomType): RoomSpec => ROOMS[type]

/** Who lives, works or sleeps in the rooms that have occupants. */
export const OCCUPANTS: Partial<Record<RoomType, readonly Public[]>> = {
  office: ['executive'],
  headquarters: ['executive'],
  apartment: ['retiree', 'student', 'family'],
  duplex: ['family', 'retiree'],
  studio: ['artist'],
  hotelRoom: ['tourist'],
  suite: ['tourist'],
  familyRoom: ['family'],
  hostel: ['student'],
}

/** Where people live all year round. */
export const HOMES: readonly RoomType[] = ['apartment', 'duplex', 'studio']

/** Side by side at the same price, they have no wall between them. One right above another, they link their two floors. */
export const LINKED_ROOMS: readonly RoomType[] = [
  'cafe', 'bakery', 'restaurant', 'shop', 'office', 'gallery', 'spa', 'coworking', 'library', 'skyBar', 'garden', 'parking', 'janitor', 'technical', 'security', 'breakRoom',
]
/** On one floor. */
export const MAX_LINKED_ROOMS = 3
/** From the left of the room, where the stairs of a block hide the least. They go elsewhere when a flight is in the way. */
export const INNER_STAIRS_PLACE: Partial<Record<RoomType, number>> = {
  restaurant: 3, shop: 2, office: 1, gallery: 4, coworking: 4, library: 8, parking: 2, janitor: 2, technical: 1, breakRoom: 1,
}

export interface ShaftSpec {
  width: number
  levelsPerTick: number
  maxSpan: number
  maxCars: number
  carCapacity: number
  star: number
  cost: number
  costPerFloor: number
  costPerCar: number
  upkeepPerCar: number
}

export const SHAFTS = {
  standard: {
    width: 2, levelsPerTick: 2, maxSpan: 30, maxCars: 8, carCapacity: 20,
    star: 1, cost: 40_000, costPerFloor: 2_000, costPerCar: 15_000, upkeepPerCar: 200,
  },
  express: {
    width: 4, levelsPerTick: 4, maxSpan: Infinity, maxCars: 8, carCapacity: 40,
    star: 3, cost: 120_000, costPerFloor: 5_000, costPerCar: 40_000, upkeepPerCar: 500,
  },
  /** For the staff only. As quick as an express and cheap: otherwise one more team would always be the better buy. */
  service: {
    width: 2, levelsPerTick: 4, maxSpan: 45, maxCars: 4, carCapacity: 8,
    star: 1, cost: 10_000, costPerFloor: 500, costPerCar: 4_000, upkeepPerCar: 100,
  },
} as const satisfies Record<string, ShaftSpec>

export type ShaftKind = keyof typeof SHAFTS

export const STAIRS = { width: 2, ticksPerLevel: 3, cost: 5_000, upkeep: 20 } as const

export const SLAB_COST_PER_CELL = 300
export const HALL_LEVEL_STEP = 15
export const IMPATIENT_AFTER_TICKS = 5
export const FURIOUS_AFTER_TICKS = 10
