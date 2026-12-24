import type { Color } from '../colors.ts'
import type { Pixels } from '../engine.ts'
import type { PixelMap } from './maps.ts'

export type View = 'quarter' | 'side' | 'front' | 'back'

/** Every picture is a square of this size, with the feet or the seat at the anchor. Everybody looks to the left. */
export const PICTURE_PX = 64
export const ANCHOR_X = 32
export const ANCHOR_Y = 58

/** The torso is painted on its own grid, whose column 0 is here. */
export const TORSO_X = ANCHOR_X - 10
/** The column that mirrors into itself, times two: seen from the front, the right arm is the mirror of the left one. */
const MIRROR_AXIS = 18

export function paintRows(picture: Pixels, rows: readonly string[], left: number, top: number, palette: Readonly<Record<string, Color>>): void {
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter === '.') return
    const color = palette[letter]
    if (!color) throw new Error(`Letter ${letter} has no colour`)
    picture.dot(left + x, top + y, color)
  }))
}

/** Repeats one column. */
export function widen(rows: readonly string[], column: number, times: number): readonly string[] {
  return rows.map((row) => (row.length > column ? row.slice(0, column) + row[column].repeat(times) + row.slice(column) : row))
}

/** Legs lose rows where it shows least, or repeat one at mid-calf. */
export function stretch(rows: readonly string[], change: number): readonly string[] {
  const removed = [12, 8, 15, 6, 10, 13].slice(0, Math.max(0, -change))
  return rows.flatMap((row, i) => (removed.includes(i) ? [] : i === 12 && change > 0 ? Array<string>(change + 1).fill(row) : [row]))
}

export const replaceLetters = (row: string, letters: Record<string, string>): string => [...row].map((letter) => letters[letter] ?? letter).join('')

export function mirror({ rows, numbers }: PixelMap, letters: Record<string, string>): PixelMap {
  const width = Math.max(...rows.map((row) => row.length))
  const [column = 0, row = 0, handColumn = 0, handRow = 0] = numbers
  return {
    rows: rows.map((text) => replaceLetters([...text.padEnd(width, '.')].reverse().join(''), letters)),
    numbers: [MIRROR_AXIS - column - width + 1, row, MIRROR_AXIS - handColumn, handRow],
    flag: undefined,
  }
}
