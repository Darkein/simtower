import type { Frame } from '../../src/render/atlas/types.ts'
import type { Picture } from './painted.ts'
import { Pixels } from './engine.ts'

const PAGE_SIZE = 2048
/** The last column of a page stays empty: it serves as a blank picture. */
const USED_WIDTH = PAGE_SIZE - 1
/** Keeps a neighbour from showing at the edge of a picture when the view is scaled. */
const GAP = 1

interface Trimmed {
  picture: Picture
  left: number
  top: number
  width: number
  height: number
  frames: Frame[]
}

/** The smallest box around what is painted, or undefined when nothing is. */
function trim(picture: Picture): Trimmed | undefined {
  let left = picture.width
  let right = 0
  let top = picture.height
  let bottom = 0
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      if (picture.data[(y * picture.width + x) * 4 + 3] === 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x + 1)
      top = Math.min(top, y)
      bottom = y + 1
    }
  }
  if (right === 0) return undefined
  return { picture, left, top, width: right - left, height: bottom - top, frames: [] }
}

function contentKey({ picture, left, top, width, height }: Trimmed): string {
  const rows = Array.from({ length: height }, (_, row) => {
    const start = ((top + row) * picture.width + left) * 4
    return Buffer.from(picture.data.subarray(start, start + width * 4)).toString('base64')
  })
  return `${width}×${height}:${rows.join('')}`
}

/** Collects pictures, stores identical ones once, then places them in shelves from the tallest to the lowest. */
export class Packer {
  private readonly group: string
  /** Its pictures touch each other in the tower. */
  private readonly isTiled: boolean
  private readonly unique = new Map<string, Trimmed>()

  constructor(group: string, isTiled = false) {
    this.group = group
    this.isTiled = isTiled
  }

  /** The frame is filled by `pages`. */
  add(picture: Picture): Frame | undefined {
    if (picture.width > USED_WIDTH || picture.height > PAGE_SIZE) throw new Error(`Picture larger than a page in ${this.group}`)
    const trimmed = trim(picture)
    if (!trimmed) return undefined
    const key = contentKey(trimmed)
    const known = this.unique.get(key) ?? trimmed
    this.unique.set(key, known)
    const frame: Frame = { page: '', x: 0, y: 0, w: trimmed.width, h: trimmed.height, offsetX: trimmed.left, offsetY: trimmed.top }
    known.frames.push(frame)
    return frame
  }

  addNonEmpty(picture: Picture): Frame {
    const frame = this.add(picture)
    if (!frame) throw new Error(`Empty picture in ${this.group}`)
    return frame
  }

  /** A picture that is empty in one state only still needs a frame in that state. */
  addMaybeEmpty(picture: Picture): Frame {
    return this.add(picture) ?? { page: `${this.group}-0`, x: USED_WIDTH, y: 0, w: 1, h: 1, offsetX: 0, offsetY: 0 }
  }

  pages(): Map<string, Pixels> {
    const waiting = [...this.unique.values()].sort((a, b) => b.height - a.height || b.width - a.width)
    const pages = new Map<string, Pixels>()
    while (waiting.length > 0) {
      const name = `${this.group}-${pages.size}`
      const placed: { trimmed: Trimmed; x: number; y: number }[] = []
      let bottom = 0
      const tallestThatFits = () => waiting.find(({ height }) => bottom + height <= PAGE_SIZE)
      for (let tallest = tallestThatFits(); tallest; tallest = tallestThatFits()) {
        const shelfHeight = tallest.height
        let x = 0
        for (let i = 0; i < waiting.length && x < USED_WIDTH; ) {
          if (waiting[i].height > shelfHeight || x + waiting[i].width > USED_WIDTH) {
            i++
            continue
          }
          const [trimmed] = waiting.splice(i, 1)
          placed.push({ trimmed, x, y: bottom })
          x += trimmed.width + GAP
        }
        bottom += shelfHeight + GAP
      }
      const page = new Pixels(PAGE_SIZE, bottom - GAP)
      for (const { trimmed, x, y } of placed) {
        if (this.isTiled) {
          // On the seam of two tiles, the graphics card may read just left of the second one, or just under the upper one: a hole would show there.
          if (x > 0) copy(trimmed, page, x - 1, y)
          if (y + trimmed.height < page.height) copy(trimmed, page, x, y + 1)
        }
        copy(trimmed, page, x, y)
        for (const frame of trimmed.frames) Object.assign(frame, { page: name, x, y })
      }
      pages.set(name, page)
    }
    return pages
  }
}

function copy({ picture, left, top, width, height }: Trimmed, page: Pixels, x: number, y: number): void {
  for (let row = 0; row < height; row++) {
    const start = ((top + row) * picture.width + left) * 4
    page.data.set(picture.data.subarray(start, start + width * 4), ((y + row) * page.width + x) * 4)
  }
}
