import {
  BRASS, CHROME, COGNAC, COPPER, GREEN, GREY, IVORY, LEAF, LINEN, MARBLE, OAK, OCHRE, OLIVE, PETROL, RED, STEEL, TERRACOTTA, WALNUT, ZINC,
  mix, tones, type Color, type Tones,
} from '../colors.ts'
import { Surface, type Pixels } from '../engine.ts'
import { bulb, glow, shine } from './lamps.ts'
import type { Canvas, Scene, Side } from './scene.ts'
import { mouldedPanels, tiles } from './surfaces.ts'

/* In this file, x is the left of a thing seen from the front and the middle of a seat seen from the side; y is the line where it stands. */

/** Furniture stops the sun and receives it. */
export function asFurniture(s: Canvas, paint: (pixels: Pixels) => void): void {
  s.pixels.as(Surface.Furniture, paint)
}

/** Turns an offset counted along the look of a person into a position. */
const facing = (x: number, side: Side) => (offset: number, width: number) => (side > 0 ? x + offset : x - offset - width + 1)

/* ---------- tables ---------- */

export function rug({ pixels }: Scene, x: number, width: number, tone: Tones, y = 52): void {
  pixels.rect(x, y, width, 4, tone.base).rect(x + 1, y + 1, width - 2, 1, tone.light).rect(x - 1, y + 3, width + 2, 1, tone.dark)
}

interface TableStyle {
  height?: number
  top?: Tones
  legs?: Tones
  legStyle?: 'four' | 'central' | 'cloth'
}

export function table(s: Scene, x: number, y: number, width: number, { height = 19, top = OAK, legs = STEEL, legStyle = 'four' }: TableStyle = {}): void {
  const middle = x + (width >> 1)
  const surface = y - height
  asFurniture(s, (pixels) => {
    pixels.shade(x + 3, y - 1, width, 2, 0.7)
    if (legStyle === 'cloth') {
      pixels.rect(x, surface, width, 1, IVORY.rim).rect(x, surface + 1, width, 9, IVORY.base).rect(x, surface + 9, width, 1, IVORY.dark)
      for (let i = 3; i < width; i += 5) pixels.rect(x + i, surface + 2, 1, 8, IVORY.dark)
      pixels.rect(middle - 1, surface + 10, 2, height - 10, legs.dark)
      return
    }
    if (legStyle === 'central') pixels.rect(middle, surface + 2, 1, height - 2, legs.base).rect(middle - 4, y - 1, 9, 1, legs.base)
    else {
      pixels.rect(x + 2, surface + 2, 1, height - 2, legs.base).rect(x + width - 3, surface + 2, 1, height - 2, legs.dark)
      pixels.rect(x + 5, surface + 2, 1, height - 4, legs.deep).rect(x + width - 6, surface + 2, 1, height - 4, legs.deep)
    }
    pixels.rect(x, surface, width, 1, top.rim).rect(x, surface + 1, width, 1, top.base).rect(x + 1, surface + 2, width - 2, 1, top.deep)
  })
}

/* ---------- seats ---------- */

export function chair(s: Scene, x: number, y: number, side: Side, wood: Tones = OAK, fabric: Tones = wood): void {
  const at = facing(x, side)
  asFurniture(s, (pixels) => {
    pixels.shade(at(-5, 12), y - 1, 12, 1, 0.72)
    pixels.rect(at(-5, 1), y - 11, 1, 11, wood.dark).rect(at(5, 1), y - 11, 1, 11, wood.dark)
    pixels.rect(at(-3, 1), y - 10, 1, 9, wood.deep).rect(at(4, 1), y - 10, 1, 9, wood.deep)
    pixels.rect(at(-6, 13), y - 12, 13, 2, fabric.base).rect(at(-6, 13), y - 12, 13, 1, fabric.light)
    pixels.rect(at(-6, 2), y - 25, 2, 13, fabric.base).rect(at(-6, 1), y - 25, 1, 13, side > 0 ? fabric.rim : fabric.dark)
    pixels.rect(at(-6, 2), y - 25, 2, 1, fabric.rim)
  })
}

export function deskChair(s: Scene, x: number, y: number, side: Side, fabric: Tones = GREY): void {
  const at = facing(x, side)
  asFurniture(s, (pixels) => {
    pixels.rect(at(-1, 1), y - 11, 1, 8, STEEL.base).rect(at(-5, 10), y - 3, 10, 1, STEEL.dark)
    pixels.rect(at(-5, 2), y - 2, 2, 2, STEEL.deep).rect(at(3, 2), y - 2, 2, 2, STEEL.deep)
    pixels.rect(at(-5, 12), y - 12, 12, 2, fabric.base).rect(at(-5, 12), y - 12, 12, 1, fabric.light)
    pixels.rect(at(-7, 2), y - 26, 2, 13, fabric.base).rect(at(-7, 1), y - 26, 1, 13, side > 0 ? fabric.light : fabric.dark)
  })
}

export function stool(s: Scene, x: number, y: number, height = 17, seat: Tones = OAK): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x - 4, y - height, 9, 2, seat.base).rect(x - 4, y - height, 9, 1, seat.rim)
    pixels.line(x - 3, y - height + 2, x - 4, y - 1, STEEL.base).line(x + 3, y - height + 2, x + 4, y - 1, STEEL.dark)
    pixels.rect(x - 3, y - 7, 7, 1, STEEL.base)
  })
}

export function sofa(s: Scene, x: number, y: number, width: number, fabric: Tones): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, y - 1, width + 3, 2, 0.6)
    pixels.rect(x + 3, y - 3, 1, 3, WALNUT.dark).rect(x + width - 4, y - 3, 1, 3, WALNUT.dark)
    pixels.rect(x + 2, y - 24, width - 4, 12, fabric.base).rect(x + 3, y - 25, width - 6, 1, fabric.rim).rect(x + 2, y - 24, 1, 12, fabric.light)
    const cushions = Math.max(2, Math.round(width / 24))
    for (let i = 1; i < cushions; i++) pixels.rect(x + Math.round((i * width) / cushions), y - 24, 1, 21, fabric.dark)
    pixels.rect(x + 3, y - 13, width - 6, 5, fabric.base).rect(x + 3, y - 13, width - 6, 1, fabric.light)
    pixels.rect(x + 3, y - 14, width - 6, 1, fabric.dark).rect(x + 2, y - 8, width - 4, 5, fabric.dark)
    pixels.rect(x, y - 18, 4, 15, fabric.base).rect(x, y - 18, 4, 1, fabric.rim).rect(x, y - 17, 1, 14, fabric.light)
    pixels.rect(x + width - 4, y - 18, 4, 15, fabric.dark).rect(x + width - 4, y - 18, 4, 1, fabric.light)
  })
}

export function cushion(s: Scene, x: number, y: number, fabric: Tones): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, y - 7, 7, 7, fabric.base).rect(x, y - 7, 7, 1, fabric.light)
    pixels.rect(x + 6, y - 6, 1, 6, fabric.dark).rect(x + 1, y - 1, 6, 1, fabric.dark)
  })
}

/** Seen from the side. The arm goes to the front layer, over the person who sits. */
export function armchair(s: Scene, x: number, y: number, side: Side, fabric: Tones): void {
  const at = facing(x, side)
  asFurniture(s, (pixels) => {
    pixels.shade(at(-8, 20), y - 1, 20, 1, 0.65)
    pixels.rect(at(-6, 1), y - 4, 1, 4, WALNUT.dark).rect(at(8, 1), y - 4, 1, 4, WALNUT.dark)
    pixels.rect(at(-7, 17), y - 12, 17, 6, fabric.base).rect(at(-7, 17), y - 12, 17, 1, fabric.light).rect(at(-7, 17), y - 7, 17, 2, fabric.dark)
    if (side > 0) pixels.polygon([[x - 10, y - 28], [x - 6, y - 28], [x - 3, y - 11], [x - 7, y - 6]], fabric.light)
    else pixels.polygon([[x + 11, y - 28], [x + 7, y - 28], [x + 4, y - 11], [x + 8, y - 6]], fabric.dark)
  })
  asFurniture({ pixels: s.front }, (pixels) => {
    pixels.rect(at(-5, 13), y - 18, 13, 2, fabric.light).rect(at(-5, 13), y - 17, 13, 1, fabric.base).rect(at(6, 2), y - 16, 2, 6, fabric.dark)
  })
}

/** A long padded bench against the wall, seen from the front. */
export function wallBench(s: Scene, x: number, width: number, leather: Tones = RED): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, 31, width, 12, leather.base).rect(x, 31, width, 1, leather.rim).rect(x, 42, width, 1, leather.deep)
    for (let i = 7; i < width; i += 9) pixels.rect(x + i, 33, 1, 9, leather.dark).dot(x + i + 4, 37, leather.dark)
    pixels.rect(x, 43, width, 4, leather.base).rect(x, 43, width, 1, leather.light).rect(x, 47, width, 6, WALNUT.deep)
  })
}

/* ---------- beds ---------- */

interface SideBed {
  /** Where the pillow is. */
  head: 'left' | 'right'
  frame?: Tones
  throwColor?: Tones
}

export function bedFromSide(s: Scene, x: number, y: number, width: number, { head, frame = WALNUT, throwColor = OCHRE }: SideBed): void {
  const base = s.hotel.wood
  const at = (offset: number, length: number) => (head === 'left' ? x + offset : x + width - offset - length)
  asFurniture(s, (pixels) => {
    const part = (offset: number, top: number, length: number, height: number, color: Color) => pixels.rect(at(offset, length), y - top, length, height, color)
    pixels.shade(x + 2, y - 1, width + 2, 2, 0.6)
    part(0, 27, 3, 26, frame.dark)
    part(0, 27, 3, 1, frame.light)
    part(1, 26, 1, 25, frame.base)
    part(3, 7, width - 3, 5, base.base)
    part(3, 7, width - 3, 1, base.light)
    part(5, 2, 2, 2, base.dark)
    part(width - 5, 2, 2, 2, base.dark)
    part(3, 14, width - 4, 7, IVORY.base)
    part(3, 14, width - 4, 1, IVORY.rim)
    part(3, 8, width - 4, 1, IVORY.dark)
    part(4, 18, 10, 4, IVORY.light)
    part(4, 18, 10, 1, IVORY.rim)
    part(5, 15, 10, 1, IVORY.dark)
    part(16, 15, width - 18, 7, LINEN.base)
    part(16, 15, width - 18, 1, LINEN.rim)
    part(16, 15, 3, 7, IVORY.light)
    part(width - 15, 16, 11, 9, throwColor.base)
    part(width - 15, 16, 11, 1, throwColor.light)
    part(width - 15, 15, 1, 8, throwColor.dark)
    part(width - 9, 15, 1, 8, throwColor.dark)
  })
}

export function bedFromFront(s: Scene, x: number, y: number, width: number, headboard: Tones, throwColor: Tones): void {
  const pillow = (width - 6) >> 1
  asFurniture(s, (pixels) => {
    pixels.shade(x + 1, y, width + 2, 2, 0.6)
    pixels.rect(x - 1, y - 28, width + 2, 26, headboard.base).rect(x - 1, y - 28, width + 2, 1, headboard.rim).rect(x + width, y - 27, 1, 24, headboard.dark)
    for (let i = 9; i < width; i += 10) pixels.rect(x + i, y - 26, 1, 14, headboard.dark).rect(x + i + 1, y - 26, 1, 14, headboard.light)
    for (const left of [x + 2, x + 4 + pillow]) {
      pixels.rect(left, y - 20, pillow, 6, IVORY.light).rect(left, y - 20, pillow, 1, IVORY.rim).rect(left, y - 15, pillow, 1, IVORY.dark)
    }
    pixels.rect(x, y - 14, width, 13, IVORY.base).rect(x, y - 14, width, 2, IVORY.rim).rect(x, y - 11, width, 1, LINEN.dark)
    pixels.rect(x, y - 8, width, 7, throwColor.base).rect(x, y - 8, width, 1, throwColor.rim).rect(x, y - 2, width, 1, throwColor.dark)
    pixels.rect(x + width - 3, y - 8, 1, 6, throwColor.dark).rect(x, y - 1, width, 1, WALNUT.deep)
  })
}

export function nightstand(s: Scene, x: number, y: number, width = 11): void {
  const { wood } = s.hotel
  const middle = x + (width >> 1)
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, y - 1, width, 1, 0.65)
    pixels.rect(x, y - 13, width, 9, wood.base).rect(x, y - 14, width, 1, wood.rim).rect(x + 1, y - 9, width - 2, 1, wood.deep)
    pixels.rect(x + 1, y - 4, 1, 4, wood.dark).rect(x + width - 2, y - 4, 1, 4, wood.dark)
    pixels.dot(middle, y - 11, BRASS.light).dot(middle, y - 7, BRASS.light)
  })
}

/* ---------- storage ---------- */

export function cabinet(s: Canvas, x: number, y: number, width: number, height: number, wood: Tones = WALNUT, doors = 3): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, y - height + 3, 3, height - 3, 0.75).shade(x + 2, y - 1, width, 2, 0.6)
    pixels.rect(x, y - height, width, height - 2, wood.base).rect(x, y - height, width, 1, wood.rim).rect(x, y - height, 1, height - 2, wood.light)
    pixels.rect(x + width - 1, y - height, 1, height - 2, wood.dark).rect(x + 1, y - 2, width - 2, 1, wood.deep)
    for (let i = 1; i < doors; i++) pixels.rect(x + (i * width) / doors, y - height + 1, 1, height - 3, wood.dark)
  })
}

export function wardrobe(s: Scene, x: number, y: number, width: number, height = 38): void {
  const { wood } = s.hotel
  const half = width >> 1
  const inset = mix(wood.base, wood.dark, 0.35)
  cabinet(s, x, y, width, height, wood, 2)
  asFurniture(s, (pixels) => {
    pixels.rect(x + 2, y - height + 4, half - 4, height - 10, inset).rect(x + half + 2, y - height + 4, half - 4, height - 10, inset)
    pixels.rect(x + half - 2, y - height + 17, 1, 5, BRASS.rim).rect(x + half + 1, y - height + 17, 1, 5, BRASS.light)
    pixels.rect(x - 1, y - height - 1, width + 2, 2, wood.light)
  })
}

export function foldingScreen(s: Scene, x: number, y: number, width: number): void {
  const fabric = tones(s.hotel.curtain)
  const { wood } = s.hotel
  const leaf = Math.floor(width / 3)
  asFurniture(s, (pixels) => {
    for (let i = 0; i < 3; i++) {
      const isTurned = i === 1
      const top = y - 36 + (isTurned ? 2 : 0)
      pixels.rect(x + i * leaf, top, leaf, 34, isTurned ? wood.dark : wood.light)
      pixels.rect(x + i * leaf + 1, top + 2, leaf - 1, 30, isTurned ? fabric.dark : fabric.base)
    }
  })
}

const BINDINGS = ['#a23b2e', '#1f6a5c', '#e0d2ae', '#c98a2c', '#8a5a34', '#5b2f45', '#c2b592', '#5f8048', '#2b2825']

/** A row of books standing on y. */
export function books({ pixels, random }: Scene, x: number, y: number, width: number, height: number): void {
  for (let i = 0; i < width; ) {
    const thickness = random() < 0.7 ? 1 : 2
    const tall = height - Math.floor(random() * 3)
    const binding = tones(BINDINGS[Math.floor(random() * BINDINGS.length)])
    if (random() < 0.13) {
      i += 2
      continue
    }
    pixels.rect(x + i, y - tall, Math.min(thickness, width - i), tall, binding.base).dot(x + i, y - tall, binding.light)
    i += thickness
  }
}

export function bookcase(s: Scene, x: number, y: number, width: number, height: number, wood: Tones = OAK, hasObjects = true): void {
  const { random } = s
  const shelves = Math.max(2, Math.round(height / 11))
  const step = (height - 2) / shelves
  const columns = Math.max(1, Math.round(width / 18))
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, y - height + 3, 3, height - 3, 0.75)
    pixels.rect(x, y - height, width, height, wood.deep).rect(x, y - height, width, 1, wood.rim)
    pixels.rect(x, y - height, 1, height, wood.light).rect(x + width - 1, y - height, 1, height, wood.dark)
    for (let i = 1; i < columns; i++) pixels.rect(x + (i * width) / columns, y - height, 1, height, wood.base)
    for (let j = 1; j <= shelves; j++) {
      const shelf = Math.round(y - height + j * step)
      pixels.rect(x, shelf, width, 1, wood.light)
      for (let i = 0; i < columns; i++) {
        const left = x + Math.round((i * width) / columns) + 2
        const room = Math.round(width / columns) - 3
        const content = random()
        if (content < 0.62 || !hasObjects) books(s, left, shelf, Math.round(room * (0.55 + random() * 0.45)), Math.round(step) - 3)
        else if (content < 0.8) {
          pixels.rect(left + 2, shelf - 5, 4, 5, TERRACOTTA.base).rect(left + 2, shelf - 5, 1, 5, TERRACOTTA.rim).rect(left + 3, shelf - 6, 2, 1, TERRACOTTA.dark)
        } else if (content < 0.92) pixels.rect(left + 1, shelf - 2, 7, 2, LINEN.base).rect(left + 2, shelf - 4, 6, 2, PETROL.light)
      }
    }
  })
}

/* ---------- on the walls ---------- */

const CANVAS_COLORS = ['#ecdcb8', '#e8dcc0', '#d9863a', '#234a40', '#efe4cc', '#8f2f2c', '#e6c670', '#dfe0cc']

/** Eight modern pictures, in a brass frame. */
export function painting({ pixels }: Canvas, x: number, y: number, width: number, height: number, style = 0): void {
  const subject = ((style % 8) + 8) % 8
  const w = width - 2
  const h = height - 2
  const left = (share: number) => x + 1 + w * share
  const top = (share: number) => y + 1 + h * share
  const block = (u: number, v: number, uSize: number, vSize: number, color: Color) => pixels.rect(left(u), top(v), w * uSize, h * vSize, color)
  const disc = (u: number, v: number, radius: number, color: Color) => pixels.ellipse(left(u), top(v), radius, radius, color)
  pixels.shade(x + 2, y + 2, width, height, 0.7)
  pixels.rect(x, y, width, height, BRASS.dark).rect(x, y, width, 1, BRASS.rim).rect(x, y, 1, height, BRASS.light).rect(x + 1, y + 1, w, h, CANVAS_COLORS[subject])
  if (subject === 0) {
    block(0.12, 0.2, 0.3, 0.62, '#d99a26')
    disc(0.62, 0.42, h * 0.24, '#c8402c')
    block(0.3, 0.66, 0.58, 0.2, '#2c4a42')
  } else if (subject === 1) {
    pixels.rect(x + 3, y + 3, w * 0.36, h - 4, '#2f7257')
    block(0.55, 0.4, 0.3, 0.5, '#d9863a')
  } else if (subject === 2) {
    pixels.polygon([[left(0), top(1)], [left(0.35), top(0.35)], [left(0.6), top(0.7)], [left(0.8), top(0.45)], [left(1), top(1)]], '#6e2a34')
    pixels.rect(left(0.72), y + 2, 2, 2, '#fff0cc')
  } else if (subject === 3) {
    pixels.ellipse(left(0.5), top(0.6), w * 0.2, h * 0.3, '#d9a23a')
    disc(0.32, 0.45, 2, '#e9dcc0')
    disc(0.68, 0.35, 2, '#d5573a')
  } else if (subject === 4) {
    const stripes = ['#b63a2c', '#2f7257', '#d99a26']
    for (let i = 1; i < w - 1; i += 3) pixels.rect(x + 1 + i, y + 3 + ((i * 7) % 5), 2, h - 4 - ((i * 7) % 5), stripes[Math.floor(i / 3) % 3])
  } else if (subject === 5) {
    block(0, 0.7, 1, 0.3, '#e0c48c')
    block(0.42, 0.45, 0.16, 0.4, '#f3e6c8')
    disc(0.4, 0.3, h * 0.12, '#f0b02e')
    disc(0.55, 0.22, h * 0.12, '#f6efdc')
    disc(0.64, 0.36, h * 0.1, '#e8843c')
  } else if (subject === 6) {
    block(0, 0.6, 1, 0.4, '#7f9a4c')
    pixels.rect(left(0.2), top(0.3), 1, h * 0.4, '#4a3322').ellipse(left(0.22), top(0.32), 2.6, 2.2, '#3f7040')
  } else {
    pixels.rect(left(0.2), top(0.45), w * 0.6, 1, '#4a4038')
    block(0.3, 0.45, 0.15, 0.35, '#c8402c')
    block(0.55, 0.25, 0.2, 0.2, '#d99a26')
  }
}

/* ---------- plants ---------- */

/** Touches of two pixels, brighter towards the light. */
export function foliage({ pixels, random }: Scene, x: number, y: number, radiusX: number, radiusY: number, leaf: Tones = LEAF, density = 1): void {
  for (let i = 0; i < radiusX * radiusY * 1.5 * density; i++) {
    const angle = random() * 6.28
    const distance = Math.sqrt(random())
    const u = Math.cos(angle) * distance
    const v = Math.sin(angle) * distance
    const towardsLight = -u * 0.6 - v * 0.8
    const color = towardsLight > 0.35 ? leaf.light : towardsLight < -0.25 ? leaf.dark : leaf.base
    pixels.rect(Math.round(x + u * radiusX), Math.round(y + v * radiusY), random() < 0.6 ? 2 : 1, 1, color)
  }
}

export type PlantStyle = 'ficus' | 'olive' | 'palm' | 'snake'

export function plant(s: Scene, x: number, y: number, height = 30, style: PlantStyle = 'ficus', pot: Tones = TERRACOTTA): void {
  const top = y - height
  const stem = height - 8
  asFurniture(s, (pixels) => {
    pixels.shadeEllipse(x + 4, y - 0.5, 8, 1.6, 0.6)
    pixels.rect(x - 4, y - 8, 8, 8, pot.base).rect(x - 4, y - 8, 1, 8, pot.rim).rect(x + 2, y - 8, 2, 8, pot.dark).rect(x - 4, y - 8, 8, 1, pot.light)
    if (style === 'ficus') {
      pixels.line(x, y - 9, x - 1, top + 6, WALNUT.base).line(x, y - 14, x + 4, top + 9, WALNUT.dark)
      foliage(s, x - 2, top + 4, 7, 6)
      foliage(s, x + 4, top + 9, 5, 5)
    } else if (style === 'olive') {
      pixels.line(x, y - 9, x, top + 6, WALNUT.light).line(x, y - 16, x - 4, top + 8, WALNUT.base)
      foliage(s, x, top + 5, 9, 7, OLIVE, 0.8)
    } else if (style === 'palm') {
      for (const [reach, share] of [[-8, 0.62], [-5, 0.9], [0, 1], [5, 0.86], [9, 0.55]]) {
        const color = reach < 0 ? LEAF.light : reach > 3 ? LEAF.dark : LEAF.base
        for (let i = 0; i <= 12; i++) {
          const t = i / 12
          pixels.rect(Math.round(x + reach * t * t * 1.1), Math.round(y - 8 - stem * share * Math.sin(t * 1.9)), 2, 1, color)
        }
      }
    } else {
      for (const [offset, share] of [[-3, 0.7], [-1, 1], [1, 0.8], [2, 0.95]]) {
        pixels.rect(x + offset, y - 8 - stem * share, 1, stem * share, offset < 0 ? LEAF.light : offset > 1 ? LEAF.dark : LEAF.base)
      }
    }
  })
}

/* ---------- small things ---------- */

export function laptop(s: Scene, x: number, y: number, side: Side): void {
  const at = (offset: number) => x + side * offset
  asFurniture(s, (pixels) => {
    pixels.rect(side > 0 ? x : x - 7, y - 1, 8, 1, CHROME.light)
    for (let j = 0; j < 6; j++) pixels.dot(at(7 + (j >> 1)), y - 2 - j, CHROME.base)
  })
  s.pixels.as(s.isEmpty ? Surface.Furniture : Surface.Lit, (pixels) => {
    for (let j = 1; j < 6; j++) pixels.dot(at(6 + (j >> 1)), y - 2 - j, s.isEmpty ? '#4a463f' : '#f2f6da')
  })
  if (s.isNight && !s.isEmpty) {
    s.lamps.push({ kind: 'glow', x: at(2), y: y - 5, radiusX: 14, radiusY: 14, radiusUp: 14, color: [0.95, 1, 0.86], strength: 0.32 })
  }
}

export function monitor(s: Scene, x: number, y: number, side: Side): void {
  asFurniture(s, (pixels) => pixels.rect(x - 2, y - 1, 5, 1, STEEL.base).rect(x, y - 4, 1, 3, STEEL.base).rect(x, y - 15, 2, 12, STEEL.dark))
  s.pixels.as(s.isEmpty ? Surface.Furniture : Surface.Lit, (pixels) => pixels.rect(side > 0 ? x - 1 : x + 2, y - 14, 1, 10, s.isEmpty ? '#3b3833' : '#eef4d2'))
}

export function cup({ pixels }: Canvas, x: number, y: number): void {
  pixels.rect(x, y - 3, 3, 3, IVORY.light).dot(x + 2, y - 1, IVORY.dark)
}

export function wineGlass({ pixels }: Canvas, x: number, y: number): void {
  pixels.dot(x, y - 1, CHROME.rim).dot(x, y - 2, CHROME.light).rect(x - 1, y - 5, 3, 3, '#7c2f38').dot(x - 1, y - 5, '#e6e4dc')
}

export function plate({ pixels }: Canvas, x: number, y: number): void {
  pixels.rect(x, y - 1, 7, 1, IVORY.rim).rect(x + 2, y - 2, 3, 1, COGNAC.light)
}

export function vase({ pixels }: Canvas, x: number, y: number, tone: Tones = PETROL): void {
  pixels.rect(x, y - 5, 4, 5, tone.base).rect(x, y - 5, 1, 5, tone.rim).rect(x + 1, y - 6, 2, 1, tone.dark)
  pixels.line(x + 1, y - 7, x - 2, y - 13, OLIVE.base).line(x + 2, y - 7, x + 5, y - 14, OLIVE.dark)
  pixels.rect(x - 3, y - 14, 2, 2, OLIVE.light).rect(x + 4, y - 16, 2, 2, OLIVE.light).rect(x + 1, y - 12, 2, 2, OLIVE.light)
}

export function suitcase(s: Scene, x: number, y: number, leather: Tones = COPPER): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, y - 11, 14, 10, leather.base).rect(x, y - 11, 14, 1, leather.rim)
    for (const i of [3, 10, 13]) pixels.rect(x + i, y - 10, 1, 9, leather.dark)
    pixels.rect(x + 5, y - 13, 4, 1, STEEL.base).dot(x + 5, y - 12, STEEL.base).dot(x + 8, y - 12, STEEL.base)
    pixels.rect(x + 1, y - 1, 2, 1, STEEL.deep).rect(x + 11, y - 1, 2, 1, STEEL.deep)
  })
}

export function television(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, y - 13, 20, 12, '#1c1a18').rect(x + 8, y - 1, 4, 1, '#1c1a18').rect(x + 1, y - 12, 18, 10, '#2c2a27')
  })
  if (s.isEmpty || !s.isNight) return
  s.pixels.as(Surface.Lit, (pixels) => {
    pixels.rect(x + 1, y - 12, 18, 10, '#d9e8c8').rect(x + 1, y - 6, 18, 4, '#6fa05a').rect(x + 5, y - 9, 3, 4, '#c2412f').rect(x + 12, y - 8, 2, 3, '#f7f3e0')
  })
  glow(s, x + 10, y - 6, 24, 20, { strength: 0.35, radiusUp: 16, color: [0.8, 1, 0.75] })
}

/* ---------- kitchen, bathroom, bar ---------- */

export function kitchen(s: Scene, x: number, y: number, width: number, tone: Tones = GREEN): void {
  const { random } = s
  asFurniture(s, (pixels) => {
    tiles(s, x, 24, width, 14, '#eadfc4', { tileWidth: 6, tileHeight: 4 })
    pixels.shade(x + 2, y - 1, width, 2, 0.6)
    pixels.rect(x, y - 21, width, 20, tone.base).rect(x, y - 23, width, 2, MARBLE.light).rect(x, y - 21, width, 1, tone.deep).rect(x, y - 2, width, 1, tone.deep)
    for (let i = 12; i < width - 3; i += 12) pixels.rect(x + i, y - 20, 1, 18, tone.dark)
    for (let i = 3; i < width - 6; i += 12) pixels.rect(x + i, y - 18, 6, 1, BRASS.light)
    pixels.rect(x, 15, width, 1, OAK.rim).rect(x, 16, width, 1, OAK.base).shade(x, 17, width, 2, 0.82)
    for (let i = 2; i < width - 4; i += 6) {
      const content = random()
      if (content < 0.4) pixels.rect(x + i, 11, 4, 4, IVORY.base).rect(x + i, 11, 4, 1, IVORY.rim)
      else if (content < 0.7) pixels.rect(x + i, 9, 2, 6, TERRACOTTA.base).dot(x + i, 9, TERRACOTTA.rim).rect(x + i + 3, 11, 2, 4, LINEN.base)
      else pixels.rect(x + i, 12, 5, 1, IVORY.light).rect(x + i, 14, 5, 1, IVORY.light).rect(x + i, 13, 5, 1, IVORY.dark)
    }
    pixels.rect(x + width - 14, y - 24, 9, 1, STEEL.dark).rect(x + width - 12, y - 28, 6, 4, CHROME.base).rect(x + width - 12, y - 28, 6, 1, CHROME.rim)
    pixels.rect(x + 6, y - 30, 1, 7, BRASS.light).rect(x + 6, y - 30, 4, 1, BRASS.light)
  })
  if (!s.isEmpty) shine(s, (pixels) => pixels.rect(x + 2, 17, width - 4, 1, bulb(s)))
  glow(s, x + width / 2, 20, width * 0.8, 34, { strength: 0.6, radiusUp: 6 })
}

/** In the front layer: it hides the person who bathes. */
export function bathtub(s: Scene, x: number, y: number): void {
  asFurniture({ pixels: s.front }, (pixels) => {
    pixels.shade(x + 2, y, 40, 1, 0.6)
    pixels.rect(x + 6, y - 2, 3, 2, BRASS.base).rect(x + 33, y - 2, 3, 2, BRASS.dark)
    pixels.polygon([[x + 1, y - 14], [x + 41, y - 14], [x + 38, y - 5], [x + 34, y - 1], [x + 8, y - 1], [x + 4, y - 5]], IVORY.light)
    pixels.polygon([[x + 28, y - 14], [x + 41, y - 14], [x + 38, y - 5], [x + 34, y - 1], [x + 26, y - 1]], IVORY.base)
    pixels.rect(x + 8, y - 2, 26, 1, IVORY.dark).rect(x - 1, y - 16, 44, 2, IVORY.rim).rect(x, y - 14, 42, 1, IVORY.dark)
    pixels.rect(x + 38, y - 27, 1, 11, BRASS.light).rect(x + 34, y - 27, 5, 1, BRASS.rim).rect(x + 34, y - 26, 1, 2, BRASS.base)
    pixels.rect(x + 7, y - 16, 10, 8, TERRACOTTA.base).rect(x + 7, y - 16, 10, 1, TERRACOTTA.rim).rect(x + 7, y - 10, 10, 1, TERRACOTTA.dark)
  })
}

/** Panelled counter with a zinc top and a brass footrail. */
export function zincCounter(s: Scene, x: number, width: number, color: Color = '#8f2a24'): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, 34, 4, 20, 0.7)
    mouldedPanels(s, x + 1, 32, width - 2, 24, color, 12)
    pixels.rect(x - 1, 29, width + 2, 2, ZINC.light).rect(x - 1, 29, width + 2, 1, ZINC.rim).rect(x - 1, 31, width + 2, 1, ZINC.deep)
    pixels.rect(x + 1, 53, width - 2, 1, BRASS.rim).rect(x + 1, 55, width - 2, 2, STEEL.deep)
  })
}

export function coffeeMachine(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, y - 11, 15, 11, COPPER.base).rect(x, y - 11, 15, 2, COPPER.rim).rect(x + 13, y - 9, 2, 9, COPPER.dark)
    pixels.rect(x + 2, y - 7, 10, 1, STEEL.dark).rect(x + 3, y - 6, 2, 3, STEEL.base).rect(x + 9, y - 6, 2, 3, STEEL.base)
    pixels.rect(x + 2, y - 1, 10, 1, STEEL.dark).rect(x + 5, y - 13, 5, 2, BRASS.light)
  })
}

const BOTTLES = ['#4a5a3c', '#7a4a2a', '#8a9a98', '#3a2a2a', '#a07a3c']

export function bottles({ pixels, random }: Scene, x: number, y: number, width: number): void {
  for (let i = 0; i < width; i += 3) {
    if (random() >= 0.86) continue
    const tone = tones(BOTTLES[Math.floor(random() * BOTTLES.length)])
    const height = 5 + Math.floor(random() * 3)
    pixels.rect(x + i, y - height, 2, height, tone.base).rect(x + i, y - height, 1, height, tone.light).dot(x + i, y - height - 1, tone.dark)
  }
}

export function barShelves(s: Scene, x: number, width: number, y = 9): void {
  const { pixels } = s
  const isBacklit = s.isNight && !s.isEmpty
  pixels.rect(x, y - 4, width, 22, '#3a1f17')
  pixels.as(isBacklit ? Surface.Lit : Surface.Wall, () => {
    if (isBacklit) pixels.rect(x + 1, y - 3, width - 2, 9, '#8a4a22').rect(x + 1, y + 7, width - 2, 9, '#a45c2a')
    for (const shelf of [6, 16]) bottles(s, x + 2, y + shelf, width - 4)
  })
  for (const shelf of [6, 16]) pixels.rect(x, y + shelf, width, 1, BRASS.light)
  pixels.rect(x, y - 5, width, 1, BRASS.light).rect(x, y - 5, 1, 23, BRASS.base).rect(x + width - 1, y - 5, 1, 23, BRASS.dark)
  glow(s, x + width / 2, y + 6, width * 0.8, 30, { strength: 0.6 })
}

/* ---------- studio ---------- */

export function easel(s: Scene, x: number, y: number, style = 0): void {
  asFurniture(s, (pixels) => {
    pixels.line(x + 2, y - 38, x - 5, y - 1, OAK.base).line(x + 12, y - 38, x + 19, y - 1, OAK.dark).rect(x + 7, y - 42, 1, 36, OAK.dark)
    painting(s, x - 3, y - 38, 21, 24, style)
    pixels.rect(x - 3, y - 38, 21, 1, IVORY.rim).rect(x - 3, y - 38, 1, 24, IVORY.light).rect(x + 17, y - 38, 1, 24, IVORY.dark).rect(x - 4, y - 14, 23, 2, OAK.light)
  })
}

/** Finished pictures leaning on one another. */
export function canvases(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 14, y - 16, 4, 16, 0.75)
    pixels.rect(x + 6, y - 23, 12, 22, LINEN.dark).rect(x + 6, y - 23, 12, 1, LINEN.light)
    pixels.rect(x, y - 18, 14, 17, IVORY.base).rect(x, y - 18, 14, 1, IVORY.rim).rect(x + 13, y - 18, 1, 17, IVORY.dark)
    pixels.rect(x + 2, y - 15, 7, 6, PETROL.base).rect(x + 6, y - 9, 6, 5, TERRACOTTA.base)
  })
}

export function brushPots({ pixels, random }: Scene, x: number, y: number, width: number): void {
  for (let i = 0; i < width; i += 5) {
    const pot = [TERRACOTTA, LINEN, GREY, OCHRE][Math.floor(random() * 4)]
    pixels.rect(x + i, y - 4, 3, 4, pot.base).rect(x + i, y - 4, 1, 4, pot.rim)
    if (random() >= 0.6) continue
    const tip = x + i + (random() < 0.5 ? 0 : 3)
    pixels.line(x + i + 1, y - 5, tip, y - 10, OAK.light).dot(tip, y - 10, TERRACOTTA.dark)
  }
}
