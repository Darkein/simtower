import type { PlaceId } from '../data/places.ts'
import { countOutlines, isSameOutline, nearestOutline, wallsOf, type Span } from '../sim/outlines.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { isCleared } from './bareFloors.ts'
import { clearedShareAt } from './clearedShare.ts'

export const WALL_KINDS = ['plaster', 'brick', 'stone'] as const
export type WallKind = (typeof WALL_KINDS)[number]
export const ROOF_KINDS = ['tiles', 'balustrade'] as const
export type RoofKind = (typeof ROOF_KINDS)[number]

/** What tells a building from its neighbours above its roof: size of its picture in art pixels. Its foot stands on the ceiling of the highest floor. */
interface Crown {
  width: number
  height: number
  /** It takes the place of the roof, and holds the machinery of the elevators. */
  isWhole?: boolean
}
const asCrowns = <Name extends string>(crowns: Record<Name, Crown>) => crowns
export const CROWNS = asCrowns({
  /** A long skylight of market halls, with its cupola. */
  skylight: { width: 960, height: 212 },
  /** A wooden terrace over the roof, between two chimneys. */
  altana: { width: 420, height: 176 },
  /** The belfry of a campanile, and its spire. */
  spire: { width: 476, height: 440, isWhole: true },
  /** An attic with its clock, its pediment and its flag. */
  clock: { width: 460, height: 188 },
  /** An open gallery under its own roof. */
  loggia: { width: 800, height: 132 },
  /** The small bell tower of a convent. */
  belfry: { width: 152, height: 236 },
})
export type CrownName = keyof typeof CROWNS
export const CROWN_NAMES = Object.keys(CROWNS) as CrownName[]

/** The face of a building, for those that have an old one. */
export interface Facade {
  wall: WallKind
  /** 0xRRGGBB, in full light and freshly painted. */
  color: number
  roof: RoofKind
  crown?: CrownName
  /** Middle of the crown, in cells from the left wall. Missing: the middle of the building. */
  crownX?: number
}

/** By rank of the building from the left. The buildings of the other places have glass, and the roof of their place. */
const FACADES: Partial<Record<PlaceId, readonly Facade[]>> = {
  oldTown: [
    { wall: 'brick', color: 0xcf7a58, roof: 'tiles', crown: 'skylight' },
    { wall: 'plaster', color: 0xf2a49a, roof: 'tiles', crown: 'altana', crownX: 11 },
    { wall: 'stone', color: 0xe4d8c0, roof: 'balustrade', crown: 'spire' },
    { wall: 'plaster', color: 0xf0b44e, roof: 'balustrade', crown: 'clock' },
    { wall: 'plaster', color: 0xf8e8bc, roof: 'tiles', crown: 'loggia' },
    { wall: 'plaster', color: 0xe59262, roof: 'tiles', crown: 'belfry', crownX: 29 },
  ],
}

export const hasFacades = (place: PlaceId): boolean => FACADES[place] !== undefined

type Ground = Pick<BuildingView, 'size' | 'outlines'> & Partial<Pick<BuildingView, 'place'>>

export const facadeAt = (view: Ground, x: number): Facade | undefined => view.place && FACADES[view.place]?.[nearestOutline(view, x)]

/** Width of a face on each side of the rooms, and how far the roof hangs over the street. */
export const FACE_PX = 40
export const EAVES_PX = 6

/** The highest level built in the building of this cell, and what stands there. */
export function topOf(view: Pick<BuildingView, 'size' | 'outlines' | 'spans'>, x: number): (Span & { level: number }) | undefined {
  for (let level = view.spans.length - 1; level >= 0; level--) {
    const span = view.spans[level].find(({ start }) => isSameOutline(view, start, x))
    if (span) return { ...span, level }
  }
  return undefined
}

/** What the highest crown takes above the ground: the whole view leaves room for it. */
export function crownRoom(view: Ground & Pick<BuildingView, 'spans'>): number {
  let room = 0
  for (let index = 0; index < countOutlines(view); index++) {
    const { x } = wallsOf(view, index)
    const [crown, top] = [facadeAt(view, x)?.crown, topOf(view, x)]
    if (crown && top) room = Math.max(room, CROWNS[crown].height - (view.spans.length - 1 - top.level) * LEVEL_PX)
  }
  return room
}

/** How far the face of a floor has come back: in ruin, cleaned, painted again, with its shutters, with its flowers. */
export const Face = { Ruin: 0, Clean: 1, Painted: 2, Shutters: 3, Flowers: 4 } as const
const STEPS = [0.1, 0.3, 0.55, 0.8]
/** Life climbs from the street: the highest floor waits for this much more than the first one. */
const CLIMB = 0.3

/** `height`: from 0 in the street to 1 under the roof. */
export function faceOf(share: number, height: number): number {
  const own = share * (1 + CLIMB) - height * CLIMB
  return STEPS.filter((step) => own >= step).length
}

/** The face of the building of this cell at the height of one level: its roof follows the whole of it. */
export function faceAt(view: BuildingView, x: number, level: number): number {
  const { basements } = view.size
  const { top } = wallsOf(view, nearestOutline(view, x))
  return faceOf(clearedShareAt(view, x), Math.max(0, level - basements) / Math.max(1, top - basements))
}

/** The same for the walls and the windows of one floor: they are repaired as soon as nothing is left to clear there. */
export const floorFaceAt = (view: BuildingView, x: number, level: number): number => Math.max(faceAt(view, x, level), isCleared(view, x, level) ? Face.Painted : Face.Ruin)

type Channels = readonly [number, number, number]
/** What time leaves of any color. */
const DUST: Channels = [0.56, 0.53, 0.5]
/** Share of dust, then light, for each face. */
const WEAR = [[0.52, 0.76], [0.36, 0.9], [0.06, 0.97], [0, 1], [0, 1]] as const

export const channelsOf = (color: number): Channels => [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255]

/** The color of a wall with this face. */
export function wornColor(color: number, face: number): Channels {
  const [dust, light] = WEAR[face]
  return channelsOf(color).map((channel, index) => (channel + (DUST[index] - channel) * dust) * light) as unknown as Channels
}

/** The cells under the crown of a building, on its highest level. Only a roof that covers the whole building carries one. */
export function crownSpan(view: BuildingView, level: number, { start, end }: Span): Span | undefined {
  const { crown, crownX } = facadeAt(view, start) ?? {}
  if (!crown || topOf(view, start)?.level !== level || end - start < wallsOf(view, nearestOutline(view, start)).width) return undefined
  const middle = crownX === undefined ? (start + end) / 2 : start + crownX
  const half = CROWNS[crown].width / 2 / CELL_PX
  return { start: middle - half, end: middle + half }
}
