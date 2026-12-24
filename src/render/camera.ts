import type { Container } from 'pixi.js'
import type { WorldSize } from '../sim/commands.ts'
import { CELL_PX, LEVEL_PX } from './art/rooms.ts'

const ZOOMS = [1, 2, 3]
const MARGIN_PX = 40
/** Height left free below the ground for the build bar. */
const GROUND_FROM_BOTTOM_PX = 230

/** World pixel (0, 0) is the top left corner of the highest level. */
export class Camera {
  x = 0
  y = 0
  zoom = 2
  private readonly canvas: HTMLCanvasElement
  private size: WorldSize = { width: 0, floors: 0, basements: 0 }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
  }

  get viewWidth(): number {
    return this.canvas.clientWidth / this.zoom
  }

  get viewHeight(): number {
    return this.canvas.clientHeight / this.zoom
  }

  showGround(size: WorldSize): void {
    this.size = size
    this.x = (size.width * CELL_PX - this.viewWidth) / 2
    this.y = size.floors * LEVEL_PX - this.viewHeight + GROUND_FROM_BOTTOM_PX / this.zoom
  }

  /** Brings a cell to the middle of the screen. */
  centerOn(x: number, level: number): void {
    const topLevel = this.size.floors + this.size.basements - 1
    this.x = x * CELL_PX - this.viewWidth / 2
    this.y = (topLevel - level) * LEVEL_PX - this.viewHeight / 2
    this.moveBy(0, 0)
  }

  moveBy(x: number, y: number): void {
    const worldWidth = this.size.width * CELL_PX
    const worldHeight = (this.size.floors + this.size.basements) * LEVEL_PX + MARGIN_PX
    this.x = clamp(this.x + x, -this.viewWidth / 2, worldWidth - this.viewWidth / 2)
    this.y = clamp(this.y + y, -this.viewHeight / 2, worldHeight - this.viewHeight / 2)
  }

  applyTo(world: Container): void {
    world.scale.set(this.zoom)
    world.position.set(Math.round(-this.x * this.zoom), Math.round(-this.y * this.zoom))
  }

  zoomBy(steps: number, screenX: number, screenY: number): void {
    const zoom = ZOOMS[ZOOMS.indexOf(this.zoom) + steps]
    if (!zoom) return
    const x = this.x + screenX / this.zoom - screenX / zoom
    const y = this.y + screenY / this.zoom - screenY / zoom
    this.zoom = zoom
    this.x = x
    this.y = y
    this.moveBy(0, 0)
  }

  /** Cell column and floor under a point of the screen. */
  cellAt(screenX: number, screenY: number): { x: number; floor: number } {
    return {
      x: Math.floor((this.x + screenX / this.zoom) / CELL_PX),
      floor: this.size.floors - 1 - Math.floor((this.y + screenY / this.zoom) / LEVEL_PX),
    }
  }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
