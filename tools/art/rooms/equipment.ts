import {
  BRASS, COGNAC, CHROME, EBONY, FAIENCE, GREEN, GREY, IVORY, JADE, LEAF, LINEN, MARBLE, OAK, OCHRE, PLUM, RED, SAGE, STEEL, STONE, TERRACOTTA, WALNUT, YELLOW,
  mix, tones, type Color, type Tones,
} from '../colors.ts'
import { Surface, type Pixels } from '../engine.ts'
import { asFurniture, foliage } from './furniture.ts'
import { bulb, glow, shine } from './lamps.ts'
import type { Canvas, Scene, Side } from './scene.ts'
import { mouldedPanels } from './surfaces.ts'

/* Things that belong to one kind of room. As in furniture.ts, y is the line where they stand. */

/* ---------- spa ---------- */

/** A stone basin with a jade mosaic. */
export function pool(s: Scene, x: number, y: number, width: number): void {
  const mosaic = [JADE.base, JADE.light, '#8cc4a6']
  asFurniture(s, (pixels) => {
    pixels.shade(x + 3, y, width, 1, 0.6)
    pixels.rect(x, y - 15, width, 15, STONE.base).rect(x, y - 1, width, 1, STONE.deep)
    for (let i = 0; i < width; i += 6) {
      for (let j = 0; j < 9; j += 3) pixels.rect(x + i + 1, y - 10 + j, 5, 2, mosaic[((i / 6) * 5 + j) % 3])
    }
    pixels.rect(x - 2, y - 15, width + 4, 3, STONE.rim).rect(x - 2, y - 12, width + 4, 1, STONE.dark)
    pixels.rect(x + 5, y - 19, width - 10, 4, JADE.base).rect(x + 5, y - 19, width - 10, 1, JADE.rim)
    for (let i = 9; i < width - 16; i += 17) pixels.rect(x + i, y - 17, 9, 1, JADE.light)
  })
  if (s.isEmpty) return
  shine(s, (pixels) => {
    for (let i = 14; i < width - 14; i += 30) pixels.rect(x + i, y - 16, 4, 1, '#e9f6cf')
  })
}

export function deckChair(s: Scene, x: number, y: number, fabric: Tones = LINEN): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x - 8, y - 1, 40, 1, 0.65)
    pixels.rect(x - 6, y - 11, 34, 2, OAK.light).rect(x - 6, y - 9, 34, 1, OAK.dark).rect(x - 3, y - 9, 2, 9, OAK.base).rect(x + 23, y - 9, 2, 9, OAK.dark)
    pixels.rect(x - 5, y - 14, 33, 3, fabric.light).rect(x - 5, y - 14, 33, 1, fabric.rim)
    pixels.polygon([[x - 12, y - 27], [x - 9, y - 27], [x - 2, y - 11], [x - 6, y - 11]], fabric.base)
  })
}

export function sauna(s: Scene, x: number, width: number): void {
  const { pixels } = s
  pixels.rect(x, 6, width, 48, OAK.dark).rect(x, 6, width, 2, OAK.light)
  for (let j = 9; j < 50; j += 4) pixels.rect(x + 2, j, width - 4, 3, mix(OAK.base, TERRACOTTA.base, 0.24)).rect(x + 2, j, width - 4, 1, OAK.light)
  pixels.rect(x + 4, 38, width - 8, 3, OAK.rim).rect(x + 4, 41, width - 8, 11, OAK.dark)
  for (let i = 8; i < width - 6; i += 6) pixels.rect(x + i, 41, 1, 11, OAK.deep)
  shine(s, () => pixels.rect(x + width - 9, 13, 4, 7, bulb(s)))
  glow(s, x + width - 8, 17, 34, 44)
  pixels.rect(x, 52, width, 2, OAK.light)
}

/** The glass door, in front of the people inside. */
export function saunaGlass({ pixels }: Canvas, x: number, width: number): void {
  const middle = x + (width >> 1)
  pixels.rect(x, 8, 1, 44, BRASS.light).rect(x + width - 1, 8, 1, 44, BRASS.base).rect(middle, 8, 1, 44, BRASS.base)
  for (let j = 0; j < 34; j++) pixels.rect(middle - 4 - (j >> 1), 10 + j, 2, 1, '#fff6df2c')
}

/* ---------- shops ---------- */

const CLOTHES = [TERRACOTTA, IVORY, GREEN, OCHRE, PLUM, LINEN, RED, SAGE]

export function clothesRail(s: Scene, x: number, y: number, width: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, y - 1, width, 1, 0.65)
    pixels.rect(x, y - 32, 1, 32, BRASS.base).rect(x + width - 1, y - 32, 1, 32, BRASS.dark).rect(x, y - 32, width, 1, BRASS.rim)
    pixels.rect(x - 2, y - 1, 5, 1, BRASS.dark).rect(x + width - 3, y - 1, 5, 1, BRASS.dark)
    for (let i = 3, garment = s.seed; i < width - 5; i += 4, garment += 3) {
      const fabric = CLOTHES[garment % CLOTHES.length]
      const length = 15 + Math.floor(s.random() * 7)
      pixels.rect(x + i, y - 31, 1, 2, STEEL.base).rect(x + i - 1, y - 29, 4, length, fabric.base)
      pixels.rect(x + i - 1, y - 29, 1, length, fabric.rim).rect(x + i + 2, y - 28, 1, length - 1, fabric.dark)
    }
  })
}

export function mannequin(s: Scene, x: number, y: number, dress: Tones): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x - 3, y - 1, 7, 1, STEEL.base).rect(x, y - 12, 1, 11, STEEL.base)
    pixels.polygon([[x - 4, y - 34], [x + 5, y - 34], [x + 3, y - 25], [x + 6, y - 11], [x - 5, y - 11], [x - 2, y - 25]], dress.base)
    pixels.rect(x - 3, y - 33, 1, 7, dress.rim).rect(x + 3, y - 33, 1, 7, dress.dark).rect(x - 3, y - 24, 1, 13, dress.light).rect(x + 3, y - 22, 1, 11, dress.dark)
    pixels.rect(x, y - 37, 1, 3, LINEN.base).rect(x - 1, y - 38, 3, 1, LINEN.light)
  })
}

/** Open shelves; `fill` puts things on each board, given its height and its number. */
export function shelves(s: Scene, x: number, y: number, width: number, height: number, fill: (boardY: number, board: number) => void): void {
  const count = Math.round(height / 12)
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, y - height + 3, 3, height - 3, 0.75)
    pixels.rect(x, y - height, width, height, mix(OAK.dark, '#000000', 0.25)).rect(x, y - height, 1, height, OAK.light).rect(x + width - 1, y - height, 1, height, OAK.dark)
    for (let j = 1; j <= count; j++) {
      const board = Math.round(y - height + (j * height) / count) - 1
      fill(board, j)
      pixels.rect(x, board, width, 1, OAK.rim)
    }
    pixels.rect(x, y - height, width, 1, OAK.rim)
  })
}

export function handbag({ pixels }: Canvas, x: number, y: number, leather: Tones): void {
  pixels.rect(x, y - 5, 7, 5, leather.base).rect(x, y - 5, 7, 1, leather.rim).rect(x + 6, y - 4, 1, 4, leather.dark)
  pixels.rect(x + 2, y - 7, 3, 1, leather.dark).dot(x + 2, y - 6, leather.dark).dot(x + 4, y - 6, leather.dark)
}

/** A panelled desk with a marble top; `color` tells whose desk it is. */
export function desk(s: Scene, x: number, y: number, width: number, color: Color = '#2f6a50', top: Tones = MARBLE): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, y - 18, 3, 18, 0.72)
    mouldedPanels(s, x, y - 20, width, 20, color, 13)
    pixels.rect(x - 1, y - 22, width + 2, 2, top.rim).rect(x - 1, y - 20, width + 2, 1, tones(color).deep)
  })
}

export function cashDesk(s: Scene, x: number, y: number, width: number): void {
  desk(s, x, y, width)
  asFurniture(s, (pixels) => {
    pixels.rect(x + width - 12, y - 28, 8, 6, STEEL.base).rect(x + width - 12, y - 28, 8, 1, STEEL.rim).rect(x + 4, y - 25, 6, 3, IVORY.light)
  })
}

/* ---------- garden ---------- */

export function gardenBench(s: Scene, x: number, y: number, width: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, y - 1, width, 2, 0.6)
    for (const j of [24, 20, 16]) pixels.rect(x, y - j, width, 3, GREEN.base).rect(x, y - j, width, 1, GREEN.rim)
    pixels.rect(x - 1, y - 12, width + 2, 2, GREEN.light).rect(x - 1, y - 10, width + 2, 1, GREEN.deep)
    for (const i of [2, width - 4]) pixels.rect(x + i, y - 10, 2, 10, STEEL.dark)
  })
}

export function tree(s: Scene, x: number, y: number, height: number, radius: number, leaf: Tones = LEAF): void {
  asFurniture(s, (pixels) => {
    pixels.line(x, y, x + 1, y - height + 8, WALNUT.base, 2)
    pixels.line(x, y - height / 2, x - radius * 0.6, y - height + 6, WALNUT.dark).line(x + 1, y - height / 2, x + radius * 0.7, y - height + 9, WALNUT.base)
    pixels.ellipse(x, y - height + 6, radius * 0.8, 6, leaf.dark)
    foliage(s, x - radius * 0.4, y - height + 6, radius * 0.8, 7, leaf, 1.3)
    foliage(s, x + radius * 0.45, y - height + 9, radius * 0.7, 6, leaf, 1.3)
  })
}

const FLOWERS = ['#e8606c', '#f4e6c8', '#e8a62e']

export function planter(s: Scene, x: number, y: number, width: number): void {
  const { random } = s
  asFurniture(s, (pixels) => {
    pixels.rect(x, y - 9, width, 9, TERRACOTTA.base).rect(x, y - 9, width, 1, TERRACOTTA.rim).rect(x, y - 1, width, 1, TERRACOTTA.deep)
    for (let i = 7; i < width; i += 8) pixels.rect(x + i, y - 8, 1, 7, TERRACOTTA.dark)
    pixels.rect(x + 1, y - 13, width - 2, 5, LEAF.dark)
    foliage(s, x + width / 2, y - 14, width / 2 - 1, 5, LEAF, 1.2)
    for (let i = 0; i < width / 4; i++) pixels.rect(x + 2 + random() * (width - 5), y - 18 + random() * 7, 2, 2, FLOWERS[i % 3])
  })
}

/* ---------- car park, linen room, plant room, security ---------- */

/** A car seen from the front, 40 wide and 32 high. */
export function parkedCar(s: Scene, x: number, y: number, paint: Color): void {
  const body = tones(paint)
  asFurniture(s, (pixels) => {
    pixels.shade(x - 1, y - 1, 44, 2, 0.45)
    pixels.rect(x + 2, y - 7, 7, 7, '#1a1816').rect(x + 31, y - 7, 7, 7, '#1a1816')
    pixels.polygon([[x + 9, y - 32], [x + 31, y - 32], [x + 36, y - 19], [x + 4, y - 19]], body.base).rect(x + 9, y - 32, 22, 1, body.rim)
    pixels.polygon([[x + 11, y - 30], [x + 29, y - 30], [x + 33, y - 20], [x + 7, y - 20]], '#2e302b')
    for (let j = 0; j < 9; j++) pixels.rect(x + 24 - j, y - 29 + j, 3, 1, '#7f8578')
    pixels.rect(x + 1, y - 21, 3, 3, body.dark).rect(x + 36, y - 21, 3, 3, body.dark)
    pixels.rect(x + 2, y - 19, 36, 14, body.base).rect(x + 3, y - 19, 34, 2, body.rim).rect(x + 2, y - 12, 36, 1, body.dark)
    pixels.rect(x + 11, y - 15, 18, 5, '#26241f').rect(x + 11, y - 13, 18, 1, '#5b574e').rect(x + 14, y - 8, 12, 3, '#efe9d8').rect(x + 2, y - 5, 36, 2, body.deep)
    for (const lamp of [x + 4, x + 30]) pixels.rect(lamp, y - 16, 6, 4, '#f3ead0').rect(lamp, y - 16, 6, 1, '#ffffff')
  })
}

export function washingMachine(s: Scene, x: number, y: number, isRunning: boolean): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 21, y - 22, 2, 22, 0.75)
    pixels.rect(x, y - 24, 20, 24, FAIENCE.base).rect(x, y - 24, 20, 1, FAIENCE.rim).rect(x + 19, y - 23, 1, 23, FAIENCE.dark).rect(x + 1, y - 20, 18, 1, FAIENCE.dark)
    pixels.rect(x + 3, y - 23, 4, 2, YELLOW.base)
    pixels.ellipse(x + 10, y - 10, 7, 7, CHROME.dark).ellipse(x + 10, y - 10, 5.4, 5.4, '#37352f')
    pixels.rect(x + 7, y - 9, 6, 3, isRunning ? TERRACOTTA.light : '#4a473f').rect(x + 7, y - 13, 2, 2, '#8d8a7d')
  })
}

export function linenTrolley(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, y - 1, 27, 1, 0.6)
    pixels.rect(x, y - 24, 26, 21, SAGE.dark).rect(x, y - 24, 26, 1, SAGE.rim).rect(x, y - 14, 26, 1, SAGE.light)
    for (let i = 2; i < 22; i += 8) for (let j = 0; j < 3; j++) pixels.rect(x + i, y - 17 - j * 2, 7, 2, j % 2 ? FAIENCE.base : FAIENCE.rim)
    pixels.rect(x + 2, y - 7, 22, 3, FAIENCE.light).rect(x + 26, y - 26, 2, 24, STEEL.base)
    pixels.rect(x + 2, y - 30, 3, 6, YELLOW.base).rect(x + 7, y - 29, 3, 5, TERRACOTTA.base).rect(x + 12, y - 28, 8, 4, FAIENCE.light)
    pixels.ellipse(x + 4, y - 1.5, 2, 2, STEEL.dark).ellipse(x + 22, y - 1.5, 2, 2, STEEL.dark)
  })
}

/** Folded piles. */
export function linen({ pixels }: Canvas, x: number, y: number, width: number, shift: number): void {
  const fabrics = [FAIENCE.light, LINEN.light, SAGE.light]
  for (let i = 0; i + 8 <= width; i += 10) {
    const pieces = 2 + ((i / 10 + shift) % 2)
    for (let j = 0; j < pieces; j++) pixels.rect(x + i, y - 3 - j * 3, 8, 3, fabrics[(j + shift) % 3]).rect(x + i, y - 1 - j * 3, 8, 1, FAIENCE.dark)
  }
}

export function pipe({ pixels }: Canvas, x: number, y: number, width: number, height: number, tone: Tones): void {
  pixels.rect(x, y, width, height, tone.base)
  if (width > height) pixels.rect(x, y, width, 1, tone.rim).rect(x, y + height - 1, width, 1, tone.dark)
  else pixels.rect(x, y, 1, height, tone.rim).rect(x + width - 1, y, 1, height, tone.dark)
}

export function tank(s: Scene, x: number, y: number, width: number, height: number, tone: Tones): void {
  const top = y - height
  const middle = x + width / 2
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, top + 5, 3, height - 5, 0.7)
    pixels.rect(x + 2, y - 3, 3, 3, STEEL.dark).rect(x + width - 5, y - 3, 3, 3, STEEL.dark)
    pixels.rect(x, top + 3, width, height - 6, tone.base).rect(x + 2, top, width - 4, 3, tone.base).rect(x + 2, top, width - 4, 1, tone.rim)
    pixels.rect(x + 2, top + 4, 2, height - 9, tone.rim).rect(x + width - 4, top + 3, 4, height - 6, tone.dark)
    pixels.rect(x, top + 12, width, 1, tone.dark).rect(x, y - 9, width, 1, tone.dark)
    pixels.ellipse(middle, top + 20, 4, 4, FAIENCE.light).line(middle, top + 20, middle + 2, top + 18, '#a33226')
  })
}

export function electricCabinet(s: Scene, x: number, y: number, width: number, height: number): void {
  const top = y - height
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, top + 3, 3, height - 3, 0.7)
    pixels.rect(x, top, width, height, GREY.light).rect(x, top, width, 1, GREY.rim).rect(x + width - 1, top, 1, height, GREY.dark)
    pixels.rect(x + (width >> 1), top + 1, 1, height - 1, GREY.dark).rect(x + 3, top + 21, 6, 6, YELLOW.base).rect(x + 5, top + 22, 2, 4, '#2b2822')
    for (let i = 0; i < 3; i++) pixels.rect(x + 3 + i * 4, top + 5, 2, 2, STEEL.dark)
  })
  if (s.isEmpty) return
  shine(s, (pixels) => pixels.rect(x + 3, top + 5, 2, 2, '#f7e9b0').rect(x + 7, top + 5, 2, 2, '#e79a3a'))
}

/** A wall of surveillance screens. */
export function screenWall(s: Scene, x: number, y: number, columns: number, rows: number): void {
  const { pixels, random } = s
  pixels.rect(x - 2, y - 2, columns * 19 + 3, rows * 13 + 3, '#24221f')
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const left = x + i * 19
      const top = y + j * 13
      const picture = ['#c9d3a4', '#b8c698', '#d6d9b4'][(i + j * 2) % 3]
      pixels.rect(left, top, 17, 11, '#34322d')
      if (s.isEmpty) continue
      shine(s, () => {
        pixels.rect(left, top, 17, 11, picture).rect(left, top + 7, 17, 4, mix(picture, '#4b5238', 0.45))
        pixels.rect(left + 2 + random() * 5, top + 2, 1, 6, mix(picture, '#4b5238', 0.7)).rect(left + 7 + random() * 7, top + 4, 2, 5, '#3a3d2c')
      })
    }
  }
  if (s.isEmpty) return
  s.lamps.push({
    kind: 'glow', x: x + columns * 9, y: y + rows * 7, radiusX: 48, radiusY: 40, radiusUp: 40, color: [0.92, 1, 0.72], strength: s.isNight ? 0.45 : 0.14,
  })
}

export function lockers(s: Scene, x: number, y: number, count: number, tone: Tones = SAGE): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + count * 11, y - 37, 3, 37, 0.72)
    for (let i = 0; i < count; i++) {
      const left = x + i * 11
      pixels.rect(left, y - 40, 11, 40, tone.base).rect(left, y - 40, 11, 1, tone.rim).rect(left, y - 40, 1, 40, tone.light).rect(left + 10, y - 40, 1, 40, tone.dark)
      pixels.rect(left + 3, y - 36, 5, 1, tone.dark).rect(left + 3, y - 34, 5, 1, tone.dark).rect(left + 8, y - 21, 1, 3, BRASS.light)
    }
  })
}

/* ---------- music and stage ---------- */

export function grandPiano(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, y - 1, 42, 2, 0.5)
    pixels.rect(x + 4, y - 14, 2, 14, EBONY.base).rect(x + 36, y - 14, 2, 14, EBONY.base)
    pixels.polygon([[x + 8, y - 24], [x + 40, y - 42], [x + 42, y - 40], [x + 12, y - 22]], EBONY.rim).rect(x + 25, y - 32, 1, 9, BRASS.light)
    pixels.rect(x, y - 22, 44, 9, EBONY.base).rect(x, y - 22, 44, 1, '#8a7462').rect(x, y - 14, 44, 1, EBONY.deep)
    pixels.rect(x - 5, y - 19, 7, 2, FAIENCE.rim).rect(x - 5, y - 17, 7, 3, EBONY.light)
  })
}

/** A padded folding seat in profile, as in theatres: thick back, thick cushion, solid foot. */
export function theaterSeat(s: Scene, x: number, y: number, side: Side, velvet: Tones): void {
  const at = (offset: number, width: number) => (side > 0 ? x + offset : x - offset - width + 1)
  asFurniture(s, (pixels) => {
    pixels.shade(at(-7, 15), y - 1, 15, 1, 0.65)
    pixels.rect(at(-3, 6), y - 8, 6, 8, STEEL.dark).rect(at(-5, 10), y - 1, 10, 1, STEEL.base)
    pixels.rect(at(-6, 13), y - 13, 13, 5, velvet.base).rect(at(-6, 13), y - 13, 13, 1, velvet.light).rect(at(-6, 13), y - 9, 13, 1, velvet.dark)
    pixels.rect(at(-9, 4), y - 28, 4, 20, velvet.base).rect(at(-8, 2), y - 29, 2, 1, velvet.rim).rect(at(-6, 1), y - 28, 1, 15, velvet.light).rect(at(-9, 1), y - 27, 1, 19, velvet.dark)
    pixels.rect(at(-6, 10), y - 18, 10, 2, WALNUT.light).rect(at(-6, 10), y - 17, 10, 1, WALNUT.dark)
  })
}

/** A lectern with its small microphone. */
export function lectern(s: Scene, x: number, y: number, wood: Tones = OAK): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 13, y - 20, 3, 20, 0.7)
    pixels.rect(x, y - 21, 13, 21, wood.base).rect(x, y - 21, 1, 21, wood.light).rect(x + 12, y - 21, 1, 21, wood.dark).rect(x + 2, y - 17, 9, 12, mix(wood.base, wood.dark, 0.35))
    pixels.rect(x - 2, y - 23, 17, 3, wood.base).rect(x - 2, y - 24, 17, 1, wood.rim).rect(x - 2, y - 20, 17, 1, wood.deep).rect(x + 5, y - 26, 8, 2, IVORY.light)
    pixels.line(x + 2, y - 25, x, y - 31, STEEL.rim).rect(x - 1, y - 33, 3, 2, STEEL.rim)
  })
}

/** Stage light hung from a batten, throwing a cone of its own colour. */
export function spotlight(s: Scene, x: number, y: number, slant: number, color: readonly [number, number, number], strength = 0.6, reach = 70): void {
  s.pixels.rect(x, y - 3, 1, 3, STEEL.base).polygon([[x - 2, y], [x + 3, y], [x + 3 + slant, y + 5], [x - 2 + slant, y + 5]], STEEL.dark)
  shine(s, (pixels: Pixels) => pixels.rect(x - 2 + slant, y + 5, 5, 1, bulb(s)))
  if (s.isEmpty) return
  s.lamps.push({ kind: 'glow', x: x + slant * 5, y: y + reach * 0.55, radiusX: 34, radiusY: reach * 0.6, radiusUp: reach * 0.6, color, strength: strength * (s.isNight ? 1 : 0.45) })
}

export function statue(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 4, y - 1, 16, 2, 0.6)
    pixels.rect(x, y - 16, 16, 16, OAK.base).rect(x, y - 16, 16, 1, OAK.rim).rect(x + 13, y - 15, 3, 15, OAK.dark)
    pixels.polygon([[x + 3, y - 16], [x + 4, y - 25], [x + 6, y - 30], [x + 11, y - 30], [x + 14, y - 24], [x + 14, y - 16]], TERRACOTTA.base)
    pixels.ellipse(x + 8.5, y - 34, 3.6, 4.4, TERRACOTTA.base).rect(x + 5, y - 36, 2, 18, TERRACOTTA.light).rect(x + 12, y - 27, 2, 11, TERRACOTTA.dark)
  })
}

/** Museum case: a plinth under glass, with something precious inside. */
export function displayCase(s: Scene, x: number, y: number, width: number, treasure: Tones = COGNAC): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, y - 14, 3, 14, 0.75)
    pixels.rect(x, y - 15, width, 15, IVORY.base).rect(x, y - 15, width, 1, IVORY.rim).rect(x + width - 2, y - 14, 2, 14, IVORY.dark)
    const middle = x + (width >> 1)
    pixels.rect(middle - 2, y - 17, 5, 2, treasure.dark).rect(middle - 3, y - 23, 7, 6, treasure.base).rect(middle - 3, y - 23, 2, 6, treasure.rim).rect(middle - 1, y - 26, 3, 3, treasure.light)
    pixels.outline(x + 1, y - 30, width - 2, 15, '#d9e6dc').rect(x + 2, y - 29, width - 4, 13, '#e6f0e61c').line(x + 3, y - 20, x + 8, y - 28, '#ffffff66')
  })
  glow(s, x + width / 2, y - 22, 20, 20, { strength: 0.5 })
}

/** Lit letters or shapes on a dark board are drawn by `paint`; the frame is brass. */
export function litBoard(s: Scene, x: number, y: number, width: number, height: number, paint: (pixels: Pixels) => void): void {
  s.pixels.rect(x, y, width, height, '#1b1613').outline(x, y, width, height, BRASS.light)
  s.pixels.as(Surface.Lit, paint)
  glow(s, x + width / 2, y + height / 2, width * 0.8, height * 1.1, { strength: 0.4 })
}
