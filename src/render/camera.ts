import type { WorldSize } from '../sim/commands.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import type { Insets, ScreenRect } from './viewApi.ts'

/** Device pixels per art pixel where the drawing is crisp. */
const CRISP_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 24]
const LARGEST_ZOOM = 6
const PLAY_ZOOM = 1
/** The whole tower fills this share of the free area. */
const FIT_SHARE = 0.94
/** A tower that has just started is not shown larger than this many levels and cells would be. */
const SMALLEST_FIT = { levels: 20, cells: 30 }
const ROOF_PX = 40
const SKY_LEVELS = 6
const REVEAL_MARGIN_PX = 60
const GROUND_FROM_BOTTOM_SHARE = 0.24
const SETTLE_AFTER_MS = 170
const GLIDE_MS = 90
const ARRIVED = 0.001
/** A pinch that moved less than this returns to the step it came from. */
const STEP_THRESHOLD = 0.1

interface View {
  x: number
  y: number
  zoom: number
}

/** What is built, in cells and levels. */
interface TowerBounds {
  left: number
  right: number
  /** Levels, from the deepest basement in use to the highest floor. */
  bottom: number
  top: number
}

/** World pixel (0, 0) is the top left corner of the highest level. `x` and `y` are the corner of the screen. */
export class Camera implements View {
  x = 0
  y = 0
  zoom = 1
  /** Animated moves become instant without motion. */
  hasMotion = true
  /** Grows at each change of the view. */
  version = 0
  /** Size of the canvas in CSS pixels. Reading it from the page at every frame would cost a layout. */
  private readonly screen: { readonly width: number; readonly height: number }
  private size: WorldSize = { width: 0, floors: 0, basements: 0 }
  private bounds: TowerBounds = { left: 0, right: 1, bottom: 0, top: 1 }
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  private target: View | undefined
  /** Zoom of the last crisp step, and the point of the screen a pinch or a wheel turns around. */
  private settledZoom = 1
  private anchor: { x: number; y: number } | undefined
  private zoomedAt = 0
  private isHeld = false
  private updatedAt = 0

  constructor(screen: { readonly width: number; readonly height: number }) {
    this.screen = screen
  }

  get viewWidth(): number {
    return this.screen.width / this.zoom
  }

  get viewHeight(): number {
    return this.screen.height / this.zoom
  }

  /** The part of the screen that no panel covers. */
  get freeArea(): ScreenRect {
    const { top, right, bottom, left } = this.insets
    return {
      x: left, y: top,
      width: Math.max(80, this.screen.width - left - right),
      height: Math.max(80, this.screen.height - top - bottom),
    }
  }

  /** Screen pixels between the ground and the bottom of the screen in the first view of a game. */
  get groundFromBottom(): number {
    const { y, height } = this.freeArea
    return this.screen.height - y - height * (1 - GROUND_FROM_BOTTOM_SHARE)
  }

  private get largestZoom(): number {
    return CRISP_STEPS.findLast((step) => step / devicePixelRatio <= LARGEST_ZOOM)! / devicePixelRatio
  }

  get canZoomIn(): boolean {
    return this.zoom < this.largestZoom * 0.99
  }

  get isWholeTower(): boolean {
    return (this.target?.zoom ?? this.zoom) <= this.fitZoom * 1.02
  }

  get topLevel(): number {
    return this.size.floors + this.size.basements - 1
  }

  /** Also the smallest zoom. Crisp when the tower is small enough. */
  private get fitZoom(): number {
    const { width, height } = this.freeArea
    const { left, right, bottom, top } = this.bounds
    const levels = Math.max(SMALLEST_FIT.levels, top - bottom + 1)
    const cells = Math.max(SMALLEST_FIT.cells, right - left)
    const zoom = Math.min(1.5, (width * FIT_SHARE) / (cells * CELL_PX), (height * FIT_SHARE) / (levels * LEVEL_PX + ROOF_PX))
    return zoom * devicePixelRatio < 1 ? zoom : this.crispZoom(zoom, -1)
  }

  setGround(size: WorldSize): void {
    this.size = size
  }

  /** To call after each change of the building. */
  setBuilding({ size, slabs }: Pick<BuildingView, 'size' | 'slabs'>): void {
    this.size = size
    const built = slabs.map((slab, level) => ({ ...slab, level })).filter(({ start, end }) => end > start)
    if (built.length === 0) return
    this.bounds = {
      left: Math.min(...built.map(({ start }) => start)), right: Math.max(...built.map(({ end }) => end)),
      bottom: built[0].level, top: built.at(-1)!.level,
    }
    this.version++
  }

  /** Keeps the middle of the free area in place when a panel opens or closes. */
  setInsets(insets: Insets): void {
    const before = this.freeArea
    const wasWholeTower = this.isWholeTower
    this.insets = insets
    const after = this.freeArea
    // A panel often opens while the view is on its way somewhere: it still has to get there.
    const { x, y, zoom } = this.target ?? this
    const shiftX = (before.x + before.width / 2 - after.x - after.width / 2) / zoom
    const shiftY = (before.y + before.height / 2 - after.y - after.height / 2) / zoom
    if (wasWholeTower) this.fitTower()
    else if (shiftX || shiftY) this.glideTo(this.keepInside({ x: x + shiftX, y: y + shiftY, zoom }))
  }

  /** First view of a game: the entrance and the ground, at the zoom of play. */
  showGround(x: number): void {
    this.target = undefined
    this.zoom = this.settledZoom = this.crispZoom(PLAY_ZOOM, 0)
    const { x: left, width } = this.freeArea
    this.x = x * CELL_PX - (left + width / 2) / this.zoom
    this.y = this.size.floors * LEVEL_PX - (this.screen.height - this.groundFromBottom) / this.zoom
    this.version++
  }

  fitTower(): void {
    const { left, right, bottom, top } = this.bounds
    const middleY = ((this.topLevel - top) * LEVEL_PX - ROOF_PX + (this.topLevel - bottom + 1) * LEVEL_PX) / 2
    this.glideTo(this.viewAround(((left + right) / 2) * CELL_PX, middleY, this.fitZoom))
  }

  /** Brings a cell to the middle of the free area. */
  centerOn(x: number, level: number, zoom = this.nearZoom()): void {
    this.glideTo(this.viewAround(x * CELL_PX, (this.topLevel - level + 0.5) * LEVEL_PX, zoom))
  }

  /** Moves just enough to show a part of the world, in art pixels, and some room around it. */
  reveal(area: ScreenRect): void {
    const { x, y, zoom } = this.target ?? this
    const free = this.freeArea
    const shift = (start: number, length: number, corner: number, freeStart: number, freeLength: number) => {
      const from = (start - corner) * zoom - REVEAL_MARGIN_PX - freeStart
      const past = from + length * zoom + REVEAL_MARGIN_PX * 2 - freeLength
      return (from < 0 ? from : Math.max(0, Math.min(from, past))) / zoom
    }
    const [shiftX, shiftY] = [shift(area.x, area.width, x, free.x, free.width), shift(area.y, area.height, y, free.y, free.height)]
    if (shiftX || shiftY) this.glideTo(this.keepInside({ x: x + shiftX, y: y + shiftY, zoom }))
  }

  /** Goes to a crisp step around the middle of the free area. */
  zoomBySteps(steps: 1 | -1): void {
    const { x, y, width, height } = this.freeArea
    const zoom = this.nextStep(this.target?.zoom ?? this.zoom, steps)
    if (zoom <= this.fitZoom) this.fitTower()
    else this.glideTo(this.viewWithFixedPoint(x + width / 2, y + height / 2, zoom))
  }

  moveBy(x: number, y: number): void {
    this.target = undefined
    this.x += x
    this.y += y
    this.keepInside(this)
    this.version++
  }

  /** A pinch or a wheel: the point under the fingers stays under them. */
  zoomAt(factor: number, screenX: number, screenY: number, now: number): void {
    this.target = undefined
    const zoom = clamp(this.zoom * factor, this.fitZoom, this.largestZoom)
    Object.assign(this, this.viewWithFixedPoint(screenX, screenY, zoom))
    this.anchor = { x: screenX, y: screenY }
    this.zoomedAt = now
    this.version++
  }

  /** While fingers hold the view, it does not settle. */
  hold(isHeld: boolean): void {
    this.isHeld = isHeld
  }

  /** To call at every frame. */
  update(now: number): void {
    const elapsed = Math.min(100, now - this.updatedAt)
    this.updatedAt = now
    if (this.anchor && !this.isHeld && now - this.zoomedAt > SETTLE_AFTER_MS) this.settle(this.anchor)
    const { target } = this
    if (!target) return
    const share = this.hasMotion ? 1 - Math.exp(-elapsed / GLIDE_MS) : 1
    const nextZoom = this.zoom * (target.zoom / this.zoom) ** share
    // The corner follows the zoom, so that the fixed point of the move does not drift.
    const progress = target.zoom === this.zoom ? share : (1 / this.zoom - 1 / nextZoom) / (1 / this.zoom - 1 / target.zoom)
    this.x += (target.x - this.x) * progress
    this.y += (target.y - this.y) * progress
    this.zoom = nextZoom
    const isArrived = Math.abs(target.zoom / this.zoom - 1) < ARRIVED && Math.abs(target.x - this.x) * this.zoom < 0.3 && Math.abs(target.y - this.y) * this.zoom < 0.3
    if (isArrived || share === 1) {
      this.x = target.x
      this.y = target.y
      this.zoom = target.zoom
      this.target = undefined
    }
    this.version++
  }

  /** Position of the world on screen, on whole device pixels. */
  get worldX(): number {
    return Math.round(-this.x * this.zoom * devicePixelRatio) / devicePixelRatio
  }

  get worldY(): number {
    return Math.round(-this.y * this.zoom * devicePixelRatio) / devicePixelRatio
  }

  /** Cell column and floor under a point of the screen. */
  cellAt(screenX: number, screenY: number): { x: number; floor: number } {
    return {
      x: Math.floor((this.x + screenX / this.zoom) / CELL_PX),
      floor: this.size.floors - 1 - Math.floor((this.y + screenY / this.zoom) / LEVEL_PX),
    }
  }

  screenOf(worldX: number, worldY: number): { x: number; y: number } {
    return { x: (worldX - this.x) * this.zoom, y: (worldY - this.y) * this.zoom }
  }

  private settle(anchor: { x: number; y: number }): void {
    this.anchor = undefined
    const isAlreadyFar = this.zoom < 1 / devicePixelRatio
    if (this.zoom <= this.fitZoom * 1.05) this.fitTower()
    else if (!isAlreadyFar) {
      const change = this.zoom / this.settledZoom
      const direction = change > 1 + STEP_THRESHOLD ? 1 : change < 1 - STEP_THRESHOLD ? -1 : 0
      this.settledZoom = this.crispZoom(this.zoom, direction)
      this.glideTo(this.viewWithFixedPoint(anchor.x, anchor.y, this.settledZoom))
    }
  }

  /** The crisp zoom at or after the given one in this direction, or the nearest one. */
  private crispZoom(zoom: number, direction: -1 | 0 | 1): number {
    const steps = CRISP_STEPS.map((step) => step / devicePixelRatio).filter((step) => step <= this.largestZoom)
    if (direction > 0) return steps.find((step) => step >= zoom * 0.995) ?? steps.at(-1)!
    if (direction < 0) return steps.findLast((step) => step <= zoom * 1.005) ?? steps[0]
    return steps.reduce((best, step) => (Math.abs(Math.log(step / zoom)) < Math.abs(Math.log(best / zoom)) ? step : best))
  }

  private nextStep(zoom: number, steps: 1 | -1): number {
    const smallestCrisp = 1 / devicePixelRatio
    if (steps < 0) return zoom <= smallestCrisp * 1.01 ? this.fitZoom : this.crispZoom(zoom / 1.25, -1)
    return zoom < smallestCrisp * 0.99 ? smallestCrisp : this.crispZoom(zoom * 1.25, 1)
  }

  /** Near enough to see the rooms: the present zoom, unless the view is far. */
  private nearZoom(): number {
    const zoom = this.target?.zoom ?? this.zoom
    return zoom < PLAY_ZOOM * 0.6 ? this.crispZoom(PLAY_ZOOM, 0) : zoom
  }

  private viewAround(worldX: number, worldY: number, zoom: number): View {
    const { x, y, width, height } = this.freeArea
    return this.keepInside({ x: worldX - (x + width / 2) / zoom, y: worldY - (y + height / 2) / zoom, zoom })
  }

  private viewWithFixedPoint(screenX: number, screenY: number, zoom: number): View {
    return this.keepInside({ x: this.x + screenX / this.zoom - screenX / zoom, y: this.y + screenY / this.zoom - screenY / zoom, zoom })
  }

  private glideTo(view: View): void {
    this.anchor = undefined
    if (view.zoom >= 1 / devicePixelRatio) this.settledZoom = view.zoom
    this.target = view
  }

  /** The middle of the free area never leaves the ground, its sky and its basements. */
  private keepInside(view: View): View {
    const { x, y, width, height } = this.freeArea
    const middleX = (x + width / 2) / view.zoom
    const middleY = (y + height / 2) / view.zoom
    view.x = clamp(view.x, -middleX, this.size.width * CELL_PX - middleX)
    view.y = clamp(view.y, -SKY_LEVELS * LEVEL_PX - middleY, (this.topLevel + 1) * LEVEL_PX - middleY)
    return view
  }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
