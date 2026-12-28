import { mix, type Color } from '../colors.ts'
import { Surface, type Point } from '../engine.ts'
import { glow } from './lamps.ts'
import type { Scene } from './scene.ts'

/** Each letter: its width, then the strokes of the tube. */
const TUBES: Record<string, { width: number; strokes: readonly (readonly Point[])[] }> = {
  C: { width: 8, strokes: [[[7, 1], [5, 0], [2, 0], [0, 3], [0, 8], [2, 11], [5, 11], [7, 10]]] },
  A: { width: 9, strokes: [[[0, 11], [4, 0], [8, 11]], [[2, 7], [6, 7]]] },
  F: { width: 7, strokes: [[[0, 11], [0, 0], [6, 0]], [[0, 5], [5, 5]]] },
  I: { width: 1, strokes: [[[0, 0], [0, 11]]] },
  N: { width: 7, strokes: [[[0, 11], [0, 0], [6, 11], [6, 0]]] },
  É: { width: 7, strokes: [[[6, 0], [0, 0], [0, 11], [6, 11]], [[0, 5], [5, 5]], [[3, -2], [5, -4]]] },
}
const LETTER_GAP = 3

/** A tube sign: glowing at night when the place is open, bare glass otherwise. */
export function neonSign(s: Scene, text: string, x: number, y: number, color: Color): void {
  const { pixels } = s
  const isOn = s.isNight && !s.isEmpty
  const trace = (offsetX: number, offsetY: number, stroke: Color) => {
    let left = x + offsetX
    for (const letter of text) {
      const { width, strokes } = TUBES[letter]
      for (const points of strokes) {
        for (let i = 0; i + 1 < points.length; i++) {
          const [[x1, y1], [x2, y2]] = [points[i], points[i + 1]]
          pixels.line(left + x1, y + offsetY + y1, left + x2, y + offsetY + y2, stroke)
        }
      }
      left += width + LETTER_GAP
    }
    return left - x - LETTER_GAP
  }
  if (!isOn) {
    trace(0, 0, '#c98a6a')
    return
  }
  pixels.as(Surface.Lit, () => {
    for (const [offsetX, offsetY] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) trace(offsetX, offsetY, `${color}70`)
    const width = trace(0, 0, mix(color, '#fff4e2', 0.72))
    glow(s, x + width / 2, y + 6, width, 26, { strength: 0.62, radiusUp: 16, color: [1.2, 0.26, 0.14] })
  })
}
