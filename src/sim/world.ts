import { MOOD, START_RATING } from '../data/balance.ts'
import type { Public, RoomType } from '../data/catalog.ts'
import type { FeatRoom } from '../data/feats.ts'
import { FIGURE_BONUS, type FigureName } from '../data/figures.ts'
import type { GuideStep } from '../data/guide.ts'
import { PLACES, type CoolingGroup, type FindKind, type Place } from '../data/places.ts'
import type { PolicyId } from '../data/policies.ts'
import type { Pay, Trade } from '../data/staff.ts'
import type { Sought } from '../data/tastes.ts'
import { Building, MAX_ROOMS, type Room } from './building.ts'
import type { BuiltTarget, Target } from './commands.ts'
import type { Cooling } from './cooling.ts'
import type { GuideProgress } from './guide.ts'
import { People } from './people.ts'
import type { ClosedRequest, FigureProgress, Request } from './requestTypes.ts'
import { Rng } from './rng.ts'
import { at } from './time.ts'

export interface WorldConfig {
  place: Place
  seed: number
  maxPeople: number
  money: number
  star: number
  /** 100 in a normal game; benchmarks raise it to fill every room. */
  demandPercent: number
  hasTutorial: boolean
  /** Mistakes cost more. Missing in the older games, which are relaxed. It may be turned off, never on again. */
  isDemanding?: boolean
}

export type LedgerLine = 'rents' | 'hotel' | 'clients' | 'rewards' | 'loan' | 'wages' | 'upkeep' | 'construction' | 'repayment'
export type Ledger = Record<LedgerLine, number>
export const emptyLedger = (): Ledger => ({
  rents: 0, hotel: 0, clients: 0, rewards: 0, loan: 0, wages: 0, upkeep: 0, construction: 0, repayment: 0,
})

export interface Establishment {
  rating: number
  reviewCount: number
  /** People served today, then on each of the three previous days. */
  attendance: number[]
}

export type MoodCause =
  | 'wait' | 'walk' | 'dirt' | 'noise' | 'highPrice' | 'lowPrice'
  | Sought | 'heat' | 'cool' | 'seaView' | 'cleanAir' | 'rubble' | 'find' | 'event' | 'trouble' | 'full' | 'reception' | 'strike' | 'service' | 'neutral'

export interface Review {
  tick: number
  room: number
  public: Public
  figure: number
  rating: number
  cause: MoodCause
  /** Minutes waited, when the cause is the wait. */
  minutes: number
  /** Picks a name and a wording in the display. */
  variant: number
  /** What a rather happy person would have liked better. Missing when there is nothing, and in the older reviews. */
  regret?: MoodCause
}

export interface Effect {
  kind: 'attendance' | 'mood'
  public?: Public
  roomTypes?: RoomType[]
  amount: number
  until: number
  /** The incident that causes it. */
  request?: number
}

export interface LoudLevel {
  level: number
  until: number
  request?: number
  /** A room of the loud floor. Missing where there is a single building. */
  room?: number
}

export interface TradeState {
  pay: Pay
  /** Chosen for the next morning. Missing when nothing changes. */
  nextPay?: Pay
  /** Neither the pay nor a team goes down before. */
  payLockedUntil: number
  /** No new notice before. */
  restUntil: number
  /** A notice as long as `from` is ahead, then a strike. */
  strike?: { from: number; until: number }
}

export interface Staffing {
  trades: Record<Trade, TradeState>
  /** Neither notice, nor wear, nor new trouble before. */
  calmUntil: number
  areWagesUnpaid: boolean
  /** Dates of the calls to the contractor. */
  contractorCalls: number[]
}

export const BREAKDOWN_KINDS = ['tap', 'bulb', 'socket', 'heating'] as const

/** A small one: the room stays open. */
export interface Breakdown {
  room: number
  kind: (typeof BREAKDOWN_KINDS)[number]
  /** Missing in a game saved when they ended by themselves. */
  since?: number
  /** Missing until somebody repairs it. */
  until?: number
  /** When the contractor comes. */
  contractorAt?: number
}

export type GameEvent =
  | { type: 'built' | 'demolished' | 'refused' | 'request' | 'incident' | 'income' | 'dayEnd' | 'finished' | 'storm' | 'guideNote' }
  /** By the player. `find`: what was under this heap, kept until it is given up. */
  | { type: 'cleared'; heap: number; find?: FindKind }
  | { type: 'findGiven'; heap: number }
  /** `moreWages`: what the going rate adds to a day. */
  | { type: 'star'; star: number; moreWages: number }
  /** The great places that open, all at once. */
  | { type: 'feat'; rooms: FeatRoom[] }
  | { type: 'success'; request: Request; target: Target | undefined }
  | { type: 'expired'; request: Request }
  | { type: 'guideStep'; step: GuideStep; money: number; isAlready: boolean; target: Target | undefined }
  | { type: 'review'; rating: number }
  | { type: 'resigned'; trade: Trade; count: number }
  | { type: 'wagesUnpaid' }
  /** `left`: how many resigned at the end of a strike. A notice called off has none. */
  | { type: 'peace'; trade: Trade; wasStrike: boolean; left: number }

/** Everything that defines a game. Plain data only, so that it can be saved as it is. */
export class World {
  config: WorldConfig
  readonly building: Building
  readonly people: People
  readonly rng: Rng

  tick = at(5, 30)
  star: number
  money: number
  debt = 0
  lastLoanTick = -1
  /** No longer used, but in the checksum of the older games. */
  isCleaningUnpaid = false
  policies: PolicyId[] = []
  /** Today first. */
  ledgers: Ledger[] = [emptyLedger()]
  populations: number[] = []
  visitorsToday = 0
  parkedCars = 0
  establishments: Record<string, Establishment> = {}
  reviews: Review[] = []
  effects: Effect[] = []
  loudLevels: LoudLevel[] = []
  requests: Request[] = []
  nextRequestId = 1
  nextRequestTick = 0
  templateReadyAt: Record<string, number> = {}
  figures: FigureProgress[] = []
  /** Figures whose story is over: each of them brings a permanent bonus. */
  bonuses: FigureName[] = []
  /** Day of the next storm, -1 where there are none. */
  stormDay = -1
  /** Days of work done on the great project. */
  projectDays = 0
  finishedAt = -1
  /** Missing without Odette, and in a game saved before the guide: its checksum must not change. */
  guide: GuideProgress | undefined
  /** The last ones, newest first. Missing until the first one, for the same reason. */
  closedRequests: ClosedRequest[] | undefined
  /** Missing until the first one, for the same reason. */
  breakdowns: Breakdown[] | undefined
  /** Missing in a game saved before the staff was paid, until it is adopted: its checksum must not change. */
  staffing: Staffing | undefined
  /** Counted at the last midnight, and what has been done once. Missing until the first one, for the same reason. */
  feats: { values: Record<FeatRoom, number>; done: FeatRoom[] } | undefined
  /** For the feat of the museum. Missing until the first one that counts, for the same reason. */
  satisfiedRequests: number | undefined
  /** The group that the player wants served before the others by the coolings. Missing when all are served alike. */
  coolingFirst: CoolingGroup | undefined
  /** Who is still served first until the next sunrise, or nobody. Missing unless the player has just chosen something else. */
  coolingUntilSunrise: { first?: CoolingGroup } | undefined
  stats = { boardings: 0, waitTicks: 0, longestWait: 0, trips: 0, strandedTrips: 0 }

  /** Clients on their way to each room. Not saved: counted again from the people. */
  readonly comingTo = new Int32Array(MAX_ROOMS)
  /** Everybody who works for the tower. Not saved either: some may have left since the last count. */
  staff: number[] = []
  /** Members of the team of each room who are in it now, or on their break. Not saved: counted again from the people. */
  readonly staffIn = new Int32Array(MAX_ROOMS)
  /** Not saved: worked out again when it is missing. */
  cooling: Cooling | undefined
  /** Not saved: lets the display react, then emptied. */
  events: GameEvent[] = []
  /** Not saved: only valid while the game stays paused, and a little longer for an elevator whose ends moved. */
  lastBuild:
    | {
        target: BuiltTarget
        tick: number
        cost: number
        moneyBefore: number
        slabStart: Int16Array
        slabEnd: Int16Array
        /** What an elevator was before its ends moved. */
        resizedFrom?: { bottom: number; top: number; lostSkips: number[] }
        /** Where Odette was, and what she has given since. */
        guide?: { step: number; gain: number }
      }
    | undefined

  constructor(config: WorldConfig) {
    const { width, floors, basements, outlines } = config.place
    this.config = config
    this.building = new Building({ width, floors, basements }, outlines)
    this.people = new People(config.maxPeople)
    this.rng = new Rng(config.seed)
    this.star = config.star
    this.money = config.money
  }

  /** A game saved when its place had other rules, or was narrower. Only once its checksum is checked: this changes it. */
  adoptPlace(): void {
    const { width, outlines } = this.config.place
    const place = PLACES[this.config.place.id]
    // Its walls stay where they were: others could leave rooms outside. So does what the rubble left free.
    if (outlines) {
      const { floors, basements, hallX, rubble } = this.config.place
      this.config = { ...this.config, place: { ...place, width, floors, basements, hallX, outlines, ...(rubble && { rubble: { ...rubble, ...place.rubble, free: rubble.free } }) } }
      return
    }
    this.config = { ...this.config, place: { ...place, width: Math.max(width, place.width) } }
    if (width < place.width) this.building.widen(place.width)
  }

  get reputation(): number {
    let served = 0
    let weighted = 0
    for (const { rating, attendance } of Object.values(this.establishments)) {
      const people = attendance[1] + attendance[2] + attendance[3]
      served += people
      weighted += people * rating
    }
    return served === 0 ? START_RATING : weighted / served
  }

  get population(): number {
    if (this.populations.length === 0) return 0
    return Math.round(this.populations.reduce((sum, value) => sum + value, 0) / this.populations.length)
  }

  ratingOf(room: Pick<Room, 'type' | 'id'>): number {
    return this.establishments[establishmentKey(room)]?.rating ?? this.startRating(room.type)
  }

  establishmentOf(room: Room): Establishment {
    return (this.establishments[establishmentKey(room)] ??= { rating: this.startRating(room.type), reviewCount: 0, attendance: [0, 0, 0, 0] })
  }

  private startRating(type: RoomType): number {
    return type === 'restaurant' && this.bonuses.includes('bruno') ? FIGURE_BONUS.restaurantRating : START_RATING
  }

  addPerson(role: number, publicIndex: number, home: number): number {
    return this.people.add(role, publicIndex, home, MOOD.start)
  }
}

const SHARED_ESTABLISHMENTS: Partial<Record<RoomType, string>> = {
  office: 'offices',
  headquarters: 'offices',
  apartment: 'residence',
  duplex: 'residence',
  hotelRoom: 'hotel',
  suite: 'hotel',
  familyRoom: 'hotel',
  hostel: 'hostel',
  studio: 'studios',
}

export const establishmentKey = (room: Pick<Room, 'type' | 'id'>) => SHARED_ESTABLISHMENTS[room.type] ?? `room:${room.id}`
