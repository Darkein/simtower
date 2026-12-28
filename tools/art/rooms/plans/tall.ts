import { BRASS, mix, tones, type Color, type Tones } from '../../colors.ts'
import { asFurniture } from '../furniture.ts'
import { bulb, cone, shine } from '../lamps.ts'
import type { Scene } from '../scene.ts'

/* Rooms of several floors: the floor between two storeys is level with the one of the rooms next door. */

/** Top edges of the floors above the ground, in a room of two storeys. */
export const UPPER_FLOOR_Y = 58
const SLAB_PX = 6

interface StoreyFloor {
  floor: Color
  edge: Tones
  /** Small lamps under it, for the people below. */
  hasLamps?: boolean
}

/** The floor of an upper storey, seen like the one of any room, then its front and the shadow under it. */
export function storeyFloor(s: Scene, left: number, right: number, y: number, { floor, edge, hasLamps = true }: StoreyFloor): void {
  const { pixels } = s
  const width = right - left
  const tone = tones(floor)
  pixels.rect(left, y - 9, width, 9, floor).rect(left, y - 9, width, 1, tone.deep).rect(left, y - 8, width, 1, tone.dark).rect(left, y - 4, width, 1, mix(floor, tone.dark, 0.35))
  pixels.shade(left, y + SLAB_PX, width, 5, 0.7)
  pixels.rect(left, y, width, SLAB_PX, edge.base).rect(left, y, width, 1, edge.rim).rect(left, y + 1, width, 1, edge.light).rect(left, y + SLAB_PX - 1, width, 1, edge.dark)
  if (!hasLamps) return
  for (let x = left + 16; x < right - 8; x += 32) {
    cone(s, x, y + 4, 58, { strength: 0.75, opening: 0.85 })
    shine(s, () => pixels.rect(x - 3, y + SLAB_PX, 7, 1, bulb(s)))
  }
}

/** In front of the people of an upper storey. */
export function ironRail(s: Scene, left: number, right: number, y: number, iron: Color, rail: Tones = BRASS): void {
  const tone = tones(iron)
  asFurniture(s, (pixels) => {
    for (let x = left + 1; x < right; x += 4) pixels.rect(x, y - 13, 1, 12, tone.base)
    for (let x = left; x < right - 3; x += 16) pixels.outline(x + 5, y - 10, 5, 6, tone.light)
    pixels.rect(left, y - 1, right - left, 1, tone.dark).rect(left, y - 15, right - left, 1, rail.rim).rect(left, y - 14, right - left, 1, rail.base)
    for (let x = left; x <= right - 2; x += Math.max(24, right - left - 2)) pixels.rect(x, y - 16, 2, 16, rail.light)
  })
}

/** A glass parapet, light enough to see everybody behind it. */
export function glassRail(s: Scene, left: number, right: number, y: number, rail: Tones = BRASS): void {
  const { pixels } = s
  const width = right - left
  pixels.rect(left, y - 13, width, 12, '#e8f4e622').rect(left, y - 14, width, 1, rail.rim).rect(left, y - 13, width, 1, rail.base).rect(left, y - 1, width, 1, rail.dark)
  for (let x = left; x < right; x += 24) pixels.rect(x, y - 13, 1, 13, rail.base).line(x + 6, y - 4, x + 13, y - 11, '#ffffff3c')
}
