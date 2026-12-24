import { Container } from 'pixi.js'
import { HALL_LEVEL_STEP, SHAFTS, roomSpec } from '../data/catalog.ts'
import type { BuildingView, Snapshot } from '../worker/protocol.ts'
import { MAX_CARS_PER_SHAFT } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { hash } from './hash.ts'
import { Layer, colorOf } from './layer.ts'
import type { PlacedRoom } from './placedRooms.ts'
import { farColor, isVisible, type VisibleArea } from './roomsView.ts'

type Color = readonly [number, number, number]

const WALLS: { day: Color; night: Color } = { day: [0.85, 0.81, 0.71], night: [0.102, 0.075, 0.063] }
const SHAFT: { day: Color; night: Color } = { day: [0.36, 0.34, 0.28], night: [0.047, 0.031, 0.024] }
const CAR: { day: Color; night: Color } = { day: [0.9, 0.83, 0.66], night: [0.73, 0.55, 0.31] }
const HALL_LINE: { day: Color; night: Color } = { day: [0.65, 0.49, 0.22], night: [0.9, 0.76, 0.47] }
const WINDOW: Color = [1, 0.81, 0.53]
/** How much rooms lean towards the color of the walls, so that nothing but the problems stands out. */
const CALM_SHARE = 0.25
const DIM_SHARE = 0.45
const WINDOW_SPACING_PX = 22
const WINDOW_PX = { width: 9, height: 20, top: 16 }
const WALL_PX = 12

/** The tower when a floor is only a few pixels high: flat calm colors, lit windows at night, the cars. */
export class FarView {
  readonly container = new Container()
  private readonly walls = new Layer()
  private readonly rooms = new Layer()

  constructor() {
    this.container.addChild(this.walls.container, this.rooms.container)
  }

  draw(view: BuildingView, rooms: readonly PlacedRoom[], area: VisibleArea, night: number, snapshot: Snapshot | undefined): void {
    const topLevel = view.size.floors + view.size.basements - 1
    const topOf = (level: number) => (topLevel - level) * LEVEL_PX
    const wall = between(WALLS, night)
    const wallColor = colorOf(...wall)
    const hallColor = colorOf(...between(HALL_LINE, night))
    this.walls.clear()
    this.rooms.clear()
    view.slabs.forEach(({ start, end }, level) => {
      if (end <= start) return
      this.walls.addRectangle(start * CELL_PX - WALL_PX, topOf(level), (end - start) * CELL_PX + WALL_PX * 2, LEVEL_PX, wallColor)
      const floor = level - view.size.basements
      if (floor >= 0 && floor % HALL_LEVEL_STEP === 0) this.rooms.addRectangle(start * CELL_PX, topOf(level) + LEVEL_PX - 6, (end - start) * CELL_PX, 6, hallColor)
    })
    for (const { kind, x, bottom, top } of view.shafts) {
      this.walls.addRectangle(x * CELL_PX, topOf(top), SHAFTS[kind].width * CELL_PX, (top - bottom + 1) * LEVEL_PX, colorOf(...between(SHAFT, night)))
    }
    for (const room of rooms) if (isVisible(room, area)) this.drawRoom(room, night, wall)
    if (snapshot) this.drawCars(view, snapshot, topOf, night)
    this.walls.flush()
    this.rooms.flush()
  }

  private drawRoom(room: PlacedRoom, night: number, wall: Color): void {
    const { id, type, x, y, width, height, lamp } = room
    const painted = farColor(room, night)
    const share = CALM_SHARE + DIM_SHARE * (1 - lamp)
    const channel = (shift: number, index: number) => (((painted >>> shift) & 255) / 255) * (1 - share) + wall[index] * share
    const color: Color = [channel(0, 0), channel(8, 1), channel(16, 2)]
    this.rooms.addRectangle(x + 4, y + 4, width - 8, height - 12, colorOf(...color))
    if (night * lamp < 0.05 || roomSpec(type).use === 'service') return
    for (let level = 0; level < room.levels; level++) {
      for (let left = 12, index = 0; left + WINDOW_PX.width < width - 8; left += WINDOW_SPACING_PX, index++) {
        const luck = hash(id * 8 + level, index) % 100
        if (luck > 62) continue
        this.rooms.addRectangle(x + left, y + level * LEVEL_PX + WINDOW_PX.top, WINDOW_PX.width, WINDOW_PX.height, colorOf(...WINDOW, night * lamp * (0.65 + luck / 180)))
      }
    }
  }

  private drawCars(view: BuildingView, { carLevel }: Snapshot, topOf: (level: number) => number, night: number): void {
    const color = colorOf(...between(CAR, night))
    for (const { id, kind, x, carCount } of view.shafts) {
      for (let car = 0; car < carCount; car++) {
        const level = carLevel[id * MAX_CARS_PER_SHAFT + car]
        this.rooms.addRectangle(x * CELL_PX + 10, topOf(level) + 10, SHAFTS[kind].width * CELL_PX - 20, LEVEL_PX - 22, color)
      }
    }
  }
}

const between = ({ day, night }: { day: Color; night: Color }, share: number): Color => [
  day[0] + (night[0] - day[0]) * share, day[1] + (night[1] - day[1]) * share, day[2] + (night[2] - day[2]) * share,
]
