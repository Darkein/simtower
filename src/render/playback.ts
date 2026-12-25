import type { Snapshot } from '../worker/protocol.ts'

interface Moment {
  tick: number
  peopleCount: number
  snapshot: Snapshot
}

/** Ticks arrive 5 to 15 ms early or late: the display stays this much further behind than one tick. */
const MARGIN_MS = 30
const LONGEST_MARGIN_TICKS = 1
/** The time to make up for a delay. Much longer than a tick at ×6: a single late arrival changes nothing that can be seen. */
const EASE_MS = 300
const LONGEST_DELAY_TICKS = 3
const MOMENTS_KEPT = 5

/** Shows the ticks at a regular pace, a little after they arrive, whatever the time of their arrival. */
export class Playback {
  /** What is on screen, between two ticks. */
  tick = 0
  /** Ticks per second on screen: in pause, until the last tick is reached, still those of before. */
  pace = 0
  private moments: Moment[] = []
  private lastAt = 0
  private ticksPerSecond = 0

  clear(): void {
    this.moments = []
  }

  /** Returns the snapshot that is of no more use. */
  receive(moment: Moment, now: number): Snapshot | undefined {
    const last = this.moments.at(-1)
    if (!last) this.tick = moment.tick
    if (last?.tick === moment.tick) {
      this.showCommand(last.snapshot, moment.snapshot)
      this.moments[this.moments.length - 1] = moment
      return last.snapshot
    }
    this.moments.push(moment)
    this.lastAt = now
    return this.moments.length > MOMENTS_KEPT ? this.moments.shift()!.snapshot : undefined
  }

  /** The same tick again, after a command: a car that has just been placed must not come from somewhere else. */
  private showCommand(before: Snapshot, after: Snapshot): void {
    after.carLevel.forEach((level, car) => {
      if (level !== before.carLevel[car]) for (const { snapshot } of this.moments) snapshot.carLevel[car] = level
    })
  }

  advance(now: number, elapsed: number, ticksPerSecond: number): void {
    const last = this.moments.at(-1)
    if (!last) return
    // The simulation starts a whole tick again when its speed changes.
    if (ticksPerSecond !== this.ticksPerSecond) this.lastAt = now
    this.ticksPerSecond = ticksPerSecond
    this.tick = Math.max(this.tick, last.tick - LONGEST_DELAY_TICKS)
    if (ticksPerSecond > 0) this.pace = ticksPerSecond
    else if (this.pace === 0 || this.tick >= last.tick) [this.pace, this.tick] = [0, last.tick]
    let step = (elapsed / 1000) * this.pace
    if (ticksPerSecond > 0) {
      const margin = Math.min(LONGEST_MARGIN_TICKS, (MARGIN_MS / 1000) * ticksPerSecond)
      const goal = Math.min(last.tick, last.tick + (Math.max(0, now - this.lastAt) / 1000) * ticksPerSecond - 1 - margin)
      step += (goal - this.tick) * (1 - Math.exp(-elapsed / EASE_MS))
    }
    this.tick = Math.min(last.tick, this.tick + Math.max(0, step))
  }

  /** The two snapshots around the time on screen, and the way from one to the other. */
  get shown(): { previous: Snapshot | undefined; current: Snapshot | undefined; progress: number; peopleCount: number } {
    const next = Math.max(0, this.moments.findIndex(({ tick }) => tick >= this.tick))
    const current = this.moments[next]
    const previous = this.moments[next - 1] ?? current
    if (!current) return { previous: undefined, current: undefined, progress: 1, peopleCount: 0 }
    const progress = current === previous ? 1 : Math.max(0, (this.tick - previous.tick) / (current.tick - previous.tick))
    return { previous: previous.snapshot, current: current.snapshot, progress, peopleCount: current.peopleCount }
  }
}
