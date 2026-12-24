import { SHAFTS, STAIRS, type ShaftKind } from '../../data/catalog.ts'
import { Pixels } from './pixels.ts'
import { CELL_PX, LEVEL_PX } from './rooms.ts'

/** One cell of floor without any room. */
export function drawSlab(isUnderground: boolean): Pixels {
  const p = new Pixels(CELL_PX, LEVEL_PX)
  p.rect(0, 0, 16, 32, isUnderground ? 'slate' : 'concrete').rect(0, 0, 16, 2, 'steel').rect(0, 0, 16, 1, 'slate')
  p.rect(0, 24, 16, 6, isUnderground ? 'night' : 'silver').rect(0, 30, 16, 1, 'pearl').rect(0, 31, 16, 1, 'slate')
  p.dither(0, 22, 16, 2, isUnderground ? 'night' : 'silver')
  p.rect(7, 2, 2, 28, 'steel').rect(5, 3, 1, 1, 'lemon')
  return p
}

/** Outer wall, drawn on the left side of a floor. */
export function drawEdge(): Pixels {
  const p = new Pixels(6, LEVEL_PX)
  p.rect(0, 0, 6, 32, 'wine').rect(1, 0, 4, 32, 'red').rect(4, 0, 1, 32, 'wine')
  for (let y = 3; y < 32; y += 6) p.rect(1, y, 3, 1, 'coral')
  p.rect(0, 29, 6, 3, 'cream').rect(0, 31, 6, 1, 'tan')
  return p
}

export function drawRoof(cells: number): Pixels {
  const p = new Pixels(cells * CELL_PX + 12, 34)
  p.rect(0, 28, p.width, 6, 'cream').rect(0, 28, p.width, 1, 'white').rect(0, 32, p.width, 2, 'tan')
  for (let x = 4; x < p.width - 4; x += 8) p.rect(x, 24, 1, 4, 'steel')
  p.rect(2, 23, p.width - 4, 1, 'steel')
  if (cells < 8) return p
  p.rect(20, 8, 18, 14, 'wood').rect(20, 8, 18, 2, 'tan').rect(20, 14, 18, 1, 'brown').rect(22, 5, 14, 3, 'brown')
  p.rect(22, 22, 2, 6, 'slate').rect(34, 22, 2, 6, 'slate')
  const antenna = p.width - 40
  p.rect(antenna, 0, 1, 28, 'slate').rect(antenna - 5, 6, 11, 1, 'slate').rect(antenna - 3, 10, 7, 1, 'slate').rect(antenna - 1, 0, 3, 2, 'coral')
  p.rect(antenna - 26, 18, 14, 10, 'silver').outline(antenna - 26, 18, 14, 10, 'steel').rect(antenna - 23, 21, 8, 1, 'slate').rect(antenna - 23, 24, 8, 1, 'slate')
  return p
}

export function drawShaftLevel(kind: ShaftKind, isServed: boolean): Pixels {
  const width = SHAFTS[kind].width * CELL_PX
  const p = new Pixels(width, LEVEL_PX)
  p.rect(0, 0, width, 32, 'night').rect(0, 0, 2, 32, 'steel').rect(width - 2, 0, 2, 32, 'steel')
  p.rect(width / 2 - 4, 0, 1, 32, 'slate').rect(width / 2 + 3, 0, 1, 32, 'slate')
  for (let y = 4; y < 32; y += 8) p.rect(2, y, 2, 1, 'slate').rect(width - 4, y, 2, 1, 'slate')
  if (isServed) p.rect(0, 30, width, 2, 'silver').rect(0, 12, 2, 3, 'amber')
  else p.rect(0, 30, width, 1, 'slate')
  return p
}

export function drawCar(kind: ShaftKind, isBroken: boolean): Pixels {
  const width = SHAFTS[kind].width * CELL_PX
  const p = new Pixels(width, LEVEL_PX)
  const frame = kind === 'express' ? 'amber' : 'pearl'
  p.rect(2, 4, width - 4, 27, frame).rect(4, 7, width - 8, 21, isBroken ? 'slate' : 'lemon')
  p.dither(4, 7, width - 8, 5, isBroken ? 'night' : 'white').rect(4, 28, width - 8, 1, 'wood')
  p.rect(2, 4, width - 4, 1, 'white').rect(2, 30, width - 4, 1, 'steel').rect(width / 2 - 3, 0, 6, 4, 'steel')
  if (isBroken) p.rect(width / 2 - 4, 13, 9, 9, 'red').rect(width / 2, 15, 1, 3, 'white').dot(width / 2, 19, 'white')
  return p
}

export function drawStairs(): Pixels {
  const p = new Pixels(STAIRS.width * CELL_PX, LEVEL_PX * 2)
  p.rect(0, 0, 32, 64, 'tan').rect(0, 0, 32, 1, 'slate').rect(0, 32, 32, 2, 'steel').rect(0, 62, 32, 1, 'pearl').rect(0, 63, 32, 1, 'slate')
  p.rect(0, 30, 32, 1, 'pearl')
  for (let step = 0; step < 8; step++) {
    const y = 58 - step * 4
    p.rect(step * 4, y, 4, 63 - y, 'brown').rect(step * 4, y, 4, 1, 'cream').rect(step * 4, y + 1, 1, 3, 'umber')
    p.rect(step * 4 + 1, y - 9, 1, 9, 'steel')
  }
  for (let x = 0; x < 32; x++) p.dot(x, 50 - x + 1, 'red').dot(x, 50 - x, 'coral')
  p.rect(0, 1, 32, 1, 'steel')
  return p
}
