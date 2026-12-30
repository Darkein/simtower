import { Container } from 'pixi.js'
import { HALL_LEVEL_STEP, SHAFTS, roomSpec } from '../data/catalog.ts'
import { at, timeOfDay } from '../sim/time.ts'
import type { BuildingView, Snapshot } from '../worker/protocol.ts'
import { MAX_CARS_PER_SHAFT } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { wallBrightness } from './clearedShare.ts'
import { hash } from './hash.ts'
import { Layer, colorOf } from './layer.ts'
import type { PlacedRoom } from './placedRooms.ts'
import { farColor, isVisible, type VisibleArea } from './roomsView.ts'

type Color = readonly [number, number, number]

const WALLS: { day: Color; night: Color } = { day: [0.85, 0.81, 0.71], night: [0.102, 0.075, 0.063] }
const SHAFT: { day: Color; night: Color } = { day: [0.36, 0.34, 0.28], night: [0.047, 0.031, 0.024] }
/** Heaps are dark, the old stairwells that lead up between them are light. */
const RUBBLE: { day: Color; night: Color } = { day: [0.4, 0.33, 0.26], night: [0.055, 0.042, 0.036] }
const STAIRWELL: { day: Color; night: Color } = { day: [0.95, 0.91, 0.81], night: [0.26, 0.21, 0.155] }
const FIND: { day: Color; night: Color } = { day: [1, 0.76, 0.33], night: [1, 0.78, 0.4] }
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

  constructor() {
    this.container.addChild(this.walls.container, this.rooms.container)
  }

  draw({ view, rooms, area, tick, night: skyNight, sky, snapshot }: FarFrame): void {
    const lamps = Math.min(1, skyNight / NIGHT_FROM)
    const night = timeOfDay(tick) < at(12) ? skyNight : lamps
    // The night colors already hold the light of the night.
    const air = [16, 8, 0].map((shift) => ((sky >> shift) & 255) / 255).map((channel) => channel + (1 - channel) * night) as unknown as Color
    const topLevel = view.size.floors + view.size.basements - 1
    const topOf = (level: number) => (topLevel - level) * LEVEL_PX
    const wall = lit(between(WALLS, night), air)
    const hallColor = colorOf(...lit(between(HALL_LINE, night), air))
    const floorColor = colorOf(...lit(between(FLOOR_LINE, night), air))
    const shaftColor = colorOf(...lit(between(SHAFT, night), air))
    const outlineColor = colorOf(...OUTLINE)
    this.walls.clear()
    this.rooms.clear()
    const built = view.spans.flatMap((onLevel, level) => onLevel.map((span) => ({ ...span, level })))
    const outer = WALL_PX + OUTLINE_PX
    for (const { start, end, level } of built) {
      this.walls.addRectangle(start * CELL_PX - outer, topOf(level) - OUTLINE_PX, (end - start) * CELL_PX + outer * 2, LEVEL_PX + OUTLINE_PX * 2, outlineColor)
    }
    for (const { start, end, level } of built) {
      const brightness = wallBrightness(view, start)
      this.walls.addRectangle(start * CELL_PX - WALL_PX, topOf(level), (end - start) * CELL_PX + WALL_PX * 2, LEVEL_PX, colorOf(wall[0] * brightness, wall[1] * brightness, wall[2] * brightness))
      const floor = level - view.size.basements
      const isHall = floor >= 0 && floor % HALL_LEVEL_STEP === 0
      const thickness = isHall ? HALL_LINE_PX : FLOOR_LINE_PX
      const lines = isHall ? this.rooms : this.walls
      lines.addRectangle(start * CELL_PX, topOf(level) + LEVEL_PX - thickness, (end - start) * CELL_PX, thickness, isHall ? hallColor : floorColor)
    }
    this.drawHeaps(view, topOf, [STAIRWELL, RUBBLE, FIND].map((color) => colorOf(...lit(between(color, night), air))))
    for (const { kind, x, bottom, top } of view.shafts) {
      this.walls.addRectangle(x * CELL_PX, topOf(top), SHAFTS[kind].width * CELL_PX, (top - bottom + 1) * LEVEL_PX, shaftColor)
    }
    for (const room of rooms) if (isVisible(room, area)) this.drawRoom(room, night, lamps, wall, air)
    this.drawFlights(view.innerStairs, topOf, colorOf(...lit(between(INNER_FLIGHT, night), air)))
    this.drawFlights(view.stairs, topOf, colorOf(...lit(between(FLIGHT, night), air)))
    if (snapshot) this.drawCars(view, snapshot, topOf, colorOf(...lit(between(CAR, night), air)))
    this.walls.flush()
    this.rooms.flush()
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

  private drawHeaps({ freeAtStart = [], heaps = [] }: BuildingView, topOf: (level: number) => number, [stairwell, rubble, find]: number[]): void {
    for (const { x, width, bottom, top } of freeAtStart) {
      if (top > bottom) this.walls.addRectangle(x * CELL_PX, topOf(top), width * CELL_PX, (top - bottom + 1) * LEVEL_PX - FLOOR_LINE_PX, stairwell)
    }
    for (const heap of heaps) this.walls.addRectangle(heap.x * CELL_PX + HEAP_GAP_PX, topOf(heap.level), heap.width * CELL_PX - HEAP_GAP_PX * 2, LEVEL_PX - FLOOR_LINE_PX, heap.find ? find : rubble)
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

const between = ({ day, night }: { day: Color; night: Color }, share: number): Color => [
  day[0] + (night[0] - day[0]) * share, day[1] + (night[1] - day[1]) * share, day[2] + (night[2] - day[2]) * share,
]
