import type { Span } from '../sim/outlines.ts'
import type { BuildingView } from '../worker/protocol.ts'
import type { Picture, TowerAtlas } from './atlas/loadAtlas.ts'
import { FRONTS } from './atlas/parts.ts'
import { CELL_PX } from './atlas/types.ts'
import { LIT_ONE_IN } from './bareFloors.ts'
import { CROWNS, EAVES_PX, FACE_PX, Face, crownSpan, faceAt, floorFaceAt, wornColor, type Facade } from './facades.ts'
import { hash } from './hash.ts'
import { colorOf, type Layer } from './layer.ts'

type Moment = 'day' | 'night'
type Channels = readonly [number, number, number]

/** Moonlight on what has no lamp of its own. The pictures are painted for the day. */
const MOON: Channels = [0.36, 0.39, 0.52]
const NOON: Channels = [1, 1, 1]
/** What has its own color, in ruin: less faded than the walls. */
const FADED = [0.7, 0.85, 1, 1, 1]
/** Rows of a roof that hide the foot of a crown. */
const BEHIND_ROOF_PX = { tiles: 8, balustrade: 12 }
const STATUE = { every: 7, width: 20, foot: 12 }

const shaded = ([red, green, blue]: Channels, light: Channels, share = 1) => colorOf(red * light[0] * share, green * light[1] * share, blue * light[2] * share)

/** The fronts and the roofs of old buildings, as far as they have come back to life. Still, painted again when something is built. */
export class FacadeView {
  private readonly atlas: TowerAtlas

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
  }

  /** What is seen of a front on both sides of a floor. */
  paintFronts(layer: Layer, facade: Facade, view: BuildingView, level: number, { start, end }: Span, y: number, moment: Moment): void {
    const floor = level - view.size.basements
    const face = floorFaceAt(view, start, level)
    const light = moment === 'day' ? NOON : MOON
    const own = shaded(NOON, light, FADED[face])
    for (const [side, cell] of [start, end].entries()) {
      const left = side === 0 ? cell * CELL_PX - FACE_PX : cell * CELL_PX
      const luck = hash(cell, level)
      const add = (name: string, color: number, isTurned = side === 1) => {
        const picture = this.atlas.part(name)
        if (!picture) return
        if (isTurned) layer.addMirrored(picture, left, y, FACE_PX, color)
        else layer.addPicture(picture, left, y, color)
      }
      if (floor < 0) {
        add('front.cellar', shaded(NOON, light, 0.8))
        continue
      }
      const isStreet = floor === 0
      add(`front.${facade.wall}${isStreet ? '.ground' : ''}`, shaded(wornColor(facade.color, face), light))
      if (face === Face.Ruin || (face === Face.Clean && luck % 2 === 0)) add(`front.cracks${face === Face.Clean ? '.light' : ''}.${luck % FRONTS.cracks}`, own)
      add(`front.${isStreet ? 'door' : 'window'}.${face}`, own)
      if (moment === 'night' && face >= Face.Painted && (isStreet || luck % LIT_ONE_IN.front === 0)) add(`front.${isStreet ? 'door' : 'window'}.lit`, colorOf(1, 1, 1))
      if (face === Face.Ruin && luck % 5 < 3) this.paintIvy(layer, left, y, side === 1, luck, own)
    }
  }

  /** Of the walls of a building on one floor. */
  colorOf(facade: Facade, view: BuildingView, x: number, level: number, moment: Moment): number {
    return shaded(wornColor(facade.color, floorFaceAt(view, x, level)), moment === 'day' ? NOON : MOON)
  }

  /** It hangs a little over the street. */
  private paintIvy(layer: Layer, left: number, y: number, isTurned: boolean, luck: number, color: number): void {
    const picture = this.atlas.part(`front.ivy.${(luck >> 4) % FRONTS.ivies}`)
    if (!picture) return
    if (isTurned) layer.addMirrored(picture, left, y, FACE_PX + 6, color)
    else layer.addPicture(picture, left - 6, y, color)
  }

  /** `y`: the ceiling of the floor under this roof. */
  paintRoof(layer: Layer, facade: Facade, view: BuildingView, level: number, span: Span, y: number, moment: Moment): void {
    const { start, end } = span
    const face = faceAt(view, start, level)
    const light = moment === 'day' ? NOON : MOON
    const wall = shaded(wornColor(facade.color, face), light)
    const own = shaded(NOON, light, FADED[face])
    const isTiled = facade.roof === 'tiles'
    const crown = crownSpan(view, level, span)
    if (crown) this.paintCrown(layer, facade, crown.start * CELL_PX, y, face, wall, own, moment)
    if (crown && CROWNS[facade.crown!].isWhole) return
    const bottomOf = (picture: Picture) => y - picture.offsetY - picture.height
    const edge = this.atlas.part(`roof.${facade.roof}.end`)
    if (edge) {
      const outer = FACE_PX + EAVES_PX
      layer.addPicture(edge, start * CELL_PX - outer, bottomOf(edge), isTiled ? own : wall)
      layer.addMirrored(edge, end * CELL_PX, bottomOf(edge), outer, isTiled ? own : wall)
    }
    for (let cell = start; cell < end; cell++) {
      const luck = hash(cell, level + 1)
      const isBroken = face < Face.Painted && luck % 3 === 0
      const picture = this.atlas.part(isTiled ? `roof.tiles${isBroken ? '.broken' : ''}.${luck % FRONTS.tiles}` : 'roof.balustrade')
      if (picture) layer.addPicture(picture, cell * CELL_PX, bottomOf(picture), isTiled ? own : wall)
    }
    if (isTiled) return
    for (let cell = start + 2; cell < end; cell += STATUE.every) {
      const isUnderCrown = crown && cell + 1 > crown.start && cell < crown.end
      const statue = this.atlas.part(`roof.statue.${(cell >> 1) % FRONTS.statues}`)
      // Some fell long ago: they are back with the first flowers.
      if (statue && !isUnderCrown && (face === Face.Flowers || hash(cell, 9) % 3 > 0)) layer.addPicture(statue, cell * CELL_PX + (CELL_PX - STATUE.width) / 2, y - STATUE.foot - statue.offsetY - statue.height, wall)
    }
  }

  private paintCrown(layer: Layer, { crown, roof }: Facade, left: number, y: number, face: number, wall: number, own: number, moment: Moment): void {
    if (!crown) return
    const top = y - CROWNS[crown].height - (CROWNS[crown].isWhole ? 0 : BEHIND_ROOF_PX[roof])
    for (const [part, color] of [['wall', wall], ['detail', own]] as const) {
      const picture = this.atlas.part(`crown.${crown}.${part}`)
      if (picture) layer.addPicture(picture, left, top, color)
    }
    const lamps = this.atlas.part(`crown.${crown}.lit`)
    if (lamps && moment === 'night' && face >= Face.Shutters) layer.addPicture(lamps, left, top)
  }
}
