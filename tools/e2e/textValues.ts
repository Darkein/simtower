/** The longest values of the game, put in the status that the interface receives. */
import { readFileSync } from 'node:fs'
import { STAR_RULES } from '../../src/data/balance.ts'
import type { RoomType } from '../../src/data/catalog.ts'
import { guideStepIndex, type GuideStep, type Novelty } from '../../src/data/guide.ts'
import type { Condition } from '../../src/sim/progress.ts'
import type { RequestKind, RequestTemplate } from '../../src/sim/requestTypes.ts'
import { fromSaveFile, loadWorld, saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY } from '../../src/sim/time.ts'
import type { Ledger } from '../../src/sim/world.ts'
import type { GameStatus, RequestView, RoomDetail, ShaftDetail } from '../../src/worker/protocol.ts'

/** What a test shows instead of the real status. The detail completes the real one. */
export type Fake = Partial<Omit<GameStatus, 'detail'>> & { detail?: Partial<RoomDetail> | Partial<ShaftDetail> }

/* ---------- the tower ---------- */

export const MONEY = 12_345_678
const DEBT = -1_234_567
/** The best days of a finished tower, with the works of its great project. */
const BUSY_DAY: Ledger = { rents: 687_654, hotel: 787_654, clients: 387_654, rewards: 126_000, loan: 0, upkeep: -287_654, construction: -4_845_000, repayment: -120_000 }

/** A finished tower, richer than any player. */
export function richSave(): string {
  const world = loadWorld(fromSaveFile(readFileSync('sauvegardes/grand-projet.json', 'utf8')).data)
  world.money = MONEY
  return toSaveFile(saveWorld(world), new Simulation(world).hash())
}

/** What the next star asks for, almost reached. */
export function starFake(star: number): Fake {
  const { population, reputation, needsSecurity, needsMaintenance, usedFloors } = STAR_RULES[star + 1]
  const conditions: Condition[] = [
    { name: 'population', value: population - 1, goal: population, isDone: false }, { name: 'reputation', value: reputation - 0.1, goal: reputation, isDone: false },
  ]
  if (needsSecurity) conditions.push({ name: 'security', value: 0, goal: 1, isDone: false })
  if (needsMaintenance) conditions.push({ name: 'maintenance', value: 12, goal: 48, isDone: false })
  if (usedFloors) conditions.push({ name: 'floors', value: usedFloors - 1, goal: usedFloors, isDone: false })
  return { star, conditions, project: undefined }
}

/* ---------- requests ---------- */

const NOBODY = 9999
/** A room of the save, in every sheet. */
const ROOM_ID = 40
/** Ten days after the save. */
const LAST_DAY = 150
function requestOf(id: number, kind: RequestKind, template: RequestTemplate, details: Partial<RequestView> = {}): RequestView {
  return {
    id, kind, template, createdAt: 0, expiresAt: LAST_DAY * TICKS_PER_DAY, isAccepted: false, room: NOBODY, shaft: NOBODY, level: 0, amount: 12, cost: 0,
    reward: { money: 120_000, mood: 8, attendance: 15, days: 3 }, ...details,
  }
}
export const INCIDENTS = [
  requestOf(901, 'incident', 'brokenCar', { shaft: 0, cost: 12_500, repair: 'nobody' }),
  requestOf(902, 'incident', 'inspection', { room: 40, cost: 12_500 }),
  requestOf(903, 'incident', 'powerCut', { room: 60, level: 30, cost: 12_500, repair: 'nobody' }),
  requestOf(904, 'incident', 'lostItem', { public: 'retiree', cost: 12_500 }),
  requestOf(905, 'incident', 'noiseComplaint', { room: 80, level: 25, cost: 12_500 }),
]
/** What a technician does about each, at the lowest floor: the longest one to say. */
export const REPAIRS = (['nobody', 'planned', 'coming', 'repairing'] as const).map((repair, index) => requestOf(906 + index, 'incident', 'waterLeak', { room: ROOM_ID, repair, cost: 12_500 }))
export const WISHES = [
  requestOf(911, 'opportunity', 'sportsTeam', { level: 70 }), requestOf(912, 'demand', 'restaurantNearHotel', { level: 80, public: 'tourist' }),
  requestOf(913, 'desire', 'artistGarden', { level: 60, public: 'artist' }), requestOf(914, 'story', 'salome1', { level: 50 }), requestOf(915, 'story', 'bruno3', { amount: 45 }),
]
const PAST = [...INCIDENTS, ...WISHES].map((request, index) => ({ ...request, tick: 1000, isDone: index % 2 === 1 }))

/* ---------- three situations ---------- */

export const RICH: Fake = {
  ledgers: Array.from({ length: 4 }, () => BUSY_DAY),
  debt: 500_000, averageWait: 12.3, requests: [], closedRequests: [], project: { room: 'palace', isStarted: true, days: 8 },
}
const DIRTY_ROOMS = 120
const DIRTY_FLAG = 4
export const troubledFake = (roomLooks: number[]): Fake => ({
  ...RICH, requests: [...INCIDENTS, ...WISHES], closedRequests: PAST, brokenCars: [1], storm: 'now', reputation: 2.5,
  roomLooks: Uint8Array.from(roomLooks, (look, id) => (id > 0 && id <= DIRTY_ROOMS ? look | DIRTY_FLAG : look)),
})
/** At war with the bank, with two offers. */
export const poorFake = (troubled: Fake): Fake => ({
  ...troubled, money: DEBT, canTakeLoan: true, availablePolicies: ['businessDistrict', 'skyView', 'livingStage'], policies: ['connectedTower', 'innovation'],
})

/* ---------- sheets ---------- */

export const ROOM: RoomDetail = {
  kind: 'room', id: ROOM_ID, type: 'office', floor: -10, price: 'high', isReachable: true, closedMinutes: 0, occupants: 40, audience: 'executive', clientsToday: 123, clientsYesterday: 118, takenSeats: 0, clientsOnTheWay: 0, refusedToday: 0, refusedYesterday: 0,
  revenueToday: 123_456, revenueYesterday: 123_456, rating: 4.5, reviewCount: 1234, dirt: 1, mood: 38,
  factors: [{ cause: 'workspace', points: -12 }, { cause: 'restaurant', points: 12 }, { cause: 'noise', points: -8 }, { cause: 'wait', points: -15 }],
}
const WITHOUT_TENANTS: Partial<RoomDetail> = { mood: undefined, factors: [], audience: undefined }
const FULL: Partial<RoomDetail> = { audience: undefined, seats: 120, takenSeats: 118, clientsOnTheWay: 108, refusedToday: 123, refusedYesterday: 118 }
const crewOf = (jobsToday: number, travelPercent: number): Partial<RoomDetail> => ({ ...WITHOUT_TENANTS, crew: { size: 3, jobsToday, jobsYesterday: jobsToday + 1, travelPercent } })
/** One room of each use, with its longest name. */
export const ROOMS_TO_OPEN: [RoomType, Partial<RoomDetail>][] = [
  ['headquarters', {}], ['hotelRoom', { audience: 'tourist', occupants: 2, floor: 79 }], ['conference', {}],
  ['theater', FULL], ['janitor', crewOf(38, 48)], ['technical', crewOf(12, 72)],
  ['apartment', { breakdown: { kind: 'tap', repair: 'nobody', minutesLeft: 600 } }], ['studio', { breakdown: { kind: 'heating', repair: 'repairing', minutesLeft: 30 } }],
  ['security', WITHOUT_TENANTS], ['hall', { ...WITHOUT_TENANTS, floor: 0 }], ['palace', { ...WITHOUT_TENANTS, floor: 76 }],
]
export const LONG_SHAFT: Partial<ShaftDetail> = { slotWait: [12.4, 10.2, 15.7, 0.3], boardings: 1234, busiestFloor: 14, busiestWait: 15.7, waiting: 123, priorities: ['balanced', 'up', 'down', 'balanced'] }

/* ---------- Odette ---------- */

export const FIRST_ROOM = { kind: 'room', id: 1 } as const
const STEP_DETAILS: Partial<Record<GuideStep, object>> = {
  tenants: { progress: { value: 1, goal: 3 } }, sheet: { target: FIRST_ROOM }, stretch: { progress: { value: 4, goal: 12 } }, car: { progress: { value: 2, goal: 3 }, target: { kind: 'shaft', id: 0 } },
  hotel: { progress: { value: 0, goal: 3 } }, price: { target: FIRST_ROOM }, star: { progress: { value: 147, goal: 150 } }, reviews: { isWaiting: true }, policy: { isWaiting: true },
}
export const guideFake = (step: GuideStep, details: object = {}): Fake => ({
  guide: { step, index: guideStepIndex(step), isStopped: false, isWaiting: false, isRepeated: false, seen: [], note: undefined, progress: undefined, ...STEP_DETAILS[step], ...details },
})
export const noteFake = (note: Novelty): Fake => guideFake('policy', { isWaiting: false, note, target: note === 'dirt' ? FIRST_ROOM : undefined })
