import type { RoomType } from '../../../src/data/catalog.ts'
import type { Color, Tones } from '../colors.ts'
import type { Lamp, Pixels, SunWindow } from '../engine.ts'

export type Side = 1 | -1
export type LampColor = readonly [number, number, number]

/** Where the back wall meets the floor in a room of one level. */
export const FLOOR_Y = 48

/** Related hotel decors: the same white bed, heavy curtains and brass line; wood and fabrics change. */
export interface HotelScheme {
  wood: Tones
  panel: Color
  wainscot: Color
  cornice: Color
  fabric: Color
  stripe: Color
  carpet: Color
  carpetLine: Color
  curtain: Color
  headboard: Tones
  seat: Tones
  throws: readonly Tones[]
  isCane?: boolean
}

/** A room being painted in one of its light states. */
export interface Scene {
  type: RoomType
  width: number
  height: number
  back: Pixels
  /** Furniture that stands in front of people. */
  front: Pixels
  /** The layer that receives the next strokes: the back, then the front. */
  pixels: Pixels
  random: () => number
  /** Changes colours and small objects from one variant to the next. */
  seed: number
  isNight: boolean
  /** Nobody there: the lamps are off. */
  isEmpty: boolean
  /** A film is on: the lamps of the hall are off, the ones of the foyer are not. */
  isShow: boolean
  /** Below ground: no window, the lamps do all the work. */
  isBasement: boolean
  lampColor: LampColor
  lamps: Lamp[]
  sunWindows: SunWindow[]
  hotel: HotelScheme
}

/** What surfaces and furniture need when they are drawn outside a room, such as in an elevator car. */
export type Canvas = Pick<Scene, 'pixels'>
