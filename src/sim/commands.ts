import type { Price } from '../data/balance.ts'
import type { RoomType, ShaftKind } from '../data/catalog.ts'
import type { Sight } from '../data/guide.ts'
import type { CoolingGroup, FindKind } from '../data/places.ts'
import type { PolicyId } from '../data/policies.ts'
import type { Pay, Trade } from '../data/staff.ts'
import type { ByGroup } from './cooling.ts'
import type { LinkSide } from './links.ts'

export type Priority = 'up' | 'down' | 'balanced'
export type Priorities = [Priority, Priority, Priority, Priority]
export type BuiltTarget = { kind: 'room' | 'shaft' | 'stairs'; id: number }
/** A heap has its position in the list of the building: to demolish it clears the rubble, or gives up the find that stands there. */
export type Target = BuiltTarget | { kind: 'heap'; id: number }

export type BuildCommand =
  | { type: 'buildRoom'; room: RoomType; x: number; floor: number }
  | { type: 'buildShaft'; kind: ShaftKind; x: number; bottom: number; top: number; cars: number }
  | { type: 'buildStairs'; x: number; floor: number }

/** Moves the ends of an elevator, up or down. */
export type ResizeCommand = { type: 'resizeShaft'; shaft: number; bottom: number; top: number }

export type GuideAction = 'skip' | 'stop' | 'resume' | 'closeNote'

export type Command =
  | BuildCommand
  | ResizeCommand
  | { type: 'configureShaft'; shaft: number; cars?: number; skippedFloors?: number[]; priorities?: Priorities }
  | { type: 'demolish'; target: Target }
  | { type: 'undo' }
  | { type: 'setPrice'; room: number; price: Price }
  | { type: 'takeLoan' }
  /** Turns a demanding game into a relaxed one, for good. */
  | { type: 'relax' }
  /** From the next sunrise on. Without a group, all are served alike. */
  | { type: 'setCoolingFirst'; group: CoolingGroup | undefined }
  /** From the next morning. */
  | { type: 'setPay'; trade: Trade; pay: Pay }
  | { type: 'setTeam'; room: number; size: number }
  /** Somebody from outside comes to repair what is broken in this room, or in this elevator. */
  | { type: 'callContractor'; target: Target }
  | { type: 'choosePolicy'; policy: PolicyId }
  | { type: 'answerRequest'; request: number; accept: boolean }
  | { type: 'guide'; action: GuideAction }
  /** The interface tells that the player has looked at something Odette talks about. */
  | { type: 'seeSight'; sight: Sight }

export type CommandError =
  | 'out-of-bounds'
  /** On the ground of the place, but not inside one of its buildings. */
  | 'outside-walls'
  | 'occupied'
  /** Free, once the rubble is cleared. */
  | 'rubble'
  | 'invalid-floor'
  | 'invalid-shaft'
  | 'invalid-target'
  | 'too-many-shafts'
  | 'too-many-rooms'
  | 'locked'
  /** Higher than the ground carries. */
  | 'needs-foundation'
  /** A foundation that carries what stands above. */
  | 'holds-tower'
  | 'not-enough-money'
  | 'nothing-to-undo'
  | 'unavailable'

/** The rubble and the finds that a room touches, by a side, from above or from below. */
export interface Touched {
  heaps: number
  finds: FindKind[]
}

/** With what they do: points of mood, then sales. */
export interface TouchedView extends Touched {
  rubbleMood: number
  findMood: number
  /** Percents more in sales. Missing when they change nothing. */
  moreSales?: number
}

export interface Quote {
  /** Below zero when it gives money back. */
  cost: number
  error: CommandError | undefined
  /** Rooms that nobody could reach: the one to build, or those that a shorter elevator would leave. */
  cutOffRooms: number
  /** For a room that would be linked to another: where that one is, and the price that they would share. */
  link?: { side: LinkSide; price: Price }
  /** What this room would have, from 0 to 100. Only where it is too hot, for a room that needs coolness. */
  coolness?: number
  /** For a cooling: what each group has, and what it would have. */
  coolnessChange?: { before: ByGroup; after: ByGroup }
  /** The same from the next sunrise on. Missing when no new first group waits for it. */
  fromSunrise?: Pick<Quote, 'coolness' | 'coolnessChange'>
  /** Under the ground, where foundations need some: the free cells that would be left. */
  basementCellsLeft?: number
  /** In a building that takes no other floor: its free cells that would be left. Rubble is not free. */
  cellsLeft?: number
  /** Only for a room that people pay for, and that would touch some. */
  touched?: TouchedView
}

export interface WorldSize {
  width: number
  floors: number
  basements: number
}
