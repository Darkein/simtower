import { expect, it } from 'vitest'
import { OutsideClock } from '../src/render/places/clock.ts'

const FRAME_MS = 1000 / 60

/** How far both times go at each frame. */
function run(clock: OutsideClock, speed: number, durationMs: number): { motion: number; calmMotion: number }[] {
  return Array.from({ length: Math.round(durationMs / FRAME_MS) }, () => {
    const { motion, calmMotion } = clock
    clock.advance(FRAME_MS, speed)
    return { motion: (clock.motion - motion) / FRAME_MS, calmMotion: (clock.calmMotion - calmMotion) / FRAME_MS }
  })
}

it('stands still in pause and follows the speed of the game', () => {
  const clock = new OutsideClock()
  for (const speed of [1, 3, 6, 0]) {
    const { motion, calmMotion } = run(clock, speed, 500).at(-1)!
    expect(motion).toBeCloseTo(speed, 1)
    expect(calmMotion).toBeLessThanOrEqual(1.72)
    if (speed === 0) expect([motion, calmMotion]).toEqual([0, 0])
  }
})

it('changes speed little by little, without going back', () => {
  const clock = new OutsideClock()
  const speeds = [...run(clock, 6, 500), ...run(clock, 0, 500)].map(({ motion }) => motion)
  expect(Math.min(...speeds)).toBeGreaterThanOrEqual(0)
  expect(Math.max(...speeds.map((speed, index) => Math.abs(speed - (speeds[index - 1] ?? 0))))).toBeLessThan(1.5)
})
