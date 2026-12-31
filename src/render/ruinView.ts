import type { BuildingView, HeapView } from '../worker/protocol.ts'
import type { Picture, TowerAtlas } from './atlas/loadAtlas.ts'
import { EDGE_SIDES, FIND_CELLS, HEAP_PX, RAY_PX, RUBBLE, RUIN, type EdgeSide } from './atlas/parts.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from './atlas/types.ts'
import { TILE_CELLS, bareFloorsOf, findLeft, isTileLit } from './bareFloors.ts'
import { Face, faceAt, facadeAt, floorFaceAt, wornColor } from './facades.ts'
import { hash } from './hash.ts'
import { colorOf, type Layer } from './layer.ts'

type Moment = 'day' | 'night'
type Channels = readonly [number, number, number]
/** What a bare cell is painted with. */
export interface Look { tile: Picture; color: number }

/** At night the moon comes in by the windows: the heaps stand out from their walls. */
const INSIDE: Record<'wall' | 'heap', Record<Moment, Channels>> = {
  wall: { day: [1, 1, 1], night: [0.35, 0.36, 0.47] },
  heap: { day: [0.94, 0.94, 0.94], night: [0.68, 0.63, 0.73] },
}
/** A floor is lit less than the front of its building, and its walls are paler. The stone of what is built in them is paler still. */
const FLOOR = { light: 0.88, clean: 0.95, white: 0.42, stone: 0.62, stairwell: 0.85 }
/** Pale walls under the ground, before the light. */
const STONE: Channels = [0.8, 0.72, 0.62]
const CLEAN_CELLAR = 0.86
const MOON_IN_STAIRWELL = 0.82
/** How much a find keeps of the light of the day. */
const OWN_LIGHT = 0.3
/** Rubble hides the light of the windows. */
const DUSTY = 0.8
/** One in so many has this. */
const ONE_IN = { thing: 3, fig: 7, ivy: 3, weeds: 2, ray: 3, door: 3 }

const tint = ([red, green, blue]: Channels, share = 1) => colorOf(red * share, green * share, blue * share)

/** Is nothing built on this cell, be it a room or an elevator? */
export type IsBare = (x: number, level: number) => boolean

/** Where the repairs beside a ruined cell are, when they are to be seen. A heap is too wide to have some on both sides of one cell. */
function edgeSide(view: BuildingView, x: number, level: number, isBare: IsBare): EdgeSide | undefined {
  const ruined = bareFloorsOf(view).ruined[level]
  if (!ruined[x] || !isBare(x, level)) return undefined
  const span = view.spans[level].find(({ start, end }) => x >= start && x < end)
  return EDGE_SIDES.find((side) => {
    const beside = side === 'left' ? x - 1 : x + 1
    return span && beside >= span.start && beside < span.end && !ruined[beside] && isBare(beside, level)
  })
}

/** Of what is new and has its own color. */
export const repairsColor = (moment: Moment): number => tint(INSIDE.wall[moment], FLOOR.clean)

/** Does the sun come in by a hole over this heap? The first cell of the window, or nothing. */
export function rayCell(view: BuildingView, { id, x, level, width, find }: HeapView): number | undefined {
  if (find || level < view.size.basements || hash(id, 3) % ONE_IN.ray > 0) return undefined
  const cell = x + (x % TILE_CELLS)
  return cell * CELL_PX + RAY_PX.left + RAY_PX.width <= (x + width) * CELL_PX ? cell : undefined
}

/** Old floors, what fell in them, what grew there since and what repairs them. Still: painted again when something is built or cleared. */
export class RuinView {
  private readonly atlas: TowerAtlas

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
  }

  /** The wall and the floor of a bare cell of an old building: as time left it under a heap, freshly painted once it is cleared, or where the repairs stop. */
  wallAt(view: BuildingView, x: number, level: number, isBare: IsBare, moment: Moment): Look | undefined {
    const floor = level - view.size.basements
    const { ruined, blank } = bareFloorsOf(view)
    const [isRuined, isBlank] = [ruined[level][x] === 1 && !edgeSide(view, x, level, isBare), blank[level][x] === 1]
    if (floor < 0) {
      const tile = this.atlas.part(isRuined ? 'old.cellar' : isBlank ? 'old.cellar.blank' : 'old.cellar.clean')
      return tile && { tile, color: tint(INSIDE.wall[moment], isRuined ? 1 : CLEAN_CELLAR) }
    }
    const tile = this.atlas.part(isBlank ? 'old.floor.blank' : floor === 0 ? 'old.floor.ground' : 'old.floor')
    return tile && { tile, color: this.wallColor(view, x, level, moment, isRuined) }
  }

  /** The slabs between two floors carry on from end to end, whatever is cleared. */
  slabColor(view: BuildingView, x: number, level: number, moment: Moment): number {
    if (level < view.size.basements) return tint(INSIDE.wall[moment])
    return this.wallColor(view, x, level, moment, floorFaceAt(view, x, level) < Face.Painted)
  }

  private wallColor(view: BuildingView, x: number, level: number, moment: Moment, isRuined: boolean, white = FLOOR.white, share = 1): number {
    const facade = facadeAt(view, x)
    const light = INSIDE.wall[moment]
    // Without walls of its own color, or under the ground: bare stone.
    if (!facade || level < view.size.basements) return tint([STONE[0] * light[0], STONE[1] * light[1], STONE[2] * light[2]])
    const face = faceAt(view, x, level)
    const own = wornColor(facade.color, isRuined ? Math.min(face, Face.Clean) : Math.max(face, Face.Painted))
    const channel = (index: number) => (own[index] + (1 - own[index]) * white) * (isRuined ? FLOOR.light : FLOOR.clean) * light[index] * share
    return colorOf(channel(0), channel(1), channel(2))
  }

  /** The wall of an old stairwell, which has no color of its own. */
  stairwellColor(view: BuildingView, x: number, level: number, moment: Moment, isRepaired: boolean): number {
    if (!facadeAt(view, x)) return tint([1, 1, 1])
    // Its night has been painted: light still comes from above.
    const share = moment === 'day' ? 1 : MOON_IN_STAIRWELL
    return level < view.size.basements ? tint(STONE, share) : this.wallColor(view, x, level, 'day', !isRepaired, FLOOR.stairwell, share)
  }

  /** Windows, cornices and floors, wherever nothing is left to clear. */
  paintRepairs(layer: Layer, view: BuildingView, isBare: IsBare, moment: Moment): void {
    this.paintScars(layer, view, isBare, moment)
    const { ruined, blank } = bareFloorsOf(view)
    const own = repairsColor(moment)
    const clean = tint(INSIDE.wall[moment], CLEAN_CELLAR)
    view.spans.forEach((onLevel, level) => {
      const floor = level - view.size.basements
      const bay = floor < 0 ? 'cellar' : floor === 0 ? 'arch' : 'window'
      const y = topOf(view, level)
      const add = (name: string, x: number, color?: number) => {
        const picture = this.atlas.part(name)
        if (picture) layer.addPicture(picture, x * CELL_PX, y, color)
      }
      const isDone = (x: number) => isBare(x, level) && ruined[level][x] === 0
      for (const { start, end } of onLevel) {
        if (!facadeAt(view, start)) continue
        for (let x = start; x < end; x++) {
          const side = x % TILE_CELLS
          if (ruined[level][x] === 1) {
            const from = edgeSide(view, x, level, isBare)
            if (!from) continue
            const name = `old.edge.${floor >= 0 && blank[level][x] === 1 ? 'blank' : bay}.${from}`
            add(`${name}.${side}`, x, floor < 0 ? tint(INSIDE.wall[moment]) : this.wallColor(view, x, level, moment, true))
            if (floor >= 0) add(`${name}.own.${side}`, x, own)
          } else if (isDone(x)) {
            if (floor >= 0) add('old.trim', x, own)
            if (blank[level][x] === 1) {
              if (x > start && blank[level][x - 1] === 0 && isBare(x - 1, level)) add(`old.pier.${bay}`, x, floor < 0 ? clean : this.wallColor(view, x, level, moment, false))
              continue
            }
            if (floor < 0) continue
            const name = floor > 0 ? 'window' : hash(x >> 1, 5) % ONE_IN.door === 0 ? 'door' : 'shop'
            add(`old.${name}.${side}`, x, own)
            if (moment === 'night' && isTileLit(x, level)) add(`old.${name}.lit.${side}`, x)
          }
        }
      }
    })
  }

  /** On the wall itself, in the light of its floor. At night its colors stay a little brighter than what is around, and its own flames shine. */
  paintFind(layer: Layer, view: BuildingView, { x, level, width, find }: HeapView, y: number, moment: Moment): void {
    const left = findLeft(x, width) * CELL_PX
    const add = (part: string, color?: number) => {
      const picture = this.atlas.part(`find.${find}.${part}`)
      if (picture) layer.addPicture(picture, left, y, color)
    }
    const own = repairsColor(moment)
    if (!facadeAt(view, x)) {
      // In a tower of glass, it brings its own piece of wall.
      layer.addRectangle(left, y, FIND_CELLS * CELL_PX, ROOM_PX, this.wallColor(view, x, level, moment, false))
      const trim = this.atlas.part('old.trim')
      if (trim) for (let cell = 0; cell < FIND_CELLS; cell++) layer.addPicture(trim, left + cell * CELL_PX, y, own)
    }
    add('stone', this.wallColor(view, x, level, moment, false, FLOOR.stone))
    add('own', own)
    if (moment === 'day') return
    add('own', colorOf(1, 0.9, 0.78, OWN_LIGHT))
    add('lit')
  }

  /** What time did to the walls, behind the heaps. */
  private paintScars(layer: Layer, view: BuildingView, isBare: IsBare, moment: Moment): void {
    const color = tint(INSIDE.wall[moment], DUSTY)
    for (const { x, level, width, find } of view.heaps ?? []) {
      if (find || level < view.size.basements) continue
      for (let cell = x + (x % TILE_CELLS); cell + TILE_CELLS <= x + width; cell += TILE_CELLS) {
        for (let side = 0; side < TILE_CELLS; side++) {
          const picture = this.atlas.part(`ruin.scars.${side}.${hash(cell, level) % RUIN.scars}`)
          if (picture && !edgeSide(view, cell + side, level, isBare)) layer.addPicture(picture, (cell + side) * CELL_PX, topOf(view, level), color)
        }
      }
    }
  }

  /** What grows and what was left stand behind the stones. */
  paintHeap(layer: Layer, view: BuildingView, { id, x, level, width }: HeapView, y: number, moment: Moment): void {
    const color = tint(INSIDE.heap[moment])
    const left = x * CELL_PX
    const right = left + width * CELL_PX
    const luck = (index: number, oneIn: number) => hash(id, index) % oneIn === 0
    const top = y + HEAP_PX.foot - HEAP_PX.height
    const add = (name: string, at: number, foot: number) => {
      const picture = this.atlas.part(name)
      if (picture) layer.addPicture(picture, Math.round(at), foot, color)
    }
    const isInside = level >= view.size.basements
    if (isInside && luck(4, ONE_IN.ivy)) add(`ruin.ivy.${hash(id, 5) % RUIN.ivies}`, left + 4 + (hash(id, 6) % Math.max(1, right - left - 56)), y + 3)
    if (isInside && luck(7, ONE_IN.fig)) add('ruin.fig', (left + right) / 2 - 28, y + 5)
    else if (thingOn(id)) add(`ruin.thing.${hash(id, 8) % RUIN.things}`, (left + right) / 2 - RUIN.thingPx / 2 + (hash(id, 9) % 21) - 10, top + 9 - RUIN.thingPx)
    const end = (variant: number) => this.atlas.part(`rubble.end.${variant % RUBBLE.ends}`)
    const [first, last] = [end(hash(id, 1)), end(hash(id, 2))]
    if (first) layer.addPicture(first, left, y, color)
    for (let cell = RUBBLE.endCells; cell < width - RUBBLE.endCells; cell++) add(`rubble.middle.${hash(id, cell) % RUBBLE.middles}`, left + cell * CELL_PX, y)
    if (last) layer.addMirrored(last, right - RUBBLE.endCells * CELL_PX, y, RUBBLE.endCells * CELL_PX, color)
    if (isInside && luck(10, ONE_IN.weeds)) add(`ruin.weeds.${hash(id, 11) % RUIN.weeds}`, left + (hash(id, 12) % 2 ? 14 : width * CELL_PX - 44), y + HEAP_PX.foot - 28)
  }

  paintRays(layer: Layer, view: BuildingView): void {
    const picture = this.atlas.part('ruin.ray')
    layer.clear()
    if (picture) {
      for (const heap of view.heaps ?? []) {
        const cell = rayCell(view, heap)
        if (cell !== undefined) layer.addPicture(picture, cell * CELL_PX + RAY_PX.left, topOf(view, heap.level))
      }
    }
    layer.flush()
  }

  /** Warm by day, pale under the moon, gone in the rain. `sky`: color of the open air. */
  lightRays(layer: Layer, night: number, sky: number, cloudCover: number): void {
    const channel = (shift: number, sun: number, moon: number) => Math.round(((sky >> shift) & 255) * (1 - night) * sun + 255 * night * moon)
    layer.container.tint = (channel(16, 1, 0.55) << 16) | (channel(8, 0.93, 0.7) << 8) | channel(0, 0.72, 1)
    layer.container.alpha = (1 - 0.55 * night) * (1 - cloudCover)
  }
}

export const thingOn = (id: number): boolean => hash(id, 14) % ONE_IN.thing === 0

const topOf = (view: BuildingView, level: number) => (view.spans.length - 1 - level) * LEVEL_PX
