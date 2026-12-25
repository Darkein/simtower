import { expect, it } from 'vitest'
import { Playback } from '../src/render/playback.ts'
import { Snapshot } from '../src/worker/protocol.ts'

const FRAME_MS = 1000 / 60
const X1 = 4
const X6 = 24

/** The first car is one level higher at each tick. */
function momentAt(tick: number): { tick: number; peopleCount: number; snapshot: Snapshot } {
  const snapshot = Snapshot.forCapacity(1)
  snapshot.carLevel[0] = tick
  return { tick, peopleCount: 1, snapshot }
}

function carLevel(playback: Playback, car = 0): number {
  const { previous, current, progress } = playback.shown
  return previous!.carLevel[car] + (current!.carLevel[car] - previous!.carLevel[car]) * progress
}

/** A game on screen, with ticks that arrive up to `lateMs` after their time. */
class Screen {
  readonly playback = new Playback()
  private now = 0
  private speed = 0
  private startedAt = 0
  private firstTick = 0
  private lastTick = 0
  private readonly lateMs: number

  constructor(lateMs = 0) {
    this.lateMs = lateMs
    this.playback.receive(momentAt(0), 0)
  }

  /** Where the car is at each frame. */
  play(speed: number, durationMs: number): number[] {
    if (speed !== this.speed) [this.speed, this.startedAt, this.firstTick] = [speed, this.now, this.lastTick]
    return Array.from({ length: Math.round(durationMs / FRAME_MS) }, () => {
      this.now += FRAME_MS
      for (;;) {
        const next = this.lastTick + 1
        const dueAt = this.startedAt + ((next - this.firstTick) * 1000) / speed + ((next * 7) % 5) * (this.lateMs / 4)
        if (speed === 0 || dueAt > this.now) break
        this.playback.receive(momentAt(next), dueAt)
        this.lastTick = next
      }
      this.playback.advance(this.now, FRAME_MS, speed)
      return carLevel(this.playback)
    })
  }
  get last(): number {
    return this.lastTick
  }
}

const stepsOf = (levels: number[]) => levels.slice(1).map((level, index) => level - levels[index])

it.each([X1, 12, X6])('moves evenly at %i ticks per second when ticks arrive late', (speed) => {
  const screen = new Screen(16)
  screen.play(speed, 2000)
  const usual = (speed * FRAME_MS) / 1000
  for (const step of stepsOf(screen.play(speed, 5000))) expect(Math.abs(step / usual - 1)).toBeLessThan(0.1)
  expect(screen.last - screen.playback.tick).toBeLessThan(2)
})

it('glides to the last tick in pause, then stays there', () => {
  const screen = new Screen()
  screen.play(X1, 2000)
  const levels = screen.play(0, 500)
  expect(Math.max(...stepsOf(levels))).toBeLessThan(((X1 * FRAME_MS) / 1000) * 1.01)
  expect(levels.at(-1)).toBe(screen.last)
  expect(screen.playback.pace).toBe(0)
})

it('never goes back nor jumps when the speed changes', () => {
  const screen = new Screen(16)
  for (const speed of [X1, X6, X1, 0, X6, 12, 0, X1]) {
    const steps = stepsOf(screen.play(speed, 1500))
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...steps)).toBeLessThan(((X6 * FRAME_MS) / 1000) * 1.2)
  }
})

it('shows a command at once in pause, with a new car already at its place', () => {
  const playback = new Playback()
  for (const tick of [1, 2, 3]) playback.receive(momentAt(tick), 0)
  const before = playback.shown.current
  const placed = momentAt(3)
  placed.snapshot.carLevel[8] = 30
  expect(playback.receive(placed, 0)).not.toBe(before)
  expect(carLevel(playback, 8)).toBe(30)
  for (let frame = 0; frame < 60; frame++) playback.advance(frame * FRAME_MS, FRAME_MS, 0)
  expect(playback.tick).toBe(3)
  expect(playback.shown.current).toBe(placed.snapshot)
})

it('gives snapshots back while nothing is drawn, and starts another game at its own time', () => {
  const playback = new Playback()
  const returned = Array.from({ length: 50 }, (_, tick) => playback.receive(momentAt(tick), tick)).filter(Boolean)
  expect(returned).toHaveLength(45)
  playback.advance(1000, FRAME_MS, X1)
  expect(playback.tick).toBeGreaterThan(45)
  playback.clear()
  expect(playback.shown.current).toBeUndefined()
  playback.receive(momentAt(7), 0)
  expect(playback.tick).toBe(7)
  expect(carLevel(playback)).toBe(7)
})
