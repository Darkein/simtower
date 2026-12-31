import type { WorldSize } from '../../sim/commands.ts'
import { CELL_PX, LEVEL_PX } from '../atlas/types.ts'

export interface CameraPosition {
  x: number
  y: number
  zoom: number
}

/**
 * Where things of the outside go on the screen.
 *
 * The world moves with the tower. A landscape at some depth (0: at infinity, 1: at the tower) moves by that share only. In the normal
 * view of the ground every landscape stands on the ground line; when the camera climbs, the far ones sink more slowly. They stay on the
 * line as long as it is on the screen: there is never a gap between a landscape and the street.
 */
export class Viewpoint {
  readonly width: number
  readonly height: number
  readonly zoom: number
  /**
   * Screen pixels per art pixel of the landscape. It never gets smaller than about 1, so that the whole tower still has a city behind it;
   * it is then a whole number of device pixels, to stay crisp.
   */
  readonly scale: number
  /** The smallest scale where a picture stays crisp, half of `scale` from far on a dense screen. */
  readonly smallScale: number
  /** Screen position of the ground line. */
  readonly ground: number
  /** Width of the ground, in art pixels. Worked out from its two ends on screen, it would change a little with the zoom. */
  readonly lotWidth: number
  readonly lotLeft: number
  readonly lotRight: number
  private readonly restGround: number
  private readonly worldLeft: number
  /** How far the camera is from the middle of the ground, in screen pixels. */
  private readonly sideways: number

  constructor(camera: CameraPosition, size: WorldSize, width: number, height: number, groundFromBottom: number, density = 1) {
    this.width = width
    this.height = height
    this.zoom = camera.zoom
    const dots = Math.max(1, Math.round(density))
    this.scale = Math.max(dots / density, camera.zoom)
    this.smallScale = Math.max(Math.ceil(dots / 2) / density, camera.zoom)
    this.worldLeft = Math.round(-camera.x * camera.zoom * density) / density
    this.ground = Math.round(-camera.y * camera.zoom * density) / density + size.floors * LEVEL_PX * camera.zoom
    this.restGround = Math.min(height, Math.max(height - groundFromBottom, this.ground))
    this.lotWidth = size.width * CELL_PX
    this.lotLeft = this.worldLeft
    this.lotRight = this.worldLeft + this.lotWidth * camera.zoom
    this.sideways = width / 2 - (this.lotLeft + this.lotRight) / 2
  }

  /** Screen position of a point of the world, `up` being its height above the ground line. */
  worldX(x: number): number {
    return this.worldLeft + x * this.zoom
  }

  worldY(up: number): number {
    return this.ground - up * this.zoom
  }

  /** Screen position of a point of a landscape. Its x starts from the middle of the ground. */
  landscapeX(x: number, depth: number, scale = this.scale): number {
    return this.width / 2 - this.sideways * depth + x * scale
  }

  landscapeY(up: number, depth: number): number {
    return this.restGround + (this.ground - this.restGround) * depth - up * this.scale
  }

  /** Slots of `step` art pixels that touch the screen, in the world. `margin` is how far a thing may stick out of its slot. */
  worldSlots(step: number, shift = 0, margin = step): [first: number, last: number] {
    const left = -this.worldLeft / this.zoom - shift
    return [Math.floor((left - margin) / step), Math.ceil((left + this.width / this.zoom + margin) / step)]
  }

  landscapeSlots(step: number, depth: number, shift = 0, margin = step, scale = this.scale): [first: number, last: number] {
    const left = (this.sideways * depth - this.width / 2) / scale - shift
    return [Math.floor((left - margin) / step), Math.ceil((left + this.width / scale + margin) / step)]
  }
}

/** Always the same number between 0 and 1 for the same slot, to vary what repeats. */
export function chance(slot: number, salt = 0): number {
  let value = Math.imul(slot * 374761393 + salt * 668265263, 1274126177)
  value = Math.imul(value ^ (value >>> 15), 2246822519)
  return ((value ^ (value >>> 13)) >>> 0) / 4294967296
}
