import { JOBS, type Job } from '../data/staff.ts'

export const DEFAULT_MAX_PEOPLE = 12_000
export const MAX_LEGS = 3
export const UNITS_PER_CELL = 4
export const NOBODY = -1
export const OUTSIDE_ROOM = -1
/** The elevator where a technician goes, in place of a room. */
export const shaftDestination = (shaft: number) => -2 - shaft
export const shaftOfDestination = (destination: number) => -2 - destination

export const PersonState = {
  Outside: 0,
  Walking: 1,
  Waiting: 2,
  Riding: 3,
  Climbing: 4,
  InRoom: 5,
  Free: 6,
  /** A technician beside a broken elevator. Work in a room is InRoom. */
  Repairing: 7,
} as const

/** In vain: somebody who looked for a place, where people come by car. Elsewhere, they do without. */
export const Parking = { None: 0, Parked: 1, UsedToday: 2, InVain: 3 } as const
export const hasParked = ({ parking }: Pick<People, 'parking'>, person: number): boolean => parking[person] === Parking.Parked || parking[person] === Parking.UsedToday

/** The staff comes last, in the order of JOBS. */
export const Role = {
  Employee: 0, Resident: 1, Guest: 2, Visitor: 3, Leaving: 4, Figure: 5, Cleaner: 6, Technician: 7, Guard: 8, Receptionist: 9, Server: 10, Clerk: 11,
} as const
/** They work for the tower, and count neither as inhabitants nor as clients. */
export const isStaff = (role: number) => role >= Role.Cleaner
export const jobOf = (role: number): Job => JOBS[role - Role.Cleaner]
export const roleOf = (job: Job): number => Role.Cleaner + JOBS.indexOf(job)

/** Where the public is in its day. The staff has its own phases. Visitors and guests are Away until they are received in the hall. */
export const Phase = { Away: 0, Home: 1, Out: 2, Afternoon: 3, Leaving: 4 } as const

/** Those of a crowd or a congress, who have booked nothing. Visitors have no mood to sum. */
export const markInvited = (people: People, person: number) => {
  people.moodDays[person] = 1
}
export const isInvited = (people: People, person: number): boolean => people.moodDays[person] === 1

/** Structure of arrays: one slot per person, reused once the person is gone. */
export class People {
  /** Number of slots ever used; free slots below it have the Free state. */
  count = 0
  freeSlots: number[] = []
  readonly capacity: number
  readonly state: Uint8Array
  readonly role: Uint8Array
  /** For the staff, the shift: its rank in shiftsOf(). */
  readonly public: Uint8Array
  /** 0 for the crowd, otherwise 1 + index of the named figure, or of the role in a family room after them. */
  readonly figure: Uint8Array
  readonly phase: Uint8Array
  readonly level: Int16Array
  readonly x: Int16Array
  readonly targetX: Int16Array
  readonly home: Int32Array
  readonly destination: Int32Array
  /** To write with actAt(). */
  readonly nextActionTick: Int32Array
  readonly waitStart: Int32Array
  readonly climbLeft: Uint8Array
  readonly legIndex: Uint8Array
  readonly legCount: Uint8Array
  readonly legLink: Int16Array
  readonly legExit: Int16Array
  readonly nextInQueue: Int32Array
  readonly tripStart: Int32Array
  readonly tripWait: Int16Array
  /** Minutes waited beyond what people accept for each elevator. */
  readonly tripOverwait: Int16Array
  readonly tripWalk: Int16Array
  /** Of the day, or of the present service for the staff. */
  readonly waitPenalty: Int16Array
  readonly longestWait: Int16Array
  readonly longestTrip: Int16Array
  readonly longestWalk: Int16Array
  /** See Parking: kept after leaving, for the mood of the evening. For the staff, 1 once the break of the day is taken. */
  readonly parking: Uint8Array
  /** For the staff, the morale. */
  readonly mood: Uint8Array
  /** For the staff, the wait penalty of the last whole service. For visitors and guests, the minutes waited in the hall. */
  readonly moodSum: Int16Array
  /** Days in the sum. For a cleaner, rooms done since the cart was filled. For a visitor, see isInvited(). */
  readonly moodDays: Uint8Array
  /** See wakesAt. Private so that neither the saves nor the hash know it. */
  readonly #wakesAt: Int32Array

  constructor(capacity: number) {
    this.capacity = capacity
    this.state = new Uint8Array(capacity)
    this.role = new Uint8Array(capacity)
    this.public = new Uint8Array(capacity)
    this.figure = new Uint8Array(capacity)
    this.phase = new Uint8Array(capacity)
    this.level = new Int16Array(capacity)
    this.x = new Int16Array(capacity)
    this.targetX = new Int16Array(capacity)
    this.home = new Int32Array(capacity)
    this.destination = new Int32Array(capacity)
    this.nextActionTick = new Int32Array(capacity)
    this.waitStart = new Int32Array(capacity)
    this.climbLeft = new Uint8Array(capacity)
    this.legIndex = new Uint8Array(capacity)
    this.legCount = new Uint8Array(capacity)
    this.legLink = new Int16Array(capacity * MAX_LEGS)
    this.legExit = new Int16Array(capacity * MAX_LEGS)
    this.nextInQueue = new Int32Array(capacity).fill(NOBODY)
    this.tripStart = new Int32Array(capacity)
    this.tripWait = new Int16Array(capacity)
    this.tripOverwait = new Int16Array(capacity)
    this.tripWalk = new Int16Array(capacity)
    this.waitPenalty = new Int16Array(capacity)
    this.longestWait = new Int16Array(capacity)
    this.longestTrip = new Int16Array(capacity)
    this.longestWalk = new Int16Array(capacity)
    this.parking = new Uint8Array(capacity)
    this.mood = new Uint8Array(capacity)
    this.moodSum = new Int16Array(capacity)
    this.moodDays = new Uint8Array(capacity)
    this.#wakesAt = new Int32Array(capacity)
  }

  /** Returns a clean slot, or NOBODY when the tower is full. */
  add(role: number, publicIndex: number, home: number, startMood: number): number {
    const person = this.freeSlots.pop() ?? (this.count < this.capacity ? this.count++ : NOBODY)
    if (person === NOBODY) return NOBODY
    this.state[person] = PersonState.Outside
    this.role[person] = role
    this.public[person] = publicIndex
    this.figure[person] = 0
    this.phase[person] = 0
    this.home[person] = home
    this.destination[person] = OUTSIDE_ROOM
    this.nextInQueue[person] = NOBODY
    this.mood[person] = startMood
    this.moodSum[person] = 0
    this.moodDays[person] = 0
    this.parking[person] = Parking.None
    this.resetDay(person)
    this.wake(person)
    return person
  }

  remove(person: number): void {
    this.state[person] = PersonState.Free
    this.freeSlots.push(person)
  }

  /** The traffic passes each slot until this minute, without another look. 0 when it must look: so are they all in a new or a loaded game. */
  get wakesAt(): Int32Array {
    return this.#wakesAt
  }

  /** To call when somebody starts to walk or stays outside or in a room, whatever they did before. */
  wake(person: number): void {
    this.#wakesAt[person] = 0
  }

  /** When somebody who stays somewhere leaves it. */
  actAt(person: number, tick: number): void {
    this.nextActionTick[person] = tick
    this.wake(person)
  }

  resetDay(person: number): void {
    this.waitPenalty[person] = 0
    this.longestWait[person] = 0
    this.longestTrip[person] = 0
    this.longestWalk[person] = 0
  }
}
