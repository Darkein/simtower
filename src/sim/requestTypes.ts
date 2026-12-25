import type { Public } from '../data/catalog.ts'
import type { FigureName } from '../data/figures.ts'
import type { DemandTemplate, DesireTemplate, IncidentTemplate, OpportunityTemplate, StoryTemplate } from '../data/requests.ts'

export type RequestKind = 'demand' | 'desire' | 'incident' | 'opportunity' | 'story'
export type RequestTemplate = DemandTemplate | DesireTemplate | IncidentTemplate | OpportunityTemplate | StoryTemplate

export interface Request {
  id: number
  template: RequestTemplate
  kind: RequestKind
  public?: Public
  createdAt: number
  expiresAt: number
  isAccepted: boolean
  room: number
  shaft: number
  level: number
  /** Threshold or quantity, depending on the template. */
  amount: number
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
