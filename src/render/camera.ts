import type { WorldSize } from '../sim/commands.ts'
import type { SavedView } from '../storage/saves.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { crownRoom } from './facades.ts'
import type { Insets, ScreenRect } from './viewApi.ts'
import { isWideGround } from './wideGround.ts'

/** Device pixels per art pixel where the drawing is crisp. */
const CRISP_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 21, 24]
/** One step further on a phone: each device pixel shows the average of 2 × 2 art pixels, which stays clean. */
const REDUCED_STEP = 0.5
/** The smallest side of a phone, and the density of its screen. */
const PHONE = { maxSide: 600, minDensity: 2 }
const LARGEST_ZOOM = 6
const PLAY_ZOOM = 1
/** The hall, a lift on its left and some air: all of it shows at the start of a game, even on a phone. */
const OPENING_CELLS = 14
/** The whole tower fills this share of the free area. */
const FIT_SHARE = 0.94
/** A tower that has just started is not shown larger than this many levels and cells would be on the whole screen. */
const SMALLEST_FIT = { levels: 20, cells: 30 }
const ROOF_PX = 40
const SKY_LEVELS = 6
const REVEAL_MARGIN_PX = 60
const GROUND_FROM_BOTTOM_SHARE = 0.24
/** On a phone, a wide town is only a strip: seen whole, it stands higher than the messages. */
const STRIP_FROM_BOTTOM_SHARE = 0.42
const SETTLE_AFTER_MS = 170
const GLIDE_MS = 90
const ARRIVED = 0.001
/** A pinch that moved less than this returns to the step it came from. */
const STEP_THRESHOLD = 0.1
/** A wheel does not tremble as fingers do: the least turn goes on to the next step, or a fine wheel turned slowly would never leave its own. */
const TURN_THRESHOLD = 0.01
/** At the smallest zoom, fingers that tremble spread less than this: the view waits for more. */
const TREMBLE_SHARE = 0.03
/** The rooms stay painted until their floor is this high on screen, or down to the smallest step. */
const FAR_BELOW_FLOOR_PX = 25
/** The near view fades into the far one between this zoom and a share of it. */
const FAR_FADE_END = 0.88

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
  /** Size of the canvas in CSS pixels, and device pixels in each of them. */
  private screen: { width: number; height: number }
  private density: number
  private size: WorldSize = { width: 0, floors: 0, basements: 0 }
  private bounds: TowerBounds = { left: 0, right: 1, bottom: 0, top: 1 }
  /** Over the highest floor. */
  private roofPx = ROOF_PX
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  private target: View | undefined
  /**
   * It cannot be read from the zoom: around the whole tower the interface leaves less room, so the zoom that fits changes when it opens.
   * Comparing the two made the view go back and forth between both sizes.
   */
  private isWhole = false
  /** Where the view last came to rest. */
  private settledZoom = 1
  /** The point of the screen a pinch or a wheel turns around, until the view settles. */
  private anchor: { x: number; y: number } | undefined
  /** The zoom without its limits: it tells that the player goes on zooming out at the smallest one. */
  private askedZoom = 1
  /** How far the fingers went out once the zoom had stopped. */
  private lowestAskedZoom = 1
  private zoomedAt = 0
  /** What a wheel changed since the view last came to rest or began to. Missing for a pinch. */
  private turned: number | undefined
  private isHeld = false
  private updatedAt = 0

  constructor(width: number, height: number, density: number) {
    this.screen = { width, height }
    this.density = density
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
    return this.fromBottom(GROUND_FROM_BOTTOM_SHARE)
  }

  /** Screen pixels between the bottom of the screen and a height in the free area, as a share of it. */
  private fromBottom(share: number): number {
    const { y, height } = this.freeArea
    return this.screen.height - y - height * (1 - share)
  }

  private get largestZoom(): number {
    return CRISP_STEPS.findLast((step) => step / this.density <= LARGEST_ZOOM)! / this.density
  }

  get canZoomIn(): boolean {
    return this.zoom < this.largestZoom * 0.99
  }

  get isWholeTower(): boolean {
    return this.isWhole
  }

  /** On its way to the reduced step, or there. */
  get isReduced(): boolean {
    return this.hasReducedStep && this.zoom * this.density < 0.99
  }

  /** From 0, the painted rooms alone, to 1, the far view alone. */
  get farShare(): number {
    const { start, end } = this.farFade
    return clamp((start - this.zoom) / (start - end), 0, 1)
  }

  private get farFade(): { start: number; end: number } {
    const start = Math.min(0.97 * this.steps[0], FAR_BELOW_FLOOR_PX / LEVEL_PX)
    return { start, end: start * FAR_FADE_END }
  }

  /** A tower that fits in a crisp step needs no other. */
  private get hasReducedStep(): boolean {
    const isPhone = Math.min(this.screen.width, this.screen.height) <= PHONE.maxSide && this.density >= PHONE.minDensity
    return isPhone && this.zoomFor(this.screen) * this.density < 1
  }

  /** The zooms where the drawing is clean, from the smallest. */
  private get steps(): number[] {
    return [...(this.hasReducedStep ? [REDUCED_STEP] : []), ...CRISP_STEPS].map((step) => step / this.density).filter((zoom) => zoom <= this.largestZoom)
  }

  /** Level in the middle of the free area, once the view has arrived. */
  get aimedLevel(): number {
    const { y, height } = this.freeArea
    const view = this.target ?? this
    return this.topLevel + 0.5 - (view.y + (y + height / 2) / view.zoom) / LEVEL_PX
  }

  get topLevel(): number {
    return this.size.floors + this.size.basements - 1
  }

  /** Crisp when the tower is small enough. */
  private get fitZoom(): number {
    const zoom = Math.min(1.5, this.zoomFor(this.freeArea), this.zoomFor(this.screen, SMALLEST_FIT))
    if (zoom * this.density >= 1) return this.stepNear(zoom, -1)
    // The smallest step may already show everything: the far view still comes after it.
    return zoom < this.steps[0] ? this.outOfFade(zoom) : this.farFade.end
  }

  /** The zoom at which so many cells and levels fill an area. */
  private zoomFor(area: { width: number; height: number }, { cells, levels } = this.towerSize): number {
    return Math.min((area.width * FIT_SHARE) / (cells * CELL_PX), (area.height * FIT_SHARE) / (levels * LEVEL_PX + this.roofPx))
  }

  private get towerSize(): { cells: number; levels: number } {
    const { left, right, bottom, top } = this.bounds
    return { cells: right - left, levels: top - bottom + 1 }
  }

  setGround(size: WorldSize): void {
    this.size = size
  }

  /** To call after each change of the building. */
  setBuilding(view: Pick<BuildingView, 'size' | 'spans'> & Partial<Pick<BuildingView, 'place' | 'outlines'>>): void {
    const { size, spans } = view
    this.roofPx = Math.max(ROOF_PX, crownRoom(view))
    this.size = size
    const built = spans.flatMap((onLevel, level) => onLevel.map((span) => ({ ...span, level })))
    if (built.length === 0) return
    this.bounds = {
      left: Math.min(...built.map(({ start }) => start)), right: Math.max(...built.map(({ end }) => end)),
      bottom: built[0].level, top: built.at(-1)!.level,
    }
    if ((this.target ?? this).zoom > this.fitZoom * 1.02) this.isWhole = false
    this.version++
  }

  /** To call when a panel opens or closes. `kept` is a part of the world, in art pixels, that must stay in sight. */
  setInsets(insets: Insets, kept?: ScreenRect): void {
    this.changeFreeArea(() => (this.insets = insets), kept)
  }

  /** To call when the window changes size or goes to a screen of another density. */
  resize(width: number, height: number, density: number, kept?: ScreenRect): void {
    this.changeFreeArea(() => {
      this.screen = { width, height }
      this.density = density
    }, kept)
    this.version++
  }

  /** The whole tower stays whole, otherwise the middle of the free area keeps its place. Nothing moves under the fingers: the view settles after. */
  private changeFreeArea(change: () => void, kept: ScreenRect | undefined): void {
    const before = this.freeArea
    const wasKeptSeen = kept !== undefined && this.isInSight(kept)
    change()
    const after = this.freeArea
    if (this.isHeld) this.anchor ??= { x: after.x + after.width / 2, y: after.y + after.height / 2 }
    if (this.anchor) return
    // A panel often opens while the view is on its way somewhere: it still has to get there.
    const { x, y, zoom } = this.target ?? this
    const nextZoom = this.restingZoom(zoom, 0)
    const shiftX = (before.x + before.width / 2) / zoom - (after.x + after.width / 2) / nextZoom
    const shiftY = (before.y + before.height / 2) / zoom - (after.y + after.height / 2) / nextZoom
    if (this.isWhole) this.fitTower()
    else if (shiftX || shiftY) this.glideTo(this.keepInside({ x: x + shiftX, y: y + shiftY, zoom: nextZoom }))
    if (kept && wasKeptSeen) this.reveal(kept)
  }

  private isInSight(area: ScreenRect): boolean {
    const { x, y, zoom } = this.target ?? this
    const free = this.freeArea
    const [left, top] = [(area.x - x) * zoom, (area.y - y) * zoom]
    return left < free.x + free.width && left + area.width * zoom > free.x && top < free.y + free.height && top + area.height * zoom > free.y
  }

  /** First view of a game: the entrance and the ground, at the zoom of play or a little further on a small screen. */
  showGround(x: number): void {
    this.target = undefined
    this.isWhole = false
    const { x: left, width } = this.freeArea
    const openingZoom = width / (OPENING_CELLS * CELL_PX)
    this.zoom = this.settledZoom = openingZoom < PLAY_ZOOM ? this.stepNear(openingZoom, -1) : this.stepNear(PLAY_ZOOM, 0)
    this.x = x * CELL_PX - (left + width / 2) / this.zoom
    this.y = this.size.floors * LEVEL_PX - (this.screen.height - this.groundFromBottom) / this.zoom
    this.version++
  }

  /** What stands in the middle of the free area, once the view has arrived. */
  get place(): SavedView {
    const { x, width } = this.freeArea
    const view = this.target ?? this
    return { x: (view.x + (x + width / 2) / view.zoom) / CELL_PX, level: this.aimedLevel, zoom: view.zoom, isWholeTower: this.isWholeTower }
  }

  /** Goes at once where the player was looking. */
  showPlace({ x, level, zoom, isWholeTower }: SavedView): void {
    if (isWholeTower) this.fitTower()
    else this.centerOn(x, level, this.restingZoom(clamp(zoom, this.fitZoom, this.largestZoom), 0))
    Object.assign(this, this.target)
    this.target = undefined
    this.version++
  }

  fitTower(): void {
    const { left, right, bottom, top } = this.bounds
    const foot = (this.topLevel - bottom + 1) * LEVEL_PX
    const middleY = ((this.topLevel - top) * LEVEL_PX - this.roofPx + foot) / 2
    const zoom = this.fitZoom
    const view = this.viewAround(((left + right) / 2) * CELL_PX, middleY, zoom)
    // A low tower stands at the bottom, under its sky, rather than in the middle of the earth.
    const free = this.freeArea
    const isStrip = isWideGround(this.size) && free.height > free.width
    const withGroundLow = this.size.floors * LEVEL_PX - (this.screen.height - this.fromBottom(isStrip ? STRIP_FROM_BOTTOM_SHARE : GROUND_FROM_BOTTOM_SHARE)) / zoom
    const withFootSeen = foot - (free.y + free.height * FIT_SHARE) / zoom
    view.y = Math.min(view.y, Math.max(withGroundLow, withFootSeen))
    this.glideTo(view, true)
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
      const margin = clamp((freeLength - length * zoom) / 2, 0, REVEAL_MARGIN_PX)
      const from = (start - corner) * zoom - margin - freeStart
      const past = from + length * zoom + margin * 2 - freeLength
      return (from < 0 ? from : Math.max(0, Math.min(from, past))) / zoom
    }
    const [shiftX, shiftY] = [shift(area.x, area.width, x, free.x, free.width), shift(area.y, area.height, y, free.y, free.height)]
    if (shiftX || shiftY) this.glideTo(this.keepInside({ x: x + shiftX, y: y + shiftY, zoom }), this.isWhole)
  }

  /** Goes to the next step around the middle of the free area. */
  zoomBySteps(steps: 1 | -1): void {
    const { x, y, width, height } = this.freeArea
    const zoom = this.nextStep(this.target?.zoom ?? this.zoom, steps)
    if (steps < 0 && zoom <= this.fitZoom * 1.05) this.fitTower()
    else this.glideTo(this.viewWithFixedPoint(x + width / 2, y + height / 2, zoom))
  }

  moveBy(x: number, y: number): void {
    const { target } = this
    // A change of zoom goes on: stopped half way, it would leave a blurred picture.
    if (target && target.zoom !== this.zoom) {
      const share = this.zoom / target.zoom
      this.target = this.keepInside({ x: target.x + x * share, y: target.y + y * share, zoom: target.zoom })
    } else this.target = undefined
    this.x += x
    this.y += y
    this.keepInside(this)
    this.version++
  }

  /** A pinch or a wheel: the point under the fingers stays under them. The limits stop the zoom, they never push it back. */
  zoomAt(factor: number, screenX: number, screenY: number, now: number, isWheel = false): void {
    this.target = undefined
    this.turned = isWheel ? (this.turned ?? 1) * factor : undefined
    const isStopped = this.anchor !== undefined && this.zoom <= this.fitZoom
    this.askedZoom = (this.anchor ? this.askedZoom : this.zoom) * factor
    this.lowestAskedZoom = isStopped ? Math.min(this.lowestAskedZoom, this.askedZoom) : this.askedZoom
    const isTrembling = isStopped && this.askedZoom < this.lowestAskedZoom * (1 + TREMBLE_SHARE)
    const zoom = isTrembling ? this.zoom : clamp(this.zoom * factor, Math.min(this.fitZoom, this.zoom), this.largestZoom)
    if (factor > 1 && zoom > this.fitZoom * (1 + (isWheel ? TURN_THRESHOLD : STEP_THRESHOLD))) this.isWhole = false
    Object.assign(this, this.viewWithFixedPoint(screenX, screenY, zoom))
    this.anchor = { x: screenX, y: screenY }
    this.zoomedAt = now
    this.version++
  }

  /** While fingers hold the view, only they move it. */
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
    return Math.round(-this.x * this.zoom * this.density) / this.density
  }

  get worldY(): number {
    return Math.round(-this.y * this.zoom * this.density) / this.density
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
    const [change, threshold] = this.turned ? [this.turned, TURN_THRESHOLD] : [this.askedZoom / this.settledZoom, STEP_THRESHOLD]
    const direction = change > 1 + threshold ? 1 : change < 1 - threshold ? -1 : 0
    if (this.isWhole || (direction < 0 && this.zoom <= this.fitZoom * 1.05)) this.fitTower()
    else this.glideTo(this.viewWithFixedPoint(anchor.x, anchor.y, this.restingZoom(this.zoom, direction)))
  }

  /** Where the view may stay: on a step, or anywhere below them but where the rooms fade into the far view. */
  private restingZoom(zoom: number, direction: -1 | 0 | 1): number {
    return zoom < this.steps[0] * (1 - STEP_THRESHOLD) ? this.outOfFade(zoom) : this.stepNear(zoom, direction)
  }

  private outOfFade(zoom: number): number {
    const { start, end } = this.farFade
    return zoom < start ? Math.min(zoom, end) : zoom
  }

  /** The step at or after the given zoom in this direction, or the nearest one. */
  private stepNear(zoom: number, direction: -1 | 0 | 1): number {
    const { steps } = this
    if (direction > 0) return steps.find((step) => step >= zoom * 0.995) ?? steps.at(-1)!
    if (direction < 0) return steps.findLast((step) => step <= zoom * 1.005) ?? steps[0]
    return steps.reduce((best, step) => (Math.abs(Math.log(step / zoom)) < Math.abs(Math.log(best / zoom)) ? step : best))
  }

  private nextStep(zoom: number, steps: 1 | -1): number {
    const smallest = this.steps[0]
    if (steps < 0) return zoom <= smallest * 1.01 ? this.fitZoom : this.stepNear(zoom / 1.25, -1)
    return zoom < smallest * 0.99 ? smallest : this.stepNear(zoom * 1.25, 1)
  }

  /** Near enough to see the rooms: the present zoom, unless the view is far. */
  private nearZoom(): number {
    const zoom = this.target?.zoom ?? this.zoom
    return zoom < PLAY_ZOOM * 0.6 ? this.stepNear(PLAY_ZOOM, 0) : zoom
  }

  private viewAround(worldX: number, worldY: number, zoom: number): View {
    const { x, y, width, height } = this.freeArea
    return this.keepInside({ x: worldX - (x + width / 2) / zoom, y: worldY - (y + height / 2) / zoom, zoom })
  }

  private viewWithFixedPoint(screenX: number, screenY: number, zoom: number): View {
    return this.keepInside({ x: this.x + screenX / this.zoom - screenX / zoom, y: this.y + screenY / this.zoom - screenY / zoom, zoom })
  }

  private glideTo(view: View, isWhole = false): void {
    if (this.isHeld) return
    this.anchor = undefined
    this.turned = undefined
    this.settledZoom = view.zoom
    this.isWhole = isWhole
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
