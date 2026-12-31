import type { BuildingView, HeapView } from '../worker/protocol.ts'
import type { Picture, TowerAtlas } from './atlas/loadAtlas.ts'
import { HEAP_PX, RAY_PX, RUBBLE, RUIN } from './atlas/parts.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { faceAt, facadeAt, wornColor } from './facades.ts'
import { hash } from './hash.ts'
import { colorOf, type Layer } from './layer.ts'

type Moment = 'day' | 'night'
type Channels = readonly [number, number, number]

/** At night the moon comes in by the windows: the heaps stand out from their walls. */
const INSIDE: Record<'wall' | 'heap', Record<Moment, Channels>> = {
  wall: { day: [1, 1, 1], night: [0.35, 0.36, 0.47] },
  heap: { day: [0.94, 0.94, 0.94], night: [0.68, 0.63, 0.73] },
}
/** A floor is lit less than the front of its building, and its walls are paler. */
const FLOOR = { light: 0.88, white: 0.42 }
/** Rubble hides the light of the windows. */
const DUSTY = 0.8
const TILE_CELLS = 2
/** One heap in so many has this. */
const ONE_IN = { thing: 3, fig: 7, ivy: 3, weeds: 2, ray: 3 }

const tint = ([red, green, blue]: Channels, share = 1) => colorOf(red * share, green * share, blue * share)

/** Does the sun come in by a hole over this heap? The first cell of the window, or nothing. */
export function rayCell(view: BuildingView, { id, x, level, width, find }: HeapView): number | undefined {
  if (find || level < view.size.basements || hash(id, 3) % ONE_IN.ray > 0) return undefined
  const cell = x + (x % TILE_CELLS)
  return cell * CELL_PX + RAY_PX.left + RAY_PX.width <= (x + width) * CELL_PX ? cell : undefined
}

/** Old floors, what fell in them and what grew there since. Still: painted again when something is built or cleared. */
export class RuinView {
  private readonly atlas: TowerAtlas

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
  }

  /** The bare floor of an old building, in the color of its walls. */
  floorOf(view: BuildingView, x: number, level: number, moment: Moment): { tile: Picture; color: number } | undefined {
    const floor = level - view.size.basements
    const tile = this.atlas.part(floor < 0 ? 'old.cellar' : floor === 0 ? 'old.floor.ground' : 'old.floor')
    if (!tile) return undefined
    const light = INSIDE.wall[moment]
    if (floor < 0) return { tile, color: tint(light) }
    const own = wornColor(facadeAt(view, x)!.color, faceAt(view, x, level))
    const channel = (index: number) => (own[index] + (1 - own[index]) * FLOOR.white) * FLOOR.light * light[index]
    return { tile, color: colorOf(channel(0), channel(1), channel(2)) }
  }

  /** What time did to the walls, behind the heaps. */
  paintScars(layer: Layer, view: BuildingView, moment: Moment): void {
    const color = tint(INSIDE.wall[moment], DUSTY)
    for (const { x, level, width, find } of view.heaps ?? []) {
      if (find || level < view.size.basements) continue
      for (let cell = x + (x % TILE_CELLS); cell + TILE_CELLS <= x + width; cell += TILE_CELLS) {
        const picture = this.atlas.part(`ruin.scars.${hash(cell, level) % RUIN.scars}`)
        if (picture) layer.addPicture(picture, cell * CELL_PX, topOf(view, level), color)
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
