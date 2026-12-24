import type { InkPixels } from './inkPixels.ts'

type Stroke = readonly (readonly [number, number])[]
/** Tubes of each letter: its width, then the bends of every piece of glass. */
const TUBES: Record<string, readonly [width: number, ...strokes: Stroke[]]> = {
  ' ': [5],
  A: [9, [[0, 11], [4, 0], [8, 11]], [[2, 7], [6, 7]]],
  B: [8, [[0, 0], [0, 11], [5, 11], [7, 9], [7, 7], [5, 5], [0, 5]], [[0, 0], [5, 0], [6, 2], [6, 4], [5, 5]]],
  C: [8, [[7, 1], [5, 0], [2, 0], [0, 3], [0, 8], [2, 11], [5, 11], [7, 10]]],
  D: [8, [[0, 0], [4, 0], [7, 3], [7, 8], [4, 11], [0, 11], [0, 0]]],
  E: [7, [[6, 0], [0, 0], [0, 11], [6, 11]], [[0, 5], [5, 5]]],
  É: [7, [[6, 0], [0, 0], [0, 11], [6, 11]], [[0, 5], [5, 5]], [[3, -2], [5, -4]]],
  G: [8, [[7, 1], [5, 0], [2, 0], [0, 3], [0, 8], [2, 11], [5, 11], [7, 9], [7, 6], [4, 6]]],
  H: [8, [[0, 0], [0, 11]], [[7, 0], [7, 11]], [[0, 5], [7, 5]]],
  I: [1, [[0, 0], [0, 11]]],
  L: [7, [[0, 0], [0, 11], [6, 11]]],
  N: [8, [[0, 11], [0, 0], [7, 11], [7, 0]]],
  O: [8, [[2, 0], [5, 0], [7, 3], [7, 8], [5, 11], [2, 11], [0, 8], [0, 3], [2, 0]]],
  Ô: [8, [[2, 0], [5, 0], [7, 3], [7, 8], [5, 11], [2, 11], [0, 8], [0, 3], [2, 0]], [[1, -2], [3, -4], [5, -2]]],
  P: [8, [[0, 11], [0, 0], [5, 0], [7, 2], [7, 4], [5, 6], [0, 6]]],
  R: [8, [[0, 11], [0, 0], [5, 0], [7, 2], [7, 4], [5, 6], [0, 6]], [[3, 6], [7, 11]]],
  S: [8, [[7, 1], [5, 0], [2, 0], [0, 2], [0, 4], [2, 5], [5, 6], [7, 8], [7, 9], [5, 11], [2, 11], [0, 10]]],
  T: [8, [[0, 0], [7, 0]], [[3, 0], [3, 11]]],
}
const LETTER_HEIGHT = 11
const LETTER_GAP = 3
const LINE_GAP = 7

export interface NeonText {
  text: string
  x: number
  y: number
  isVertical?: boolean
  size?: number
}

function forEachTube({ text, x, y, isVertical = false, size = 1 }: NeonText, draw: (x1: number, y1: number, x2: number, y2: number) => void): void {
  let left = x
  let top = y
  for (const letter of text) {
    const [width, ...strokes] = TUBES[letter]
    for (const stroke of strokes) {
      for (let i = 0; i + 1 < stroke.length; i++) {
        const [x1, y1, x2, y2] = [...stroke[i], ...stroke[i + 1]].map((value) => Math.round(value * size))
        draw(left + x1, top + y1, left + x2, top + y2)
      }
    }
    if (isVertical) top += Math.round(LETTER_HEIGHT * size) + LINE_GAP
    else left += Math.round(width * size) + LETTER_GAP
  }
}

/** `ink`: neonRed, neonGreen or neonAmber. The glow goes in a picture of its own, laid over the sign. */
export function neonTubes(p: InkPixels, text: NeonText, ink: string): void {
  forEachTube(text, (x1, y1, x2, y2) => p.line(x1, y1, x2, y2, ink))
}

export function neonGlow(p: InkPixels, text: NeonText, ink: string): void {
  forEachTube(text, (x1, y1, x2, y2) => {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.line(x1 + dx, y1 + dy, x2 + dx, y2 + dy, `${ink}Glow`)
  })
  forEachTube(text, (x1, y1, x2, y2) => p.line(x1, y1, x2, y2, ink))
}

export function neonWidth(text: string, size = 1): number {
  return [...text].reduce((sum, letter) => sum + Math.round(TUBES[letter][0] * size) + LETTER_GAP, -LETTER_GAP)
}
