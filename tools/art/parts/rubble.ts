import type { FindKind } from '../../../src/data/places.ts'
import { FIND_CELLS, FIND_GLOW_PX, HEAP_PX, RAY_PX, RUIN } from '../../../src/render/atlas/parts.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, LEAF, OAK, STONE, TERRACOTTA, WALNUT, mix, tones, type Color } from '../colors.ts'
import { Pixels, atNight, random } from '../engine.ts'
import { ivyLeaf } from './facades.ts'

/* What time has left in the floors of old buildings, painted in the light of the day. */

/** Under this row people walk. */
const PILE_BOTTOM = HEAP_PX.foot
/** Where two of its pieces meet. */
const PILE_PX = HEAP_PX.height
const PLASTER = tones('#b7a286')
const BRICKS = tones('#a2614a')
const FALLEN_TILE = tones('#ad6448')
const BEAM = tones('#7a5638')
/** Marble that has seen the rain: it must not shine among the stones at night. */
const WORN = tones('#a3937a')
const SHADOW = '#33241c'

type Stone = readonly [width: number, height: number, tone: ReturnType<typeof tones>]
const STONES: readonly Stone[] = [[8, 5, BRICKS], [7, 4, BRICKS], [9, 6, PLASTER], [6, 5, PLASTER], [11, 7, tones('#a99a80')], [5, 4, FALLEN_TILE], [8, 4, FALLEN_TILE], [12, 5, PLASTER]]

function stone(p: Pixels, x: number, y: number, [width, height, tone]: Stone): void {
  p.rect(x, y, width, height, tone.base).rect(x, y, width, 1, tone.light).rect(x, y + height - 1, width, 1, tone.deep).rect(x + width - 1, y + 1, 1, height - 1, tone.dark)
}

const beam = (p: Pixels, x1: number, y1: number, x2: number, y2: number) =>
  p.line(x1, y1, x2, y2, BEAM.deep, 5).line(x1, y1, x2, y2, BEAM.base, 4).line(x1, y1, x2, y2, BEAM.rim)

/** Stones and bricks, the largest at the foot, under a skyline given by `heightAt`. */
function pile(p: Pixels, seed: number, heightAt: (x: number) => number): void {
  const next = random(seed)
  for (let x = 0; x < p.width; x++) {
    const height = Math.round(heightAt(x))
    p.rect(x, PILE_BOTTOM - height, 1, height, '#6d5442').rect(x, PILE_BOTTOM - height, 1, 2, '#a4896b').rect(x, PILE_BOTTOM - 2, 1, 2, SHADOW)
  }
  // From the back to the front: each stone hides a part of those behind.
  for (let row = 0; row < 5; row++) {
    for (let x = -4 + next() * 6; x < p.width; x += 6 + next() * 6) {
      const kind = STONES[Math.floor(next() * STONES.length)]
      const height = heightAt(Math.max(0, Math.min(p.width - 1, x + kind[0] / 2)))
      const y = PILE_BOTTOM - height + (height - kind[1]) * (row / 4) + next() * 2 - 1
      if (height < kind[1] || x < 0 || x + kind[0] > p.width) continue
      stone(p, Math.round(x), Math.round(Math.min(y, PILE_BOTTOM - kind[1])), kind)
    }
  }
  for (let grain = 0; grain < p.width / 3; grain++) p.rect(next() * (p.width - 2), PILE_BOTTOM - 1 - next() * 3, 2, 1, ['#d8c4a4', '#a4896b', '#b4623f'][Math.floor(next() * 3)])
}

/** How high each end is, from the edge of its heap: only some have a beam, or a row of heaps would look like a pattern. */
const ENDS: readonly ((x: number) => number)[] = [
  (x) => PILE_PX * Math.sin(Math.min(1, (x + 5) / 56) * Math.PI * 0.5) ** 1.1 + Math.sin(x / 6) * 1.5,
  (x) => Math.min(PILE_PX + 5, PILE_PX * ((x + 4) / 38) ** 0.8) - Math.max(0, x - 44) * 0.25,
  (x) => PILE_PX * Math.sin(Math.min(1, (x + 5) / 56) * Math.PI * 0.5) ** 1.1 + Math.sin(x / 6) * 1.5,
  // A second small heap at the foot of the large one.
  (x) => Math.max(11 - Math.abs(x - 13) * 0.75, PILE_PX * Math.min(1, Math.max(0.12, (x - 14) / 34)) ** 0.8),
  // Piled up against something that is gone.
  (x) => Math.min(PILE_PX + 7, 7 + x * 0.85) - Math.max(0, x - 30) * 0.21,
]

/** The left end of a heap, two cells wide; its mirror closes the right. */
export function paintRubbleEnd(variant: number): Pixels {
  const p = new Pixels(2 * CELL_PX, ROOM_PX)
  if (variant === 0) beam(p, 30, PILE_BOTTOM - 12, 58, 12)
  pile(p, 70 + variant * 9, ENDS[variant])
  if (variant === 1) {
    beam(p, 4, PILE_BOTTOM - 5, 40, PILE_BOTTOM - 22)
    p.line(10, PILE_BOTTOM - 9, 10, PILE_BOTTOM - 17, '#5a4a40').line(33, PILE_BOTTOM - 20, 31, PILE_BOTTOM - 29, '#5a4a40')
  }
  // A slab of floor, fallen flat.
  if (variant === 3) p.polygon([[22, PILE_BOTTOM - 13], [49, PILE_BOTTOM - 19], [52, PILE_BOTTOM - 14], [25, PILE_BOTTOM - 8]], PLASTER.base).line(22, PILE_BOTTOM - 13, 49, PILE_BOTTOM - 19, PLASTER.rim).line(25, PILE_BOTTOM - 8, 52, PILE_BOTTOM - 14, PLASTER.deep)
  // Gravel up to the edge.
  return p.rect(0, PILE_BOTTOM - 2, 3, 2, '#a4896b').rect(5, PILE_BOTTOM - 4, 3, 2, BRICKS.light)
}

/** A cell between the two ends. */
export function paintRubbleMiddle(variant: number): Pixels {
  const p = new Pixels(CELL_PX, ROOM_PX)
  if (variant === 1) beam(p, 25, PILE_BOTTOM - 14, 12, 19)
  pile(p, 91 + variant * 13, (x) => PILE_PX + [4, 1, -4][variant] * Math.sin((x / CELL_PX) * Math.PI))
  // Curved tiles, fallen from the roof.
  if (variant === 2) for (const [x, y] of [[4, 24], [13, 26], [9, 20]]) p.ellipse(x + 5, PILE_BOTTOM - y + 5, 6, 4, FALLEN_TILE.dark).ellipse(x + 5, PILE_BOTTOM - y + 4, 5, 3, FALLEN_TILE.light)
  return p
}

/** What the heaps still hold of the life before. Each stands on the last row of its box. */
const THINGS: readonly ((p: Pixels) => void)[] = [
  // A capital.
  (p) => void p.rect(10, 26, 20, 14, STONE.base).rect(10, 26, 20, 1, STONE.rim).rect(7, 20, 26, 6, STONE.light).rect(7, 20, 26, 1, STONE.rim).rect(7, 25, 26, 1, STONE.dark).ellipse(10, 27, 4, 4, STONE.light).ellipse(30, 27, 4, 4, STONE.base).ellipse(10, 27, 2, 2, STONE.dark).ellipse(30, 27, 2, 2, STONE.dark).rect(26, 28, 4, 12, STONE.dark),
  // A cart wheel.
  (p) => {
    p.ellipse(20, 26, 15, 15, WALNUT.dark).ellipse(20, 26, 12.5, 12.5, WALNUT.light).ellipse(20, 26, 11, 11, '#4a372a')
    for (let spoke = 0; spoke < 8; spoke++) p.line(20, 26, 20 + Math.cos((spoke / 4) * Math.PI) * 11, 26 + Math.sin((spoke / 4) * Math.PI) * 11, WALNUT.light)
    p.ellipse(20, 26, 3, 3, WALNUT.base)
  },
  // A jar for oil.
  (p) => void p.ellipse(20, 26, 10, 13, TERRACOTTA.base).ellipse(16, 24, 3, 8, TERRACOTTA.light).rect(14, 9, 12, 5, TERRACOTTA.light).rect(14, 13, 12, 1, TERRACOTTA.deep).line(27, 11, 30, 19, TERRACOTTA.dark, 2).line(12, 11, 9, 19, TERRACOTTA.light, 2).line(22, 18, 26, 32, TERRACOTTA.deep),
  // A chair on three legs.
  (p) => void p.line(10, 40, 13, 24, OAK.dark, 2).line(28, 39, 25, 25, OAK.dark, 2).line(12, 24, 8, 5, OAK.base, 2).line(20, 23, 16, 3, OAK.base, 2).polygon([[10, 22], [27, 23], [29, 27], [12, 27]], OAK.light).line(9, 9, 17, 7, OAK.light, 2).line(10, 15, 18, 13, OAK.light, 2),
  // A frame that has lost its picture.
  (p) => void p.polygon([[5, 14], [28, 6], [36, 33], [13, 40]], BRASS.base).polygon([[9, 16], [26, 10], [32, 31], [16, 36]], '#3b2c26').line(5, 14, 28, 6, BRASS.rim).line(5, 14, 13, 40, BRASS.light),
  // A barrel.
  (p) => void p.ellipse(20, 26, 12, 14, OAK.dark).rect(9, 15, 22, 24, OAK.base).rect(11, 15, 4, 24, OAK.light).rect(26, 15, 5, 24, OAK.dark).rect(8, 19, 24, 2, '#4c4640').rect(8, 32, 24, 2, '#4c4640').ellipse(20, 14, 11, 3, OAK.rim).ellipse(20, 14, 9, 2, OAK.dark),
  // The head of a statue, as calm as ever.
  (p) => void p.ellipse(20, 24, 9, 11, WORN.light).rect(15, 32, 10, 8, WORN.base).ellipse(20, 17, 10, 7, WORN.base).ellipse(17, 15, 4, 3, WORN.rim).rect(14, 23, 3, 1, WORN.deep).rect(20, 23, 3, 1, WORN.deep).rect(17, 24, 2, 5, WORN.rim).rect(16, 31, 5, 1, WORN.dark).rect(25, 22, 4, 11, WORN.dark),
]

export function paintThing(index: number): Pixels {
  const p = new Pixels(RUIN.thingPx, RUIN.thingPx)
  THINGS[index](p)
  return p
}

/** What has grown there: tufts, a small fig tree, ivy that comes down from the ceiling. */
export const GROWTHS = ['weeds.0', 'weeds.1', 'fig', 'ivy.0', 'ivy.1'] as const
export function paintGrowth(name: (typeof GROWTHS)[number]): Pixels {
  const next = random(name.length * 17 + name.charCodeAt(name.length - 1))
  if (name === 'fig') {
    const p = new Pixels(56, 52)
    p.line(27, 52, 26, 30, '#7d6a52', 4).line(27, 40, 14, 24, '#7d6a52', 2).line(28, 36, 42, 20, '#7d6a52', 3).line(27, 31, 30, 12, '#8d7a60', 2)
    for (const [x, y, size] of [[12, 22, 6], [22, 13, 7], [33, 9, 7], [43, 18, 7], [30, 22, 6], [18, 30, 5], [40, 28, 5]]) {
      for (let leaf = 0; leaf < 9; leaf++) {
        const [left, top] = [x + (next() - 0.5) * size * 2.4, y + (next() - 0.5) * size * 1.7]
        const color = ['#3f7a3e', '#559048', '#6fa653', '#87bd60'][Math.floor(next() * 4)]
        // Leaves like open hands.
        p.rect(left, top, 5, 3, color).rect(left + 1, top - 1, 1, 1, color).rect(left + 3, top - 1, 1, 1, color).rect(left + 1, top + 3, 3, 1, color).dot(left + 2, top + 1, mix(color, '#e8f4b0', 0.4))
      }
    }
    return p.rect(16, 28, 3, 3, '#6b3f63').rect(37, 24, 3, 3, '#6b3f63')
  }
  if (name.startsWith('ivy')) {
    const p = new Pixels(48, 44)
    for (const [x, length] of name === 'ivy.0' ? [[6, 26], [15, 40], [25, 18], [36, 32]] : [[9, 38], [20, 16], [30, 42], [41, 22]]) {
      p.line(x, 0, x + 2, length, '#4a3b26')
      for (let y = 0; y < length; y += 2.4) ivyLeaf(p, x + (next() - 0.5) * 7 * (1 - (y / length) * 0.6), y, next())
    }
    for (let leaf = 0; leaf < 34; leaf++) ivyLeaf(p, next() * 45, next() * 5, next())
    return p
  }
  const p = new Pixels(30, 22)
  for (let blade = 0; blade < 16; blade++) {
    const x = 6 + next() * 18
    p.line(x, 22, x + (x - 15) * 0.5 + (next() - 0.5) * 3, 22 - 8 - next() * 11, [LEAF.base, LEAF.light, '#8fae52', '#6d8f3e'][blade % 4])
  }
  const petals = name === 'weeds.0' ? '#d8432f' : '#f3d04e'
  for (const [x, y] of [[8, 5], [16, 2], [23, 7]]) p.rect(x - 1, y, 4, 2, petals).rect(x, y - 1, 2, 4, petals).dot(x, y + 1, name === 'weeds.0' ? '#7a1f18' : '#fff3b8')
  return p
}

/** Over the bare floor, two cells wide, behind a heap: plaster fallen from the bricks, a window without panes, stains. */
export function paintScars(variant: number): Pixels {
  const p = new Pixels(2 * CELL_PX, ROOM_PX)
  const next = random(200 + variant * 31)
  // The air is thick behind the heaps.
  const bare = (x: number, y: number, width: number, height: number) => {
    for (let row = 0; row < height; row++) {
      const [from, to] = [Math.round(x + (Math.sin(row * 0.55 + x) + 1) * 1.6 + next() * 2), Math.round(x + width - (Math.sin(row * 0.4 + width) + 1) * 1.6 - next() * 2)]
      p.rect(from, y + row, to - from, 1, row % 4 === 3 ? '#6b3b2c' : row % 8 < 3 ? '#a2583e' : '#b26a4c')
      if (row % 4 !== 3) for (let joint = from - (from % 8) + (row % 8 < 3 ? 8 : 4); joint < to; joint += 8) p.dot(joint, y + row, '#6b3b2c')
      p.dot(from - 1, y + row, '#f3e8d490').dot(to, y + row, '#3b2a2280')
    }
  }
  if (variant === 0) bare(1, 27, 18, 21)
  if (variant === 1) {
    bare(46, 3, 17, 21)
    bare(26, 41, 24, 9)
  }
  if (variant === 2) bare(1, 5, 18, 13)
  if (variant === 3) bare(47, 27, 16, 21)
  // What is left of the window: a frame that hangs, a few points of glass.
  const [left, right, top, bottom] = [19, 47, 11, 40]
  if (variant % 2 === 0) p.rect(left + 13, top, 2, 11, '#6b5140').line(right - 5, top + 5, right - 9, top + 15, '#6b5140', 2)
  else p.rect(left + 13, top, 2, 17, '#6b5140').rect(left, top + 14, 15, 2, '#6b5140').polygon([[left + 1, bottom], [left + 7, bottom], [left + 1, bottom - 9]], '#cfe6e060')
  let crack = variant * 13 + 5
  for (let y = 3; y < 40; y++) {
    if (y % 4 === 0) crack += next() < 0.5 ? -1 : 1
    p.dot(crack, y, '#3b2a2290')
  }
  for (let drip = 0; drip < 4; drip++) p.rect(next() * 60, 3, 2 + next() * 2, 6 + next() * 16, '#2c211c2c')
  return p
}

/** The sun comes in by a hole of the wall and falls on the floor. Pale: the display gives it the color of the hour. */
export function paintRay(): Pixels {
  const p = new Pixels(RAY_PX.width, ROOM_PX)
  for (const [from, width, opacity] of [[0, 28, '3a'], [4, 9, '40'], [17, 6, '40']] as const) {
    p.polygon([[from, 12], [from + width, 12], [from + width + 46, 52], [from + 46, 52]], `#ffffff${opacity}`)
  }
  p.ellipse(66, 53, 22, 3, '#ffffff80').ellipse(64, 53, 12, 2, '#ffffff90')
  return p
}

const FIND_PX = FIND_CELLS * CELL_PX

/** What was under the rubble, on its wall. It has its own light: the night changes nothing. */
export function paintFind(kind: FindKind): Pixels {
  const p = new Pixels(FIND_PX, ROOM_PX)
  if (kind === 'fresco') paintFresco(p)
  else if (kind === 'fireplace') paintFireplace(p)
  else paintVault(p)
  return p
}

function paintFresco(p: Pixels): void {
  const next = random(4)
  p.rect(2, 2, 124, 51, '#d9c49c').rect(6, 4, 116, 46, '#8c5f33').rect(7, 5, 114, 44, BRASS.light).rect(9, 7, 110, 40, '#8c5f33').rect(10, 8, 108, 38, '#f2dba6')
  // A sky of gold and blue over the hills, a town, a procession.
  p.rect(10, 8, 108, 15, '#6fa7bf').rect(10, 19, 108, 5, '#a9cbc4').ellipse(98, 15, 6, 6, '#f7d777').ellipse(98, 15, 4, 4, '#fff0b8')
  p.ellipse(30, 32, 26, 10, '#7f9d58').ellipse(80, 33, 34, 11, '#93ad61').rect(10, 32, 108, 14, '#b9a45e').rect(10, 32, 108, 1, '#d8c77c')
  for (const [x, height, color] of [[17, 13, '#c9785a'], [24, 9, '#e9c98f'], [30, 16, '#d99a6c'], [36, 8, '#efdcb2']] as const) p.rect(x, 27 - height, 6, height, color).rect(x + 4, 27 - height, 2, height, mix(color, '#6b3b2c', 0.35)).polygon([[x - 1, 27 - height], [x + 3, 23 - height], [x + 7, 27 - height]], '#a8472f').rect(x + 1, 30 - height, 1, 2, '#5b3a2c')
  for (const x of [48, 53, 109]) p.ellipse(x, 21, 2, 7, '#3f6a45')
  for (const [x, robe, hood] of [[56, '#b8442f', '#8a2d20'], [67, '#2f5f8f', '#24486c'], [78, '#e0a63c', '#b57f24'], [89, '#f3ead6', '#cbbd9d'], [101, '#7a3c66', '#5a2a4a']] as const) {
    p.ellipse(x + 3, 22, 4.5, 4.5, '#f7d777').ellipse(x + 3, 23, 2.6, 3, '#e6b48a').rect(x + 1, 20, 5, 2, hood)
    p.polygon([[x, 26], [x + 7, 26], [x + 9, 45], [x - 2, 45]], robe).line(x + 5, 27, x + 7, 44, hood).line(x + 1, 31, x - 2, 34, '#e6b48a')
  }
  for (let flake = 0; flake < 9; flake++) {
    const [x, y] = [10 + next() * 98, 8 + next() * 34]
    p.rect(x, y, 4 + next() * 7, 2, '#e6d6b2').rect(x + 1, y + 2, 3, 1, '#cdb98f')
  }
  for (let x = 12; x < 118; x += 8) p.rect(x, 5, 4, 1, BRASS.rim).rect(x, 48, 4, 1, BRASS.dark)
  p.rect(2, 2, 4, 51, '#d9c49c').rect(6, 4, 4, 46, '#8c5f33').rect(7, 5, 2, 44, BRASS.light).rect(118, 4, 4, 46, '#8c5f33').rect(119, 5, 2, 44, BRASS.light).rect(122, 2, 4, 51, '#d9c49c')
}

function paintFireplace(p: Pixels): void {
  const marble = tones('#e4d8c2')
  p.rect(0, 2, FIND_PX, 51, '#7c4a35')
  for (let y = 2; y < 53; y += 5) for (let x = (y % 2) * 5; x < FIND_PX; x += 10) p.rect(x, y, 9, 4, (x + y) % 3 ? '#8a5540' : '#96604a')
  // The hood, its coat of arms, then the mantel on two lions.
  p.polygon([[42, 2], [86, 2], [94, 21], [34, 21]], marble.base).polygon([[42, 2], [48, 2], [42, 21], [34, 21]], marble.light).polygon([[80, 2], [86, 2], [94, 21], [86, 21]], marble.dark)
  p.polygon([[56, 5], [72, 5], [71, 14], [64, 19], [57, 14]], BRASS.light).polygon([[58, 7], [64, 7], [64, 17], [59, 13]], '#b8392f').polygon([[64, 7], [70, 7], [69, 13], [64, 17]], '#2f5f8f')
  p.rect(26, 20, 76, 6, marble.light).rect(26, 20, 76, 1, '#ffffff').rect(26, 25, 76, 1, marble.deep)
  for (const x of [31, 83]) p.rect(x, 26, 14, 27, marble.base).rect(x, 26, 3, 27, marble.light).rect(x + 11, 26, 3, 27, marble.dark).ellipse(x + 7, 32, 5, 5, marble.light).rect(x + 5, 31, 1, 1, marble.deep).rect(x + 8, 31, 1, 1, marble.deep).rect(x + 4, 39, 2, 12, marble.dark).rect(x + 8, 39, 2, 12, marble.dark)
  p.rect(45, 26, 38, 27, '#24150f').rect(47, 28, 34, 23, '#3a1e14')
  p.ellipse(64, 45, 15, 9, '#8f3a1c').line(52, 50, 76, 47, '#5e3a22', 3).line(54, 46, 74, 50, '#744a2c', 3)
  p.ellipse(64, 42, 9, 9, '#dd6428').ellipse(60, 41, 4, 9, '#dd6428').ellipse(69, 40, 4, 7, '#dd6428').ellipse(64, 44, 6, 7, '#f6a63c').ellipse(64, 46, 3, 5, '#ffe9a8')
  for (const [x, y] of [[57, 33], [70, 31], [64, 29]]) p.dot(x, y, '#ffc66a')
  // Copper and candles on the mantel.
  p.rect(34, 13, 2, 7, '#fff3d6').rect(34, 11, 2, 2, '#ffc66a').rect(92, 13, 2, 7, '#fff3d6').rect(92, 11, 2, 2, '#ffc66a').ellipse(14, 24, 7, 7, '#c8703a').ellipse(12, 22, 3, 3, '#f0a872').rect(13, 31, 2, 13, '#8d4a26').ellipse(113, 30, 6, 6, '#c8703a').ellipse(111, 28, 2, 2, '#f0a872').rect(112, 36, 2, 10, '#8d4a26')
}

function paintVault(p: Pixels): void {
  const rib = tones('#e9d9b6')
  p.rect(0, 2, FIND_PX, 51, '#2f5a86').rect(0, 40, FIND_PX, 13, '#5a4632')
  // A ceiling of stars between ribs of stone.
  const next = random(21)
  for (let star = 0; star < 46; star++) {
    const [x, y] = [next() * 126, 4 + next() * 30]
    p.dot(x, y, '#f7d777').dot(x + 1, y, star % 3 ? '#c9a24e' : '#f7d777')
    if (star % 5 === 0) p.dot(x, y - 1, '#f7d777').dot(x, y + 1, '#f7d777').dot(x - 1, y, '#f7d777')
  }
  p.rect(0, 40, FIND_PX, 1, '#7d6344')
  for (const middle of [21, 64, 107]) {
    for (let step = 0; step <= 40; step++) {
      const angle = (step / 40) * Math.PI
      const [x, y] = [middle - Math.cos(angle) * 21, 34 - Math.sin(angle) * 29]
      p.rect(x - 1, y - 1, 4, 3, rib.base).rect(x - 1, y - 1, 4, 1, rib.rim).dot(x + 2, y + 1, rib.dark)
    }
    p.ellipse(middle + 1, 6, 4, 4, BRASS.light).ellipse(middle + 1, 6, 2, 2, BRASS.rim)
    // A niche with its lamp.
    p.ellipse(middle + 1, 30, 8, 9, '#23456a').rect(middle - 7, 30, 16, 18, '#23456a').rect(middle - 7, 47, 16, 2, rib.base).rect(middle, 35, 3, 12, rib.light).ellipse(middle + 1, 32, 3, 4, rib.rim).rect(middle - 5, 43, 2, 3, '#ffdf96').rect(middle + 5, 43, 2, 3, '#ffdf96')
  }
  for (const x of [0, 40, 83, 122]) p.rect(x, 32, 7, 21, rib.base).rect(x, 32, 2, 21, rib.rim).rect(x + 5, 32, 2, 21, rib.dark).rect(x - 1, 31, 9, 3, rib.light).rect(x - 1, 50, 9, 3, rib.light)
}

/** Around a find, in clear steps like every light of the tower. */
export function paintFindGlow(): Pixels {
  const { width, height } = FIND_GLOW_PX
  const p = new Pixels(width, height)
  for (const share of [1, 0.82, 0.64, 0.46]) p.ellipse(width / 2, height / 2, (width / 2) * share, (height / 2) * share, '#ffc86a1c')
  return p
}

/** One floor of an old stairwell, two cells wide: a pale wall where the steps have left their mark, and the light that comes from above. */
export function paintStairwell(isNight: boolean): Pixels {
  const width = 2 * CELL_PX
  const p = new Pixels(width, ROOM_PX)
  const wall = tones('#e8d8b8')
  const next = random(18)
  p.rect(0, 0, width, ROOM_PX, wall.base)
  // The wall was painted up to the hand, darker below the steps.
  const steps = 8
  for (let step = 0; step < steps; step++) {
    const [x, y] = [step * 8, 46 - step * 6]
    p.rect(x, y, 8, ROOM_PX - y, '#dcc49c').rect(x, y, 8, 5, '#b89a70').rect(x, y, 8, 1, '#fff6de').rect(x, y, 1, 6, '#fff6de').rect(x + 7, y - 1, 1, 6, '#9c8260')
    // Holes left by the rail.
    if (step % 2 === 0) p.rect(x + 3, y - 17, 2, 2, '#8d7454')
  }
  p.line(3, 28, 60, -14, '#cbb48c').line(3, 29, 60, -13, '#fff6de')
  for (let spot = 0; spot < 26; spot++) p.rect(next() * 60, next() * 50, 2 + next() * 5, 1, next() < 0.5 ? '#d3bf98' : '#f4e8cc')
  // A narrow window, open on the sky.
  p.rect(9, 6, 10, 15, '#b89a70').hole(11, 8, 6, 12).rect(8, 20, 12, 2, '#fff6de')
  p.rect(0, 0, width, 3, '#a88c64').rect(0, 0, 2, ROOM_PX, '#fff6de').rect(width - 2, 0, 2, ROOM_PX, '#b89a70').rect(0, 52, width, ROOM_PX - 52, '#c4ab82').rect(0, 52, width, 1, '#8d7454')
  return isNight ? atNight(p, [0.5, 0.52, 0.62]) : p
}

/* ---------- the buildings themselves ---------- */

/** Bare floors, two cells wide, in pale greys like the outer walls: a round window, or the arcade of the ground floor. The slab is the one of its building. */
export function paintOldFloor(isGround: boolean): Pixels {
  const p = new Pixels(2 * CELL_PX, LEVEL_PX)
  const [base, shade, dark] = ['#e2d8cc', '#c8bbb0', '#9d8d86']
  p.rect(0, 0, p.width, ROOM_PX, base).rect(0, 0, p.width, 7, shade).rect(0, 0, p.width, 3, dark)
  // Ends of beams under the ceiling.
  for (let x = 4; x < p.width; x += 12) p.rect(x, 3, 5, 5, '#8a6a52').rect(x, 3, 5, 1, '#a5846a').rect(x, 8, 5, 1, shade)
  if (isGround) {
    p.rect(8, 10, 48, 38, shade)
    arc(p, 10, 9, 44, 43, '#ffffff')
    arc(p, 13, 12, 38, 40, shade)
    hollow(p, 15, 14, 34, 34)
    p.rect(29, 7, 6, 6, '#ffffff').rect(34, 8, 1, 5, dark)
    p.rect(0, 9, 7, 43, base).rect(0, 9, 2, 43, '#ffffff').rect(6, 9, 2, 43, dark).rect(0, 22, 10, 3, '#ffffff').rect(0, 25, 10, 1, dark).rect(56, 22, 8, 3, '#ffffff').rect(56, 25, 8, 1, dark).rect(62, 9, 2, 43, shade)
  } else {
    arc(p, 16, 8, 34, 35, '#ffffff')
    arc(p, 18, 10, 30, 32, shade)
    hollow(p, 19, 11, 28, 30)
    p.rect(14, 41, 38, 3, '#ffffff').rect(14, 44, 38, 1, dark)
    p.rect(0, 9, 5, 40, base).rect(0, 9, 1, 40, '#ffffff').rect(4, 9, 1, 40, shade)
  }
  // Floor tiles, dark then pale.
  p.rect(0, 49, p.width, 9, '#b5a196').rect(0, 49, p.width, 1, dark)
  for (let x = 0; x < p.width; x += 16) p.rect(x, 50, 8, 4, '#c9b8ab').rect(x + 8, 54, 8, 4, '#c9b8ab')
  return p.rect(0, ROOM_PX, p.width, 6, '#f0ebe4').rect(0, ROOM_PX, p.width, 1, '#ffffff').rect(0, ROOM_PX + 4, p.width, 1, '#d3c8c2').rect(0, LEVEL_PX - 1, p.width, 1, '#857570')
}

/** Cellars: a barrel vault of bricks on pillars of stone. */
export function paintOldCellar(): Pixels {
  const p = new Pixels(2 * CELL_PX, LEVEL_PX)
  const brick = tones('#9a6248')
  p.rect(0, 0, p.width, ROOM_PX, '#54403a')
  arc(p, 4, 6, 60, 60, brick.base)
  arc(p, 5, 7, 58, 60, brick.light)
  arc(p, 6, 8, 56, 60, brick.base)
  // Bricks set along the curve.
  for (let ring = 0; ring < 19; ring++) {
    const angle = Math.PI * (ring / 18)
    const [across, up] = [Math.cos(angle), Math.sin(angle)]
    p.line(34 - across * 25, 36 - up * 25, 34 - across * 29, 36 - up * 29, brick.dark)
  }
  arc(p, 10, 12, 48, 60, '#3b2c29')
  arc(p, 12, 15, 44, 60, '#46352f')
  for (let y = 20; y < 48; y += 7) p.rect(12, y, 44, 1, '#3f2f2a')
  p.rect(0, 26, 7, 32, '#8a7b6c').rect(0, 26, 2, 32, '#ab9b88').rect(6, 26, 1, 32, '#4d4039').rect(0, 24, 9, 3, '#ab9b88').rect(62, 24, 2, 3, '#ab9b88')
  p.rect(0, 0, p.width, 4, '#3a2c29').rect(0, 49, p.width, 9, '#6b5547').rect(0, 49, p.width, 1, '#33241c')
  for (let x = 3; x < p.width; x += 13) p.rect(x, 52, 9, 2, '#7d6655')
  return p.rect(0, ROOM_PX, p.width, 6, '#a08c78').rect(0, ROOM_PX, p.width, 1, '#c9b69c').rect(0, LEVEL_PX - 1, p.width, 1, '#4d4039')
}

/** A round top on straight sides. */
function arc(p: Pixels, x: number, y: number, width: number, height: number, color: Color): void {
  forEachRowOfArc(width, height, (row, inset) => p.rect(x + inset, y + row, width - inset * 2, 1, color))
}

function hollow(p: Pixels, x: number, y: number, width: number, height: number): void {
  forEachRowOfArc(width, height, (row, inset) => p.hole(x + inset, y + row, width - inset * 2, 1))
}

function forEachRowOfArc(width: number, height: number, visit: (row: number, inset: number) => void): void {
  const radius = width / 2
  for (let row = 0; row < height; row++) visit(row, row < radius ? Math.round(radius - Math.sqrt(radius * radius - (radius - row - 0.5) ** 2)) : 0)
}
