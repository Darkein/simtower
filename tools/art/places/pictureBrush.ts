import type { Brush, Haze } from '../../../src/render/places/brush.ts'
import { Pixels } from '../engine.ts'
import type { SheetFrames } from './sheet.ts'
import type { InkPixels } from './inkPixels.ts'

const HAZE_STEPS = 12

/** Does in Node what the graphics card does in the game: used for the title pictures and to look at a place without a browser. */
export class PictureBrush implements Brush {
  readonly pixels: Pixels
  private readonly sheet: InkPixels
  private readonly frames: SheetFrames
  private readonly colors: Uint8Array

  constructor(width: number, height: number, sheet: InkPixels, frames: SheetFrames, colors: Uint8Array) {
    this.pixels = new Pixels(width, height)
    this.sheet = sheet
    this.frames = frames
    this.colors = colors
  }

  sizeOf(name: string): { width: number; height: number } {
    const [, , width, height] = this.frames[name]
    return { width, height }
  }

  fill(ink: string, x: number, y: number, width: number, height: number): void {
    const number = this.sheet.inks.get(ink)
    if (number === undefined) throw new Error(`Unknown ink: ${ink}`)
    const right = Math.round(x + width)
    const bottom = Math.round(y + height)
    for (let row = Math.round(y); row < bottom; row++) for (let column = Math.round(x); column < right; column++) this.blend(column, row, number)
  }

  picture(name: string, x: number, y: number, scale: number, { isFlipped = false, haze }: { isFlipped?: boolean; haze?: Haze } = {}): void {
    const frame = this.frames[name]
    if (!frame) throw new Error(`Unknown picture: ${name}`)
    const [left, top, width, height] = frame
    const startX = Math.round(x)
    const startY = Math.round(y)
    const endX = Math.round(x + width * scale)
    const endY = Math.round(y + height * scale)
    const hazeInk = haze ? this.sheet.inks.get(haze.ink)! : 0
    for (let row = Math.max(0, startY); row < Math.min(this.pixels.height, endY); row++) {
      const v = (row + 0.5 - startY) / (endY - startY)
      const fog = haze ? Math.floor((haze.top + (haze.bottom - haze.top) * v) * HAZE_STEPS) / HAZE_STEPS : 0
      for (let column = Math.max(0, startX); column < Math.min(this.pixels.width, endX); column++) {
        const u = (column + 0.5 - startX) / (endX - startX)
        const sourceX = left + Math.min(width - 1, Math.floor((isFlipped ? 1 - u : u) * width))
        const ink = this.sheet.data[(top + Math.min(height - 1, Math.floor(v * height))) * this.sheet.width + sourceX]
        if (ink > 0) this.blend(column, row, ink, hazeInk, fog)
      }
    }
  }

  private blend(x: number, y: number, ink: number, hazeInk = 0, fog = 0): void {
    const { width, height, data } = this.pixels
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const target = (y * width + x) * 4
    const opacity = this.colors[ink * 4 + 3] / 255
    for (let channel = 0; channel < 3; channel++) {
      const color = this.colors[ink * 4 + channel] * (1 - fog) + this.colors[hazeInk * 4 + channel] * fog
      data[target + channel] = color * opacity + data[target + channel] * (1 - opacity)
    }
    data[target + 3] = 255
  }
}
