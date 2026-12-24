import type { Public } from '../../src/data/catalog.ts'
import type { FigureName } from '../../src/data/figures.ts'

/** A picture before it is trimmed and placed in a page: straight RGBA, 4 bytes per pixel. `Pixels` from engine.ts is one. */
export interface Picture {
  width: number
  height: number
  data: Uint8ClampedArray
}

/** What tools/art/people gives to bake.ts, one per body. */
export interface PaintedPerson {
  id: string
  group: Public | 'staff' | FigureName
  isChild: boolean
  /** Every picture faces left. The anchor is counted in the untrimmed picture. */
  activities: Record<string, { pictures: Picture[]; durations: number[]; anchorX: number; anchorY: number }>
}

/** What tools/art/places gives to bake.ts: pictures by name, added to `parts` of the atlas. */
export type PaintedPlaces = Record<string, Picture>
