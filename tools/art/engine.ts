import { rgba, type Color } from './colors.ts'
import type { Picture } from './painted.ts'

/** What a pixel is, for the light: lit pixels keep their colour, glass lets the outside show, furniture stops the sun. */
export const Surface = { Wall: 0, Lit: 1, Furniture: 2, Glass: 3 } as const
export type Surface = (typeof Surface)[keyof typeof Surface]

export type Point = readonly [number, number]

/** The same seed always gives the same series of numbers between 0 and 1. */
export function random(seed: number): () => number {
  let state = seed >>> 0 || 1
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 2246822519) + 0x9e3779b9) | 0
    return ((state ^ (state >>> 13)) >>> 0) / 4294967296
  }
}

export class Pixels implements Picture {
  readonly width: number
  readonly height: number
  readonly data: Uint8ClampedArray
  readonly surfaces: Uint8Array
  /** What the next strokes are made of. */
  surface: Surface = Surface.Wall
  /** Added to every y: each storey of a tall room is painted as if it were alone. */
  top = 0
  /** The picture behind this one: it receives the shadows cast through the empty parts of this one. */
  private readonly behind: Pixels | undefined

  constructor(width: number, height: number, behind?: Pixels) {
    this.width = width
    this.height = height
    this.behind = behind
    this.data = new Uint8ClampedArray(width * height * 4)
    this.surfaces = new Uint8Array(width * height)
  }

  private contains(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height
  }

  dot(x: number, y: number, color: Color): this {
    x = Math.floor(x)
    y = Math.floor(y) + this.top
    if (!this.contains(x, y)) return this
    const index = y * this.width + x
    const i = index * 4
    const [r, g, b, opacity] = rgba(color)
    const under = (this.data[i + 3] / 255) * (1 - opacity)
    const total = opacity + under
    if (total === 0) return this
    this.data[i] = (r * opacity + this.data[i] * under) / total
    this.data[i + 1] = (g * opacity + this.data[i + 1] * under) / total
    this.data[i + 2] = (b * opacity + this.data[i + 2] * under) / total
    this.data[i + 3] = total * 255
    if (opacity === 1) this.surfaces[index] = this.surface
    return this
  }

  rect(x: number, y: number, width: number, height: number, color: Color): this {
    const left = Math.round(x)
    const top = Math.round(y)
    const right = left + Math.round(width)
    const bottom = top + Math.round(height)
    for (let row = top; row < bottom; row++) for (let column = left; column < right; column++) this.dot(column, row, color)
    return this
  }

  outline(x: number, y: number, width: number, height: number, color: Color): this {
    this.rect(x, y, width, 1, color).rect(x, y + height - 1, width, 1, color)
    return this.rect(x, y, 1, height, color).rect(x + width - 1, y, 1, height, color)
  }

  ellipse(centerX: number, centerY: number, radiusX: number, radiusY: number, color: Color): this {
    forEachInEllipse(centerX, centerY, radiusX, radiusY, (x, y) => this.dot(x, y, color))
    return this
  }

  polygon(points: readonly Point[], color: Color): this {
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
        for (let x = Math.round(crossings[i]); x < Math.round(crossings[i + 1]); x++) this.dot(x, y, color)
      }
    }
    return this
  }

  line(x1: number, y1: number, x2: number, y2: number, color: Color, thickness = 1): this {
    const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)
    for (let i = 0; i <= steps; i++) {
      this.rect(Math.round(x1 + ((x2 - x1) * i) / steps), Math.round(y1 + ((y2 - y1) * i) / steps), thickness, thickness, color)
    }
    return this
  }

  /** Rows of letters, one per pixel; a letter without colour is left empty. */
  map(x: number, y: number, rows: readonly string[], colors: Record<string, Color>): this {
    rows.forEach((row, j) => [...row].forEach((letter, i) => letter in colors && this.dot(x + i, y + j, colors[letter])))
    return this
  }

  /** Empties an area, which becomes glass. */
  hole(x: number, y: number, width: number, height: number): this {
    for (let row = y + this.top; row < y + this.top + height; row++) {
      for (let column = x; column < x + width; column++) {
        if (!this.contains(column, row)) continue
        this.data.fill(0, (row * this.width + column) * 4, (row * this.width + column) * 4 + 4)
        this.surfaces[row * this.width + column] = Surface.Glass
      }
    }
    return this
  }

  private darken(x: number, y: number, factor: number): void {
    const row = y + this.top
    if (!this.contains(x, row)) return
    const i = (row * this.width + x) * 4
    if (this.data[i + 3] === 0) {
      this.behind?.darken(x, y, factor)
      return
    }
    for (let channel = 0; channel < 3; channel++) this.data[i + channel] *= factor
  }

  shade(x: number, y: number, width: number, height: number, factor = 0.72): this {
    const left = Math.round(x)
    const top = Math.round(y)
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.darken(left + i, top + j, factor)
    return this
  }

  shadeEllipse(centerX: number, centerY: number, radiusX: number, radiusY: number, factor = 0.72): this {
    forEachInEllipse(centerX, centerY, radiusX, radiusY, (x, y) => this.darken(x, y, factor))
    return this
  }

  /** Runs some strokes with another surface. */
  as(surface: Surface, paint: (pixels: this) => void): this {
    const previous = this.surface
    this.surface = surface
    paint(this)
    this.surface = previous
    return this
  }

  /** Left and right change places. */
  mirror(): this {
    const words = new Uint32Array(this.data.buffer)
    for (let start = 0; start < words.length; start += this.width) {
      words.subarray(start, start + this.width).reverse()
      this.surfaces.subarray(start, start + this.width).reverse()
    }
    return this
  }

  draw(other: Pixels, x: number, y: number): this {
    y += this.top
    for (let j = 0; j < other.height; j++) {
      for (let i = 0; i < other.width; i++) {
        const source = j * other.width + i
        const opacity = other.data[source * 4 + 3] / 255
        if (opacity === 0 || !this.contains(x + i, y + j)) continue
        const target = (y + j) * this.width + x + i
        const under = (this.data[target * 4 + 3] / 255) * (1 - opacity)
        for (let channel = 0; channel < 3; channel++) {
          const value = other.data[source * 4 + channel] * opacity + this.data[target * 4 + channel] * under
          this.data[target * 4 + channel] = value / (opacity + under)
        }
        this.data[target * 4 + 3] = (opacity + under) * 255
        if (opacity > 0.5) this.surfaces[target] = other.surfaces[source]
      }
    }
    return this
  }
}

function forEachInEllipse(centerX: number, centerY: number, radiusX: number, radiusY: number, visit: (x: number, y: number) => void): void {
  for (let y = Math.floor(centerY - radiusY); y <= centerY + radiusY; y++) {
    for (let x = Math.floor(centerX - radiusX); x <= centerX + radiusX; x++) {
      const u = (x + 0.5 - centerX) / radiusX
      const v = (y + 0.5 - centerY) / radiusY
      if (u * u + v * v <= 1) visit(x, y)
    }
  }
}

/* ---------- light ---------- */

type Rgb = readonly [number, number, number]

interface LampBase {
  x: number
  y: number
  color: Rgb
  strength: number
}
/** A glow around a point, a cone under a lamp shade, or the even light of a window. */
export type Lamp =
  | (LampBase & { kind: 'glow'; radiusX: number; radiusY: number; radiusUp: number })
  | (LampBase & { kind: 'cone'; reach: number; opening: number; base: number })
  | (LampBase & { kind: 'window'; width: number; height: number; radiusX: number; radiusY: number })

/** The part of a window that lets the sun in, with its glazing bars. */
export interface SunWindow {
  x: number
  y: number
  width: number
  height: number
  columns: number
  rows: number
}

const LIGHT_STEPS = 7

/** The light fades in clear steps, without any soft gradient. */
export function lampLight(lamp: Lamp, x: number, y: number): number {
  let light = 0
  if (lamp.kind === 'window') {
    const awayX = Math.max(lamp.x - x, 0, x - lamp.x - lamp.width) / lamp.radiusX
    const awayY = Math.max(lamp.y - y, 0, y - lamp.y - lamp.height) / lamp.radiusY
    light = 1 - Math.hypot(awayX, awayY)
  } else if (lamp.kind === 'cone') {
    const drop = y - lamp.y
    if (drop < 0) return 0
    const acrossCone = 1 - Math.abs(x - lamp.x) / (drop * lamp.opening + lamp.base)
    light = Math.min(1, Math.max(0, acrossCone * 1.8)) * Math.sqrt(Math.max(0, 1 - drop / lamp.reach))
  } else {
    light = 1 - Math.hypot((x - lamp.x) / lamp.radiusX, (y - lamp.y) / (y < lamp.y ? lamp.radiusUp : lamp.radiusY))
  }
  if (light <= 0) return 0
  const stepped = Math.ceil(light * LIGHT_STEPS) / LIGHT_STEPS
  return stepped * stepped * (3 - 2 * stepped) * lamp.strength
}

/** Above 0.9 the light is held back, so that nothing burns out. */
const expose = (light: number) => (light > 0.9 ? 0.9 + (light - 0.9) * 0.45 : light)

const brightnessAt = (data: Uint8ClampedArray, i: number) => 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]

/** A room in two layers: people stand between the back and the front furniture. */
export interface Layers {
  back: Pixels
  front: Pixels
}

/** Visits what can be seen of the inside: glass is left out. */
function forEachInside({ back, front }: Layers, visit: (data: Uint8ClampedArray, i: number) => void): void {
  for (let index = 0; index < back.surfaces.length; index++) {
    const i = index * 4
    if (front.data[i + 3] > 127) visit(front.data, i)
    else if (back.surfaces[index] !== Surface.Glass && back.data[i + 3] > 0) visit(back.data, i)
  }
}

/** Average brightness of the inside, from 0 to 1. */
export function brightness(layers: Layers): number {
  let sum = 0
  let count = 0
  forEachInside(layers, (data, i) => {
    sum += brightnessAt(data, i)
    count++
  })
  return sum / count / 255
}

export function averageColor(layers: Layers): number {
  const sums = [0, 0, 0]
  let count = 0
  forEachInside(layers, (data, i) => {
    for (let channel = 0; channel < 3; channel++) sums[channel] += data[i + channel]
    count++
  })
  const [r, g, b] = sums.map((sum) => Math.round(sum / count))
  return (r << 16) | (g << 8) | b
}

/** An empty room steps back: greyer colours, less contrast. */
export function mute(layers: Layers, greyShare: number, contrast: number, tint: Rgb): void {
  const average = brightness(layers) * 255
  for (const { data, surfaces } of [layers.back, layers.front]) {
    for (let index = 0; index < surfaces.length; index++) {
      if (surfaces[index] === Surface.Glass) continue
      const i = index * 4
      const grey = brightnessAt(data, i)
      for (let channel = 0; channel < 3; channel++) {
        const value = data[i + channel] + (grey * tint[channel] - data[i + channel]) * greyShare
        data[i + channel] = average + (value - average) * contrast
      }
    }
  }
}

export function light(pixels: Pixels, ambient: Rgb, lamps: readonly Lamp[]): void {
  const { width, height, data, surfaces } = pixels
  for (let y = 0; y < height; y++) {
    const underCeiling = y < 4 ? 0.78 : y < 9 ? 0.9 : 1
    for (let x = 0; x < width; x++) {
      const index = y * width + x
      const i = index * 4
      if (surfaces[index] === Surface.Lit || surfaces[index] === Surface.Glass || data[i + 3] === 0) continue
      const total = [...ambient]
      for (const lamp of lamps) {
        const strength = lampLight(lamp, x + 0.5, y + 0.5)
        if (strength > 0) for (let channel = 0; channel < 3; channel++) total[channel] += lamp.color[channel] * strength
      }
      for (let channel = 0; channel < 3; channel++) data[i + channel] *= expose(total[channel] * underCeiling)
    }
  }
}

const SUN_SLOPE = 0.6
const SUN_DROP = 11
const SUN_FLOOR_STRETCH = 1.7
const SUN_FURNITURE_SHIFT = 9
const SUN_COLOR: Rgb = [60, 53, 32]
const SUN_GAIN: Rgb = [0.42, 0.42, 0.36]

/** Noon sun, after the lamps: each window falls slantwise on the wall, moves on the furniture, then runs along the floor. */
export function sunlight(layers: Layers, windows: readonly SunWindow[], floorY: number, force: number): void {
  const { back, front } = layers
  const { width, height } = back
  const isFurniture = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false
    const index = y * width + x
    return back.surfaces[index] === Surface.Furniture || (front.surfaces[index] === Surface.Furniture && front.data[index * 4 + 3] > 0)
  }
  const isShadedOnFloor = (x: number, y: number) => {
    for (let k = 2; k < 20; k++) if (isFurniture(Math.round(x - k * 1.1), Math.round(y - k * 0.8))) return true
    return false
  }
  const passesThrough = (window: SunWindow, u: number, v: number) =>
    u >= 0 && u < window.width && v >= 0 &&
    u % (window.width / window.columns) >= (window.columns > 1 ? 1.4 : 0) &&
    v % (window.height / window.rows) >= (window.rows > 1 ? 1 : 0)

  const isSunny = (x: number, y: number, isWall: boolean) => {
    const isFloor = isWall && y >= floorY
    return windows.some((window) => {
      const shift = isWall ? 0 : SUN_FURNITURE_SHIFT
      const u = x - window.x - shift - SUN_SLOPE * ((isFloor ? floorY : y) - window.y) - (isFloor ? (y - floorY) * SUN_FLOOR_STRETCH : 0)
      const floorBar = y - floorY === 5 && window.rows > 1 ? 0 : 1.5
      return passesThrough(window, u, isFloor ? floorBar : Math.min(y, floorY) - window.y - SUN_DROP)
    })
  }

  const lit: { data: Uint8ClampedArray; i: number; share: number }[] = []
  for (const pixels of [back, front]) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x
        const surface = pixels.surfaces[index]
        if (surface === Surface.Lit || surface === Surface.Glass || pixels.data[index * 4 + 3] === 0) continue
        const isWall = surface === Surface.Wall
        if (!isSunny(x, y, isWall)) continue
        const isShaded = isWall && (y >= floorY ? isShadedOnFloor(x, y) : isFurniture(x - 7, y - 4))
        lit.push({ data: pixels.data, i: index * 4, share: isShaded ? 0 : isWall ? 1 : 0.85 })
      }
    }
  }
  for (const { data, i, share } of lit) {
    if (share === 0) {
      for (let channel = 0; channel < 3; channel++) data[i + channel] *= 1 - 0.2 * force
      continue
    }
    const strength = share * force
    const color = SUN_COLOR.map((sun, channel) => data[i + channel] * (1 + SUN_GAIN[channel] * strength) + sun * strength)
    const strongest = Math.max(...color)
    const hold = strongest > 205 ? Math.min(253, 205 + (strongest - 205) * 0.5) / strongest : 1
    for (let channel = 0; channel < 3; channel++) data[i + channel] = color[channel] * hold
  }
}

/* ---------- dot letters, for the halls ---------- */

const DOT_LETTERS: Record<string, string> = {
  0: '3E4141413E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503',
  8: '3649494936', 9: '064949291E', P: '7F09090906', '-': '0808080808',
}

/** Writes in 5 × 7 dots; each dot is a square of the given size. */
export function writeDots(pixels: Pixels, text: string, x: number, y: number, color: Color, size = 1): void {
  let column = x
  for (const letter of text) {
    const dots = DOT_LETTERS[letter]
    for (let i = 0; i < dots.length; i += 2) {
      const bits = Number.parseInt(dots.slice(i, i + 2), 16)
      for (let row = 0; row < 7; row++) if ((bits >> row) & 1) pixels.rect(column, y + row * size, size, size, color)
      column += size
    }
    column += size
  }
}

/** The same picture at night: everything darkens except what shines by itself. */
export function atNight(pixels: Pixels, [r, g, b]: Rgb = [0.2, 0.23, 0.26]): Pixels {
  const result = new Pixels(pixels.width, pixels.height).draw(pixels, 0, 0)
  for (let index = 0; index < pixels.surfaces.length; index++) {
    if (pixels.surfaces[index] === Surface.Lit) continue
    const i = index * 4
    result.data[i] *= r
    result.data[i + 1] *= g
    result.data[i + 2] *= b
  }
  return result
}
