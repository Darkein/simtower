import type { Body } from '../atlas/loadAtlas.ts'
import { hash } from '../hash.ts'

const NONE = -1

/** Says how everybody looks. The answer only changes when `recast` is called. */
export class Casting {
  private readonly bodies: readonly Body[]
  /** Indexes of the bodies for each kind of person. */
  private readonly own: number[][]
  /** For the days when too many people of one kind are side by side. */
  private readonly others: number[]
  private bodyOf = new Int16Array(0)
  private kindOf = new Uint8Array(0)

  constructor(bodies: readonly Body[], groups: readonly (readonly Body[])[], others: readonly Body[]) {
    const indexOf = new Map(bodies.map((body, index) => [body, index]))
    this.bodies = bodies
    this.own = groups.map((group) => group.map((body) => indexOf.get(body)!))
    this.others = others.map((body) => indexOf.get(body)!)
  }

  allocate(capacity: number): void {
    this.bodyOf = new Int16Array(capacity).fill(NONE)
    this.kindOf = new Uint8Array(capacity)
  }

  of(person: number, kind: number): Body {
    return this.bodies[this.indexOf(person, kind)]
  }

  /** Of somebody who was already seen. */
  current(person: number): number {
    return this.bodyOf[person]
  }

  /** A slot of the simulation may be given to somebody of another kind. */
  indexOf(person: number, kind: number): number {
    if (this.bodyOf[person] === NONE || this.kindOf[person] !== kind) {
      const choices = this.own[kind]
      this.bodyOf[person] = choices[hash(person, kind) % choices.length]
      this.kindOf[person] = kind
    }
    return this.bodyOf[person]
  }

  /** Dresses somebody for a precise place. They keep it. */
  wear(person: number, kind: number, body: Body): void {
    this.bodyOf[person] = this.lookOf(body)
    this.kindOf[person] = kind
  }

  lookOf(body: Body): number {
    return this.bodies.indexOf(body)
  }

  /**
   * Finds a body that nobody has nearby: `room` holds the ones of the room, `near` those of its neighbours too, `around` those a bit further.
   * Somebody of another kind is better than a twin in the first two. Figures have a single body, and keep it. `suits`: who can take the place they are given.
   */
  recast(person: number, kind: number, room: ReadonlySet<number>, near = room, around = near, suits: (body: Body) => boolean = () => true): void {
    const current = this.indexOf(person, kind)
    const own = this.own[kind]
    if (own.length === 1) return
    // The staff keeps its uniform.
    const canChangeKind = this.others.includes(current)
    const pick = (choices: readonly number[], taken: ReadonlySet<number>) => {
      const start = hash(person, kind) % Math.max(1, choices.length)
      for (let step = 0; step < choices.length; step++) {
        const index = choices[(start + step) % choices.length]
        if (!taken.has(index) && suits(this.bodies[index])) return index
      }
      return undefined
    }
    for (const taken of [around, near, room]) {
      if (!taken.has(current)) return
      const found = pick(own, taken) ?? (canChangeKind && (taken === near || taken === room) ? pick(this.others, taken) : undefined)
      if (found === undefined) continue
      this.bodyOf[person] = found
      return
    }
  }
}
