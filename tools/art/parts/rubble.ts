import type { FindKind } from '../../../src/data/places.ts'
import { FIND_CELLS, FIND_GLOW_PX } from '../../../src/render/atlas/parts.ts'
import { CELL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { mix, type Color } from '../colors.ts'
import { Pixels, atNight, random } from '../engine.ts'

// Simple pictures, to play with while the rules are being tuned.

/** The rows left free in front of a pile: people walk there. */
const PILE_BOTTOM = 52
const PILE = { base: '#5a4636', shadow: '#3b2c21', top: '#82674e', pieces: ['#a2603f', '#8c4f36', '#8f867a', '#b7a085', '#6e6459'] as Color[], beam: '#4b3222', beamTop: '#7a573a' }
const RUBBLE_NIGHT = [0.4, 0.38, 0.42] as const
/** Behind a pile the floor is in the dark. */
const GLOOM = { day: '#1c140d66', night: '#05030280' }

/** One cell of a heap of rubble. `middle`: which one of the full pieces; without it, the left end, which its mirror closes on the right. */
export function paintRubble(middle: number | undefined, isNight: boolean): Pixels {
  const next = random(middle === undefined ? 71 : 83 + middle * 13)
  const pile = new Pixels(CELL_PX, ROOM_PX)
  const heightAt = (x: number) => (middle === undefined ? 3 + Math.round((x / CELL_PX) ** 0.7 * 15) : 18 + Math.round(Math.sin(((x / CELL_PX) * 2 + middle) * Math.PI) * 2 * Math.sin((x / CELL_PX) * Math.PI)))
  if (middle === 1) pile.line(5, PILE_BOTTOM - 8, 27, PILE_BOTTOM - 29, PILE.beam, 3).line(5, PILE_BOTTOM - 9, 27, PILE_BOTTOM - 30, PILE.beamTop)
  for (let x = 0; x < CELL_PX; x++) {
    const height = heightAt(x)
    pile.rect(x, PILE_BOTTOM - height, 1, height, PILE.base).rect(x, PILE_BOTTOM - height, 1, 2, PILE.top).rect(x, PILE_BOTTOM - 3, 1, 3, PILE.shadow)
  }
  for (let piece = 0; piece < 16; piece++) {
    const x = Math.floor(next() * (CELL_PX - 5))
    const y = PILE_BOTTOM - 3 - Math.floor(next() * Math.max(1, heightAt(x) - 4))
    const color = PILE.pieces[Math.floor(next() * PILE.pieces.length)]
    const width = 3 + Math.floor(next() * 3)
    pile.rect(x, y, width, 3, color).rect(x, y, width, 1, mix(color, '#ffe8c6', 0.3)).rect(x, y + 2, width, 1, mix(color, '#000000', 0.35))
  }
  if (middle === 2) pile.line(2, PILE_BOTTOM - 20, 20, PILE_BOTTOM - 14, PILE.beam, 3).line(2, PILE_BOTTOM - 21, 20, PILE_BOTTOM - 15, PILE.beamTop)
  return new Pixels(CELL_PX, ROOM_PX).rect(0, 0, CELL_PX, ROOM_PX, isNight ? GLOOM.night : GLOOM.day).draw(isNight ? atNight(pile, RUBBLE_NIGHT) : pile, 0, 0)
}

const FIND_PX = FIND_CELLS * CELL_PX

/** What was under the rubble, on its wall. It has its own light: the night changes nothing. */
export function paintFind(kind: FindKind): Pixels {
  const p = new Pixels(FIND_PX, ROOM_PX)
  if (kind === 'fresco') {
    p.rect(8, 6, 112, 40, '#8a6238').rect(10, 8, 108, 36, '#e9cf9c').rect(10, 8, 108, 14, '#7fb0bd').rect(10, 30, 108, 14, '#8fa05c')
    p.ellipse(34, 30, 20, 9, '#6f8f4e').ellipse(92, 31, 24, 10, '#7d9a55').ellipse(98, 14, 5, 5, '#f7d777')
    for (const [x, robe] of [[46, '#b8442f'], [62, '#2f5f8f'], [78, '#d79a34']] as const) {
      p.ellipse(x + 3, 17, 5, 5, '#f7d777').ellipse(x + 3, 18, 3, 3, '#e6b48a').polygon([[x, 22], [x + 7, 22], [x + 10, 43], [x - 3, 43]], robe)
    }
    for (const [x, y, width] of [[12, 34, 9], [104, 9, 11], [30, 9, 6]]) p.rect(x, y, width, 4, '#d8c4a0').rect(x + 2, y + 4, width - 4, 2, '#d8c4a0')
  } else if (kind === 'fireplace') {
    p.rect(38, 4, 52, 16, '#d8c8aa').rect(32, 18, 64, 6, '#efe2c8').rect(32, 23, 64, 1, '#a5916f').rect(36, 24, 12, 28, '#d8c8aa').rect(80, 24, 12, 28, '#d8c8aa').rect(48, 24, 32, 28, '#2a1b14')
    p.rect(58, 8, 12, 9, '#a8472f').rect(60, 10, 8, 5, '#f3d28a').rect(36, 24, 2, 28, '#f3e7cd').rect(80, 24, 2, 28, '#f3e7cd')
    p.rect(52, 47, 24, 3, '#5e3a22').ellipse(64, 42, 9, 7, '#d8602a').ellipse(64, 44, 6, 6, '#f6a63c').ellipse(64, 46, 3, 4, '#ffe39a')
  } else {
    p.rect(4, 4, 120, 48, '#c9b38c')
    for (const x of [8, 46, 84]) {
      p.ellipse(x + 18, 26, 17, 17, '#6a5138').rect(x + 1, 26, 34, 26, '#6a5138').ellipse(x + 18, 28, 13, 14, '#3c2b1e').rect(x + 5, 28, 26, 24, '#3c2b1e')
      p.rect(x + 16, 8, 5, 6, '#efe2c8').rect(x + 17, 34, 3, 12, '#8a6238').ellipse(x + 18, 32, 3, 4, '#ffd888')
    }
    p.rect(4, 4, 120, 2, '#efe2c8').rect(4, 50, 120, 2, '#8f7a58')
  }
  return p
}

/** Around a find, in clear steps like every light of the tower. */
export function paintFindGlow(): Pixels {
  const { width, height } = FIND_GLOW_PX
  const p = new Pixels(width, height)
  for (const share of [1, 0.82, 0.64, 0.46]) p.ellipse(width / 2, height / 2, (width / 2) * share, (height / 2) * share, '#ffc86a1c')
  return p
}

/** One floor of an old stairwell, two cells wide: a pale wall where the steps have left their mark. */
export function paintStairwell(isNight: boolean): Pixels {
  const [wall, mark, edge, floor] = isNight ? ['#62553f', '#4a3f2f', '#7d6d52', '#40372a'] : ['#e0d3b6', '#bda984', '#f4ead2', '#b5a688']
  const width = 2 * CELL_PX
  const steps = 8
  const p = new Pixels(width, ROOM_PX).rect(0, 0, width, ROOM_PX, wall).rect(0, 0, width, 3, mark)
  for (let step = 0; step < steps; step++) {
    const [x, y] = [step * 8, 48 - step * 6]
    p.rect(x, y, 8, 5, mark).rect(x, y, 8, 1, edge).rect(x, y, 1, 6, edge)
  }
  return p.rect(0, 52, width, ROOM_PX - 52, floor).rect(0, 52, width, 1, mark).rect(0, 0, 1, ROOM_PX, mark).rect(width - 1, 0, 1, ROOM_PX, mark)
}
