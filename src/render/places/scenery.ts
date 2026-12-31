import { SUN_HOURS } from '../../data/places.ts'
import type { Span } from '../../sim/outlines.ts'
import type { Season } from '../../sim/weather.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../../sim/time.ts'
import { CELL_PX } from '../atlas/types.ts'
import type { Brush, Haze } from './brush.ts'
import { SKY_BANDS } from './inks.ts'
import { chance, type Viewpoint } from './viewpoint.ts'

const SKY_DEPTH = 0.05
const STARS = 150
const STAR_FIELD_PX = 1100
const MOON_HOURS = { rise: at(20, 20), set: at(30, 30) }
const LAMP_HEAD = { x: 22, y: 84 }

/** What is built, in cells: the spans of each level, from the deepest basement. */
export type Standing = readonly (readonly Span[])[]

/** What a place needs to know to draw one frame. */
export interface Moment {
  view: Viewpoint
  tick: number
  /** Milliseconds of movement at the speed of the game: they stay at 0 for reduced motion. */
  motion: number
  /** The same for what must not hurry when the game goes fast. */
  calmMotion: number
  season: Season | undefined
  standing: Standing
  /** Number of basements: the level of the ground floor. */
  groundLevel: number
}

/** Everything of a place, in the order of the planes. */
export interface PlaceScene {
  drawBackdrop(brush: Brush, moment: Moment): void
  drawStreet(brush: Brush, moment: Moment): void
}

export interface Horizon {
  /** Height of the horizon above the ground line in the normal view. */
  up: number
  /** Height of each of the bands of the sky. */
  band: number
}

/** Sky, stars, sun and moon. `drawFarStars` adds what a very dark sky shows, behind the sun and the moon. */
export function drawHeavens(brush: Brush, { view, tick }: Moment, { up, band: bandHeight }: Horizon, drawFarStars?: (horizon: number) => void): void {
  const horizon = view.landscapeY(up, SKY_DEPTH)
  const band = bandHeight * view.scale
  brush.fill('sky0', 0, 0, view.width, Math.max(0, horizon - band * (SKY_BANDS - 1)))
  for (let index = 1; index < SKY_BANDS; index++) brush.fill(`sky${index}`, 0, horizon - band * (SKY_BANDS - index), view.width, band)
  brush.fill(`sky${SKY_BANDS - 1}`, 0, horizon, view.width, Math.max(0, view.height - horizon))

  const columns = Math.ceil(view.width / (STAR_FIELD_PX * view.scale))
  for (let star = 0; star < STARS * columns; star++) {
    const x = (chance(star, 1) + (star % columns)) * STAR_FIELD_PX * view.scale
    const y = horizon - (170 + chance(star, 2) * 900) * view.scale
    const size = star % 11 === 0 ? 2 : 1
    brush.fill(star % 3 === 0 ? 'starTwinkle' : 'star', x, y, size * view.scale, size * view.scale)
  }

  drawFarStars?.(horizon)
  drawDisc(brush, 'sun', sunCourse(tick), horizon, view)
  drawDisc(brush, 'moon', moonCourse(tick), horizon, view)
}

/** `course` goes from 0, rising on the left, to 1, setting on the right. */
export function discPosition(course: number, horizon: number, view: Viewpoint): { x: number; y: number } {
  return { x: view.width * (0.06 + course * 0.88), y: horizon - Math.sin(course * Math.PI) * Math.max(view.height * 0.86, 480) }
}

export const moonCourse = (tick: number) => ((timeOfDay(tick) + TICKS_PER_DAY - MOON_HOURS.rise) % TICKS_PER_DAY) / (MOON_HOURS.set - MOON_HOURS.rise)
export const sunCourse = (tick: number) => (timeOfDay(tick) - SUN_HOURS.rise) / (SUN_HOURS.set - SUN_HOURS.rise)

function drawDisc(brush: Brush, name: 'sun' | 'moon', course: number, horizon: number, view: Viewpoint): void {
  if (course <= 0 || course >= 1) return
  const { x, y } = discPosition(course, horizon, view)
  for (const picture of [`${name}Glow/2`, `${name}Glow/1`, `${name}Glow/0`, name]) {
    const { width } = brush.sizeOf(picture)
    brush.picture(picture, x - (width / 2) * view.scale, y - (width / 2) * view.scale, view.scale)
  }
}

export interface CloudBank {
  depth: number
  /** Height above the ground line, in art pixels of the landscape. */
  lowest: number
  highest: number
  step: number
  /** Art pixels per second. */
  speed: number
  /** Pictures `cloud/<number>` it may use. */
  shapes: number[]
}

export function drawClouds(brush: Brush, { view, motion }: Moment, bank: CloudBank): void {
  const shift = (motion / 1000) * bank.speed
  const [first, last] = view.landscapeSlots(bank.step, bank.depth, shift, 300)
  for (let slot = first; slot <= last; slot++) {
    const shape = bank.shapes[Math.floor(chance(slot, bank.step) * bank.shapes.length)]
    const up = bank.lowest + chance(slot, bank.step + 1) * (bank.highest - bank.lowest)
    const x = slot * bank.step + shift + chance(slot, bank.step + 2) * bank.step * 0.6
    brush.picture(`cloud/${shape}`, view.landscapeX(x, bank.depth), view.landscapeY(up, bank.depth), view.scale)
  }
}

/** A landscape that repeats sideways. Below it, the colour of its fog goes on to the bottom of the screen. */
export function drawLandscape(brush: Brush, { view }: Moment, name: string, depth: number, haze: Haze, up = 0): void {
  const { width, height } = brush.sizeOf(name)
  const bottom = view.landscapeY(up, depth)
  const [first, last] = view.landscapeSlots(width, depth, 0, 0)
  for (let slot = first; slot < last; slot++) {
    brush.picture(name, view.landscapeX(slot * width, depth), bottom - height * view.scale, view.scale, { haze })
  }
  brush.fill(haze.ink, 0, bottom, view.width, Math.max(0, view.height - bottom))
}

/** A strip of the world that repeats sideways, its top at some height above the ground line. */
export function drawStrip(brush: Brush, view: Viewpoint, name: string, up: number, from = -Infinity, to = Infinity): void {
  const { width } = brush.sizeOf(name)
  const [first, last] = view.worldSlots(width, 0, 0)
  for (let slot = first; slot < last; slot++) {
    if (slot * width >= from && (slot + 1) * width <= to) brush.picture(name, view.worldX(slot * width), view.worldY(up), view.zoom)
  }
}

const EARTH_TOP_PX = 320
const EARTH_DEEP_PX = 192

/** The ground cut open, from the line down to the bottom of the screen. */
export function drawEarth(brush: Brush, view: Viewpoint): void {
  if (view.ground >= view.height) return
  brush.fill('earthDeep', 0, view.ground, view.width, view.height - view.ground)
  drawStrip(brush, view, 'earth/top', 0)
  for (let depth = EARTH_TOP_PX; view.worldY(-depth) < view.height; depth += EARTH_DEEP_PX) drawStrip(brush, view, 'earth/deep', -depth)
}

const PAVEMENT_UP = 6
/** Trees and lamps stand on the kerb. */
const KERB_UP = 3
const LANES = [
  { bottom: 3, direction: -1, speed: 58, step: 760, salt: 3 },
  { bottom: 1, direction: 1, speed: 70, step: 690, salt: 8 },
] as const

export interface Traffic {
  /** Pictures `vehicle/<number>`; one that is named twice comes more often. No bus nor van: they would hide the queue and the picket of the hall. */
  vehicles: number[]
  /** 1: as busy as a city. */
  density: number
  /** 1, when missing: as fast as in a city. */
  pace?: number
}

/** Pavement and road, both within the slab of the ground floor: below it, they would hide the top of the first basement. */
export function drawRoad(brush: Brush, view: Viewpoint): void {
  drawStrip(brush, view, 'pavement', PAVEMENT_UP)
  drawStrip(brush, view, 'road', PAVEMENT_UP - brush.sizeOf('pavement').height)
}

/** Two lanes, the far one first. Everybody on a lane drives at the same speed, so nobody overlaps. */
export function drawTraffic(brush: Brush, { view, motion }: Moment, { vehicles, density, pace = 1 }: Traffic): void {
  for (const { bottom, direction, speed, step, salt } of LANES) {
    const spacing = step / density
    const shift = (motion / 1000) * speed * pace * direction
    const [first, last] = view.worldSlots(spacing, shift, 220)
    for (let slot = first; slot <= last; slot++) {
      const pick = slot * 3 + salt + Math.floor(chance(slot, salt) * 2)
      const name = `vehicle/${vehicles[((pick % vehicles.length) + vehicles.length) % vehicles.length]}`
      const { width, height } = brush.sizeOf(name)
      const x = view.worldX(slot * spacing + shift + chance(slot, salt + 1) * (spacing - 230))
      const y = view.worldY(bottom + height)
      const isFlipped = direction < 0
      brush.fill('shadow', x + 3 * view.zoom, view.worldY(bottom + 1), (width - 6) * view.zoom, 2 * view.zoom)
      brush.picture(name, x, y, view.zoom, { isFlipped })
      const beam = brush.sizeOf('beam')
      const beamX = isFlipped ? x - (beam.width - 4) * view.zoom : x + (width - 4) * view.zoom
      brush.picture('beam', beamX, view.worldY(bottom + beam.height + 4), view.zoom, { isFlipped })
    }
  }
}

/** True when a ground floor covers this part of the ground. */
export const isBuilt = ({ standing, groundLevel }: Moment, left: number, right: number): boolean =>
  standing[groundLevel]?.some(({ start, end }) => right > start * CELL_PX && left < end * CELL_PX) ?? false

export interface Planting {
  /** Distance between two lamps. */
  step: number
  /** What grows between the lamps: pictures and their position after each lamp. */
  trees: { name: string; x: number }[]
}

/** Lamps all along the street; trees everywhere except in front of a building, where they would hide people. */
export function drawPlanting(brush: Brush, moment: Moment, { step, trees }: Planting): void {
  const { view } = moment
  const [first, last] = view.worldSlots(step, 0, 200)
  for (let slot = first; slot <= last; slot++) {
    const left = slot * step
    for (const tree of trees) {
      const { width, height } = brush.sizeOf(tree.name)
      const x = left + tree.x + Math.round(chance(slot, tree.x) * 24)
      if (!isBuilt(moment, x, x + width)) brush.picture(tree.name, view.worldX(x), view.worldY(KERB_UP + height), view.zoom, { isFlipped: chance(slot, tree.x + 1) < 0.5 })
    }
    drawLamp(brush, view, left + 40)
  }
}

export function drawLamp(brush: Brush, view: Viewpoint, x: number): void {
  const { height } = brush.sizeOf('lamp')
  const pool = brush.sizeOf('lampPool')
  brush.picture('lampPool', view.worldX(x + LAMP_HEAD.x - pool.width / 2), view.worldY(PAVEMENT_UP), view.zoom)
  brush.picture('lamp', view.worldX(x), view.worldY(KERB_UP + height), view.zoom)
  for (const ring of ['halo/0', 'halo/1', 'halo/2']) {
    const { width } = brush.sizeOf(ring)
    brush.picture(ring, view.worldX(x + LAMP_HEAD.x - width / 2), view.worldY(LAMP_HEAD.y + width / 2), view.zoom)
  }
}

/** Neighbours stand beside the ground, never behind it: their signs cannot seem to be on the roof of the tower. */
export interface Neighbour {
  gap: number
  width: number
  /** `down`: how far it is sunk in the ground. */
  draw(brush: Brush, view: Viewpoint, x: number, down: number): void
}

/** Seen from very far they would look like models at the foot of the landscape: they sink behind the ground line while the camera moves away. */
const SUNK_NEIGHBOURS = { from: 0.55, to: 0.35, px: 1200 }

/** `sunkPx`: more than usual for neighbours so tall that their roofs would still stick out of the ground halfway. */
export function drawNeighbours(brush: Brush, view: Viewpoint, left: readonly Neighbour[], right: readonly Neighbour[], sunkPx = SUNK_NEIGHBOURS.px): void {
  const sunk = Math.min(1, Math.max(0, (SUNK_NEIGHBOURS.from - view.zoom) / (SUNK_NEIGHBOURS.from - SUNK_NEIGHBOURS.to))) * sunkPx
  if (sunk === sunkPx) return
  for (const [neighbours, direction, start] of [[left, -1, 0], [right, 1, view.lotWidth]] as const) {
    let x = start
    for (let index = 0; ; index++) {
      const { gap, width, draw } = neighbours[index % neighbours.length]
      x += direction * gap
      const from = direction < 0 ? x - width : x
      const isGone = direction < 0 ? view.worldX(x) < -100 : view.worldX(from) > view.width + 100
      if (isGone) break
      if (view.worldX(from + width) > 0 && view.worldX(from) < view.width) draw(brush, view, from, sunk)
      x += direction * width
    }
  }
}

