import { HEAP_PX, RAY_PX, RUIN } from '../../../src/render/atlas/parts.ts'
import { CELL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, LEAF, OAK, STONE, TERRACOTTA, WALNUT, mix, tones } from '../colors.ts'
import { Pixels, atNight, random } from '../engine.ts'
import { ivyLeaf } from './facades.ts'
import { colorIn, paintTrim } from './oldFloors.ts'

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

/** Laid over it once its floor is repaired: a pane in its window, the cornice and the slabs of the rest of the floor. */
export function paintStairwellRepairs(): Pixels {
  const p = new Pixels(2 * CELL_PX, ROOM_PX)
  const trim = paintTrim()
  for (let y = 0; y < ROOM_PX; y++) if (y < 7 || y > 48) for (let x = 0; x < p.width; x++) p.dot(x, y, colorIn(trim, x % CELL_PX, y)!)
  p.rect(11, 8, 6, 12, '#c4e2ee30').line(11, 15, 16, 10, '#ffffff60', 2)
  return p.outline(11, 8, 6, 12, '#d9cdb6').rect(14, 9, 1, 10, '#d9cdb6').rect(12, 13, 4, 1, '#d9cdb6')
}
