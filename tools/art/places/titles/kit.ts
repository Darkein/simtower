import type { Brush } from '../../../../src/render/places/brush.ts'
import type { Moment } from '../../../../src/render/places/scenery.ts'
import { rgba, seeThrough, tones, type Color, type Tones } from '../../colors.ts'
import { atNight, type Pixels } from '../../engine.ts'
import { paintChild } from '../../people/childPainter.ts'
import { GESTURES } from '../../people/gestures.ts'
import { paintAdult } from '../../people/painter.ts'
import { ADULTS, CHILDREN } from '../../people/people.ts'
import type { NewPicture, Pictures } from '../inkPixels.ts'
import type { PictureBrush } from '../pictureBrush.ts'

/** What the five pictures share: their size, the height of a floor, and the hand that paints walls, windows and passers-by. */
export const [WIDTH, HEIGHT] = [284, 400]
/** Foot of the buildings. */
export const GROUND = 372
export const FLOOR = 8

export interface TitlePicture {
  tick: number
  /** Hour of what stands in front, when lamps light it more than the sky does. */
  frontTick?: number
  /** Painted for this picture only, with the inks of the place. */
  extras?(picture: NewPicture): Pictures
  drawBehind(brush: Brush, moment: Moment): void
  drawBuildings(brush: PictureBrush): void
  drawFront(brush: PictureBrush): void
}

/** Puts a picture of the sheet on its foot. */
export const at1 = (brush: Brush, name: string, x: number, bottom: number, isFlipped = false) =>
  brush.picture(name, x, bottom - brush.sizeOf(name).height, 1, { isFlipped })

/** A colour under this light. */
export const multiply = (color: Color, light: Color): Color =>
  `#${[1, 3, 5].map((start) => Math.round((Number.parseInt(color.slice(start, start + 2), 16) * Number.parseInt(light.slice(start, start + 2), 16)) / 255).toString(16).padStart(2, '0')).join('')}`

/** The five tones of a material under the light of the picture. */
export const under = (light: Color) => (color: Color): Tones => tones(multiply(color, light))

/* ------------------------------ Walls ------------------------------ */

export type Side = 'left' | 'right'

export interface Building {
  x: number
  width: number
  floors: number
  paint: Tones
  /** Side of the sun or of the moon: it gets the rim, the other one gets the shade. */
  lit?: Side
  foot?: number
  /** Width of the side in the shade. */
  shade?: number
  /** Pixels cut from each row of the two upper corners, from the top. */
  corners?: readonly number[]
}

export const topOf = ({ floors, foot = GROUND }: Building) => foot - floors * FLOOR

/** One volume: its lit edge, its face, its side in the shade. */
export function block(pixels: Pixels, x: number, top: number, width: number, height: number, paint: Tones, { lit = 'left', shade = 5, corners = [] }: Pick<Building, 'lit' | 'shade' | 'corners'> = {}): void {
  for (let row = 0; row < height; row++) {
    const cut = corners[row] ?? 0
    const [left, right] = [x + cut, x + width - cut]
    pixels.rect(left, top + row, right - left, 1, paint.base)
    if (lit === 'left') pixels.rect(left, top + row, 2, 1, paint.rim).rect(right - shade, top + row, shade, 1, paint.dark)
    else pixels.rect(right - 2, top + row, 2, 1, paint.rim).rect(left, top + row, shade, 1, paint.dark)
  }
}

/** A whole wall, with a line of shade under each floor. */
export function wall(pixels: Pixels, building: Building, hasFloorLines = true): void {
  const { x, width, floors, paint, lit = 'left', shade = 5, foot = GROUND } = building
  const top = topOf(building)
  block(pixels, x, top, width, floors * FLOOR, paint, building)
  if (!hasFloorLines) return
  for (let floor = 0; floor < floors; floor++) pixels.rect(lit === 'left' ? x : x + shade, foot - floor * FLOOR - 1, width - shade, 1, paint.dark)
}

/** Glass of the evening: bright, warm, or nobody at home. */
export interface Panes {
  bright: Color
  warm: Color
  dark: Color
}

export const glassOf = (next: () => number, { bright, warm, dark }: Panes, litShare: number): Color =>
  next() < litShare ? (next() < 0.5 ? bright : warm) : dark

/** Visits the windows of the floors `from` to `to` (excluded), from the ground up. `y` is the top of the floor. */
export function eachWindow({ x, width, floors, lit = 'left', shade = 5, foot = GROUND }: Building, visit: (x: number, y: number, floor: number, column: number) => void, { from = 0, to = floors, step = 7, size = 5, margin = 5 }: { from?: number; to?: number; step?: number; size?: number; margin?: number } = {}): void {
  const start = x + (lit === 'left' ? 0 : shade) + margin
  const end = x + width - (lit === 'left' ? shade : 0)
  for (let floor = from; floor < to; floor++) {
    for (let left = start, column = 0; left + size < end; left += step, column++) visit(left, foot - (floor + 1) * FLOOR, floor, column)
  }
}

/** Glass of three pixels between two shutters. */
export const shutteredWindow = (pixels: Pixels, x: number, y: number, glass: Color, near: Color, far: Color) =>
  pixels.rect(x, y + 2, 1, 4, near).rect(x + 1, y + 2, 3, 4, glass).rect(x + 4, y + 2, 1, 4, far)

/** Glass that ends in an arch. */
export const archedWindow = (pixels: Pixels, x: number, y: number, glass: Color, width = 5, height = 6) =>
  pixels.rect(x, y + 1, width, height - 1, glass).rect(x + 1, y, width - 2, 1, glass)

/* ------------------------------ What hangs on them and stands on top ------------------------------ */

/** Roof of round tiles, wider than its wall. */
export function tileRoof(pixels: Pixels, x: number, top: number, width: number, tile: { light: Color; base: Color; dark: Color }): void {
  pixels.polygon([[x - 3, top], [x + 4, top - 8], [x + width - 4, top - 8], [x + width + 3, top]], tile.base).rect(x + 4, top - 8, width - 8, 1, tile.light).rect(x - 3, top - 1, width + 6, 1, tile.dark)
  for (let line = x; line < x + width; line += 4) pixels.line(line, top - 2, line + 1, top - 7, tile.light)
}

/** Striped cloth over a shop or a window, its edge in waves. */
export function awning(pixels: Pixels, x: number, y: number, width: number, colors: readonly [Tones, Tones], height = 4): void {
  for (let column = 0; column < width; column++) {
    const cloth = colors[Math.floor(column / 3) % 2]
    pixels.rect(x + column, y, 1, 1, cloth.light).rect(x + column, y + 1, 1, height - 2, cloth.base)
    if (column % 3 !== 2) pixels.dot(x + column, y + height - 1, cloth.dark)
  }
}

/** Balusters between two rails. */
export function balustrade(pixels: Pixels, x: number, top: number, width: number, paint: Tones, step = 3): void {
  pixels.rect(x, top, width, 1, paint.light).rect(x, top + 4, width, 1, paint.light)
  for (let post = x; post < x + width; post += step) pixels.rect(post, top + 1, 1, 3, paint.base)
}

/** Lamps along a wire that hangs between two points. */
export function bulbs(pixels: Pixels, [x1, y1]: readonly [number, number], [x2, y2]: readonly [number, number], wire: Color, colors: readonly Color[] = ['#ffe4a0'], sag = 4): void {
  for (let x = x1; x <= x2; x++) {
    const share = (x - x1) / (x2 - x1)
    const y = Math.round(y1 + (y2 - y1) * share + sag * 4 * share * (1 - share))
    pixels.dot(x, y, wire)
    if ((x - x1) % 4 === 2) pixels.dot(x, y + 1, colors[Math.floor((x - x1) / 4) % colors.length])
  }
}

/** Light around a lamp, in two rings. */
export function shine(pixels: Pixels, x: number, y: number, radius: number, color: Color, strength = 0.16): void {
  for (const share of [1, 0.55]) pixels.ellipse(x, y, radius * share, radius * share, seeThrough(color, strength))
}

/** Smoke that rises in puffs, thinner and thinner. */
export function smoke(pixels: Pixels, x: number, y: number, color: Color, puffs = 5): void {
  for (let puff = 0; puff < puffs; puff++) {
    const rise = puff / puffs
    pixels.ellipse(x + Math.sin(puff * 1.3) * 2 + puff * 2.4, y - 3 - puff * 5, 2.5 + puff * 0.9, 2.5 + puff * 0.5, seeThrough(color, 0.6 * (1 - rise)))
  }
}

/** An open umbrella; its handle ends in a hand 20 pixels lower. */
export function umbrella(pixels: Pixels, x: number, top: number, cloth: Tones, handle: Color): void {
  pixels.rect(x, top, 1, 22, handle).rect(x, top - 2, 1, 3, handle)
  for (let row = 0; row < 9; row++) {
    const half = Math.round(17 * Math.sqrt(1 - (1 - (row + 1) / 9.4) ** 2))
    pixels.rect(x - half, top + row, half * 2 + 1, 1, cloth.base).rect(x - half, top + row, Math.round(half * 0.7), 1, cloth.light).rect(x + Math.round(half * 0.45), top + row, half - Math.round(half * 0.45) + 1, 1, cloth.dark)
  }
  for (let rib = -16; rib <= 16; rib += 8) pixels.rect(x + rib - 2, top + 9, 5, 1, rib < 0 ? cloth.light : cloth.dark)
}

/* ------------------------------ People ------------------------------ */

/** The people of the game, under the light of the picture. They face left unless flipped. */
export interface Passer {
  id: string
  x: number
  foot: number
  /** Name in gestures.ts, and which of its pictures. */
  gesture?: string
  step?: number
  isFlipped?: boolean
}

const FEET = { x: 32, y: 58 }

function shareOf(light: Color): [number, number, number] {
  const [r, g, b] = rgba(light)
  return [r / 255, g / 255, b / 255]
}

function place(pixels: Pixels, figure: Pixels, { x, foot, isFlipped }: Pick<Passer, 'x' | 'foot' | 'isFlipped'>, light: Color, ground: Color): void {
  const lit = atNight(figure, shareOf(light))
  if (isFlipped) lit.mirror()
  pixels.ellipse(x, foot, 9, 1.6, ground).draw(lit, x - FEET.x, foot - FEET.y)
}

export const adult = (pixels: Pixels, passer: Passer, light: Color, shadow: Color) =>
  place(pixels, paintAdult(ADULTS[passer.id], passer.gesture ?? 'walk', GESTURES[passer.gesture ?? 'walk'][passer.step ?? 0]), passer, light, shadow)

export const child = (pixels: Pixels, passer: Passer, light: Color, shadow: Color) =>
  place(pixels, paintChild(CHILDREN[passer.id], { body: passer.gesture === 'play' ? 'play' : passer.gesture === 'stand' ? 'stand' : 'walk', legs: passer.gesture === 'stand' ? 'stand' : 'walk1', ms: 1 }), passer, light, shadow)
