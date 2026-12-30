import { CELL_PX, LEVEL_PX } from '../atlas/types.ts'
import type { Brush } from './brush.ts'
import type { Weather } from './light.ts'
import type { Standing } from './scenery.ts'
import { chance, type Viewpoint } from './viewpoint.ts'

const ROOF_PX = 8
/** A drop shows its splash while it is less than this under the surface it hits. */
const SPLASH_PX = 16
const REFERENCE_AREA = 1600 * 960
export const MOST_DROPS = 1300

interface Fall {
  count: number
  /** Screen speed, in art pixels per second. */
  down: number
  side: number
  near: { ink: string; width: number; height: number }
  far: { ink: string; width: number; height: number }
  splash?: string
}

const FALLS: Record<Exclude<Weather, undefined>, Fall> = {
  rain: { count: 420, down: 720, side: -60, near: { ink: 'rain', width: 1, height: 13 }, far: { ink: 'rain', width: 1, height: 7 }, splash: 'splash' },
  snow: { count: 460, down: 52, side: 14, near: { ink: 'flake', width: 2, height: 2 }, far: { ink: 'flakeFar', width: 1, height: 1 } },
  storm: { count: 1050, down: 250, side: 640, near: { ink: 'flake', width: 6, height: 2 }, far: { ink: 'flakeFar', width: 5, height: 1 } },
}

/** Height of the roof over each cell, in art pixels above the ground line: 0 where nothing is built. */
export function roofHeights(standing: Standing, groundLevel: number, cells: number): Float32Array {
  const heights = new Float32Array(cells)
  standing.forEach((spans, level) => {
    if (level >= groundLevel) for (const { start, end } of spans) heights.fill((level - groundLevel + 1) * LEVEL_PX + ROOF_PX, start, end)
  })
  return heights
}

const wrap = (value: number, size: number) => ((value % size) + size) % size

/** Rain and snow in front of everything, except where the building shelters what is behind it. `amount` goes from 0 to 1. */
export function drawWeather(brush: Brush, view: Viewpoint, kind: Exclude<Weather, undefined>, amount: number, motion: number, roofs: Float32Array): void {
  const { count, down, side, near, far, splash } = FALLS[kind]
  const { width, height, scale, zoom } = view
  const total = Math.min(MOST_DROPS, Math.round((count * amount * width * height) / REFERENCE_AREA / Math.sqrt(scale)))
  const margin = 24 * scale
  const seconds = motion / 1000
  for (let drop = 0; drop < total; drop++) {
    const isNear = drop % 3 !== 0
    const { ink, width: dropWidth, height: dropHeight } = isNear ? near : far
    const speed = (isNear ? 1 : 0.7) * (0.85 + chance(drop, 3) * 0.3) * scale
    const x = wrap(chance(drop, 1) * (width + margin * 2) + seconds * side * speed + view.lotLeft, width + margin * 2) - margin
    const y = wrap(chance(drop, 2) * (height + margin * 2) + seconds * down * speed + view.ground, height + margin * 2) - margin
    const cell = Math.floor((x - view.lotLeft) / (CELL_PX * zoom))
    const surface = view.ground - (roofs[cell] ?? 0) * zoom
    const sway = kind === 'snow' ? Math.sin(seconds * 0.9 + drop) * 5 * scale : 0
    if (y + dropHeight * scale <= surface) brush.fill(ink, x + sway, y, dropWidth * scale, dropHeight * scale)
    else if (splash && isNear && y < surface + SPLASH_PX * scale) brush.fill(splash, x - scale, surface - scale, 3 * scale, scale)
  }
}
