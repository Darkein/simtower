import { CELL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { IVORY, RED, STEEL, WALNUT, YELLOW } from '../colors.ts'
import { Pixels, writeDots } from '../engine.ts'
import { NUMBER_BOARD } from '../rooms/plans/hall.ts'

const HALL_PX = 10 * CELL_PX

/** The number of a hall on its board. The picture has the size of the hall, so that the frame offset places it. */
export function paintHallNumber(floor: number): Pixels {
  const pixels = new Pixels(HALL_PX, ROOM_PX)
  const text = String(floor)
  const textWidth = (text.length * 6 - 1) * 2
  writeDots(pixels, text, NUMBER_BOARD.x + Math.round((NUMBER_BOARD.width - textWidth) / 2), NUMBER_BOARD.y + 3, '#ffc24a', 2)
  return pixels
}

const STAIN = '#3a2a1a'

/** One cell of dirt over a room. The three pictures follow one another without repeating. */
export function paintDirt(variant: number): Pixels {
  const p = new Pixels(CELL_PX, ROOM_PX)
  if (variant === 0) {
    // Muddy footprints and crumpled papers.
    for (const [x, y] of [[1, 54], [7, 56], [13, 54], [19, 56], [25, 54]]) p.rect(x, y, 4, 1, `${STAIN}c8`).rect(x + 1, y - 1, 2, 1, `${STAIN}90`)
    p.rect(20, 50, 4, 3, IVORY.light).rect(21, 49, 2, 1, IVORY.rim).rect(23, 51, 1, 2, IVORY.dark).rect(5, 50, 3, 2, IVORY.light).dot(7, 51, IVORY.dark)
    p.ellipse(16, 24, 6, 3, `${STAIN}40`).rect(12, 26, 1, 6, `${STAIN}50`).rect(19, 25, 1, 9, `${STAIN}50`)
  } else if (variant === 1) {
    // A spilled cup and its puddle.
    p.ellipse(16, 55, 11, 2, `${STAIN}b0`).ellipse(12, 55, 5, 1, '#6b4a2cd0').rect(19, 52, 5, 3, IVORY.light).rect(23, 52, 1, 3, IVORY.dark).rect(18, 53, 1, 1, RED.base)
    p.rect(3, 51, 5, 1, YELLOW.dark).rect(4, 50, 3, 1, YELLOW.base)
    p.ellipse(24, 12, 5, 2.4, `${STAIN}38`)
  } else {
    // A full bag, and a cobweb under the ceiling.
    p.ellipse(22, 51, 7, 6, '#2b2825').ellipse(20, 49, 3, 3, '#4a453f').rect(20, 43, 4, 3, '#2b2825').rect(19, 42, 2, 2, '#3b3732').rect(23, 42, 2, 2, '#3b3732').rect(20, 45, 4, 1, RED.base)
    p.rect(10, 55, 4, 2, '#8f7a4a').rect(8, 56, 3, 1, `${STAIN}c0`)
    for (const [x, y] of [[12, 3], [7, 9], [3, 14]]) p.line(0, 3, x, y, '#efe9d870')
    p.line(8, 3, 2, 10, '#efe9d860').line(12, 4, 3, 14, '#efe9d850')
  }
  return p
}

/** One cell of a lowered grille: the closed room stays visible behind it. */
export function paintGrille(): Pixels {
  const p = new Pixels(CELL_PX, ROOM_PX)
  p.rect(0, 0, CELL_PX, ROOM_PX, '#14100c59').rect(0, 0, CELL_PX, 4, STEEL.base).rect(0, 0, CELL_PX, 1, STEEL.rim).rect(0, 3, CELL_PX, 1, STEEL.deep)
  for (let y = 7, row = 0; y < 52; y += 4, row++) {
    p.rect(0, y, CELL_PX, 1, '#8d877cb0')
    for (let x = row % 2 ? 0 : 4; x < CELL_PX; x += 8) p.rect(x, y, 1, 4, '#8d877cb0')
  }
  return p.rect(0, 52, CELL_PX, 3, STEEL.base).rect(0, 52, CELL_PX, 1, '#a39c90').rect(0, 55, CELL_PX, 1, STEEL.deep)
}

const LETTERS: Record<string, readonly string[]> = {
  F: ['###', '#..', '##.', '#..', '#..'],
  E: ['###', '#..', '##.', '#..', '###'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
}

/** A small board on its string, once per closed room. */
export function paintClosedSign(): Pixels {
  const p = new Pixels(43, 24)
  p.line(21, 0, 6, 9, STEEL.rim).line(21, 0, 36, 9, STEEL.rim)
  p.rect(0, 9, 43, 15, WALNUT.base).rect(1, 10, 41, 13, RED.base).outline(1, 10, 41, 13, IVORY.light)
  let x = 7
  for (const letter of 'FERME') {
    p.map(x, 15, LETTERS[letter], { '#': IVORY.rim })
    x += LETTERS[letter][0].length + 2
  }
  return p.rect(x - 4, 13, 2, 1, IVORY.rim)
}
