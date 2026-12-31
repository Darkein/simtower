import { Container } from 'pixi.js'
import { HALL_LEVEL_STEP, ROOMS, SHAFTS, roomSpec } from '../data/catalog.ts'
import { heightOf } from '../sim/building.ts'
import { at, timeOfDay } from '../sim/time.ts'
import type { BuildingView, HeapView, Snapshot } from '../worker/protocol.ts'
import { MAX_CARS_PER_SHAFT } from '../worker/protocol.ts'
import type { TowerAtlas } from './atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { FAR_CROWN_STEP } from './atlas/parts.ts'
import { TILE_CELLS, bareFloorsOf, findLeft, isTileLit } from './bareFloors.ts'
import { wallBrightness } from './clearedShare.ts'
import { CROWNS, EAVES_PX, FACE_PX, Face, crownSpan, faceAt, facadeAt, floorFaceAt, topOf, wornColor, type Facade } from './facades.ts'
import { hash } from './hash.ts'
import { Layer, colorOf } from './layer.ts'
import type { PlacedRoom } from './placedRooms.ts'
import { farColor, isVisible, type VisibleArea } from './roomsView.ts'
import { linesOf } from './ruinLife.ts'

type Color = readonly [number, number, number]

const WALLS: { day: Color; night: Color } = { day: [0.85, 0.81, 0.71], night: [0.102, 0.075, 0.063] }
const SHAFT: { day: Color; night: Color } = { day: [0.36, 0.34, 0.28], night: [0.047, 0.031, 0.024] }
/** Heaps are dark, the old stairwells that lead up between them are light. */
const RUBBLE: { day: Color; night: Color } = { day: [0.4, 0.33, 0.26], night: [0.055, 0.042, 0.036] }
const STAIRWELL: { day: Color; night: Color } = { day: [0.95, 0.91, 0.81], night: [0.26, 0.21, 0.155] }
/** The wall that a find brings with it in a tower without old walls. */
const FIND: { day: Color; night: Color } = { day: [0.76, 0.67, 0.54], night: [0.27, 0.24, 0.25] }
const FIND_MOON: Color = [0.62, 0.58, 0.6]
const FIND_COLORS = {
  sky: [0.55, 0.72, 0.75], gold: [0.82, 0.71, 0.45], hills: [0.55, 0.63, 0.4], robes: [[0.74, 0.29, 0.21], [0.27, 0.44, 0.61], [0.88, 0.65, 0.27], [0.94, 0.89, 0.79]],
  stone: [0.9, 0.84, 0.75], soot: [0.16, 0.1, 0.08], fire: [1, 0.6, 0.24], night: [0.2, 0.36, 0.52], lamp: [1, 0.85, 0.54],
} satisfies Record<string, Color | Color[]>
const FLIGHT: { day: Color; night: Color } = { day: [0.97, 0.94, 0.86], night: [0.5, 0.42, 0.33] }
const INNER_FLIGHT: { day: Color; night: Color } = { day: [0.63, 0.5, 0.33], night: [0.4, 0.3, 0.2] }
const CAR: { day: Color; night: Color } = { day: [0.9, 0.83, 0.66], night: [0.73, 0.55, 0.31] }
const HALL_LINE: { day: Color; night: Color } = { day: [0.65, 0.49, 0.22], night: [0.9, 0.76, 0.47] }
const FLOOR_LINE: { day: Color; night: Color } = { day: [0.62, 0.57, 0.47], night: [0.2, 0.14, 0.1] }
/** Around the walls, so that the tower stands out from the buildings behind. */
const OUTLINE: Color = [0.082, 0.047, 0.027]
const WINDOW: Color = [1, 0.81, 0.53]
const GLASS: Color = [0.27, 0.35, 0.39]
const GLASS_OPACITY = 0.6
/** Lamps are on, and in the evening walls are dark, long before the sky is: from this darkness. */
const NIGHT_FROM = 0.33
/** How much rooms lean towards the color of the walls, so that nothing but the problems stands out. */
const CALM_SHARE = 0.25
const DIM_SHARE = 0.45
const WINDOW_SPACING_PX = 22
const WINDOW_PX = { width: 9, height: 20, top: 16 }
const WALL_PX = 12
const OUTLINE_PX = 8
const FLOOR_LINE_PX = 4
const HALL_LINE_PX = 6
/** A heap and the next one can be told apart. */
const HEAP_GAP_PX = 3
/** Old fronts from afar. */
const TILES: Color = [0.76, 0.38, 0.23]
const SHUTTERS: Color = [0.2, 0.44, 0.32]
const FLOWERS: Color = [0.91, 0.36, 0.3]
const OPENING: { day: Color; night: Color } = { day: [0.2, 0.15, 0.14], night: [0.05, 0.05, 0.08] }
const PANE: { day: Color; night: Color } = { day: [0.58, 0.75, 0.83], night: [0.12, 0.17, 0.3] }
const FRAME: Color = [0.92, 0.87, 0.78]
/** Bare floors are deeper than the front that is cut open around them. */
const BARE_LIGHT = { ruined: 0.72, repaired: 0.86 }
const CELLAR: { day: Color; night: Color } = { day: [0.24, 0.18, 0.16], night: [0.09, 0.07, 0.08] }
const CLEAN_CELLAR: { day: Color; night: Color } = { day: [0.48, 0.41, 0.35], night: [0.17, 0.15, 0.17] }
const OLD_PILE: { day: Color; night: Color } = { day: [0.55, 0.41, 0.32], night: [0.27, 0.2, 0.2] }
/** What the night leaves of a color of the day. */
const MOON: Color = [0.42, 0.44, 0.56]
const LINEN: Color[] = [[0.95, 0.93, 0.87], [0.82, 0.32, 0.25], [0.42, 0.58, 0.72], [0.94, 0.8, 0.5]]
const ROOF_STEPS = { px: 10, count: 4 }
const FLIGHT_STEPS = 8
const FLIGHT_STEP_PX = LEVEL_PX / FLIGHT_STEPS

interface FarFrame {
  view: BuildingView
  rooms: readonly PlacedRoom[]
  area: VisibleArea
  tick: number
  /** Darkness of the sky. */
  night: number
  /** Color of the open air, 0xRRGGBB. */
  sky: number
  snapshot: Snapshot | undefined
}

/** The tower when a floor is only a few pixels high: flat calm colors, windows, the cars. */
export class FarView {
  readonly container = new Container()
  private readonly walls = new Layer()
  private readonly rooms = new Layer()
  /** Behind the roofs. */
  private readonly crowns = new Layer()
  private readonly atlas: TowerAtlas
  private lines: { view?: BuildingView; found: ReturnType<typeof linesOf> } = { found: [] }
  private bare: { view?: BuildingView } & ReturnType<typeof bareOf> = { runs: [], windows: [] }

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
    this.container.addChild(this.crowns.container, this.walls.container, this.rooms.container)
  }

  draw({ view, rooms, area, tick, night: skyNight, sky, snapshot }: FarFrame): void {
    const lamps = Math.min(1, skyNight / NIGHT_FROM)
    const night = timeOfDay(tick) < at(12) ? skyNight : lamps
    // The night colors already hold the light of the night.
    const air = [16, 8, 0].map((shift) => ((sky >> shift) & 255) / 255).map((channel) => channel + (1 - channel) * night) as unknown as Color
    const topLevel = view.size.floors + view.size.basements - 1
    const topOfLevel = (level: number) => (topLevel - level) * LEVEL_PX
    const wall = lit(between(WALLS, night), air)
    const hallColor = colorOf(...lit(between(HALL_LINE, night), air))
    const floorColor = colorOf(...lit(between(FLOOR_LINE, night), air))
    const shaftColor = colorOf(...lit(between(SHAFT, night), air))
    const outlineColor = colorOf(...OUTLINE)
    this.crowns.clear()
    this.walls.clear()
    this.rooms.clear()
    const built = view.spans.flatMap((onLevel, level) => onLevel.map((span) => ({ ...span, level })))
    const outer = WALL_PX + OUTLINE_PX
    for (const { start, end, level } of built) {
      const side = facadeAt(view, start) ? FACE_PX + OUTLINE_PX : outer
      this.walls.addRectangle(start * CELL_PX - side, topOfLevel(level) - OUTLINE_PX, (end - start) * CELL_PX + side * 2, LEVEL_PX + OUTLINE_PX * 2, outlineColor)
    }
    for (const { start, end, level } of built) {
      const facade = facadeAt(view, start)
      if (facade) {
        this.drawFront(view, facade, { start, end, level }, topOfLevel(level), night, lamps, air)
        continue
      }
      const brightness = wallBrightness(view, start)
      this.walls.addRectangle(start * CELL_PX - WALL_PX, topOfLevel(level), (end - start) * CELL_PX + WALL_PX * 2, LEVEL_PX, colorOf(wall[0] * brightness, wall[1] * brightness, wall[2] * brightness))
      const floor = level - view.size.basements
      const isHall = floor >= 0 && floor % HALL_LEVEL_STEP === 0
      const thickness = isHall ? HALL_LINE_PX : FLOOR_LINE_PX
      const lines = isHall ? this.rooms : this.walls
      lines.addRectangle(start * CELL_PX, topOfLevel(level) + LEVEL_PX - thickness, (end - start) * CELL_PX, thickness, isHall ? hallColor : floorColor)
    }
    this.drawBare(view, topOfLevel, night, lamps, air)
    this.drawHeaps(view, topOfLevel, night, lamps, air)
    for (const { kind, x, bottom, top } of view.shafts) {
      this.walls.addRectangle(x * CELL_PX, topOfLevel(top), SHAFTS[kind].width * CELL_PX, (top - bottom + 1) * LEVEL_PX, shaftColor)
    }
    for (const { left, right, y, luck } of this.linesOf(view)) {
      for (let x = left + 8, index = 0; x + 12 < right; x += 20, index++) this.rooms.addRectangle(x, y + 10, 14, 26, colorOf(...lit(moonlit(LINEN[(luck >> (index * 2)) & 3], night), air)))
    }
    for (const room of rooms) if (isVisible(room, area)) this.drawRoom(room, night, lamps, wall, air)
    this.drawFlights(view.innerStairs, topOfLevel, colorOf(...lit(between(INNER_FLIGHT, night), air)))
    this.drawFlights(view.stairs, topOfLevel, colorOf(...lit(between(FLIGHT, night), air)))
    if (snapshot) this.drawCars(view, snapshot, topOfLevel, colorOf(...lit(between(CAR, night), air)))
    this.crowns.flush()
    this.walls.flush()
    this.rooms.flush()
  }

  /** Asked at every frame: worked out again only when the building changes. */
  private linesOf(view: BuildingView): ReturnType<typeof linesOf> {
    if (this.lines.view !== view) this.lines = { view, found: linesOf(view) }
    return this.lines.found
  }

  /** The face of an old building on one floor, and its roof over the highest one. Its steps back to life are seen from afar. */
  private drawFront(view: BuildingView, facade: Facade, span: { start: number; end: number; level: number }, y: number, night: number, lamps: number, air: Color): void {
    const { start, end, level } = span
    const floor = level - view.size.basements
    const face = floorFaceAt(view, start, level)
    const own = lit(moonlit(wornColor(facade.color, face), night), air)
    const [left, right] = [start * CELL_PX, end * CELL_PX]
    const shade = floor < 0 ? 0.45 : 1
    this.walls.addRectangle(left - FACE_PX, y, right - left + FACE_PX * 2, LEVEL_PX, colorOf(own[0] * shade, own[1] * shade, own[2] * shade))
    // Rooms are deeper than the front that is cut open around them.
    this.walls.addRectangle(left, y, right - left, LEVEL_PX - FLOOR_LINE_PX, colorOf(own[0] * shade * 0.8, own[1] * shade * 0.8, own[2] * shade * 0.8))
    if (floor < 0) return
    const opening = colorOf(...lit(between(OPENING, night), air))
    const shutters = colorOf(...lit(moonlit(SHUTTERS, night), air))
    const flowers = colorOf(...lit(moonlit(FLOWERS, night), air))
    for (const x of [left - FACE_PX, right]) {
      const isLit = face >= Face.Painted && lamps > 0.05 && hash(x, level) % 2 === 0
      this.walls.addRectangle(x + 13, y + 15, 14, 30, isLit ? colorOf(...WINDOW, lamps) : opening)
      if (face >= Face.Shutters) for (const side of [x + 3, x + 28]) this.walls.addRectangle(side, y + 13, 9, 33, shutters)
      if (face >= Face.Flowers) this.walls.addRectangle(x + 5, y + 46, 30, 7, flowers)
    }
    const top = topOf(view, start)
    if (top?.level !== level) return
    const roofFace = faceAt(view, start, level)
    this.drawRoof(view, facade, top, y, roofFace, lit(moonlit(wornColor(facade.color, roofFace), night), air), night, air)
  }

  private drawRoof(view: BuildingView, facade: Facade, top: { start: number; end: number; level: number }, y: number, face: number, own: Color, night: number, air: Color): void {
    const dull = face < Face.Painted ? 0.7 : 1
    const tile = lit(moonlit(TILES, night), air)
    const [left, right] = [top.start * CELL_PX - FACE_PX - EAVES_PX, top.end * CELL_PX + FACE_PX + EAVES_PX]
    const outline = colorOf(...OUTLINE)
    const under = crownSpan(view, top.level, top)
    const crown = facade.crown && CROWNS[facade.crown]
    if (facade.roof === 'tiles') {
      for (const margin of [OUTLINE_PX, 0]) {
        for (let step = 0; step < ROOF_STEPS.count; step++) {
          const inset = step * ROOF_STEPS.px * 1.1
          const light = dull * (1 - 0.07 * (step % 2))
          this.walls.addRectangle(left + inset - margin, y - (step + 1) * ROOF_STEPS.px - margin, right - left - inset * 2 + margin * 2, ROOF_STEPS.px + margin, margin ? outline : colorOf(tile[0] * light, tile[1] * light, tile[2] * light))
        }
      }
    } else if (!crown?.isWhole) {
      this.walls.addRectangle(left - OUTLINE_PX / 2, y - 34, right - left + OUTLINE_PX, 34, outline)
      this.walls.addRectangle(left, y - 28, right - left, 6, colorOf(...own))
      this.walls.addRectangle(left, y - 8, right - left, 8, colorOf(...own))
      for (let x = left + 4; x < right; x += 24) this.walls.addRectangle(x, y - 22, 12, 14, colorOf(...own))
    }
    if (!crown || !under) return
    const foot = y - (crown.isWhole ? 0 : 12)
    for (const [part, color] of [['wall', colorOf(...own)], ['detail', colorOf(...lit(moonlit([dull, dull, dull], night), air))]] as const) {
      const picture = this.atlas.part(`crown.${facade.crown}.${part}.far`)
      if (picture) this.crowns.add(picture.texture, under.start * CELL_PX + picture.offsetX * FAR_CROWN_STEP, foot - crown.height + picture.offsetY * FAR_CROWN_STEP, color, FAR_CROWN_STEP, FAR_CROWN_STEP)
    }
  }

  private drawRoom(room: PlacedRoom, night: number, lamps: number, wall: Color, air: Color): void {
    const { id, type, x, y, width, height, lamp } = room
    const painted = farColor(room, night)
    const share = CALM_SHARE + DIM_SHARE * (1 - lamp)
    const channel = (shift: number, index: number) => (((painted >>> shift) & 255) / 255) * air[index] * (1 - share) + wall[index] * share
    const color: Color = [channel(0, 0), channel(8, 1), channel(16, 2)]
    this.rooms.addRectangle(x + 4, y + 4, width - 8, height - 12, colorOf(...color))
    if (roomSpec(type).use === 'service') return
    const glass = colorOf(...lit(GLASS, air), GLASS_OPACITY * (1 - night))
    const light = lamps * lamp
    for (let level = 0; level < room.levels; level++) {
      for (let left = 12, index = 0; left + WINDOW_PX.width < width - 8; left += WINDOW_SPACING_PX, index++) {
        const top = y + level * LEVEL_PX + WINDOW_PX.top
        if (night < 1) this.rooms.addRectangle(x + left, top, WINDOW_PX.width, WINDOW_PX.height, glass)
        const luck = hash(id * 8 + level, index) % 100
        if (light < 0.05 || luck > 62) continue
        this.rooms.addRectangle(x + left, top, WINDOW_PX.width, WINDOW_PX.height, colorOf(...WINDOW, light * (0.65 + luck / 180)))
      }
    }
  }

  /** Bare floors of old buildings, bay by bay: black holes in ruin, windows once repaired, that light up in the evening. */
  private drawBare(view: BuildingView, topOf: (level: number) => number, night: number, lamps: number, air: Color): void {
    if (this.bare.view !== view) this.bare = { view, ...bareOf(view) }
    const { basements } = view.size
    for (const { x, width, level, isRuined } of this.bare.runs) {
      const isCellar = level < basements
      const face = faceAt(view, x, level)
      const wall = wornColor(facadeAt(view, x)!.color, isRuined ? Math.min(face, Face.Clean) : Math.max(face, Face.Painted))
      const own = lit(isCellar ? between(isRuined ? CELLAR : CLEAN_CELLAR, night) : moonlit(wall, night), air)
      const shade = isCellar ? 1 : isRuined ? BARE_LIGHT.ruined : BARE_LIGHT.repaired
      this.walls.addRectangle(x * CELL_PX, topOf(level), width * CELL_PX, LEVEL_PX - FLOOR_LINE_PX, colorOf(own[0] * shade, own[1] * shade, own[2] * shade))
    }
    const hole = colorOf(...lit(between(OPENING, night), air))
    const pane = colorOf(...lit(between(PANE, night), air))
    const [frame, door] = [FRAME, SHUTTERS].map((color) => colorOf(...lit(moonlit(color, night), air)))
    for (const { x, level, isRuined, isLit } of this.bare.windows) {
      const [left, y, isStreet] = [x * CELL_PX, topOf(level), level === basements]
      if (isRuined) {
        this.walls.addRectangle(left + 20, y + 12, 24, isStreet ? 36 : 28, hole)
        continue
      }
      this.walls.addRectangle(left + 17, y + 10, 32, isStreet ? 40 : 34, isStreet ? door : frame)
      this.walls.addRectangle(left + 21, y + 14, 24, 26, isLit && lamps > 0.05 ? colorOf(...between({ day: PANE.day, night: WINDOW }, lamps)) : pane)
    }
  }

  /** On the wall of its building, with the few colors that tell it from afar. */
  private drawFind({ find, x, width }: HeapView, y: number, night: number, lamps: number, air: Color): void {
    const left = findLeft(x, width) * CELL_PX
    // Its colors stay a little brighter than what is around.
    const add = (from: number, top: number, length: number, height: number, color: Color, isLamp = false) =>
      this.walls.addRectangle(left + from, y + top, length, height, colorOf(...(isLamp && lamps > 0.05 ? color : lit(between({ day: color, night: lit(color, FIND_MOON) }, night), air))))
    if (find === 'fresco') {
      add(8, 11, 108, 14, FIND_COLORS.sky)
      add(12, 25, 110, 18, FIND_COLORS.gold)
      add(14, 22, 38, 8, FIND_COLORS.hills)
      for (const [index, robe] of FIND_COLORS.robes.entries()) add(58 + index * 13, 20, 9, 23, robe)
    } else if (find === 'fireplace') {
      add(40, 0, 48, 22, FIND_COLORS.stone)
      add(26, 20, 76, 8, FIND_COLORS.stone)
      add(30, 28, 68, 24, FIND_COLORS.stone)
      add(42, 30, 44, 20, FIND_COLORS.soot)
      add(52, 36, 24, 14, FIND_COLORS.fire, true)
    } else {
      for (const bay of [0, 1, 2]) {
        add(10 + bay * 38, 9, 32, 22, FIND_COLORS.night)
        add(22 + bay * 38, 20, 8, 8, FIND_COLORS.lamp, true)
      }
      for (const column of [4, 42, 80, 118]) add(column, 24, 8, 28, FIND_COLORS.stone)
    }
  }

  private drawHeaps(view: BuildingView, topOf: (level: number) => number, night: number, lamps: number, air: Color): void {
    const { freeAtStart = [], heaps = [] } = view
    const [stairwell, rubble, find] = [STAIRWELL, RUBBLE, FIND].map((color) => colorOf(...lit(between(color, night), air)))
    for (const { x, width, bottom, top } of freeAtStart) {
      if (top === bottom) continue
      const facade = facadeAt(view, x)
      // Paler than the walls of its building.
      const own = facade && lit(moonlit(wornColor(facade.color, floorFaceAt(view, x, bottom)).map((channel) => channel + (0.92 - channel) * 0.45) as unknown as Color, night), air)
      this.walls.addRectangle(x * CELL_PX, topOf(top), width * CELL_PX, (top - bottom + 1) * LEVEL_PX - FLOOR_LINE_PX, own ? colorOf(...own) : stairwell)
    }
    const pile = lit(between(OLD_PILE, night), air)
    for (const heap of heaps) {
      const [left, length, y, isOld] = [heap.x * CELL_PX, heap.width * CELL_PX, topOf(heap.level), facadeAt(view, heap.x) !== undefined]
      if (!isOld) this.walls.addRectangle(left + HEAP_GAP_PX, y, length - HEAP_GAP_PX * 2, LEVEL_PX - FLOOR_LINE_PX, heap.find ? find : rubble)
      if (heap.find) this.drawFind(heap, y, night, lamps, air)
      else if (isOld) {
        this.walls.addRectangle(left + 6, y + 48, length - 12, 12, colorOf(...pile))
        this.walls.addRectangle(left + 28, y + 38, length - 56, 10, colorOf(pile[0] * 1.15, pile[1] * 1.15, pile[2] * 1.15))
      }
    }
  }

  private drawFlights(flights: readonly { x: number; bottom: number }[], topOf: (level: number) => number, color: number): void {
    for (const { x, bottom } of flights) {
      for (let step = 0; step < FLIGHT_STEPS; step++) {
        const across = bottom % 2 === 0 ? step : FLIGHT_STEPS - 1 - step
        this.rooms.addRectangle(x * CELL_PX + across * FLIGHT_STEP_PX, topOf(bottom) + LEVEL_PX - (step + 1) * FLIGHT_STEP_PX, FLIGHT_STEP_PX, FLIGHT_STEP_PX, color)
      }
    }
  }

  private drawCars(view: BuildingView, { carLevel }: Snapshot, topOf: (level: number) => number, color: number): void {
    for (const { id, kind, x, carCount } of view.shafts) {
      for (let car = 0; car < carCount; car++) {
        const level = carLevel[id * MAX_CARS_PER_SHAFT + car]
        this.rooms.addRectangle(x * CELL_PX + 10, topOf(level) + 10, SHAFTS[kind].width * CELL_PX - 20, LEVEL_PX - 22, color)
      }
    }
  }
}

const lit = (color: Color, air: Color): Color => [color[0] * air[0], color[1] * air[1], color[2] * air[2]]

/** A color of the day, as the night leaves it. */
const moonlit = (color: Color, night: number): Color => between({ day: color, night: lit(color, MOON) }, night)

const between = ({ day, night }: { day: Color; night: Color }, share: number): Color => [
  day[0] + (night[0] - day[0]) * share, day[1] + (night[1] - day[1]) * share, day[2] + (night[2] - day[2]) * share,
]

interface BareRun { x: number; width: number; level: number; isRuined: boolean }
interface BareWindow { x: number; level: number; isRuined: boolean; isLit: boolean }

/** What is seen of the floors of old buildings where nothing is built. */
function bareOf(view: BuildingView): { runs: BareRun[]; windows: BareWindow[] } {
  const { ruined, blank } = bareFloorsOf(view)
  const isTaken = view.spans.map(() => new Uint8Array(view.size.width))
  for (const { type, x, level } of view.rooms) for (let step = 0; step < heightOf(type); step++) isTaken[level + step].fill(1, x, x + ROOMS[type].width)
  for (const { kind, x, bottom, top } of view.shafts) for (let level = bottom; level <= top; level++) isTaken[level].fill(1, x, x + SHAFTS[kind].width)
  const [runs, windows]: [BareRun[], BareWindow[]] = [[], []]
  view.spans.forEach((onLevel, level) => {
    for (const { start, end } of onLevel) {
      if (!facadeAt(view, start)) continue
      for (let x = start; x < end; x++) {
        if (isTaken[level][x]) continue
        const isRuined = ruined[level][x] === 1
        const last = runs.at(-1)
        if (last?.level === level && last.x + last.width === x && last.isRuined === isRuined) last.width++
        else runs.push({ x, width: 1, level, isRuined })
        const isWhole = x % TILE_CELLS === 0 && x + 1 < end && !isTaken[level][x + 1] && !blank[level][x]
        if (isWhole && level >= view.size.basements) windows.push({ x, level, isRuined: isRuined || ruined[level][x + 1] === 1, isLit: isTileLit(x, level) })
      }
    }
  })
  return { runs, windows }
}
