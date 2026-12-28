import type { RequestTemplate } from '../sim/requestTypes.ts'
import { roomSpec, type RoomType } from './catalog.ts'

/** What the staff does, in the order of their roles in the simulation and of their kinds on screen. */
export const JOBS = ['cleaner', 'technician', 'guard', 'receptionist', 'server', 'clerk'] as const
export type Job = (typeof JOBS)[number]

/** Those who are paid, complain and go on strike together. */
export const TRADES = ['front', 'cleaning', 'technical', 'service', 'sales'] as const
export type Trade = (typeof TRADES)[number]
export const TRADE_OF_JOB: Record<Job, Trade> = {
  receptionist: 'front', guard: 'front', cleaner: 'cleaning', technician: 'technical', server: 'service', clerk: 'sales',
}
/** Who ends each incident. The others end by themselves. */
export const JOB_OF_INCIDENT: Partial<Record<RequestTemplate, Job>> = {
  waterLeak: 'technician', powerCut: 'technician', brokenCar: 'technician', noiseComplaint: 'guard', crowd: 'guard', inspection: 'cleaner',
}

/** Hours of the day, half hours included. */
export interface Shift {
  from: number
  to: number
}

export interface TeamSpec {
  job: Job
  usual: number
  /** Only where the player chooses the size of the team. */
  min?: number
  max?: number
  /** Missing where the opening hours decide. */
  shifts?: readonly Shift[]
}

export const TEAMS: Partial<Record<RoomType, TeamSpec>> = {
  hall: { job: 'receptionist', usual: 1, min: 0, max: 4, shifts: [{ from: 7, to: 15 }, { from: 12, to: 21 }] },
  janitor: { job: 'cleaner', usual: 3, min: 1, max: 4, shifts: [{ from: 5.5, to: 14 }, { from: 11, to: 19.5 }] },
  technical: { job: 'technician', usual: 2, min: 1, max: 3, shifts: [{ from: 7, to: 15 }, { from: 14, to: 22 }] },
  security: { job: 'guard', usual: 2, shifts: [{ from: 7, to: 15 }, { from: 14, to: 22 }] },
  cafe: { job: 'server', usual: 2 },
  restaurant: { job: 'server', usual: 4 },
  skyBar: { job: 'server', usual: 4 },
  shop: { job: 'clerk', usual: 2 },
  bakery: { job: 'clerk', usual: 2 },
  clinic: { job: 'clerk', usual: 2 },
  coworking: { job: 'clerk', usual: 2 },
  spa: { job: 'clerk', usual: 3 },
  gallery: { job: 'clerk', usual: 2 },
  conference: { job: 'clerk', usual: 4 },
  library: { job: 'clerk', usual: 2 },
  theater: { job: 'clerk', usual: 6 },
  cinema: { job: 'clerk', usual: 5 },
  pool: { job: 'clerk', usual: 5 },
  departmentStore: { job: 'clerk', usual: 7 },
  museum: { job: 'clerk', usual: 5 },
}
const HOURS_BEFORE_OPENING = 0.5

/** Rooms where only the staff goes. */
export const STAFF_ROOMS: readonly RoomType[] = ['janitor', 'technical', 'security', 'breakRoom']

/** Rooms with clients have a single shift, from half an hour before they open to the end of the last show if there are some. */
export function shiftsOf(type: RoomType): readonly Shift[] {
  const { shifts } = TEAMS[type] ?? {}
  if (shifts) return shifts
  const { openings = [], showMinutes = 0 } = roomSpec(type)
  return openings.length === 0 ? [] : [{ from: openings[0][0] - HOURS_BEFORE_OPENING, to: openings.at(-1)![1] + showMinutes / 60 }]
}

export const PAYS = ['low', 'normal', 'high'] as const
export type Pay = (typeof PAYS)[number]
/** Percent of the going rate, and what it does to the morale. */
export const PAY_LEVELS: Record<Pay, { percent: number; morale: number }> = {
  low: { percent: 85, morale: -25 },
  normal: { percent: 100, morale: 0 },
  high: { percent: 120, morale: 12 },
}
export const PAY_CHANGE_HOUR = 6

/** Euros per person and per day at the first star, then the going rate of each star in percent. */
const BASE_WAGES: Record<Job, number> = { cleaner: 210, technician: 320, guard: 260, receptionist: 200, server: 180, clerk: 200 }
const WAGE_PERCENT = [100, 120, 150, 190, 220] as const

export const wageOf = (job: Job, star: number, pay: Pay) => Math.round((BASE_WAGES[job] * WAGE_PERCENT[star - 1] * PAY_LEVELS[pay].percent) / 10_000)

/** Work of one person in a normal day. In the rooms with clients, the capacity decides. */
export const NORMAL_WORK = { cleaner: 15, technician: 6, receptionist: 700 } as const satisfies Partial<Record<Job, number>>

export const MORALE = {
  start: 54,
  /** Share of the way done at each end of service. */
  stepPercent: 33,
  loadMax: 25,
  /** Percent of the normal work where the load weighs the most. It starts to weigh at 100. */
  overload: 150,
  waitsMax: 15,
  breakRoom: 16,
  unpaid: -30,
  /** Under this, people resign and trades give a strike notice. */
  angry: 40,
} as const
export const RESIGN_PERCENT = 15
export const HIRING_DAYS = { usual: 1, lowPay: 3 }
/** Minutes before the team of a new room comes in. */
export const FIRST_ARRIVAL = { min: 10, max: 50 }
export const BREAK_MINUTES = 30
export const BREAK_AFTER_HOURS = 4
export const BREAK_ROOM = { people: 40, floors: 15 }

export const STRIKE = {
  noticeHour: 20,
  /** From the evening of the notice to the first morning without them. */
  delayHours: 34,
  days: 3,
  minPeople: 3,
  /** The expected morale that ends a notice or a strike. */
  peace: 50,
  mood: -4,
  resignOneIn: 4,
  restDays: 10,
  payLockDays: 12,
  picketHours: { from: 8, to: 18 },
} as const
/** After the second star, and when an older game is opened: neither notice, nor resignation, nor wear, nor new trouble. */
export const CALM_DAYS = 6

export const RECEPTION = {
  perMinute: 3,
  /** With nobody at the desk. */
  alonePerMinute: 1,
  freeMinutes: 5,
  moodPerMinute: 2,
  moodMax: 20,
  /** A longer queue sends people away at once. */
  leaveAfterMinutes: 30,
} as const

export const WEAR = {
  roomPerDay: 4,
  wetPercent: 175,
  boardingsPerPoint: 90,
  maintainFrom: 50,
  breakFrom: 55,
  max: 100,
  maintenanceMinutes: 30,
  /** Chance per day that a small breakdown left alone becomes a leak or a power cut. */
  worsenPercent: 30,
  roomsPerTechnicalRoom: 120,
} as const

export const CONTRACTOR = { smallPrice: 500, hours: 3, morePerCallPercent: 50, maxPercent: 1000, memoryDays: 9, wearLeftPercent: 50 } as const
