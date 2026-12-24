import type { PlaceId } from '../../../src/data/places.ts'
import { inkNumbers } from '../../../src/render/places/inks.ts'
import type { Picture } from '../painted.ts'
import { InkPixels, type NewPicture, type Pictures } from './inkPixels.ts'

/** What the packer of bake.ts takes. */
const SHEET_WIDTH = 2047
const MAX_SHEET_HEIGHT = 2048
/** Also left around the sheet: its corners are marked, so that nobody trims it. */
const GAP = 1

export type SheetFrames = Record<string, [x: number, y: number, width: number, height: number]>

/** Puts the pictures of a place in one sheet: the tallest first, each at the lowest free position of the skyline. */
export function packSheet(place: PlaceId, paint: (picture: NewPicture) => Pictures): { sheet: InkPixels; frames: SheetFrames } {
  const inks = inkNumbers(place)
  const pictures = paint((width, height) => new InkPixels(width, height, inks))
  const swatches = new InkPixels(inks.size + 1, 1, inks)
  for (const number of inks.values()) swatches.data[number] = number
  pictures.swatches = swatches

  const skyline = new Uint16Array(SHEET_WIDTH).fill(GAP)
  const frames: SheetFrames = {}
  const entries = Object.entries(pictures).sort(([, a], [, b]) => b.height - a.height || b.width - a.width)
  for (const [name, { width, height }] of entries) {
    if (width > SHEET_WIDTH) throw new Error(`${name} is too wide`)
    let best = { x: 0, y: Infinity }
    for (let x = GAP; x + width < SHEET_WIDTH; x += 4) {
      const y = Math.max(...skyline.subarray(x, x + width))
      if (y < best.y) best = { x, y }
    }
    frames[name] = [best.x, best.y, width, height]
    skyline.fill(best.y + height + GAP, best.x, best.x + width + GAP)
  }
  const height = Math.max(...skyline)
  if (height > MAX_SHEET_HEIGHT) throw new Error(`The sheet of ${place} is ${height} pixels high`)
  const sheet = new InkPixels(SHEET_WIDTH, height, inks)
  for (const [name, [x, y]] of Object.entries(frames)) sheet.stamp(pictures[name], x, y)
  sheet.data[0] = 1
  sheet.data[sheet.data.length - 1] = 1
  return { sheet, frames }
}

/** The ink number goes in the three colour channels; the pixels without ink are see-through. */
export function toPicture({ width, height, data }: InkPixels): Picture {
  const pixels = new Uint8ClampedArray(width * height * 4)
  data.forEach((ink, index) => {
    if (ink > 0) pixels.set([ink, ink, ink, 255], index * 4)
  })
  return { width, height, data: pixels }
}
