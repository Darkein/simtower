import { BRASS, COGNAC, GREEN, MARBLE, OCHRE, STEEL, WALNUT, tones } from '../../colors.ts'
import { Surface } from '../../engine.ts'
import { standInFront, type Designs } from '../design.ts'
import { armchair, asFurniture, bookcase, plant, rug, sofa, table, wineGlass } from '../furniture.ts'
import { bulb, chandelier, cone, floorLamp, glow, shine, wallLamp } from '../lamps.ts'
import type { Scene } from '../scene.ts'
import { carpet, mouldedPanels } from '../surfaces.ts'
import { curtain, tallWindow } from '../windows.ts'

/* Rooms of three floors: 320 × 186. The first gallery floor is at y = 66, the ground at y = 182. */

export const GALLERY_Y = 66

/** Staggered blocks of pale stone. */
export function ashlar({ pixels, width, height }: Scene, stone: string, joint: string): void {
  pixels.rect(0, 0, width, height, stone)
  for (let y = 6, row = 0; y < height - 12; y += 14, row++) {
    pixels.rect(0, y, width, 1, joint)
    for (let x = row % 2 ? 24 : 0; x < width; x += 48) pixels.rect(x, y, 1, 14, joint)
  }
}

export function column(s: Scene, x: number, top: number, bottom: number): void {
  const { pixels } = s
  const height = bottom - top
  pixels.rect(x - 5, top, 12, height, '#e4d5b0').rect(x - 5, top, 3, height, '#f3e7c8').rect(x + 4, top, 3, height, '#b39f74')
  pixels.rect(x - 7, top, 16, 5, BRASS.light).rect(x - 7, bottom - 6, 16, 6, '#b39f74')
}

/** A balcony with lamps under it; its railing is painted later, in front of the people. */
export function balcony(s: Scene, left: number, right: number, y: number, hasLamps = true): void {
  const { pixels } = s
  const width = right - left
  pixels.shade(left, y + 8, width, 6, 0.6)
  pixels.rect(left, y, width, 8, '#d9c9a2').rect(left, y, width, 1, '#f6ecd0').rect(left, y + 7, width, 1, '#8a7850')
  if (!hasLamps) return
  for (let x = left + 12; x < right; x += 24) {
    cone(s, x, y + 6, 60, { strength: 0.7, opening: 0.7 })
    shine(s, () => pixels.rect(x - 3, y + 8, 7, 1, bulb(s)))
  }
}

export function railing(s: Scene, left: number, right: number, y: number, bars = STEEL.dark): void {
  s.pixels.rect(left, y - 16, right - left, 2, BRASS.light).rect(left, y - 16, right - left, 1, BRASS.rim)
  for (let x = left + 2; x < right; x += 5) s.pixels.rect(x, y - 14, 1, 14, bars)
}

/** Stairs with a red carpet, going down from (x, top) to the right. Returns the height of a step. */
export function grandStairs(s: Scene, x: number, top: number, bottom: number, steps: number, stepWidth: number): (step: number) => number {
  const { pixels } = s
  const heightOf = (step: number) => Math.round(top + (step * (bottom - top)) / steps)
  pixels.polygon([[x, top + 4], [x + 10, top + 4], [x + 4 + steps * stepWidth, bottom + 1], [x - 14 + steps * stepWidth, bottom + 1], [x, top + 12]], '#a8946a')
  pixels.line(x, top + 13, x - 14 + steps * stepWidth, bottom + 1, '#6d5c3a')
  for (let step = 0; step < steps; step++) {
    const left = x + step * stepWidth
    const y = heightOf(step)
    pixels.rect(left, y + 3, stepWidth + 5, 7, '#8a7850').rect(left, y, stepWidth + 2, 4, '#e4d5b0').rect(left, y, stepWidth + 2, 2, '#b8323a').rect(left, y, stepWidth + 2, 1, '#dc5a54')
  }
  return heightOf
}

export function stairRailing(s: Scene, x: number, top: number, bottom: number, steps: number, stepWidth: number): void {
  const { pixels } = s
  for (let step = 0; step < steps; step++) pixels.rect(x + 2 + step * stepWidth, Math.round(top + (step * (bottom - top)) / steps) - 15, 1, 15, STEEL.dark)
  const right = x + 2 + steps * stepWidth
  pixels.line(x, top - 16, right, bottom - 21, BRASS.rim).line(x, top - 15, right, bottom - 20, BRASS.base)
}

/** Palace: a great drawing room on three levels, with a gallery, a flight of honour and a chandelier. */
function palace(s: Scene): void {
  const { pixels, width, height } = s
  const ground = height - 4
  ashlar(s, '#cdb98f', '#b8a47a')
  pixels.rect(0, 0, width, 4, WALNUT.base).rect(0, 4, width, 2, BRASS.light)
  mouldedPanels(s, 0, height - 46, width, 34, '#744628', 22)
  carpet(s, '#7a2a34', '#8f3a42')
  for (const x of [22, 126, 230]) {
    tallWindow(s, x, 68, { y: 14, height: height - 32, bars: [26, 90] })
    curtain(s, x - 9, 9, 12, height - 22, '#a8323c')
    curtain(s, x + 65, 9, 12, height - 22, '#a8323c')
    pixels.rect(x - 9, 62, 12, 2, BRASS.light).rect(x + 65, 62, 12, 2, BRASS.light).rect(x - 11, 8, 90, 2, BRASS.light)
  }
  for (const x of [107, 212]) {
    column(s, x, 6, height - 10)
    wallLamp(s, x, 34)
  }
  balcony(s, 0, 96, GALLERY_Y)
  balcony(s, 224, 320, GALLERY_Y)
  chandelier(s, 160, 4, [[26, 31], [36, 23], [45, 13]], 130)
  grandStairs(s, 94, GALLERY_Y, height - 5, 15, 8)
  bookcase(s, 4, height - 8, 64, 76, WALNUT)
  glow(s, 36, height - 88, 50, 64, { strength: 0.8, radiusUp: 14 })
  pixels.rect(8, height - 88, 56, 1, BRASS.light)
  rug(s, 214, 96, tones('#2c6049'), height - 7)
  plant(s, 100, ground, 44, 'palm', BRASS)
  floorLamp(s, 293, height - 5)
  sofa(s, 242, ground, 46, OCHRE)
  armchair(s, 307, height - 3, -1, GREEN)
  armchair(s, 82, height - 3, -1, COGNAC)
  glow(s, 150, height - 40, 90, 44, { strength: 0.6 })

  standInFront(s)
  railing(s, 0, 96, GALLERY_Y)
  railing(s, 224, 320, GALLERY_Y)
  asFurniture(s, () => stairRailing(s, 94, GALLERY_Y, height, 15, 8))
  table(s, 287, height - 2, 12, { height: 9, top: MARBLE, legs: BRASS })
  wineGlass(s, 292, height - 11)
  s.pixels.surface = Surface.Wall
}

export const PALACE: Designs = {
  palace: { lampColor: [1, 0.88, 0.64], levels: 'above', plans: [palace] },
}
