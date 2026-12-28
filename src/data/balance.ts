import type { Public, RoomType } from './catalog.ts'

export type Price = 'low' | 'normal' | 'high'

/** Percentages applied to demand and income for each price. */
export const PRICES: Record<Price, { demand: number; income: number; mood: number }> = {
  low: { demand: 140, income: 70, mood: 8 },
  normal: { demand: 100, income: 100, mood: 0 },
  high: { demand: 70, income: 135, mood: -8 },
}

export const START_MONEY = 500_000

/** Price of the works from 1 to 5 stars: craftsmen charge more to a famous tower. */
export const WORKS_PERCENT = [100, 125, 180, 255, 300] as const

/**
 * People who want each room type, for the whole tower, from 1 to 5 stars.
 * Shared between all the rooms of the type: building more of them does not create demand.
 */
export const DEMAND: Partial<Record<RoomType, Partial<Record<Public, readonly number[]>>>> = {
  office: { executive: [36, 120, 300, 620, 1050] },
  headquarters: { executive: [0, 0, 0, 340, 720] },
  apartment: { retiree: [20, 60, 130, 260, 450], student: [14, 45, 100, 200, 350], family: [14, 45, 100, 200, 350] },
  duplex: { family: [0, 0, 6, 16, 32], retiree: [0, 0, 4, 12, 24] },
  studio: { artist: [10, 40, 110, 220, 380] },
  hotelRoom: { tourist: [28, 100, 230, 380, 610] },
  suite: { tourist: [0, 0, 60, 120, 200] },
  familyRoom: { family: [0, 30, 70, 120, 190] },
  hostel: { student: [0, 0, 100, 180, 300] },
  cafe: {
    executive: [40, 110, 220, 400, 650], tourist: [50, 110, 230, 400, 650], retiree: [30, 60, 110, 200, 330],
    student: [20, 50, 110, 200, 330], family: [10, 30, 60, 110, 180], artist: [10, 40, 90, 160, 260],
  },
  bakery: {
    executive: [25, 60, 120, 220, 350], tourist: [15, 40, 90, 160, 260], retiree: [40, 85, 150, 270, 430],
    student: [20, 45, 90, 160, 260], family: [45, 95, 180, 320, 500], artist: [10, 30, 60, 110, 180],
  },
  restaurant: {
    executive: [0, 90, 200, 350, 550], tourist: [0, 130, 280, 480, 780], retiree: [0, 50, 100, 180, 300], family: [0, 40, 90, 160, 260],
  },
  shop: {
    executive: [20, 50, 110, 200, 330], tourist: [60, 140, 300, 500, 800], retiree: [30, 70, 130, 230, 380],
    student: [10, 30, 60, 100, 160], family: [30, 80, 170, 300, 480],
  },
  clinic: { retiree: [0, 45, 90, 160, 250], family: [0, 35, 70, 125, 200] },
  coworking: { executive: [0, 200, 400, 650, 1000], student: [0, 60, 140, 240, 380] },
  conference: { executive: [0, 0, 300, 600, 1000] },
  spa: { tourist: [0, 80, 180, 300, 480], retiree: [0, 50, 110, 190, 300] },
  skyBar: { tourist: [0, 0, 0, 350, 700], executive: [0, 0, 0, 150, 300] },
  gallery: { tourist: [0, 90, 200, 320, 500], retiree: [0, 90, 190, 310, 480], artist: [0, 60, 140, 230, 360] },
  library: { student: [0, 0, 250, 420, 680], retiree: [0, 0, 150, 250, 400], family: [0, 0, 120, 200, 320] },
  theater: { retiree: [0, 0, 0, 300, 600], tourist: [0, 0, 0, 200, 400], family: [0, 0, 0, 150, 300], artist: [0, 0, 0, 100, 200] },
  cinema: { student: [0, 0, 140, 240, 390], family: [0, 0, 120, 210, 340], artist: [0, 0, 40, 70, 110], tourist: [0, 0, 30, 60, 100] },
  pool: { family: [0, 0, 0, 180, 300], retiree: [0, 0, 0, 140, 240] },
  departmentStore: { tourist: [0, 0, 0, 330, 540], family: [0, 0, 0, 230, 380], executive: [0, 0, 0, 60, 100] },
  museum: { tourist: [0, 0, 0, 180, 300], retiree: [0, 0, 0, 130, 220], family: [0, 0, 0, 90, 150] },
}
export const LAST_STAR = 5
export const WEEKEND_VISITORS_PERCENT: Record<Public, number> = {
  executive: 50, tourist: 130, retiree: 110, student: 110, family: 160, artist: 110,
}

/** Places of cafés and restaurants that visitors may book: the others wait for the people of the tower. */
export const VISITORS_FOOD_PERCENT = 65

/** Demand multiplier for ratings 1 to 5, linear in between. */
export const RATING_DEMAND = [0.4, 0.65, 1, 1.3, 1.6] as const
export const REPUTATION_DEMAND = [0.7, 0.85, 1, 1.15, 1.3] as const

/** The rating given by somebody in this mood. */
export const ratingFrom = (mood: number) => 1 + mood / 25
export const START_RATING = 3.5
export const RATING_WEIGHT = 0.08
export const REVIEW_PERCENT = 20
export const ANGRY_REVIEW_PERCENT = 40
export const ANGRY_MOOD = 40

export const MOOD = {
  start: 60,
  /** For each elevator taken; the sign of impatience appears at the same moment. */
  waitFreeMinutes: 5,
  waitPerMinute: 2,
  waitMaxPerTrip: 40,
  walkFreeCells: 40,
  walkCellsPerPoint: 5,
  walkMax: 15,
  dirty: 15,
  noise: { low: 0, medium: 5, high: 12 },
  sought: 8,
  soughtMax: 24,
  /** Of a room with clients: a team in better spirits than usual serves better, and the other way round. */
  service: { max: 8, moralePerPoint: 2 },
  rejectedPercent: 150,
} as const

export const SHORT_TRIP_MINUTES = 30
export const HIGH_FLOOR = 10
/** Farther rooms take more than 15 minutes to reach. */
export const REACHABLE_FLOORS = 20
export const NOISE_CELLS = 5
export const GARDEN_FLOORS = 5
export const PARKING_PLACES = 8

export const CLEANING_MINUTES = 16
/** Rooms done before a cleaner goes back to fill the cart: a far janitor room costs more. */
export const ROOMS_PER_CART = 8
/** Tenants at home do not mind a cleaner between these hours. */
export const HOME_CLEANING_HOURS = { from: 9, to: 18 }
/** Once the guests have left. */
export const HOTEL_CLEANING_FROM = 11
export const TECHNICAL_ROOM_CARS = 10
export const DIRT_PER_DAY = 40
export const DIRTY_FROM = 80

export const REPAIR_MINUTES = 30
/** Before this star, nothing wears out, and the only possible incident is an inspection. */
export const TROUBLE_STAR = 2
export const BREAKDOWN_HOURS = { from: 8, to: 20 }
export const BREAKDOWN_MOOD = -4

/** Weighs on the mood of somebody who comes and finds no free place. */
export const FULL_MOOD = -10

export const OVERDRAFT_LIMIT = -50_000
export const LOAN_TARGET = 40_000
export const LOAN_MAX_DEBT = 90_000
export const LOAN_DELAY_DAYS = 9
export const LOAN_REPAY_PERCENT = 20
export const DEMOLITION_REFUND_PERCENT = 50

export interface StarRule {
  population: number
  reputation: number
  needsSecurity?: boolean
  /** At least one car, all of them covered by technical rooms. */
  needsMaintenance?: boolean
  usedFloors?: number
  staffMorale?: number
}

/** Conditions to reach each star. */
export const STAR_RULES: Record<number, StarRule> = {
  2: { population: 150, reputation: 3 },
  3: { population: 500, reputation: 3.3, needsSecurity: true },
  4: { population: 1_200, reputation: 3.6, needsMaintenance: true, staffMorale: 50 },
  5: { population: 2_500, reputation: 4, usedFloors: 20, staffMorale: 60 },
}
