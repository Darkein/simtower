import { Rectangle, Texture } from 'pixi.js'
import { HALL_LEVEL_STEP, ROOMS, SHAFTS, STAIRS } from '../data/catalog.ts'
import { heightOf } from '../sim/building.ts'
import { isSameOutline, type Span } from '../sim/outlines.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { FIND_GLOW_PX, PARTITION_PX, innerStairsStyle, partName } from './atlas/parts.ts'
import type { Picture, TowerAtlas } from './atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from './atlas/types.ts'
import { bareFloorsOf } from './bareFloors.ts'
import { wallBrightness } from './clearedShare.ts'
import { FacadeView } from './facadeView.ts'
import { CROWNS, crownSpan, facadeAt } from './facades.ts'
import { hash } from './hash.ts'
import { Layer, WHITE, colorFrom, colorOf } from './layer.ts'
import { RuinView, repairsColor, type Look } from './ruinView.ts'

const FLOOR_TILE_CELLS = 2
const ROOF_ORNAMENTS = ['roof.tank', 'roof.antenna', 'roof.vent', 'roof.skylight']
/** Cells of roof for one ornament. */
const ORNAMENT_SPACING = 9
const ORNAMENT_CELLS = 4
/** Width of the picture of an old stairwell. */
const STAIRWELL_CELLS = 2
/** The day leaves the glass in the last part of the dusk, one over this. */
const GLASS_FADE = 4
const PLAIN = { floor: { day: 0xcdc7b9, night: 0x24211e }, slab: { day: 0xfbf5e4, night: 0x5c554c }, shaft: { day: 0x5d5648, night: 0x0c0806 } }
/** The light around a find breathes, slowly. The day leaves little of it. */
const GLOW = { ms: 3600, faint: 0.6, day: 0.35 }

/** A stairwell has its own walls too, but its floor is the one of its building. */
const Cover = { None: 0, Room: 1, UpperRoom: 2, Stairwell: 3 } as const

/** Pieces of a floor tile, for its left and right cells. */
interface Cuts {
  halves: Texture[]
  /** Without their slab. */
  walls: Texture[]
  slabs: Texture[]
}

type Moment = 'day' | 'night'

/** Everything that only changes when something is built: floors, rubble, outer walls, roofs, shafts, stairs, greenhouses. */
export class StructureView {
  readonly day = new Layer(true)
  readonly night = new Layer(true)
  /** Walls and roofs, in the light of the sky. */
  readonly outsideDay = new Layer(true)
  readonly outsideNight = new Layer(true)
  /** Around the finds, day and night. */
  readonly findLight = new Layer(true)
  /** In old buildings: the arcades over the rooms of the ground floor, and the walls that close a room beside a bare floor. */
  readonly arcadesDay = new Layer(true)
  readonly arcadesNight = new Layer(true)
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
  /** The sun in ruined floors. */
  readonly rays = new Layer(true)
  private readonly atlas: TowerAtlas
  private readonly facades: FacadeView
  private readonly ruins: RuinView
  private readonly cuts = new Map<Picture, Cuts>()
  private shownLamps: string | undefined

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
    this.facades = new FacadeView(atlas)
    this.ruins = new RuinView(atlas)
  }

  /** The night is painted over the day. */
  setLight(night: number, sky: number, cloudCover: number): void {
    for (const { container } of [this.day, this.outsideDay, this.arcadesDay, this.greenhousesDay, this.stairsDay, this.railDay]) container.visible = night < 1
    // Glass lets the day through: it must be gone before the night is whole.
    for (const { container } of [this.greenhousesDay, this.stairsDay, this.railDay]) container.alpha = Math.min(1, (1 - night) * GLASS_FADE)
    for (const { container } of [this.night, this.outsideNight, this.arcadesNight, this.greenhousesNight, this.greenhouseLamps, this.stairsNight, this.railNight]) {
      container.visible = night > 0
      container.alpha = night
    }
    this.outsideDay.container.tint = sky
    this.ruins.lightRays(this.rays, night, sky, cloudCover)
  }

  glowFinds(now: number, night: number, hasMotion: boolean): void {
    const breath = hasMotion ? 1 - (1 - GLOW.faint) * (0.5 + 0.5 * Math.cos((now / GLOW.ms) * Math.PI * 2)) : 1
    this.findLight.container.alpha = breath * (GLOW.day + (1 - GLOW.day) * night)
  }

  show(view: BuildingView): void {
    this.shownLamps = undefined
    this.paint(this.day, this.outsideDay, view, 'day')
    this.paint(this.night, this.outsideNight, view, 'night')
    this.paintFindLight(view)
    this.ruins.paintRays(this.rays, view)
    this.paintArcades(this.arcadesDay, view, 'day')
    this.paintArcades(this.arcadesNight, view, 'night')
    this.paintOnGardens(this.greenhousesDay, 'greenhouse.day', view)
    this.paintOnGardens(this.greenhousesNight, 'greenhouse.night', view)
    this.paintStairs(this.stairsDay, '', view, 'day')
    this.paintStairs(this.stairsNight, '', view, 'night')
    this.paintStairs(this.railDay, '.rail', view, 'day')
    this.paintStairs(this.railNight, '.rail', view, 'night')
  }

  private paint(layer: Layer, outside: Layer, view: BuildingView, moment: Moment): void {
    const { size, spans, shafts, place } = view
    const topLevel = size.floors + size.basements - 1
    const topOf = (level: number) => (topLevel - level) * LEVEL_PX
    const part = (name: string) => this.atlas.part(partName(this.atlas, place, name, moment))
    const covers = coversOf(view)
    layer.clear()
    outside.clear()
    this.paintStairwells(layer, view, covers, moment)
    // What stands on a repaired floor would let its windows show through at dusk.
    const isBare = (x: number, level: number) => covers[level][x] === Cover.None && !isUnderShaft(view, x, level)
    spans.forEach((onLevel, level) => {
      const floor = level - size.basements
      const y = topOf(level)
      const kind = floor < 0 ? 'floor.basement' : floor % HALL_LEVEL_STEP === 0 ? 'floor.hall' : 'floor'
      const tile = part(kind) ?? part('floor')
      const wall = floor < 0 ? (part('wall.basement') ?? part('wall')) : part('wall')
      for (const span of onLevel) {
        const { start, end } = span
        const facade = facadeAt(view, start)
        if (facade) {
          this.paintFloor(layer, (cell) => this.ruins.wallAt(view, cell, level, isBare, moment), start, end, y, covers[level], this.ruins.slabColor(view, start, level, moment))
          this.facades.paintFronts(outside, facade, view, level, span, y, moment)
          for (const { from, to } of openParts(view, level, span)) this.facades.paintRoof(outside, facade, view, level, { start: from, end: to }, y, moment)
          continue
        }
        const look = tile && { tile, color: WHITE }
        if (look) this.paintFloor(layer, () => look, start, end, y, covers[level], WHITE)
        else {
          layer.addRectangle(start * CELL_PX, y, (end - start) * CELL_PX, LEVEL_PX, colorFrom(PLAIN.floor[moment]))
          layer.addRectangle(start * CELL_PX, y + LEVEL_PX - 6, (end - start) * CELL_PX, 1, colorFrom(PLAIN.slab[moment]))
        }
        const brightness = wallBrightness(view, start)
        const color = brightness === 1 ? WHITE : colorOf(brightness, brightness, brightness)
        if (wall) this.paintEnds(outside, wall, start, end, y, color)
        this.paintRoof(outside, part, view, level, span, y, color)
      }
    })
    this.ruins.paintRepairs(layer, view, isBare, moment)
    this.paintHeaps(layer, view, moment)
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
      if (machinery && !spanAbove(view, x, top) && !isInCrown(view, x, SHAFTS[kind].width, top)) outside.addPicture(machinery, x * CELL_PX, topOf(top + 1))
    }
    layer.flush()
    outside.flush()
  }

  /** An old stairwell shows from top to bottom of its building, as long as nothing takes its place. */
  private paintStairwells(layer: Layer, view: BuildingView, covers: readonly Uint8Array[], moment: Moment): void {
    const picture = this.atlas.part(partName(this.atlas, view.place, 'stairwell', moment))
    if (!picture) return
    const repairs = this.atlas.part('old.stairwell')
    const { ruined } = bareFloorsOf(view)
    const topLevel = view.spans.length - 1
    for (const { x, width, bottom, top } of view.freeAtStart ?? []) {
      if (top === bottom) continue
      for (let level = bottom; level <= top; level++) {
        for (let cell = x; cell + STAIRWELL_CELLS <= x + width; cell += STAIRWELL_CELLS) {
          if (covers[level].subarray(cell, cell + STAIRWELL_CELLS).some((cover) => cover !== Cover.None)) continue
          covers[level].fill(Cover.Stairwell, cell, cell + STAIRWELL_CELLS)
          // It would show through an elevator at dusk.
          if (view.shafts.some((shaft) => level >= shaft.bottom && level <= shaft.top && shaft.x < cell + STAIRWELL_CELLS && shaft.x + SHAFTS[shaft.kind].width > cell)) continue
          const isRepaired = [cell - 1, cell + STAIRWELL_CELLS].every((beside) => !ruined[level][beside])
          const pieces = [[picture, this.ruins.stairwellColor(view, cell, level, moment, isRepaired)], ...(repairs && isRepaired && level >= view.size.basements && facadeAt(view, cell) ? [[repairs, repairsColor(moment)] as const] : [])] as const
          for (const [piece, color] of pieces) {
            if (level % 2 === 0) layer.addPicture(piece, cell * CELL_PX, (topLevel - level) * LEVEL_PX, color)
            else layer.addMirrored(piece, cell * CELL_PX, (topLevel - level) * LEVEL_PX, STAIRWELL_CELLS * CELL_PX, color)
          }
        }
      }
    }
  }

  /** At the back of their floor: people walk in front of them. */
  private paintHeaps(layer: Layer, view: BuildingView, moment: Moment): void {
    for (const heap of view.heaps ?? []) {
      const y = (view.spans.length - 1 - heap.level) * LEVEL_PX
      if (heap.find) this.ruins.paintFind(layer, view, heap, y, moment)
      else this.ruins.paintHeap(layer, view, heap, y, moment)
    }
  }

  /** Not under the upper floor of a tall room, which has no ceiling there. */
  private paintArcades(layer: Layer, view: BuildingView, moment: Moment): void {
    const level = view.size.basements
    const covers = coversOf(view)
    layer.clear()
    this.paintRoomEnds(layer, view, covers, moment)
    for (const { start, end } of view.spans[level]) {
      const facade = facadeAt(view, start)
      if (!facade) continue
      const [picture, color] = [this.atlas.part('front.arcade'), this.facades.colorOf(facade, view, start, level, moment)]
      if (!picture) return
      const { halves } = this.cutsOf(picture)
      for (let cell = start; cell < end; cell++) {
        if (covers[level][cell] !== Cover.Room || covers[level + 1]?.[cell] === Cover.UpperRoom) continue
        layer.add(halves[cell % FLOOR_TILE_CELLS], cell * CELL_PX, (view.spans.length - 1 - level) * LEVEL_PX, color)
      }
    }
    layer.flush()
  }

  private paintRoomEnds(layer: Layer, view: BuildingView, covers: readonly Uint8Array[], moment: Moment): void {
    const picture = this.atlas.part(partName(this.atlas, view.place, 'partition', moment))
    if (!picture) return
    view.spans.forEach((onLevel, level) => {
      const isRoom = (cell: number) => covers[level][cell] === Cover.Room || covers[level][cell] === Cover.UpperRoom
      for (const { start, end } of onLevel) {
        if (!facadeAt(view, start)) continue
        for (let cell = start + 1; cell < end; cell++) {
          if (isRoom(cell) === isRoom(cell - 1) || isUnderShaft(view, isRoom(cell) ? cell - 1 : cell, level)) continue
          layer.addPicture(picture, cell * CELL_PX - PARTITION_PX / 2, (view.spans.length - 1 - level) * LEVEL_PX)
        }
      }
    })
  }

  private paintFindLight(view: BuildingView): void {
    const glow = this.atlas.part('find.glow')
    this.findLight.clear()
    for (const { x, level, width, find } of view.heaps ?? []) {
      if (find && glow) this.findLight.addPicture(glow, (x + width / 2) * CELL_PX - FIND_GLOW_PX.width / 2, (view.spans.length - 0.5 - level) * LEVEL_PX - FIND_GLOW_PX.height / 2)
    }
    this.findLight.flush()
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
  private paintFloor(layer: Layer, lookAt: (cell: number) => Look | undefined, start: number, end: number, y: number, covers: Uint8Array, slabColor: number): void {
    // Every tile of a floor has the same slab.
    const first = lookAt(start)
    if (!first) return
    for (let cell = start; cell < end; cell++) {
      if (covers[cell] === Cover.UpperRoom) continue
      const isBare = covers[cell] === Cover.None
      const { tile, color } = (isBare && lookAt(cell)) || first
      const side = cell % FLOOR_TILE_CELLS
      const cuts = this.cutsOf(tile)
      const other = isBare && side === 0 && cell + 1 < end && covers[cell + 1] === Cover.None ? lookAt(cell + 1) : undefined
      if (isBare && color === slabColor && other?.tile === tile && other.color === color) {
        layer.addPicture(tile, cell++ * CELL_PX, y, color)
        continue
      }
      if (isBare && color === slabColor) layer.add(cuts.halves[side], cell * CELL_PX, y, color)
      else {
        // One beside the other: at dusk, one over the other would be darker than the rest of the slab.
        if (isBare) layer.add(cuts.walls[side], cell * CELL_PX, y, color)
        layer.add(cuts.slabs[side], cell * CELL_PX, y + ROOM_PX, slabColor)
      }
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
    const cut = (top: number, bottom = frame.height) =>
      [0, 1].map((side) => new Texture({ source, frame: new Rectangle(frame.x + side * CELL_PX, frame.y + top, CELL_PX, bottom - top) }))
    const cuts = { halves: cut(0), walls: cut(0, ROOM_PX), slabs: cut(ROOM_PX) }
    this.cuts.set(tile, cuts)
    return cuts
  }

  /** The picture is drawn for the left end, just outside; the right end is its mirror. */
  private paintEnds(layer: Layer, end: Picture, startCell: number, endCell: number, y: number, color: number): void {
    const outside = end.offsetX + end.width
    layer.add(end.texture, startCell * CELL_PX - outside, y + end.offsetY, color)
    layer.add(end.mirrored, endCell * CELL_PX + (outside - end.width - end.offsetX), y + end.offsetY, color)
  }

  /** Covers the parts of a floor that have nothing above them. */
  private paintRoof(layer: Layer, part: (name: string) => Picture | undefined, view: BuildingView, level: number, span: Span, floorY: number, color: number): void {
    const roof = part('roof')
    if (!roof) return
    const bottomOf = (picture: Picture) => floorY - picture.offsetY - picture.height
    for (const { from, to } of openParts(view, level, span)) {
      for (let cell = from; cell < to; cell++) layer.addPicture(roof, cell * CELL_PX, bottomOf(roof), color)
      const edge = part('roof.end')
      if (edge) this.paintEnds(layer, edge, from, to, bottomOf(edge), color)
      const roofTop = floorY - roof.height
      const hasMachinery = (cell: number) => view.shafts.some(({ kind, x, top }) => top === level && x < cell + ORNAMENT_CELLS && x + SHAFTS[kind].width > cell)
      for (let cell = from + 2; cell + ORNAMENT_CELLS <= to; cell += ORNAMENT_SPACING) {
        if (hasMachinery(cell)) continue
        const ornament = part(ROOF_ORNAMENTS[hash(cell, level) % ROOF_ORNAMENTS.length])
        if (ornament) layer.add(ornament.texture, cell * CELL_PX, roofTop - ornament.height, color)
      }
    }
  }
}

/** The top of what covers a level and the one above it. */
const topOfPair = ({ floors, basements }: BuildingView['size'], bottom: number) => (floors + basements - 2 - bottom) * LEVEL_PX

/** What is built of the next level, in the building of this cell. */
const spanAbove = (view: BuildingView, x: number, level: number): Span | undefined => view.spans[level + 1]?.find(({ start }) => isSameOutline(view, start, x))

/** The parts of a floor that have nothing above them. */
function openParts(view: BuildingView, level: number, { start, end }: Span): { from: number; to: number }[] {
  if (level < view.size.basements) return []
  const above = spanAbove(view, start, level)
  const parts = above ? [{ from: start, to: above.start }, { from: above.end, to: end }] : [{ from: start, to: end }]
  return parts.filter(({ from, to }) => to > from)
}

const isUnderShaft = ({ shafts }: BuildingView, cell: number, level: number): boolean =>
  shafts.some(({ kind, x, bottom, top }) => level >= bottom && level <= top && cell >= x && cell < x + SHAFTS[kind].width)

/** Does the crown of its building hold the machinery of an elevator that ends here? */
function isInCrown(view: BuildingView, x: number, width: number, level: number): boolean {
  const crown = facadeAt(view, x)?.crown
  const span = view.spans[level].find(({ start, end }) => x >= start && x < end)
  if (!crown || !CROWNS[crown].isWhole || !span) return false
  const under = crownSpan(view, level, span)
  return under !== undefined && x >= under.start && x + width <= under.end
}

/** For each level, what stands on each cell. */
function coversOf({ rooms, spans, size }: BuildingView): Uint8Array[] {
  const covers = spans.map(() => new Uint8Array(size.width))
  for (const { type, x, level } of rooms) {
    for (let step = 0; step < heightOf(type); step++) covers[level + step].fill(step === 0 ? Cover.Room : Cover.UpperRoom, x, x + ROOMS[type].width)
  }
  return covers
}
