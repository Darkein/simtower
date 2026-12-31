/** The longest values of the game, put in the status that the interface receives. */
import { readFileSync } from 'node:fs'
import { STAR_RULES } from '../../src/data/balance.ts'
import type { RoomType } from '../../src/data/catalog.ts'
import { FEATS, FEAT_ROOMS } from '../../src/data/feats.ts'
import { guideStepIndex, type GuideStep, type Novelty } from '../../src/data/guide.ts'
import type { TouchedView } from '../../src/sim/commands.ts'
import type { Condition } from '../../src/sim/progress.ts'
import type { RequestKind, RequestTemplate } from '../../src/sim/requestTypes.ts'
import { fromSaveFile, loadWorld, saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY } from '../../src/sim/time.ts'
import type { Ledger } from '../../src/sim/world.ts'
import { PAY_LEVELS, STRIKE, TRADES } from '../../src/data/staff.ts'
import type { ContractorView, CrewView, FindDetail, GameStatus, RequestView, RoomDetail, ShaftDetail, StaffView, TradeView } from '../../src/worker/protocol.ts'

/** What a test shows instead of the real status. The detail completes the real one. */
export type Fake = Partial<Omit<GameStatus, 'detail'>> & { detail?: Partial<RoomDetail> | Partial<ShaftDetail> | FindDetail }

/* ---------- the tower ---------- */

export const MONEY = 12_345_678
const DEBT = -1_234_567
/** The best days of a finished tower, with the works of its great project. */
const BUSY_DAY: Ledger = { rents: 687_654, hotel: 787_654, clients: 387_654, rewards: 126_000, loan: 0, wages: -112_345, upkeep: -287_654, construction: -4_845_000, repayment: -120_000 }

/** A finished tower, richer than any player. */
export function richSave(): string {
  const world = loadWorld(fromSaveFile(readFileSync('sauvegardes/grand-projet.json', 'utf8')).data)
  world.money = MONEY
  world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: [...FEAT_ROOMS] }
  return toSaveFile(saveWorld(world), new Simulation(world).hash())
}

/** What the next star asks for, almost reached. */
export function starFake(star: number): Fake {
  const { population, reputation, needsSecurity, needsMaintenance, usedFloors, staffMorale } = STAR_RULES[star + 1]
  const conditions: Condition[] = [
    { name: 'population', value: population - 1, goal: population, isDone: false }, { name: 'reputation', value: reputation - 0.1, goal: reputation, isDone: false },
  ]
  if (needsSecurity) conditions.push({ name: 'security', value: 0, goal: 1, isDone: false })
  if (needsMaintenance) conditions.push({ name: 'maintenance', value: 12, goal: 48, isDone: false })
  if (usedFloors) conditions.push({ name: 'floors', value: usedFloors - 1, goal: usedFloors, isDone: false })
  if (staffMorale) conditions.push({ name: 'staffMorale', value: staffMorale - 1, goal: staffMorale, isDone: false })
  return { star, conditions, project: undefined }
}

/** Almost there for each, with the longest numbers. */
export const FEATS_UNDER_WAY: GameStatus['feats'] = FEAT_ROOMS.map((room) => ({ room, value: FEATS[room].goal - 1, goal: FEATS[room].goal, isDone: false }))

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
/** The third call in nine days, before and after it. */
const CONTRACTOR: ContractorView = { price: 42_000, recentCalls: 4 }
const CALLED: ContractorView = { ...CONTRACTOR, arrivesAt: LAST_DAY * TICKS_PER_DAY - 65 }
export const INCIDENTS = [
  requestOf(901, 'incident', 'brokenCar', { shaft: 0, repair: 'nobody', contractor: CONTRACTOR }),
  requestOf(902, 'incident', 'inspection', { room: 40, repair: 'nobody' }),
  requestOf(903, 'incident', 'powerCut', { room: 60, level: 30, repair: 'nobody', contractor: CALLED }),
  requestOf(904, 'incident', 'lostItem', { public: 'retiree' }),
  requestOf(905, 'incident', 'noiseComplaint', { room: 80, level: 25, repair: 'nobody' }),
]
/** What a technician does about each, at the lowest floor: the longest one to say. */
export const REPAIRS = (['nobody', 'planned', 'coming', 'repairing'] as const).map((repair, index) => requestOf(906 + index, 'incident', 'waterLeak', { room: ROOM_ID, repair, contractor: CONTRACTOR }))
export const WISHES = [
  requestOf(911, 'opportunity', 'sportsTeam', { level: 70 }), requestOf(912, 'demand', 'restaurantNearHotel', { level: 80, public: 'tourist' }),
  requestOf(913, 'desire', 'artistGarden', { level: 60, public: 'artist' }), requestOf(914, 'story', 'salome1', { level: 50 }), requestOf(915, 'story', 'bruno3', { amount: 45 }),
  requestOf(916, 'demand', 'moreShops', { public: 'tourist' }), requestOf(917, 'demand', 'departmentStore', { public: 'tourist' }), requestOf(918, 'demand', 'cinemaNight', { public: 'student' }),
]
const PAST = [...INCIDENTS, ...WISHES].map((request, index) => ({ ...request, tick: 1000, isDone: index % 2 === 1 }))

/* ---------- the staff ---------- */

export const HALL_ID = 0
const tradeOf = (trade: TradeView['trade'], details: Partial<TradeView> = {}): TradeView => ({
  trade, hired: 148, posts: 148, morale: 58, expectedMorale: 58, factors: [], pay: 'normal', isPayNew: false, wages: { low: 45_678, normal: 53_739, high: 64_487 }, payLockDays: 0, ...details,
})
const ANGRY: Partial<TradeView> = {
  hired: 131, morale: 34, expectedMorale: 28, pay: 'low', isPayNew: true, payLockDays: 11,
  factors: [{ cause: 'unpaid', points: -30 }, { cause: 'pay', points: PAY_LEVELS.low.morale }, { cause: 'load', points: -20 }, { cause: 'waits', points: -15 }, { cause: 'breakRoom', points: 3 }],
}
export const STAFF: StaffView = { trades: TRADES.map((trade) => tradeOf(trade)), employees: 740, payroll: 268_695, morale: 58, withoutBreakRoom: 0, areWagesUnpaid: false }
/** Everything that a trade can say, a notice and a strike. */
export const ANGRY_STAFF: StaffView = {
  ...STAFF, withoutBreakRoom: 612, areWagesUnpaid: true,
  trades: TRADES.map((trade) => {
    const from = (LAST_DAY - (trade === 'front' ? 1 : 3)) * TICKS_PER_DAY + 360
    const conflict = trade === 'front' ? { kind: 'notice' as const, from, until: from + STRIKE.days * TICKS_PER_DAY } : trade === 'sales' ? { kind: 'strike' as const, from, until: from + STRIKE.days * TICKS_PER_DAY } : undefined
    return tradeOf(trade, { ...ANGRY, conflict })
  }),
}
export const CONFLICTS = [
  requestOf(921, 'conflict', 'strikeNotice', { trade: 'front' }), requestOf(922, 'conflict', 'strike', { trade: 'sales', room: HALL_ID }),
]
/** Two trades on strike at once. */
export const STRIKES = [CONFLICTS[1], requestOf(923, 'conflict', 'strike', { trade: 'service', room: HALL_ID })]

/* ---------- three situations ---------- */

export const RICH: Fake = {
  ledgers: Array.from({ length: 4 }, () => BUSY_DAY),
  debt: 500_000, averageWait: 12.3, requests: [], closedRequests: [], project: { room: 'palace', isStarted: true, days: 8 }, staff: STAFF, isDemanding: true,
}
const DIRTY_ROOMS = 120
const DIRTY_FLAG = 4
export const troubledFake = (roomLooks: number[]): Fake => ({
  ...RICH, requests: [...INCIDENTS, ...WISHES], closedRequests: PAST, brokenCars: [1], storm: 'now', reputation: 2.5,
  roomLooks: Uint16Array.from(roomLooks, (look, id) => (id > 0 && id <= DIRTY_ROOMS ? look | DIRTY_FLAG : look)),
})
/** At war with the bank, with two offers. */
export const poorFake = (troubled: Fake): Fake => ({
  ...troubled, money: DEBT, canTakeLoan: true, availablePolicies: ['businessDistrict', 'skyView', 'livingStage'], policies: ['connectedTower', 'innovation'],
})

/* ---------- sheets ---------- */

export const ROOM: RoomDetail = {
  kind: 'room', id: ROOM_ID, type: 'office', floor: -10, price: 'high', linkedRooms: 0, isReachable: true, closedMinutes: 0, occupants: 40, audience: 'executive', clientsToday: 123, clientsYesterday: 118, takenSeats: 0, clientsOnTheWay: 0, refusedToday: 0, refusedYesterday: 0, lostToHeatToday: 0, lostToHeatYesterday: 0,
  revenueToday: 123_456, revenueYesterday: 123_456, rating: 4.5, reviewCount: 1234, dirt: 1, mood: 38,
  factors: [{ cause: 'workspace', points: -12 }, { cause: 'restaurant', points: 12 }, { cause: 'noise', points: -8 }, { cause: 'wait', points: -15 }],
  profitYesterday: -123_456, touchedYesterday: 0, missing: ['shortTrips', 'cafe', 'parking'],
}
const WITHOUT_TENANTS: Partial<RoomDetail> = { mood: undefined, factors: [], missing: [], audience: undefined }
const FULL: Partial<RoomDetail> = { audience: undefined, seats: 120, takenSeats: 118, clientsOnTheWay: 108, refusedToday: 123, refusedYesterday: 118 }
const SHIFTS = [{ from: 5.5, to: 14, hired: 2, present: 1 }, { from: 11, to: 19.5, hired: 1, present: 0 }]
const crewOf = (details: Partial<CrewView>): Partial<RoomDetail> => ({
  ...WITHOUT_TENANTS, crew: { job: 'cleaner', size: 3, posts: 4, limits: { min: 1, max: 4 }, shifts: SHIFTS, isAwaited: false, hiringHours: 60, isOnStrike: false, morale: 45, jobsToday: 38, jobsYesterday: 39, travelPercent: 72, ...details },
})
const SHORT_OF_STAFF: Partial<CrewView> = { limits: undefined, size: 4, posts: 6, shifts: [{ from: 13.5, to: 23, hired: 4, present: 2 }], travelPercent: undefined }
const RECEPTION = { room: HALL_ID, waiting: 123, waitMinutes: 28.4, perMinute: 12, perDay: 2_800, receivedToday: 2_345, receivedYesterday: 3_456, leftToday: 1_234 }
export const HALL_WITH_QUEUE: Partial<RoomDetail> = { ...ROOM, ...crewOf({ job: 'receptionist', travelPercent: undefined }), id: HALL_ID, type: 'hall', floor: 0, reception: RECEPTION }
/** One room of each use, with its longest name. */
export const ROOMS_TO_OPEN: [RoomType, Partial<RoomDetail>][] = [
  ['headquarters', {}], ['hotelRoom', { audience: 'tourist', occupants: 2, floor: 79 }], ['familyRoom', { audience: 'family', occupants: 4, floor: 79 }], ['hostel', { audience: 'student', occupants: 10, floor: 79 }], ['conference', {}],
  ['theater', { ...crewOf({ ...SHORT_OF_STAFF, job: 'clerk' }), ...FULL, usualSeats: 200, wear: 72 }], ['restaurant', { ...crewOf({ ...SHORT_OF_STAFF, job: 'server', isOnStrike: true }), ...FULL, usualSeats: 200, seats: 0, linkedRooms: 2 }],
  ['cafe', { ...crewOf({ ...SHORT_OF_STAFF, job: 'server' }), mood: 84, factors: [{ cause: 'shortTrips', points: 8 }], missing: ['highRoom', 'workspace', 'skyBar'], seats: 18, usualSeats: 18, takenSeats: 12, profitYesterday: 1_540, price: 'normal' }],
  ['bakery', { ...crewOf({ ...SHORT_OF_STAFF, job: 'clerk' }), mood: 46, factors: [{ cause: 'cafe', points: 10 }, { cause: 'service', points: -4 }], missing: ['garden', 'shop', 'parking'], seats: 16, usualSeats: 16, takenSeats: 12, clientsOnTheWay: 10, profitYesterday: -1_120, linkedRooms: 5 }],
  ['clinic', { ...crewOf({ ...SHORT_OF_STAFF, job: 'clerk' }), mood: 38, factors: [{ cause: 'noise', points: -12 }], missing: ['calm', 'garden', 'show'], seats: 12, usualSeats: 12, takenSeats: 11, clientsOnTheWay: 10, profitYesterday: 2_350 }],
  ['cinema', { ...crewOf({ ...SHORT_OF_STAFF, job: 'clerk' }), ...FULL, usualSeats: 110, seats: 110, takenSeats: 110, clientsOnTheWay: 108, mood: 64, floor: 76, profitYesterday: 14_350 }],
  ['pool', { ...crewOf({ ...SHORT_OF_STAFF, job: 'clerk' }), ...FULL, usualSeats: 80, seats: 80, takenSeats: 78, clientsOnTheWay: 68, wear: 72, breakdown: { kind: 'heating', repair: 'nobody', contractor: CONTRACTOR }, floor: 77 }],
  ['departmentStore', { ...crewOf({ ...SHORT_OF_STAFF, job: 'clerk' }), ...FULL, usualSeats: 120, mood: 38, floor: 76, profitYesterday: -12_480 }],
  ['museum', { ...crewOf({ ...SHORT_OF_STAFF, job: 'clerk', isOnStrike: true }), ...FULL, usualSeats: 110, seats: 0, isReachable: false, floor: 0 }],
  ['duplex', { audience: 'retiree', occupants: 5, floor: 78, isReachable: false }],
  ['janitor', crewOf({})], ['technical', { ...crewOf({ job: 'technician' }), linkedRooms: 5 }], ['library', { ...FULL, linkedRooms: 5 }], ['skyBar', FULL],
  ['apartment', { wear: 72, breakdown: { kind: 'tap', repair: 'nobody', contractor: CONTRACTOR } }], ['studio', { wear: 12, breakdown: { kind: 'heating', repair: 'coming', contractor: CALLED } }],
  ['security', crewOf({ job: 'guard', limits: undefined, isAwaited: true })], ['breakRoom', { ...WITHOUT_TENANTS, linkedRooms: 5 }],
  ['hall', { ...WITHOUT_TENANTS, floor: 15 }], ['palace', { ...WITHOUT_TENANTS, floor: 76 }],
]
export const LONG_SHAFT: Partial<ShaftDetail> = { wear: 72, slotWait: [12.4, 10.2, 15.7, 0.3], boardings: 1234, busiestFloor: 14, busiestWait: 15.7, waiting: 123, priorities: ['balanced', 'up', 'down', 'balanced'] }

/* ---------- the desert ---------- */

/** Little cold for a large tower, and a choice that waits for the sunrise. */
const COOLNESS = { clients: 100, offices: 38, hotel: 38, homes: 38 }
export const DESERT: Fake = {
  ...RICH, place: 'desert',
  cooling: { supply: 1_500, cells: { clients: 456, offices: 1_234, hotel: 567, homes: 789 }, coolness: COOLNESS, first: 'clients', next: { first: 'homes', coolness: { clients: 27, offices: 27, hotel: 27, homes: 100 } } },
  ground: { highestFloor: 48, highestFloorWithoutOne: 36, needsEveryFoundation: true, basementCellsLeft: 184 },
}
const MACHINE: Partial<RoomDetail> = { ...WITHOUT_TENANTS, floor: -4, clientsToday: 0, clientsYesterday: 0 }
export const DESERT_ROOMS: [RoomType, Partial<RoomDetail>][] = [
  ['cooling', { ...MACHINE, wear: 72, breakdown: { kind: 'heating', repair: 'nobody', contractor: CONTRACTOR } }],
  ['foundation', { ...MACHINE, foundation: { highestFloorWithout: 36, isNeeded: true } }],
  ['restaurant', { ...FULL, usualSeats: 120, seats: 120, mood: 38, coolness: 38, lostToHeatToday: 118, lostToHeatYesterday: 123, factors: [{ cause: 'heat', points: -12 }, { cause: 'wait', points: -8 }] }],
  ['hotelRoom', { audience: 'tourist', occupants: 2, floor: 47, coolness: 38, factors: [{ cause: 'heat', points: -12 }] }],
]
/** What the simulation says before building: the longest lines. */
const BEFORE = { clients: 100, offices: 38, hotel: 38, homes: 38 }
const AFTER = { clients: 100, offices: 46, hotel: 46, homes: 46 }
export const DESERT_QUOTES = {
  cooling: { cost: 100_000, error: undefined, cutOffRooms: 0, coolnessChange: { before: BEFORE, after: AFTER }, fromSunrise: { coolnessChange: { before: { ...BEFORE, clients: 27, offices: 27, hotel: 27, homes: 100 }, after: { ...AFTER, clients: 35, offices: 35, hotel: 35, homes: 100 } } }, basementCellsLeft: 164 },
  restaurant: { cost: 100_000, error: undefined, cutOffRooms: 0, coolness: 38, fromSunrise: { coolness: 100 }, basementCellsLeft: 176 },
}

/* ---------- Rubble ---------- */

/** As if this heap filled the middle of the view. */
export const HEAP = { id: 0, width: 6, cost: 12_345, neighbours: 12 }
export const FIND: Fake = { place: 'oldTown', detail: { kind: 'find', id: HEAP.id, find: 'fireplace', floor: -10, gift: 120_000, neighbours: 12, shops: 12, moreSalesYesterday: 123_456 } }
const TOUCHED: TouchedView = { heaps: 4, finds: ['fresco', 'fireplace', 'vault'], rubbleMood: -24, findMood: 8, moreSales: 100 }
export const BESIDE_RUBBLE: Partial<RoomDetail> = { type: 'shop', audience: undefined, seats: 20, usualSeats: 20, takenSeats: 12, touched: TOUCHED, touchedYesterday: 1_234, factors: [{ cause: 'rubble', points: -24 }, { cause: 'find', points: 8 }] }
export const RUBBLE_QUOTE = { cost: 100_000, error: undefined, cutOffRooms: 0, touched: TOUCHED, cellsLeft: 1_234 }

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
