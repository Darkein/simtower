import type { Price } from '../data/balance.ts'
import type { RoomType, ShaftKind } from '../data/catalog.ts'
import type { PolicyId } from '../data/policies.ts'

export type Priority = 'up' | 'down' | 'balanced'
export type Priorities = [Priority, Priority, Priority, Priority]
export type Target = { kind: 'room' | 'shaft' | 'stairs'; id: number }

export type BuildCommand =
  | { type: 'buildRoom'; room: RoomType; x: number; floor: number }
  | { type: 'buildShaft'; kind: ShaftKind; x: number; bottom: number; top: number; cars: number }
  | { type: 'buildStairs'; x: number; floor: number }

export type Command =
  | BuildCommand
  | { type: 'extendShaft'; shaft: number; bottom: number; top: number }
  | { type: 'configureShaft'; shaft: number; cars?: number; skippedFloors?: number[]; priorities?: Priorities }
  | { type: 'demolish'; target: Target }
  | { type: 'undo' }
  | { type: 'setPrice'; room: number; price: Price }
  | { type: 'takeLoan' }
  | { type: 'choosePolicy'; policy: PolicyId }
  | { type: 'answerRequest'; request: number; accept: boolean }

export type CommandError =
  | 'out-of-bounds'
  | 'occupied'
  | 'invalid-floor'
  | 'invalid-shaft'
  | 'invalid-target'
  | 'too-many-shafts'
  | 'too-many-rooms'
  | 'locked'
  | 'not-enough-money'
  | 'nothing-to-undo'
  | 'unavailable'

export interface WorldSize {
  width: number
  floors: number
  basements: number
}
