import type { Point } from '../engine.ts'

const EMPTY = 0

/** A picture made of ink numbers instead of colours. An unknown ink stops the drawing. */
export class InkPixels {
  readonly width: number
  readonly height: number
  readonly data: Uint8Array
  readonly inks: Map<string, number>

  constructor(width: number, height: number, inks: Map<string, number>) {
    this.width = Math.round(width)
    this.height = Math.round(height)
    this.data = new Uint8Array(this.width * this.height)
    this.inks = inks
  }

  private numberOf(ink: string): number {
    const number = this.inks.get(ink)
    if (number === undefined) throw new Error(`Unknown ink: ${ink}`)
    return number
  }

  dot(x: number, y: number, ink: string): this {
    return this.rect(Math.floor(x), Math.floor(y), 1, 1, ink)
  }

  rect(x: number, y: number, width: number, height: number, ink: string): this {
    const left = Math.round(x)
    const right = Math.min(this.width, left + Math.round(width))
    const bottom = Math.min(this.height, Math.round(y) + Math.round(height))
    const number = this.numberOf(ink)
    for (let row = Math.max(0, Math.round(y)); row < bottom; row++) {
      if (right > Math.max(0, left)) this.data.fill(number, row * this.width + Math.max(0, left), row * this.width + right)
    }
    return this
  }

  outline(x: number, y: number, width: number, height: number, ink: string): this {
    this.rect(x, y, width, 1, ink).rect(x, y + height - 1, width, 1, ink)
    return this.rect(x, y, 1, height, ink).rect(x + width - 1, y, 1, height, ink)
  }

  line(x1: number, y1: number, x2: number, y2: number, ink: string, thickness = 1): this {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)
    for (let i = 0; i <= steps; i++) this.rect(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, thickness, thickness, ink)
    return this
  }

  ellipse(centerX: number, centerY: number, radiusX: number, radiusY: number, ink: string): this {
    for (let y = Math.floor(centerY - radiusY); y <= centerY + radiusY; y++) {
      const v = (y + 0.5 - centerY) / radiusY
      if (Math.abs(v) > 1) continue
      const half = radiusX * Math.sqrt(1 - v * v)
      this.rect(Math.round(centerX - half), y, Math.round(centerX + half) - Math.round(centerX - half), 1, ink)
    }
    return this
  }

  polygon(points: readonly Point[], ink: string): this {
    const heights = points.map(([, y]) => y)
    for (let y = Math.floor(Math.min(...heights)); y < Math.max(...heights); y++) {
      const crossings: number[] = []
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length]
        const middle = y + 0.5
        if (y1 <= middle !== y2 <= middle) crossings.push(x1 + ((middle - y1) / (y2 - y1)) * (x2 - x1))
      })
      crossings.sort((a, b) => a - b)
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        this.rect(Math.round(crossings[i]), y, Math.round(crossings[i + 1]) - Math.round(crossings[i]), 1, ink)
      }
    }
    return this
  }

  /** Puts another picture on this one; its empty pixels change nothing. */
  stamp(source: InkPixels, x: number, y: number, isFlipped = false): this {
    for (let row = 0; row < source.height; row++) {
      for (let column = 0; column < source.width; column++) {
        const number = source.data[row * source.width + (isFlipped ? source.width - 1 - column : column)]
        const targetX = Math.round(x) + column
        const targetY = Math.round(y) + row
        if (number === EMPTY || targetX < 0 || targetY < 0 || targetX >= this.width || targetY >= this.height) continue
        this.data[targetY * this.width + targetX] = number
      }
    }
    return this
  }

  erase(x: number, y: number, width: number, height: number): this {
    for (let row = Math.max(0, y); row < Math.min(this.height, y + height); row++) {
      this.data.fill(EMPTY, row * this.width + Math.max(0, x), row * this.width + Math.min(this.width, x + width))
    }
    return this
  }

  isEmpty(x: number, y: number): boolean {
    return x < 0 || y < 0 || x >= this.width || y >= this.height || this.data[y * this.width + x] === EMPTY
  }

  /** Replaces an ink by another one, everywhere or in a rectangle. */
  swap(from: string, to: string, x = 0, y = 0, width = this.width, height = this.height): this {
    const [before, after] = [this.numberOf(from), this.numberOf(to)]
    for (let row = Math.max(0, y); row < Math.min(this.height, y + height); row++) {
      for (let column = Math.max(0, x); column < Math.min(this.width, x + width); column++) {
        const index = row * this.width + column
        if (this.data[index] === before) this.data[index] = after
      }
    }
    return this
  }
}

/** Gives a blank picture of the place being painted. */
export type NewPicture = (width: number, height: number) => InkPixels
/** Pictures of a place by name. */
export type Pictures = Record<string, InkPixels>
