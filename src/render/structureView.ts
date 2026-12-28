import { Rectangle, Texture } from 'pixi.js'
import { HALL_LEVEL_STEP, ROOMS, SHAFTS, STAIRS } from '../data/catalog.ts'
import { heightOf } from '../sim/building.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { innerStairsStyle, partName } from './atlas/parts.ts'
import type { Picture, TowerAtlas } from './atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from './atlas/types.ts'
import { hash } from './hash.ts'
import { Layer, colorFrom } from './layer.ts'

const FLOOR_TILE_CELLS = 2
const ROOF_ORNAMENTS = ['roof.tank', 'roof.antenna', 'roof.vent', 'roof.skylight']
/** Cells of roof for one ornament. */
const ORNAMENT_SPACING = 9
const ORNAMENT_CELLS = 4
/** The day leaves the glass in the last part of the dusk, one over this. */
const GLASS_FADE = 4
const PLAIN = { floor: { day: 0xcdc7b9, night: 0x24211e }, slab: { day: 0xfbf5e4, night: 0x5c554c }, shaft: { day: 0x5d5648, night: 0x0c0806 } }

const Cover = { None: 0, Room: 1, UpperRoom: 2 } as const

/** Pieces of a floor tile, for its left and right cells. */
interface Cuts {
  halves: Texture[]
  slabs: Texture[]
}

type Moment = 'day' | 'night'

/** Everything that only changes when something is built: floors, outer walls, roofs, shafts, stairs, greenhouses. */
export class StructureView {
  readonly day = new Layer(true)
  readonly night = new Layer(true)
  /** Walls and roofs, in the light of the sky. */
  readonly outsideDay = new Layer(true)
  readonly outsideNight = new Layer(true)
  /** On two gardens linked one above the other, behind everybody in them. */
  readonly greenhousesDay = new Layer(true)
  readonly greenhousesNight = new Layer(true)
  /** Their small lamps, where both gardens are open. */
  readonly greenhouseLamps = new Layer(true)
  /** Flights, in front of the rooms and of everybody in them. */
  readonly stairsDay = new Layer(true)
  readonly stairsNight = new Layer(true)
  /** Over the people who climb. */
  readonly railDay = new Layer(true)
  readonly railNight = new Layer(true)
  private readonly atlas: TowerAtlas
  private readonly cuts = new Map<Picture, Cuts>()
  private shownLamps: string | undefined

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
  }

  /** The night is painted over the day. */
  setLight(night: number, sky: number): void {
    for (const { container } of [this.day, this.outsideDay, this.greenhousesDay, this.stairsDay, this.railDay]) container.visible = night < 1
    // Glass lets the day through: it must be gone before the night is whole.
    for (const { container } of [this.greenhousesDay, this.stairsDay, this.railDay]) container.alpha = Math.min(1, (1 - night) * GLASS_FADE)
    for (const { container } of [this.night, this.outsideNight, this.greenhousesNight, this.greenhouseLamps, this.stairsNight, this.railNight]) {
      container.visible = night > 0
      container.alpha = night
    }
    this.outsideDay.container.tint = sky
  }

  show(view: BuildingView): void {
    this.shownLamps = undefined
    this.paint(this.day, this.outsideDay, view, 'day')
    this.paint(this.night, this.outsideNight, view, 'night')
    this.paintOnGardens(this.greenhousesDay, 'greenhouse.day', view)
    this.paintOnGardens(this.greenhousesNight, 'greenhouse.night', view)
    this.paintStairs(this.stairsDay, '', view, 'day')
    this.paintStairs(this.stairsNight, '', view, 'night')
    this.paintStairs(this.railDay, '.rail', view, 'day')
    this.paintStairs(this.railNight, '.rail', view, 'night')
  }

  private paint(layer: Layer, outside: Layer, view: BuildingView, moment: Moment): void {
    const { size, slabs, shafts, place } = view
    const topLevel = size.floors + size.basements - 1
    const topOf = (level: number) => (topLevel - level) * LEVEL_PX
    const part = (name: string) => this.atlas.part(partName(this.atlas, place, name, moment))
    const covers = coversOf(view)
    layer.clear()
    outside.clear()
    slabs.forEach(({ start, end }, level) => {
      if (end <= start) return
      const floor = level - size.basements
      const y = topOf(level)
      const kind = floor < 0 ? 'floor.basement' : floor % HALL_LEVEL_STEP === 0 ? 'floor.hall' : 'floor'
      const tile = part(kind) ?? part('floor')
      if (tile) this.paintFloor(layer, tile, start, end, y, covers[level])
      else {
        layer.addRectangle(start * CELL_PX, y, (end - start) * CELL_PX, LEVEL_PX, colorFrom(PLAIN.floor[moment]))
        layer.addRectangle(start * CELL_PX, y + LEVEL_PX - 6, (end - start) * CELL_PX, 1, colorFrom(PLAIN.slab[moment]))
      }
      const wall = floor < 0 ? (part('wall.basement') ?? part('wall')) : part('wall')
      if (wall) this.paintEnds(outside, wall, start, end, y)
      this.paintRoof(outside, part, view, level, y)
    })
    const ground = part('floor')
    for (const { kind, x, bottom, top, served } of shafts) {
      const open = part(`shaft.${kind}`)
      const closed = part(`shaft.${kind}.closed`) ?? open
      for (let level = bottom; level <= top; level++) {
        const picture = served[level] ? open : closed
        if (picture) layer.addPicture(picture, x * CELL_PX, topOf(level))
        else layer.addRectangle(x * CELL_PX, topOf(level), SHAFTS[kind].width * CELL_PX, LEVEL_PX, colorFrom(PLAIN.shaft[moment]))
        if (!served[level] && ground) this.paintFootbridge(layer, ground, x, SHAFTS[kind].width, topOf(level))
      }
      const machinery = part(`shaft.${kind}.top`)
      if (machinery && (slabs[top + 1]?.end ?? 0) <= (slabs[top + 1]?.start ?? 0)) outside.addPicture(machinery, x * CELL_PX, topOf(top + 1))
    }
    layer.flush()
    outside.flush()
  }

  /** `piece`: nothing for the steps, or `.rail`. Every other flight is mirrored: people leave one where the next starts. */
  private paintStairs(layer: Layer, piece: string, { size, stairs, innerStairs, place }: BuildingView, moment: Moment): void {
    const flights = [...stairs.map((flight) => ({ ...flight, name: 'stairs' })), ...innerStairs.map((flight) => ({ ...flight, name: `stairs.inner.${innerStairsStyle(flight.type)}` }))]
    layer.clear()
    for (const { name, x, bottom } of flights) {
      const picture = this.atlas.part(partName(this.atlas, place, name + piece, moment))
      if (!picture) continue
      const y = topOfPair(size, bottom)
      if (bottom % 2 === 0) layer.addPicture(picture, x * CELL_PX, y)
      else layer.addMirrored(picture, x * CELL_PX, y, STAIRS.width * CELL_PX)
    }
    layer.flush()
  }

  /** A few times per second: painted again only when it changes. `isDark`: a garden that is closed or out of reach, by the id of its room. */
  showLamps({ size, greenhouses, rooms }: BuildingView, isDark: (room: number) => boolean): void {
    const lit = greenhouses.filter(({ x, bottom }) => !rooms.some((room) => room.x === x && (room.level === bottom || room.level === bottom + 1) && isDark(room.id)))
    const key = lit.map(({ x, bottom }) => `${x}/${bottom}`).join()
    if (key === this.shownLamps) return
    this.shownLamps = key
    this.paintOnGardens(this.greenhouseLamps, 'greenhouse.lamps.night', { size, greenhouses: lit })
  }

  private paintOnGardens(layer: Layer, name: string, { size, greenhouses }: Pick<BuildingView, 'size' | 'greenhouses'>): void {
    const picture = this.atlas.part(name)
    layer.clear()
    if (picture) for (const { x, bottom } of greenhouses) layer.addPicture(picture, x * CELL_PX, topOfPair(size, bottom))
    layer.flush()
  }

  /** A room paints its own walls and windows: only the slab under it is needed. */
  private paintFloor(layer: Layer, tile: Picture, start: number, end: number, y: number, covers: Uint8Array): void {
    const cuts = this.cutsOf(tile)
    for (let cell = start; cell < end; cell++) {
      const side = cell % FLOOR_TILE_CELLS
      const isWhole = side === 0 && cell + 1 < end && covers[cell] === Cover.None && covers[cell + 1] === Cover.None
      if (isWhole) layer.addPicture(tile, cell++ * CELL_PX, y)
      else if (covers[cell] === Cover.None) layer.add(cuts.halves[side], cell * CELL_PX, y)
      else if (covers[cell] === Cover.Room) layer.add(cuts.slabs[side], cell * CELL_PX, y + ROOM_PX)
    }
  }

  /** Where the cars do not stop, people cross the shaft: they need a floor. */
  private paintFootbridge(layer: Layer, tile: Picture, x: number, cells: number, y: number): void {
    const { slabs } = this.cutsOf(tile)
    for (let cell = x; cell < x + cells; cell++) layer.add(slabs[cell % FLOOR_TILE_CELLS], cell * CELL_PX, y + ROOM_PX)
  }

  private cutsOf(tile: Picture): Cuts {
    const known = this.cuts.get(tile)
    if (known) return known
    const { source, frame } = tile.texture
    const cut = (side: number, top: number) =>
      new Texture({ source, frame: new Rectangle(frame.x + side * CELL_PX, frame.y + top, CELL_PX, frame.height - top) })
    const cuts = { halves: [cut(0, 0), cut(1, 0)], slabs: [cut(0, ROOM_PX), cut(1, ROOM_PX)] }
    this.cuts.set(tile, cuts)
    return cuts
  }

  /** The picture is drawn for the left end, just outside; the right end is its mirror. */
  private paintEnds(layer: Layer, end: Picture, startCell: number, endCell: number, y: number): void {
    const outside = end.offsetX + end.width
    layer.add(end.texture, startCell * CELL_PX - outside, y + end.offsetY)
    layer.add(end.mirrored, endCell * CELL_PX + (outside - end.width - end.offsetX), y + end.offsetY)
  }

  /** Covers the parts of a floor that have nothing above them. */
  private paintRoof(layer: Layer, part: (name: string) => Picture | undefined, { slabs, size, shafts }: BuildingView, level: number, floorY: number): void {
    const roof = part('roof')
    if (!roof || level < size.basements) return
    const { start, end } = slabs[level]
    const above = slabs[level + 1]
    const hasAbove = above && above.end > above.start
    const open: [number, number][] = hasAbove ? [[start, above.start], [above.end, end]] : [[start, end]]
    const bottomOf = (picture: Picture) => floorY - picture.offsetY - picture.height
    for (const [from, to] of open) {
      if (to <= from) continue
      for (let cell = from; cell < to; cell++) layer.addPicture(roof, cell * CELL_PX, bottomOf(roof))
      const edge = part('roof.end')
      if (edge) this.paintEnds(layer, edge, from, to, bottomOf(edge))
      const roofTop = floorY - roof.height
      const hasMachinery = (cell: number) => shafts.some(({ kind, x, top }) => top === level && x < cell + ORNAMENT_CELLS && x + SHAFTS[kind].width > cell)
      for (let cell = from + 2; cell + ORNAMENT_CELLS <= to; cell += ORNAMENT_SPACING) {
        if (hasMachinery(cell)) continue
        const ornament = part(ROOF_ORNAMENTS[hash(cell, level) % ROOF_ORNAMENTS.length])
        if (ornament) layer.add(ornament.texture, cell * CELL_PX, roofTop - ornament.height)
      }
    }
  }
}

/** The top of what covers a level and the one above it. */
const topOfPair = ({ floors, basements }: BuildingView['size'], bottom: number) => (floors + basements - 2 - bottom) * LEVEL_PX

/** For each level, what stands on each cell. */
function coversOf({ rooms, slabs, size }: BuildingView): Uint8Array[] {
  const covers = slabs.map(() => new Uint8Array(size.width))
  for (const { type, x, level } of rooms) {
    for (let step = 0; step < heightOf(type); step++) covers[level + step].fill(step === 0 ? Cover.Room : Cover.UpperRoom, x, x + ROOMS[type].width)
  }
  return covers
}
