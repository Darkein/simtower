import type { StressOptions } from '../data/scenes.ts'
import { PUBLICS, type Public, type RoomType, type ShaftKind } from '../data/catalog.ts'
import type { Price } from '../data/balance.ts'
import { FAMILY_ROLES, FIGURES, type FigureName } from '../data/figures.ts'
import type { CoolingGroup, FindKind, Outline, PlaceId } from '../data/places.ts'
import type { Sought } from '../data/tastes.ts'
import type { Area, Span } from '../sim/outlines.ts'
import type { PolicyId, Vocation } from '../data/policies.ts'
import { JOBS, type Job, type Pay, type Shift, type Trade } from '../data/staff.ts'
import type { Advice } from '../sim/advisor.ts'
import type { Stairs } from '../sim/building.ts'
import type { BuildCommand, Command, CommandError, Priorities, Quote, ResizeCommand, Target, TouchedView, WorldSize } from '../sim/commands.ts'
import type { ByGroup } from '../sim/cooling.ts'
import type { InnerStairs } from '../sim/links.ts'
import type { FeatState } from '../sim/feats.ts'
import type { GuideView } from '../sim/guide.ts'
import type { MoodFactor } from '../sim/moods.ts'
import type { Simulation } from '../sim/simulation.ts'
import type { Condition } from '../sim/progress.ts'
import type { RepairState } from '../sim/repairs.ts'
import type { ClosedRequest, Request } from '../sim/requestTypes.ts'
import type { SaveData } from '../sim/save.ts'
import { MAX_SHAFTS } from '../sim/shaft.ts'
import type { Season } from '../sim/weather.ts'
import type { Breakdown, GameEvent, Ledger, Review } from '../sim/world.ts'
import type { SaveSlot, SavedView } from '../storage/saves.ts'

export const TICKS_PER_SECOND_AT_X1 = 4
export const MAX_CARS_PER_SHAFT = 8
/** Five are kept by the display, the others are on their way. */
export const SNAPSHOT_BUFFERS = 7
/** Vertical positions are sent in thirds of a level, the progress of one tick on stairs. */
export const Y_UNITS_PER_LEVEL = 3

export const OVERLAYS = ['none', 'traffic', 'mood', 'rating', 'profit', 'noise', 'dirt', 'cool'] as const
export type Overlay = (typeof OVERLAYS)[number]
/** The view of the coolness only makes sense where it is too hot: see GameStatus.cooling. */
export const overlaysOf = ({ cooling }: Pick<GameStatus, 'cooling'>): readonly Overlay[] => (cooling ? OVERLAYS : OVERLAYS.filter((overlay) => overlay !== 'cool'))
/** They colour every room, the good ones too. The others only mark what goes wrong. */
export const TINTED_OVERLAYS: readonly Overlay[] = ['rating', 'profit', 'cool']

export type ToWorker =
  /** `autoSavedAt` is the date of the automatic save that this game will replace. */
  | { type: 'newGame'; seed: number; place: PlaceId; hasTutorial: boolean; isDemanding?: boolean; autoSavedAt: number | undefined }
  | { type: 'loadGame'; data: SaveData; checksum: string; autoSavedAt: number | undefined }
  | { type: 'startStress'; seed: number; stress: StressOptions }
  | { type: 'setTicksPerSecond'; value: number }
  | { type: 'command'; id: number; command: Command }
  | { type: 'quote'; id: number; command: BuildCommand | ResizeCommand }
  | { type: 'advise'; id: number; shaft: number }
  /** Gives the game back, for a file. */
  | { type: 'save'; id: number }
  /** Writes the game in the storage of the browser, without a stop for the display. */
  | { type: 'store'; id: number; slot: SaveSlot; view: SavedView; speed: number }
  | { type: 'select'; target: Target | undefined }
  | { type: 'setOverlay'; overlay: Overlay }
  | { type: 'returnBuffer'; buffer: ArrayBuffer }
  | { type: 'measureDay' }
  /** Test builds only: a bot plays until the given star, or until the great project is over. */
  | { type: 'playBot'; vocation: Vocation; untilStar: number }

export interface RoomView {
  id: number
  type: RoomType
  x: number
  level: number
  price: Price
  /** No wall between it and the room on its left. */
  isOpenLeft: boolean
}

export interface ShaftView {
  id: number
  kind: ShaftKind
  x: number
  bottom: number
  top: number
  carCount: number
  served: boolean[]
}

/** Rubble that stands, or a find that has been uncovered. What is still hidden is never told. */
export interface HeapView {
  /** For the target { kind: 'heap', id }. */
  id: number
  x: number
  level: number
  width: number
  /** To clear it. Below zero for a find: what the town gives for it. */
  cost: number
  /** Rooms that people pay for, and that it reaches. */
  neighbours: number
  /** Missing on rubble. */
  find?: FindKind
}

export interface BuildingView {
  place: PlaceId
  size: WorldSize
  /** The buildings of the place: see outlines.ts. Missing: a single one, over the whole ground. */
  outlines?: readonly Outline[]
  rooms: RoomView[]
  stairs: (Stairs & { id: number })[]
  /** Those that come with two linked floors. They are part of their rooms: nobody selects them. */
  innerStairs: InnerStairs[]
  /** Gardens linked to the one right above them. */
  greenhouses: { x: number; bottom: number }[]
  shafts: ShaftView[]
  /** Missing where there has never been any. */
  heaps?: HeapView[]
  /** For each building of the place, from the left: the part of its rubble that is cleared, from 0 to 100. Goes with heaps. */
  clearedPercent?: number[]
  /** Where there was no rubble from the start: old stairwells, for instance. Goes with heaps. */
  freeAtStart?: Area[]
  /** Floors of each level, one span for each building that has some. */
  spans: Span[][]
}

/** What weighs on the morale of a trade, on average. */
export interface MoraleFactor {
  cause: 'pay' | 'load' | 'waits' | 'breakRoom' | 'unpaid'
  points: number
}

export interface TradeView {
  trade: Trade
  /** People hired, out of so many posts. */
  hired: number
  posts: number
  morale: number
  /** Where the morale goes with the pay chosen for the next morning and the conditions of today. */
  expectedMorale: number
  /** The heaviest first; none of them is zero. */
  factors: MoraleFactor[]
  /** Chosen by the player, in force from the next morning when `isPayNew`. */
  pay: Pay
  isPayNew: boolean
  /** What the trade costs in a day at each level. */
  wages: Record<Pay, number>
  /** Days before the pay may go down again, 0 when it may. */
  payLockDays: number
  conflict?: { kind: 'notice' | 'strike'; from: number; until: number }
}

export interface StaffView {
  /** Only the trades that have a post. */
  trades: TradeView[]
  employees: number
  /** Wages of a day at the pays in force. */
  payroll: number
  /** Average of everybody, or 0 without anybody. */
  morale: number
  withoutBreakRoom: number
  areWagesUnpaid: boolean
}

/** The desk of a hall on the ground floor. */
export interface ReceptionView {
  room: number
  /** People in the queue, and how long the next one would wait. */
  waiting: number
  waitMinutes: number
  perMinute: number
  /** What the team can receive in a day, and what came. */
  perDay: number
  receivedToday: number
  receivedYesterday: number
  leftToday: number
}

export interface CrewView {
  job: Job
  /** People hired, out of `posts`. */
  size: number
  posts: number
  /** Only where the player chooses the number of posts. */
  limits?: { min: number; max: number }
  /** In the order in which they are filled. */
  shifts: (Shift & { hired: number; present: number })[]
  /** Until the first one comes in, a new room waits for its team. */
  isAwaited: boolean
  /** Before the empty posts are filled. */
  hiringHours?: number
  isOnStrike: boolean
  /** Of these very people, from 0 to 100. Missing without anybody. */
  morale?: number
  /** Rooms cleaned, repairs done, visitors received. */
  jobsToday: number
  jobsYesterday: number
  /** Share of their time spent on trips since yesterday, queues included. Missing until they have worked. */
  travelPercent?: number
}

/** A small one: the room stays open. */
export interface BreakdownView {
  kind: Breakdown['kind']
  repair: RepairState
  contractor: ContractorView
}

/** Somebody from outside. The price rises with the calls of the last days. */
export interface ContractorView {
  price: number
  /** Calls of the last days, this one not included. */
  recentCalls: number
  /** When they come, once called. */
  arrivesAt?: number
}

/** `repair` for the incidents that a member of the staff can end; `contractor` for those that somebody from outside can: a leak, a power cut, a broken car. */
export type RequestView = Request & { repair?: RepairState; contractor?: ContractorView }

export interface RoomDetail {
  kind: 'room'
  id: number
  type: RoomType
  floor: number
  price: Price
  /** How many others are linked to it, on one or two floors. 0 when alone. */
  linkedRooms: number
  isReachable: boolean
  closedMinutes: number
  occupants: number
  /** Who lives, works or sleeps here. */
  audience: Public | undefined
  clientsToday: number
  clientsYesterday: number
  /** Only where clients come. Those on their way have their seat already: the room may look half empty. */
  seats?: number
  /** With the whole team; `seats` counts what those present can serve. */
  usualSeats?: number
  takenSeats: number
  clientsOnTheWay: number
  /** Clients who found no free seat. */
  refusedToday: number
  refusedYesterday: number
  /** From 0 to 100. Only where it is too hot, in a room that needs coolness. */
  coolness?: number
  /** Clients from outside that the heat of the afternoon has kept away. */
  lostToHeatToday: number
  lostToHeatYesterday: number
  /** For a foundation: the highest floor that would still be carried without it, and whether something stands higher. */
  foundation?: { highestFloorWithout: number; isNeeded: boolean }
  /** Only in the rooms that have a team. */
  crew?: CrewView
  reception?: ReceptionView
  /** Missing where nothing wears out. */
  wear?: number
  breakdown?: BreakdownView
  revenueToday: number
  revenueYesterday: number
  /** What was left once the upkeep and the wages of its team were paid. Missing before its first night, and where nothing is earned. */
  profitYesterday?: number
  rating: number
  reviewCount: number
  dirt: number
  mood: number | undefined
  factors: MoodFactor[]
  /** Missing when none reaches it, and in a room that nobody pays for. */
  touched?: TouchedView
  /** What these changed in the revenue of yesterday. */
  touchedYesterday: number
  /** What several of those inside look for in vain, the most wanted first. */
  missing: Sought[]
}

export interface ShaftDetail {
  kind: 'shaft'
  id: number
  shaftKind: ShaftKind
  bottom: number
  top: number
  cars: number
  brokenCars: number
  wear: number
  skippedFloors: number[]
  priorities: Priorities
  /** Average minutes per time slot, for the last full day. */
  slotWait: number[]
  boardings: number
  busiestFloor: number | undefined
  busiestWait: number
  waiting: number
}

/** Of the target { kind: 'heap' }, only once uncovered: rubble has no sheet. */
export interface FindDetail {
  kind: 'find'
  id: number
  find: FindKind
  floor: number
  /** What the town gives for it. */
  gift: number
  /** Rooms that people pay for, and that it reaches. */
  neighbours: number
  /** Those of them that receive clients, and what they sold more yesterday thanks to it. */
  shops: number
  moreSalesYesterday: number
}

export type Detail = RoomDetail | ShaftDetail | FindDetail | { kind: 'stairs'; id: number; bottom: number }

export interface DemandView {
  type: RoomType
  wanted: number
  offered: number
}

/** The cold of the tower, only where it is too hot. */
export interface CoolingView {
  /** Cells that the coolings at work keep at 100 %, out of those of each group. */
  supply: number
  cells: ByGroup
  /** From 0 to 100. */
  coolness: ByGroup
  /** Served before the others today. Missing when all are served alike. */
  first: CoolingGroup | undefined
  /** Chosen for the next sunrise, and what each group will then have. Missing when nothing changes. */
  next?: { first: CoolingGroup | undefined; coolness: ByGroup }
}

/** What the ground carries, only where the height depends on foundations. */
export interface GroundView {
  highestFloor: number
  /** With one foundation less, and whether something stands higher. */
  highestFloorWithoutOne: number
  needsEveryFoundation: boolean
  /** Free cells under the ground. */
  basementCellsLeft: number
}

export interface GameStatus {
  tick: number
  money: number
  debt: number
  star: number
  population: number
  reputation: number
  place: PlaceId
  isDemanding: boolean
  /** For the next star, then for the great project. */
  conditions: Condition[]
  vocation: Vocation | undefined
  /** The great project of this tower, once its three policies are chosen. */
  project: { room: RoomType; isStarted: boolean; days: number } | undefined
  isFinished: boolean
  bonuses: FigureName[]
  cooling: CoolingView | undefined
  ground: GroundView | undefined
  season: Season | undefined
  storm: 'coming' | 'now' | undefined
  policies: PolicyId[]
  availablePolicies: PolicyId[]
  canTakeLoan: boolean
  undoable: Simulation['undoable']
  ledgers: Ledger[]
  reviews: Review[]
  /** Those that still wait for an answer. */
  requests: RequestView[]
  /** Answered while the game is paused: they pay once the time runs again. */
  answeredRequests: Request[]
  closedRequests: ClosedRequest[]
  /** Missing when the game was started without Odette. */
  guide: GuideView | undefined
  demand: DemandView[]
  unlocked: RoomType[]
  feats: FeatState[]
  establishments: { key: string; room: number; rating: number; reviewCount: number; served: number }[]
  averageMood: { public: Public; mood: number; count: number }[]
  averageWait: number
  detail: Detail | undefined
  /** One number per room id, made of RoomFlag. */
  roomLooks: Uint16Array
  /** One byte per room id, from 0 to 100, or NO_MOOD. */
  roomMoods: Uint8Array
  /** One byte per room id: 0 no data, 1 good, 2 average, 3 bad. */
  overlayLevels: Uint8Array
  /** The view that these levels are for. */
  overlay: Overlay
  brokenCars: number[]
  staff: StaffView
  receptions: ReceptionView[]
  /** Those who stand in the entrance hall with their signs, by day. */
  pickets: { job: Job; count: number }[]
  events: GameEvent[]
}

export interface DayMeasure {
  meanMs: number
  p95Ms: number
  maxMs: number
}

/** `newer`: another tab has gone further, its automatic save is left as it is. */
export type StoreResult = 'stored' | 'newer' | 'failed'

export type FromWorker =
  | { type: 'started'; isLoaded: boolean }
  | { type: 'loadFailed' }
  | { type: 'building'; view: BuildingView }
  | { type: 'tick'; tick: number; peopleCount: number; buffer: ArrayBuffer }
  | { type: 'status'; status: GameStatus }
  | { type: 'commandResult'; id: number; error: CommandError | undefined }
  | ({ type: 'quoted'; id: number } & Quote)
  | { type: 'advised'; id: number; advice: Advice }
  | { type: 'saved'; id: number; data: SaveData; checksum: string }
  | { type: 'stored'; id: number; result: StoreResult }
  | { type: 'dayMeasured'; measure: DayMeasure }

const CAR_SLOTS = MAX_SHAFTS * MAX_CARS_PER_SHAFT
const BYTES_PER_CAR = 2
const BYTES_PER_PERSON = 6

/** Typed views over one transferable snapshot buffer. */
export class Snapshot {
  readonly buffer: ArrayBuffer
  readonly carLevel: Int16Array
  readonly x: Int16Array
  readonly y: Int16Array
  readonly look: Uint16Array

  constructor(buffer: ArrayBuffer) {
    const carBytes = CAR_SLOTS * BYTES_PER_CAR
    const capacity = (buffer.byteLength - carBytes) / BYTES_PER_PERSON
    this.buffer = buffer
    this.carLevel = new Int16Array(buffer, 0, CAR_SLOTS)
    this.x = new Int16Array(buffer, carBytes, capacity)
    this.y = new Int16Array(buffer, carBytes + capacity * 2, capacity)
    this.look = new Uint16Array(buffer, carBytes + capacity * 4, capacity)
  }

  static forCapacity(maxPeople: number): Snapshot {
    return new Snapshot(new ArrayBuffer(CAR_SLOTS * BYTES_PER_CAR + maxPeople * BYTES_PER_PERSON))
  }
}

/** The kind is the public, then one value for each named figure, for each role in a family room, and for each job of the staff. */
export const CHILD_KIND = PUBLICS.length + FIGURES.length + FAMILY_ROLES.indexOf('child')
export const STAFF_KIND = PUBLICS.length + FIGURES.length + FAMILY_ROLES.length
export const kindOfJob = (job: Job) => STAFF_KIND + JOBS.indexOf(job)
export const packLook = (state: number, kind: number, patience: number) => state | (kind << 3) | (patience << 8)
export const lookState = (look: number) => look & 7
export const lookKind = (look: number) => (look >> 3) & 31
export const lookPatience = (look: number) => look >> 8

/** Limits of the view of the ratings, out of 5. */
export const RATING_LEVELS = { average: 3, good: 4 }
/** A room that takes longer to pay for itself earns little. */
export const SLOW_PAYBACK_DAYS = 50
export const NO_MOOD = 255
/** Under this mood, people write bad reviews. */
export const UNHAPPY_UNDER = 40

export const RoomFlag = {
  Occupied: 1, Present: 2, Dirty: 4, Closed: 8, Unreachable: 16,
  /** An agent is at work in the room now. */
  Cleaning: 32,
  Repairing: 64,
  /** A small breakdown, no technician in the tower, and no contractor on the way. */
  Neglected: 128,
  /** Open hours, and nobody or not half of the team for an hour. With Closed when nobody is there. */
  Understaffed: 256,
  /** A cooling that gives no cold: broken down, leaking or out of reach. */
  Stopped: 512,
} as const
