import type { RoomType } from '../../../src/data/catalog.ts'
import { LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { Surface } from '../engine.ts'
import type { LampColor, Scene } from './scene.ts'

export interface RoomDesign {
  lampColor: LampColor
  /** Paints the room; the furniture that hides people is painted after `standInFront`. */
  plans: readonly ((s: Scene) => void)[]
  /** Colour variants of each plan. */
  schemes?: number
  /** A plan that no place needs in this scheme: it is not painted. */
  isUseless?(plan: number, scheme: number): boolean
  /** Where it can be built. Below ground there is no window and the lamps never go out in daytime. */
  levels: 'above' | 'basement' | 'both'
  /** No window above ground either: it looks the same by day as by night. */
  isBlind?: boolean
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

/** Paints one storey of a tall room as if it were a room of one floor: `y` starts under its own ceiling. The lowest storey is 0. */
export function onStorey(s: Scene, storey: number, paint: (s: Scene) => void): void {
  const { height, lamps, sunWindows } = s
  const top = height - ROOM_PX - storey * LEVEL_PX
  s.back.top = s.front.top = top
  Object.assign(s, { height: ROOM_PX, lamps: [], sunWindows: [] })
  paint(s)
  s.back.top = s.front.top = 0
  lamps.push(...s.lamps.map((lamp) => ({ ...lamp, y: lamp.y + top })))
  sunWindows.push(...s.sunWindows.map((window) => ({ ...window, y: window.y + top })))
  Object.assign(s, { height, lamps, sunWindows })
}
