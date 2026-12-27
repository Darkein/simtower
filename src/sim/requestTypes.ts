import type { Public } from '../data/catalog.ts'
import type { FigureName } from '../data/figures.ts'
import type { Trade } from '../data/staff.ts'
import type { ConflictTemplate, DemandTemplate, DesireTemplate, IncidentTemplate, OpportunityTemplate, StoryTemplate } from '../data/requests.ts'

export type RequestKind = 'demand' | 'desire' | 'incident' | 'opportunity' | 'story' | 'conflict'
export type RequestTemplate = DemandTemplate | DesireTemplate | IncidentTemplate | OpportunityTemplate | StoryTemplate | ConflictTemplate

export interface Request {
  id: number
  template: RequestTemplate
  kind: RequestKind
  public?: Public
  /** Only in a conflict: who threatens to stop working, or has stopped. */
  trade?: Trade
  /** When the contractor comes, once called. */
  contractorAt?: number
  createdAt: number
  expiresAt: number
  isAccepted: boolean
  room: number
  shaft: number
  level: number
  /** Threshold or quantity, depending on the template. */
  amount: number
  /** What a contractor asks for it at the first star. */
  cost: number
  reward: { money: number; mood: number; attendance: number; days: number }
}

/** What the board remembers of a request that is over. */
export interface ClosedRequest extends Pick<Request, 'id' | 'template' | 'kind' | 'public' | 'reward'> {
  tick: number
  isDone: boolean
}

export interface FigureProgress {
  name: FigureName
  /** Steps completed, from 0 to 3. */
  step: number
  nextStepAt: number
  person: number
}
