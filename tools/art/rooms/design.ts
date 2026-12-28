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

/** The same furniture the other way round, before the light is added. Not for a room with letters. */
export const mirrored = (plan: (s: Scene) => void) => (s: Scene): void => {
  plan(s)
  s.back.mirror()
  s.front.mirror()
  s.lamps = s.lamps.map((lamp) => ({ ...lamp, x: s.width - lamp.x - (lamp.kind === 'window' ? lamp.width : 0) }))
  s.sunWindows = s.sunWindows.map((window) => ({ ...window, x: s.width - window.x - window.width }))
}

/** From now on, everything is painted in front of the people behind it. */
export function standInFront(s: Scene): void {
  s.pixels = s.front
  s.pixels.surface = Surface.Wall
}
