import type { Public, RoomType } from '../../data/catalog.ts'
import type { FigureName } from '../../data/figures.ts'
import type { Job } from '../../data/staff.ts'

/** One art pixel is one world unit. A cell is 32 wide, a floor 64 high; a room picture stands on the slab of its floor. */
export const CELL_PX = 32
export const LEVEL_PX = 64
export const ROOM_PX = 58

export const LIGHT_STATES = ['dayOn', 'dayOff', 'nightOn', 'nightOff'] as const
/** On: somebody is there and the lamps are lit. Off: empty, dimmed. */
export type LightState = (typeof LIGHT_STATES)[number]

/** A trimmed picture in a page. The offset puts it back in its original box. */
export interface Frame {
  page: string
  x: number
  y: number
  w: number
  h: number
  offsetX: number
  offsetY: number
}

/** 0: behind the front furniture. 1: in front of it. 2: closest to us. */
export type Plane = 0 | 1 | 2

/** A place that one person can take in a room. The point is where the feet, or the seat, touch the floor line. */
export interface Spot {
  name: string
  x: number
  y: number
  facing: 1 | -1
  plane: Plane
  activities: string[]
  /** On a step or a high seat, where no wheelchair goes. */
  isRaised?: boolean
  /** Nobody walks from one area to another: the void of a tall room, or rows of seats, are between them. */
  area?: number
}

export interface RoomArt {
  type: RoomType
  plan: number
  /** Hotel rooms and homes exist in several colour schemes. */
  scheme: number
  /** Painted for a floor below ground: no window, and the lamps are lit by day too. */
  isBasement: boolean
  width: number
  height: number
  /** Windows are holes: the city behind the tower shows through them. */
  back: Record<LightState, Frame>
  front?: Record<LightState, Frame>
  /** Average colour of each state, for the far view. */
  far: Record<LightState, number>
  /** How much light people get when the lamps are lit, 0 to 1, from left to right in steps of 32. */
  light: number[]
  /** Lights down while a show is on, by day as by night: painted over the four states. */
  show?: { back: Frame; front?: Frame; light: number[] }
  spots: Spot[]
}

export interface PersonArt {
  id: string
  /** Who this body can stand for. */
  group: Public | Job | FigureName
  isChild: boolean
  /** Dressed for the rooms of this kind only. */
  room?: RoomType
  /** Every picture faces left. The anchor is the middle of the feet, or of the seat. */
  activities: Record<string, { frames: Frame[]; durations: number[]; anchorX: number; anchorY: number }>
}

export interface Atlas {
  /** Page name to file name under the public art folder. */
  pages: Record<string, string>
  rooms: RoomArt[]
  people: PersonArt[]
  /** Slabs, walls, roofs, shafts, cars, stairs, signs, dirt, site... by name. */
  parts: Record<string, Frame>
}
