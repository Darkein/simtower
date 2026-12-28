import type { InnerStairsStyle } from '../../../src/render/atlas/parts.ts'
import { LEVEL_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, CELADON, CHROME, IVORY, OAK, STEEL, WALNUT, YELLOW, seeThrough, tones, type Color, type Tones } from '../colors.ts'
import { Pixels, atNight } from '../engine.ts'
import { FOOT_Y, HEIGHT, POST_HEIGHT, STEP, STEPS, WIDTH, treadY } from './stairs.ts'

/** Lit by the lamps of the rooms around. */
const INSIDE_NIGHT = [0.66, 0.59, 0.5] as const

interface Style {
  tread: Tones
  /** The edge of each step. */
  nosing: Color
  /** The solid side of the flight, and how thick it is under the steps. */
  body: Tones
  thickness: number
  post: Tones
  rail: Tones
  /** Fills the space under the rail. */
  glass?: Color
}

/** None has the red rail of the flights that the player buys. */
const STYLES: Record<InnerStairsStyle, Style> = {
  wood: { tread: OAK, nosing: BRASS.rim, body: WALNUT, thickness: 6, post: BRASS, rail: BRASS },
  glass: { tread: CHROME, nosing: IVORY.rim, body: STEEL, thickness: 3, post: CHROME, rail: CHROME, glass: seeThrough(CELADON.rim, 0.22) },
  concrete: { tread: tones('#a9a498'), nosing: YELLOW.light, body: tones('#8b867c'), thickness: 9, post: STEEL, rail: YELLOW },
}

/** Solid steps, where the flights that the player buys are open. */
export function paintInnerStairs(style: InnerStairsStyle, isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, HEIGHT)
  const { tread, nosing, body, thickness } = STYLES[style]
  for (let x = 0; x < WIDTH; x++) {
    const top = treadY(Math.floor(x / STEP.width))
    const bottom = Math.min(FOOT_Y, FOOT_Y - x + thickness)
    pixels.rect(x, top, 1, bottom - top, body.base).rect(x, bottom - 2, 1, 1, body.dark).rect(x, bottom - 1, 1, 1, body.deep)
  }
  for (let step = 0; step < STEPS; step++) {
    const x = step * STEP.width
    const y = treadY(step)
    pixels.rect(x, y + 2, 1, STEP.height - 2, body.light).rect(x + 1, y + 2, STEP.width - 1, 1, body.deep)
    pixels.rect(x, y, STEP.width, 1, tread.rim).rect(x, y + 1, STEP.width, 1, tread.base).rect(x, y, 3, 2, nosing)
  }
  return isNight ? atNight(pixels, INSIDE_NIGHT) : pixels
}

export function paintInnerRail(style: InnerStairsStyle, isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, HEIGHT)
  const { post, rail, glass } = STYLES[style]
  const start = treadY(0) - 10
  if (glass) for (let x = 2; x < WIDTH - 2; x++) pixels.rect(x, start - x + 3, 1, 12, glass)
  for (let step = 0; step < STEPS; step += glass ? 3 : 1) pixels.rect(step * STEP.width + 4, treadY(step) - POST_HEIGHT + 4, 1, POST_HEIGHT - 4, post.base)
  pixels.rect(WIDTH - 3, start - LEVEL_PX + 3, 1, POST_HEIGHT, post.base)
  pixels.line(0, start, WIDTH - 1, start - WIDTH + 1, rail.rim).line(0, start + 1, WIDTH - 1, start - WIDTH + 2, rail.base).line(0, start + 2, WIDTH - 1, start - WIDTH + 3, rail.dark)
  return isNight ? atNight(pixels, INSIDE_NIGHT) : pixels
}
