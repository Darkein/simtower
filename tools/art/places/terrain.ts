import { random } from '../engine.ts'
import type { InkPixels } from './inkPixels.ts'

/** A point of a crest: `z` goes from 0, near us, to the depth of the terrain. */
export interface CrestPoint {
  x: number
  z: number
  height: number
}

/** How the ground falls on both sides of an arête: steep over the first `reach` pixels, then at the gentle slope. */
export interface Flanks {
  steep: number
  gentle: number
  reach: number
  /** Depth of the couloirs cut in the flanks, as a share of the fall. */
  couloirs: number
}

export interface Spurs {
  /** Pixels between two spurs. */
  every: number
  length: number
  /** Pixels lost for one pixel forward. */
  fall: number
  /** How many times spurs branch out of the spurs. */
  branches: number
}

const between = (from: CrestPoint, to: CrestPoint, share: number): CrestPoint => ({
  x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share, height: from.height + (to.height - from.height) * share,
})

/** Light that comes from the left, from above, and a little from behind us. */
const SUN = { x: -0.8, up: 0.55, z: -0.2 }

/** Random relief between -1 and 1, made of flat facets, that repeats every `width` pixels. */
export function noise(seed: number, width: number, cellX: number, cellZ = cellX): (x: number, z: number) => number {
  const columns = Math.max(1, Math.round(width / cellX))
  const rows = 64
  const next = random(seed)
  const values = Float32Array.from({ length: columns * rows }, () => next() * 2 - 1)
  const valueAt = (column: number, row: number) => values[((row % rows) + rows) % rows * columns + ((column % columns) + columns) % columns]
  return (x, z) => {
    const [u, v] = [(x / width) * columns, z / cellZ]
    const [column, row] = [Math.floor(u), Math.floor(v)]
    const [shareX, shareZ] = [u - column, v - row]
    const near = valueAt(column, row) * (1 - shareX) + valueAt(column + 1, row) * shareX
    const far = valueAt(column, row + 1) * (1 - shareX) + valueAt(column + 1, row + 1) * shareX
    return near * (1 - shareZ) + far * shareZ
  }
}

/** What the painter knows of the piece of ground he paints. */
export interface Ground {
  x: number
  z: number
  height: number
  /** Pixels climbed for one pixel forward. */
  slope: number
  /** From -1, turned away from the sun, to 1, facing it. */
  light: number
}

/** A piece of mountain that repeats sideways: arêtes are raised one by one, the ground between them is where their flanks meet. */
export class Terrain {
  readonly width: number
  readonly depth: number
  private readonly heights: Float32Array
  /** Rolling ground under the dunes. */
  private readonly base: Float32Array
  private readonly warpX: Float32Array
  private readonly warpZ: Float32Array
  private readonly couloir: (along: number, z: number) => number
  private readonly next: () => number

  constructor(width: number, depth: number, seed: number) {
    this.width = width
    this.depth = depth
    this.next = random(seed)
    this.heights = new Float32Array(width * depth)
    this.base = new Float32Array(width * depth)
    this.couloir = noise(seed + 5, 4096, 24)
    const [wideX, wideZ, fineX, fineZ] = [noise(seed + 1, width, 86), noise(seed + 2, width, 86), noise(seed + 3, width, 21), noise(seed + 4, width, 21)]
    this.warpX = new Float32Array(width * depth)
    this.warpZ = new Float32Array(width * depth)
    for (let z = 0; z < depth; z++) {
      for (let x = 0; x < width; x++) {
        this.warpX[z * width + x] = wideX(x, z) * 15 + fineX(x, z) * 3
        this.warpZ[z * width + x] = wideZ(x, z) * 15 + fineZ(x, z) * 3
      }
    }
  }

  heightAt(x: number, z: number): number {
    const row = Math.max(0, Math.min(this.depth - 1, z))
    return this.heights[row * this.width + ((x % this.width) + this.width) % this.width]
  }

  /** Raises the ground along a line, never lowers it. */
  private raise(points: readonly CrestPoint[], { steep, gentle, reach, couloirs }: Flanks): void {
    let along = Math.floor(this.next() * 3000)
    for (let index = 1; index < points.length; index++) {
      const [from, to] = [points[index - 1], points[index]]
      const [dx, dz] = [to.x - from.x, to.z - from.z]
      const length = Math.hypot(dx, dz) || 1
      const margin = Math.max(from.height, to.height) / gentle + 24
      const [left, right] = [Math.floor(Math.min(from.x, to.x) - Math.min(margin, this.width / 2 - 40)), Math.ceil(Math.max(from.x, to.x) + Math.min(margin, this.width / 2 - 40))]
      const [near, far] = [Math.max(0, Math.floor(Math.min(from.z, to.z) - margin)), Math.min(this.depth - 1, Math.ceil(Math.max(from.z, to.z) + margin))]
      for (let z = near; z <= far; z++) {
        for (let x = left; x <= right; x++) {
          const cell = z * this.width + (((x % this.width) + this.width) % this.width)
          const [px, pz] = [x + this.warpX[cell] - from.x, z + this.warpZ[cell] - from.z]
          const forward = (px * dx + pz * dz) / length
          const share = Math.max(0, Math.min(1, forward / length))
          const away = Math.hypot(px - dx * share, pz - dz * share)
          const crest = from.height + (to.height - from.height) * share
          const fall = steep * reach * (1 - Math.exp(-away / reach)) + gentle * away
          if (crest - fall * (1 - couloirs) <= this.heights[cell]) continue
          const height = crest - fall * (1 + couloirs * this.couloir(along + forward, 0))
          if (height > this.heights[cell]) this.heights[cell] = height
        }
      }
      along += length
    }
  }

  /** A crest seen from the front, with its spurs on our side: they lean to the left and to the right by turns, and each summit has one of each. */
  crest(points: readonly CrestPoint[], flanks: Flanks, spurs: Spurs): void {
    this.raise(points, flanks)
    let lean = 1
    let untilSpur = spurs.every * this.next()
    for (let index = 0; index < points.length; index++) {
      const [before, point, after] = [points[index - 1], points[index], points[index + 1]]
      if (before && after && point.height > before.height + 10 && point.height > after.height + 10) {
        for (const side of [-1, 1]) this.spur(point, -Math.PI / 2 + side * (0.35 + this.next() * 0.4), flanks, { ...spurs, length: spurs.length * 1.2 })
        untilSpur += spurs.every * 0.5
      }
      if (!after) break
      const length = Math.hypot(after.x - point.x, after.z - point.z)
      for (; untilSpur < length; untilSpur += spurs.every * (0.6 + this.next() * 0.8)) {
        this.spur(between(point, after, untilSpur / length), -Math.PI / 2 + lean * (0.2 + this.next() * 0.7), flanks, spurs)
        lean = -lean
      }
      untilSpur -= length
    }
  }

  /** An arête that goes down from a crest; others leave it on both sides, always downwards. */
  private spur(start: CrestPoint, startHeading: number, flanks: Flanks, spurs: Spurs): void {
    const points = [start]
    const goal = spurs.length * (0.6 + this.next() * 0.7)
    let heading = startHeading
    let { x, z, height } = start
    let side = this.next() < 0.5 ? -1 : 1
    for (let gone = 0; gone < goal && height > 8; ) {
      const step = 14 + this.next() * 16
      heading += (this.next() - 0.5) * 0.5
      x += Math.cos(heading) * step
      z += Math.sin(heading) * step
      height -= step * spurs.fall * (0.25 + this.next() * 1.5)
      gone += step
      points.push({ x, z, height })
      if (spurs.branches > 0 && this.next() < step / spurs.every) {
        this.spur({ x, z, height }, heading + side * (0.55 + this.next() * 0.5), flanks, { ...spurs, length: spurs.length * 0.5, fall: spurs.fall * 1.25, branches: spurs.branches - 1 })
        side = -side
      }
    }
    this.raise(points, flanks)
  }

  /** Rolling ground, to call before any dune. `height` must repeat with the terrain. */
  roll(height: (x: number, z: number) => number): void {
    for (let z = 0; z < this.depth; z++) for (let x = 0; x < this.width; x++) this.base[z * this.width + x] = Math.max(0, height(x, z))
    this.heights.set(this.base)
  }

  /**
   * A sand dune laid on the rolling ground: from its crest, a long slope towards the wind, on our left and on our side, and a short steep
   * one behind it. Each piece of ground belongs to the nearest piece of the crest, or the bends of the crest would raise needles.
   */
  dune(points: readonly CrestPoint[], { windward, lee }: { windward: number; lee: number }): void {
    const margin = Math.ceil(Math.max(...points.map(({ height }) => height)) / Math.min(windward, lee))
    const left = Math.floor(Math.min(...points.map(({ x }) => x))) - margin
    const right = Math.ceil(Math.max(...points.map(({ x }) => x))) + margin
    for (let z = 0; z < this.depth; z++) {
      for (let x = left; x <= right; x++) {
        let [nearest, crest, isLee] = [Infinity, 0, false]
        for (let index = 1; index < points.length; index++) {
          const [from, to] = [points[index - 1], points[index]]
          const [dx, dz, px, pz] = [to.x - from.x, to.z - from.z, x - from.x, z - from.z]
          const share = Math.max(0, Math.min(1, (px * dx + pz * dz) / (dx * dx + dz * dz || 1)))
          const away = (px - dx * share) ** 2 + (pz - dz * share) ** 2
          if (away >= nearest) continue
          nearest = away
          crest = from.height + (to.height - from.height) * share
          isLee = dx * pz - dz * px > 0
        }
        const fall = Math.min(1, (Math.sqrt(nearest) * (isLee ? lee : windward)) / Math.max(1, crest))
        const cell = z * this.width + (((x % this.width) + this.width) % this.width)
        const height = this.base[cell] + crest * (1 - fall) ** (isLee ? 1.1 : 1.25)
        if (height > this.heights[cell]) this.heights[cell] = height
      }
    }
  }

  /** Rounds the ground over `radius` pixels. */
  smooth(radius: number): void {
    for (const isAcross of [true, false, true, false]) {
      const before = this.heights.slice()
      for (let z = 0; z < this.depth; z++) {
        for (let x = 0; x < this.width; x++) {
          let sum = 0
          for (let step = -radius; step <= radius; step++) {
            sum += isAcross ? before[z * this.width + ((x + step + this.width) % this.width)] : before[Math.max(0, Math.min(this.depth - 1, z + step)) * this.width + x]
          }
          this.heights[z * this.width + x] = sum / (radius * 2 + 1)
        }
      }
    }
  }

  /** Slopes are measured on the sunny side and on our side only: measured on both sides, an arête would be flat. */
  private groundAt(x: number, z: number): Ground {
    const spread = 3
    const height = this.heightAt(x, z)
    const acrossX = (height - this.heightAt(x - spread, z)) / spread
    const acrossZ = (height - this.heightAt(x, z - spread)) / spread
    const slope = Math.hypot(acrossX, acrossZ)
    return { x, z, height, slope, light: (-acrossX * SUN.x + SUN.up - acrossZ * SUN.z) / Math.hypot(slope, 1) }
  }

  /** The terrain seen from the front and a little from above, from the farthest row to the nearest. `plant` may stand something on each piece of ground. */
  paint(p: InkPixels, tilt: number, inkOf: (ground: Ground) => string, plant?: (ground: Ground, y: number) => void): InkPixels {
    for (let z = this.depth - 1; z >= 0; z--) {
      for (let x = 0; x < this.width; x++) {
        const y = Math.round(p.height - z * tilt - this.heightAt(x, z))
        const nearer = z === 0 ? p.height : Math.round(p.height - (z - 1) * tilt - this.heightAt(x, z - 1))
        if (y < nearer) p.rect(x, y, 1, nearer - y, inkOf(this.groundAt(x, z)))
      }
      if (plant) for (let x = 0; x < this.width; x++) plant(this.groundAt(x, z), Math.round(p.height - z * tilt - this.heightAt(x, z)))
    }
    return p
  }
}

/** Gives lonely pixels the ink of most of their neighbours: what is left are patches one can read. The empty pixels stay empty. */
export function tidy(p: InkPixels, rounds: number): InkPixels {
  for (let round = 0; round < rounds; round++) {
    const before = p.data.slice()
    for (let y = 0; y < p.height; y++) {
      for (let x = 0; x < p.width; x++) {
        const ink = before[y * p.width + x]
        if (ink === 0) continue
        const counts = new Map<number, number>()
        for (let row = Math.max(0, y - 1); row <= Math.min(p.height - 1, y + 1); row++) {
          for (let column = x - 1; column <= x + 1; column++) {
            const neighbour = before[row * p.width + ((column + p.width) % p.width)]
            counts.set(neighbour, (counts.get(neighbour) ?? 0) + 1)
          }
        }
        if (counts.get(ink)! > 4) continue
        const [most] = [...counts].filter(([neighbour]) => neighbour !== 0).sort((a, b) => b[1] - a[1])[0]
        p.data[y * p.width + x] = most
      }
    }
  }
  return p
}
