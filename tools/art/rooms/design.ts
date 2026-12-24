import type { RoomType } from '../../../src/data/catalog.ts'
import { Surface } from '../engine.ts'
import type { LampColor, Scene } from './scene.ts'

export interface RoomDesign {
  lampColor: LampColor
  /** Paints the room; the furniture that hides people is painted after `standInFront`. */
  plans: readonly ((s: Scene) => void)[]
  /** Colour variants of each plan. */
  schemes?: number
  /** Where it can be built. Below ground there is no window and the lamps never go out in daytime. */
  levels: 'above' | 'basement' | 'both'
}

export type Designs = Partial<Record<RoomType, RoomDesign>>

/** From now on, everything is painted in front of the people behind it. */
export function standInFront(s: Scene): void {
  s.pixels = s.front
  s.pixels.surface = Surface.Wall
}
