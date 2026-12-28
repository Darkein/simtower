import {
  BRASS, CELADON, COGNAC, EBONY, GREEN, IVORY, OAK, OCHRE, PETROL, RED, STEEL, STONE, TERRACOTTA, WALNUT, mix, tones, type Color, type Tones,
} from '../../colors.ts'
import type { Point } from '../../engine.ts'
import { onStorey, standInFront, type Designs } from '../design.ts'
import { desk, displayCase } from '../equipment.ts'
import { asFurniture, painting, plant } from '../furniture.ts'
import { bulb, cone, glow, shine } from '../lamps.ts'
import type { Scene } from '../scene.ts'
import { mouldedPanels, slabFloor } from '../surfaces.ts'
import { glass } from '../windows.ts'
import { label, ottoman, pictureLamp, ropes } from './culture.ts'
import { column } from './great.ts'
import { UPPER_FLOOR_Y, glassRail, storeyFloor } from './tall.ts'

/* A hall of two floors between two galleries: 448 × 122. */

/** Glass from one end of the hall to the other, under the roof. */
function skylight(s: Scene, x: number, width: number, iron: Tones): void {
  const { pixels } = s
  pixels.rect(x - 4, 0, width + 8, 14, iron.base).rect(x - 4, 13, width + 8, 1, iron.dark)
  glass(s, x, 2, width, 9)
  for (let i = 0; i <= width; i += 14) pixels.rect(x + i, 2, 1, 9, iron.light)
  pixels.rect(x, 6, width, 1, iron.base)
  if (!s.isNight) s.lamps.push({ kind: 'window', x, y: 2, width, height: 9, radiusX: 30, radiusY: 120, color: [1, 0.98, 0.93], strength: 0.24 })
}

/** Spots under the skylight, turned to the great work of the hall. */
function hallSpots(s: Scene, positions: readonly number[]): void {
  for (const x of positions) {
    s.pixels.rect(x - 2, 14, 5, 5, STEEL.dark).rect(x - 2, 14, 1, 5, STEEL.rim)
    shine(s, (pixels) => pixels.rect(x - 1, 19, 3, 1, bulb(s)))
    cone(s, x, 14, 122, { strength: 1, opening: 0.55, base: 10 })
  }
}

/* ---------- dinosaur ---------- */

const BONE = tones('#e9dcb8')

/** Points at equal distances along a broken line made round. */
function along(points: readonly Point[], step: number): Point[] {
  const path: Point[] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const [before, from, to, after] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]]
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step))
    for (let j = 0; j < count; j++) {
      const t = j / count
      const at = (axis: 0 | 1) => 0.5 * (2 * from[axis] + (to[axis] - before[axis]) * t + (2 * before[axis] - 5 * from[axis] + 4 * to[axis] - after[axis]) * t * t + (3 * from[axis] - before[axis] - 3 * to[axis] + after[axis]) * t ** 3)
      path.push([at(0), at(1)])
    }
  }
  return path
}

/** Two joints and what is between them. */
function bone({ pixels }: Scene, [x1, y1]: Point, [x2, y2]: Point, thickness: number, tone: Tones): void {
  pixels.line(x1 + 1, y1, x2 + 1, y2, tone.dark, thickness).line(x1, y1, x2, y2, tone.base, thickness).line(x1, y1, x2, y2, tone.rim)
  for (const [x, y] of [[x1, y1], [x2, y2]]) pixels.ellipse(x + thickness / 2, y + 0.5, thickness * 0.8, thickness * 0.7, tone.light)
}

/** A long neck, a long tail: a peaceful giant that ate leaves. Its feet are at y = 107. */
function longNeck(s: Scene, x: number): void {
  const far = tones(mix(BONE.base, '#4a5a4c', 0.5))
  asFurniture(s, (pixels) => {
    const leg = (hip: Point, knee: Point, ankle: Point, tone: Tones) => {
      bone(s, hip, knee, 4, tone)
      bone(s, knee, ankle, 3, tone)
      pixels.rect(ankle[0] - 3, 105, 9, 2, tone.base).rect(ankle[0] - 3, 105, 9, 1, tone.rim)
    }
    leg([x - 12, 62], [x - 20, 82], [x - 14, 104], far)
    leg([x + 50, 60], [x + 44, 82], [x + 52, 104], far)
    // Ribs, from the longest in the middle to both ends.
    for (let i = 0; i < 12; i++) {
      const left = x - 16 + i * 5
      const length = 14 + Math.round(Math.sin(((i + 1.5) / 13) * Math.PI) * 13)
      const top = 48 - Math.round(Math.sin((i / 11) * Math.PI) * 5)
      for (let j = 0; j < length; j++) {
        const bend = Math.round(Math.sin((j / length) * Math.PI) * -4)
        pixels.rect(left + bend, top + j, 2, 1, BONE.base).dot(left + bend, top + j, BONE.rim)
      }
    }
    bone(s, [x - 21, 52], [x - 15, 66], 5, BONE)
    bone(s, [x + 44, 48], [x + 56, 62], 6, BONE)
    leg([x - 15, 66], [x - 26, 84], [x - 24, 104], BONE)
    leg([x + 52, 62], [x + 58, 84], [x + 60, 104], BONE)
    const spine: Point[] = [[x - 112, 26], [x - 96, 24], [x - 78, 31], [x - 56, 42], [x - 34, 47], [x - 8, 44], [x + 20, 41], [x + 46, 45], [x + 72, 56], [x + 96, 69], [x + 114, 75]]
    const vertebrae = along(spine, 4)
    vertebrae.forEach(([left, y], i) => {
      const share = i / vertebrae.length
      const size = share < 0.4 ? 2 + Math.round(share * 5) : share < 0.62 ? 4 : Math.max(1, Math.round(4 - (share - 0.62) * 9))
      pixels.rect(left, y, 3, size, BONE.base).rect(left, y, 3, 1, BONE.rim).rect(left, y + size, 2, 1, BONE.dark)
      if (size > 2) pixels.rect(left + 1, y - 2 - (size >> 1), 1, 2 + (size >> 1), BONE.light)
    })
    // The skull: a small head with a round eye.
    const [head, brow] = [x - 126, 20]
    pixels.polygon([[head, brow + 7], [head + 4, brow + 1], [head + 11, brow], [head + 16, brow + 4], [head + 15, brow + 8], [head, brow + 10]], BONE.base).rect(head + 5, brow, 7, 1, BONE.rim)
    pixels.rect(head + 1, brow + 11, 12, 2, BONE.light).rect(head + 9, brow + 3, 3, 3, EBONY.base).dot(head + 3, brow + 5, EBONY.base)
    for (let i = 1; i < 8; i += 2) pixels.dot(head + i, brow + 10, IVORY.rim)
    for (const left of [x - 80, x + 18, x + 94]) pixels.rect(left, left < x ? 34 : left > x + 50 ? 76 : 46, 1, left < x ? 72 : left > x + 50 ? 30 : 60, STEEL.light)
  })
}

function plinth(s: Scene, x: number, width: number, stone: Color): void {
  const tone = tones(stone)
  asFurniture(s, (pixels) => {
    pixels.shade(x + 4, 113, width, 3, 0.6).rect(x, 107, width, 8, tone.base).rect(x, 107, width, 1, tone.rim).rect(x, 108, width, 1, tone.light).rect(x, 114, width, 1, tone.deep)
    for (let i = 24; i < width - 12; i += 48) pixels.rect(x + i, 110, 12, 3, BRASS.light).rect(x + i + 2, 111, 8, 1, BRASS.dark)
  })
}

/* ---------- small works ---------- */

/** A fossil shell, turning into itself. */
function ammonite({ pixels }: Scene, x: number, y: number, radius: number, stone: Tones): void {
  pixels.ellipse(x, y, radius, radius, stone.dark).ellipse(x - 0.5, y - 0.5, radius - 1, radius - 1, stone.base)
  for (let turn = 0; turn < 40; turn++) {
    const [angle, away] = [turn * 0.42, radius * (1 - turn / 42)]
    pixels.dot(x + Math.cos(angle) * away, y + Math.sin(angle) * away, turn % 2 ? stone.deep : stone.rim)
  }
}

const WINGS: readonly Color[] = ['#d8762e', '#1f6a66', '#d9a23a', '#8a2836', '#74345a', '#8fa67f']

/** Butterflies under glass, in rows. */
function butterflies({ pixels, seed }: Scene, x: number, y: number, columns: number, rows: number): void {
  const [width, height] = [columns * 9 + 4, rows * 8 + 4]
  pixels.shade(x + 2, y + 2, width, height, 0.7).rect(x, y, width, height, WALNUT.base).rect(x, y, width, 1, WALNUT.light).rect(x + 1, y + 1, width - 2, height - 2, IVORY.light)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const [left, top, wing] = [x + 3 + i * 9, y + 3 + j * 8, WINGS[(i * 2 + j + seed) % WINGS.length]]
      pixels.rect(left, top, 3, 3, wing).rect(left + 4, top, 3, 3, wing).rect(left + 1, top + 3, 2, 2, wing).rect(left + 4, top + 3, 2, 2, wing).rect(left + 3, top, 1, 5, EBONY.base).dot(left + 1, top + 1, IVORY.rim).dot(left + 5, top + 1, IVORY.rim)
    }
  }
}

/** A long case on legs; `treasure` is painted on its cloth, 14 wide each. */
function longCase(s: Scene, x: number, y: number, width: number, treasure: (left: number, floor: number, index: number) => void): void {
  const { pixels } = s
  asFurniture(s, () => {
    pixels.shade(x + 2, y - 1, width, 2, 0.65)
    for (const left of [x + 2, x + width - 4]) pixels.rect(left, y - 12, 2, 12, WALNUT.base).rect(left, y - 12, 1, 12, WALNUT.light)
    pixels.rect(x, y - 16, width, 4, WALNUT.base).rect(x, y - 16, width, 1, WALNUT.rim).rect(x, y - 13, width, 1, WALNUT.deep)
    pixels.rect(x + 1, y - 27, width - 2, 11, '#c9d2b8').rect(x + 1, y - 18, width - 2, 2, RED.dark)
    for (let i = 0; i * 14 + 14 < width; i++) treasure(x + 5 + i * 14, y - 18, i)
    pixels.outline(x, y - 28, width, 12, BRASS.base).rect(x, y - 28, width, 1, BRASS.rim).line(x + 4, y - 19, x + 11, y - 27, '#ffffff66')
  })
  glow(s, x + width / 2, y - 22, width * 0.7, 20, { strength: 0.45 })
}

/** A painted jar on a pedestal. */
function jar(s: Scene, x: number, y: number, clay: Tones): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 9, y - 15, 3, 15, 0.75).rect(x - 8, y - 16, 17, 16, STONE.base).rect(x - 8, y - 16, 17, 1, STONE.rim).rect(x + 7, y - 15, 2, 15, STONE.dark)
    pixels.ellipse(x + 0.5, y - 25, 6.5, 7, clay.base).rect(x - 2, y - 36, 5, 6, clay.base).rect(x - 4, y - 37, 9, 2, clay.light).rect(x - 2, y - 18, 5, 2, clay.dark).rect(x - 5, y - 28, 2, 6, clay.rim)
    pixels.rect(x - 6, y - 26, 13, 1, EBONY.base).rect(x - 5, y - 23, 11, 1, EBONY.base).line(x - 5, y - 34, x - 6, y - 29, clay.dark).line(x + 5, y - 34, x + 6, y - 29, clay.dark)
    for (let i = -4; i < 6; i += 3) pixels.dot(x + i, y - 25, IVORY.light).dot(x + i + 1, y - 24, IVORY.light)
  })
}

function ticketDesk(s: Scene, x: number, width: number, color: Color): void {
  desk(s, x, 57, width, color)
  asFurniture(s, (pixels) => {
    pixels.rect(x + width - 13, 27, 9, 8, STEEL.base).rect(x + width - 13, 27, 9, 1, STEEL.rim)
    pixels.rect(x + 5, 32, 7, 3, IVORY.light).rect(x + 5, 33, 7, 1, RED.base).rect(x + 14, 31, 4, 4, OCHRE.base).rect(x + 14, 31, 4, 1, OCHRE.rim)
  })
}

/* ---------- first plan ---------- */

const NATURE = { left: 96, right: 352, middle: 232 }

/** The history of the earth: a great skeleton in a green hall, fossils and butterflies around it. */
function naturalHistory(s: Scene): void {
  const { pixels, width, height } = s
  pixels.rect(0, 0, width, height, '#3d5c50')
  for (let x = 0; x < width; x += 32) pixels.rect(x, 14, 1, 96, '#4a6d5f').rect(x + 1, 14, 1, 96, '#33504a')
  slabFloor(s, '#c2ab84', 30)
  skylight(s, NATURE.left + 8, NATURE.right - NATURE.left - 16, tones('#7d8f78'))
  // A forest of long ago, painted on the wall of the hall.
  pixels.rect(NATURE.left, 78, 256, 34, '#4c7058').polygon([[NATURE.left, 78], [140, 62], [190, 74], [250, 58], [306, 72], [352, 64], [352, 100], [NATURE.left, 100]], '#46695a')
  for (const [x, top] of [[122, 48], [176, 56], [300, 44], [336, 54]]) {
    pixels.rect(x, top, 3, 100 - top, '#365648')
    for (const [dx, dy] of [[-12, 5], [-8, -2], [0, -5], [9, -2], [13, 5]]) pixels.line(x + 1, top, x + dx, top + dy, '#58805f', 2)
  }
  mouldedPanels(s, NATURE.left, 96, 256, 16, '#5f3f28', 24)
  hallSpots(s, [130, 196, 262, 328])
  if (s.isNight) glow(s, NATURE.middle, 60, 170, 70, { strength: 0.35 })

  onStorey(s, 0, () => {
    pixels.rect(0, 0, NATURE.left, 48, '#d3c79c').rect(NATURE.right, 0, width - NATURE.right, 48, '#d3c79c')
    mouldedPanels(s, 0, 34, NATURE.left, 13, '#5f3f28', 18)
    mouldedPanels(s, NATURE.right, 34, NATURE.left, 13, '#5f3f28', 18)
    // The ages of the earth, one band each.
    pixels.rect(6, 7, 50, 24, WALNUT.base)
    for (const [i, color] of ['#7f9a4c', '#d9b46a', '#c98a5a', '#a8583c', '#7a3f3a'].entries()) for (let x = 0; x < 48; x++) pixels.rect(7 + x, 8 + i * 4 + Math.round(Math.sin(x / 7 + i)), 1, 6, color)
    pixels.rect(7, 30, 48, 1, WALNUT.dark)
    ammonite(s, 375, 19, 11, tones('#b08a5c'))
    ammonite(s, 402, 15, 7, tones('#8a8f7a'))
    ammonite(s, 402, 29, 4, tones('#b86a48'))
    leafFossil(s, 418, 8)
  })
  onStorey(s, 1, () => {
    pixels.rect(0, 0, NATURE.left, 48, '#c08a54').rect(NATURE.right, 0, width - NATURE.right, 48, '#c08a54')
    pixels.rect(0, 0, NATURE.left, 3, WALNUT.base).rect(NATURE.right, 0, NATURE.left, 3, WALNUT.base)
    butterflies(s, 8, 9, 3, 3)
    butterflies(s, 48, 9, 4, 3)
    butterflies(s, 418, 11, 2, 3)
    painting(s, 362, 11, 24, 20, 6)
    painting(s, 392, 13, 20, 17, 2)
    for (const x of [24, 68, 374, 402, 430]) pictureLamp(s, x)
  })
  storeyFloor(s, 0, NATURE.left, UPPER_FLOOR_Y, { floor: '#a8784a', edge: STONE })
  storeyFloor(s, NATURE.right, width, UPPER_FLOOR_Y, { floor: '#a8784a', edge: STONE })
  for (const x of [NATURE.left, NATURE.right - 2]) column(s, x, 14, height - 6)
  onStorey(s, 1, () => {
    longCase(s, 22, 54, 46, (left, floor, i) => crystal(s, left, floor, i))
    longCase(s, 384, 54, 32, (left, floor, i) => crystal(s, left, floor, i + 3))
  })
  plinth(s, 184, 124, '#a5998a')
  longNeck(s, NATURE.middle)
  onStorey(s, 0, () => {
    longCase(s, 366, 55, 46, (left, floor, i) => (i === 1 ? egg(s, left, floor) : ammonite(s, left + 4, floor - 4, 4, tones(i ? '#b86a48' : '#8a8f7a'))))
    plant(s, 104, 53, 38, 'palm', TERRACOTTA)
  })

  standInFront(s)
  glassRail(s, 0, NATURE.left, UPPER_FLOOR_Y)
  glassRail(s, NATURE.right, width, UPPER_FLOOR_Y)
  onStorey(s, 0, () => {
    ticketDesk(s, 8, 46, '#2f5a4a')
    ropes(s, 214, 56)
    ottoman(s, 134, 34, COGNAC)
  })
}

function leafFossil({ pixels }: Scene, x: number, y: number): void {
  const slab = tones('#cdbd98')
  pixels.shade(x + 2, y + 2, 20, 24, 0.7).rect(x, y, 20, 24, slab.base).rect(x, y, 20, 1, slab.rim).rect(x, y + 23, 20, 1, slab.dark).line(x + 10, y + 3, x + 9, y + 20, '#6a5638')
  for (let i = 0; i < 6; i++) pixels.line(x + 10, y + 5 + i * 2, x + 4 + (i >> 1), y + 8 + i * 2, '#8a7048').line(x + 10, y + 5 + i * 2, x + 15 - (i >> 1), y + 8 + i * 2, '#8a7048')
}

const CRYSTALS = [tones('#b8508a'), tones('#5fae92'), OCHRE, tones('#8a5ab0'), CELADON, TERRACOTTA]
function crystal({ pixels }: Scene, x: number, y: number, kind: number): void {
  const tone = CRYSTALS[kind % CRYSTALS.length]
  for (const [left, top, half] of [[1, 5, 1.5], [4, 9, 2], [7, 6, 1.5]]) pixels.polygon([[x + left - half, y], [x + left - half, y - top + 2], [x + left, y - top], [x + left + half, y - top + 2], [x + left + half, y]], tone.base).rect(x + left - half, y - top + 2, 1, top - 2, tone.rim)
}

function egg({ pixels }: Scene, x: number, y: number): void {
  pixels.rect(x - 2, y - 2, 13, 2, OAK.dark)
  for (const left of [1, 5, 9]) pixels.ellipse(x + left, y - 4, 2.4, 3.4, IVORY.base).dot(x + left - 1, y - 6, IVORY.rim).dot(x + left, y - 3, COGNAC.light)
}

/* ---------- second plan ---------- */

const ARTS = { left: 138, right: 310, middle: 224 }
const SAND = tones('#d3a869')

/** A king of sand stone on his throne, 86 high, seen from the front. His feet are at y = 107. */
function colossus(s: Scene, x: number): void {
  asFurniture(s, (pixels) => {
    const block = (left: number, top: number, width: number, height: number, tone: Tones = SAND) => pixels.rect(x + left, top, width, height, tone.base).rect(x + left, top, 2, height, tone.rim).rect(x + left + width - 3, top, 3, height, tone.dark).rect(x + left, top, width, 1, tone.light)
    const back = tones(mix(SAND.base, '#5a3a30', 0.28))
    // The throne and its painted sides.
    block(-27, 58, 54, 49, back)
    block(-22, 40, 44, 20, back)
    for (const side of [-25, 20]) for (let y = 72; y < 104; y += 6) pixels.rect(x + side, y, 5, 3, y % 12 ? PETROL.base : RED.dark)
    // Legs and feet, then the kilt over the knees.
    for (const left of [-14, 3]) {
      block(left, 78, 11, 26)
      block(left - 1, 102, 13, 5)
      for (let toe = 1; toe < 12; toe += 3) pixels.rect(x + left - 1 + toe, 103, 1, 3, SAND.dark)
    }
    pixels.rect(x - 3, 78, 6, 28, SAND.deep)
    block(-17, 68, 34, 11)
    for (let i = -14; i < 16; i += 3) pixels.rect(x + i, 70, 1, 8, SAND.dark)
    // Body, arms on the knees.
    block(-13, 44, 26, 25)
    pixels.rect(x - 9, 55, 18, 1, SAND.dark).rect(x, 46, 1, 20, SAND.dark)
    for (const left of [-20, 13]) {
      block(left, 44, 7, 22)
      block(left < 0 ? left + 1 : left - 3, 64, 9, 5)
    }
    pixels.polygon([[x - 13, 44], [x + 13, 44], [x + 8, 51], [x - 8, 51]], PETROL.base).rect(x - 12, 45, 24, 1, OCHRE.light).rect(x - 10, 47, 20, 1, OCHRE.light).rect(x - 8, 49, 16, 1, OCHRE.base)
    // The striped headdress, the face and its long beard.
    pixels.polygon([[x - 8, 20], [x + 8, 20], [x + 13, 30], [x + 14, 46], [x + 7, 46], [x + 7, 34], [x - 7, 34], [x - 7, 46], [x - 14, 46], [x - 13, 30]], SAND.base)
    for (let y = 22; y < 46; y += 3) for (const [left, width] of y < 34 ? [[-8 - Math.min(5, (y - 20) >> 1), 5 + Math.min(5, (y - 20) >> 1)], [4, 5 + Math.min(5, (y - 20) >> 1)]] : [[-14, 7], [7, 7]]) pixels.rect(x + left, y, width, 1, PETROL.base)
    pixels.rect(x - 6, 25, 12, 14, SAND.light).rect(x - 6, 25, 1, 14, SAND.rim).rect(x + 4, 25, 2, 14, SAND.dark).rect(x - 7, 23, 14, 2, OCHRE.base).rect(x - 7, 23, 14, 1, OCHRE.rim)
    pixels.rect(x - 4, 30, 3, 1, EBONY.base).rect(x + 1, 30, 3, 1, EBONY.base).rect(x - 4, 28, 3, 1, SAND.dark).rect(x + 1, 28, 3, 1, SAND.dark).rect(x - 1, 30, 2, 4, SAND.base).rect(x - 2, 36, 4, 1, SAND.deep)
    pixels.rect(x - 2, 39, 4, 9, SAND.dark).rect(x - 2, 39, 1, 9, SAND.base).rect(x - 1, 18, 2, 6, OCHRE.light)
  })
}

/** A painted coffin standing in its case. */
function coffin(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 22, y - 44, 3, 44, 0.75).rect(x, y - 4, 22, 4, WALNUT.base).rect(x, y - 4, 22, 1, WALNUT.rim).rect(x, y - 46, 22, 42, '#4a3a34')
    pixels.polygon([[x + 7, y - 43], [x + 15, y - 43], [x + 18, y - 34], [x + 15, y - 5], [x + 7, y - 5], [x + 4, y - 34]], OCHRE.base).rect(x + 8, y - 40, 6, 6, OCHRE.rim).rect(x + 9, y - 38, 1, 1, EBONY.base).rect(x + 12, y - 38, 1, 1, EBONY.base)
    for (let i = 0; i < 6; i++) pixels.rect(x + 6 + (i >> 1), y - 32 + i * 4, 10 - (i >> 1) * 2, 2, [PETROL.base, RED.base, GREEN.base][i % 3])
    pixels.outline(x, y - 46, 22, 42, BRASS.base).rect(x, y - 46, 22, 1, BRASS.rim).line(x + 3, y - 30, x + 9, y - 43, '#ffffff50')
  })
  glow(s, x + 11, y - 24, 28, 30, { strength: 0.5 })
}

/** Paintings on red walls around a king of stone. */
function fineArts(s: Scene): void {
  const { pixels, width, height } = s
  const red = '#8f3a30'
  pixels.rect(0, 0, width, height, red)
  slabFloor(s, '#d8cdb4', 32)
  skylight(s, ARTS.left + 6, ARTS.right - ARTS.left - 12, STONE)
  // The niche of the king, under a painted sky of stars.
  pixels.rect(ARTS.left, 14, 172, 98, '#e0cda0')
  for (let y = 24, row = 0; y < 112; y += 13, row++) {
    pixels.rect(ARTS.left, y, 172, 1, '#c9b486')
    for (let x = ARTS.left + (row % 2 ? 14 : 0); x < ARTS.right; x += 28) pixels.rect(x, y, 1, 13, '#c9b486')
  }
  pixels.rect(180, 24, 88, 88, '#2f5a54').ellipse(224, 26, 44, 12, '#2f5a54').rect(180, 24, 2, 88, OCHRE.base).rect(266, 24, 2, 88, OCHRE.dark)
  for (let i = 0; i < 44; i++) pixels.dot(184 + ((i * 37) % 80), 18 + ((i * 23) % 66), i % 3 ? '#d9b46a' : '#f6e6b4')
  hallSpots(s, [190, 224, 258])
  for (const x of [160, 288]) cone(s, x, 14, 120, { strength: 0.75, opening: 0.5, base: 8 })

  onStorey(s, 0, () => {
    for (const [left, right] of [[0, ARTS.left], [ARTS.right, width]]) {
      pixels.rect(left, 0, right - left, 48, '#a04a3a').rect(left, 40, right - left, 6, WALNUT.base).rect(left, 40, right - left, 1, BRASS.light).rect(left, 46, right - left, 2, WALNUT.deep)
    }
    painting(s, 10, 10, 34, 25, s.seed + 2)
    label(s, 47)
    painting(s, 60, 12, 20, 24, s.seed)
    painting(s, 90, 9, 36, 27, s.seed + 5)
    painting(s, 318, 11, 26, 24, s.seed + 3)
    label(s, 347)
  })
  onStorey(s, 1, () => {
    for (const [left, right] of [[0, ARTS.left], [ARTS.right, width]]) {
      pixels.rect(left, 0, right - left, 48, '#4f6350').rect(left, 0, right - left, 3, STONE.base).rect(left, 3, right - left, 1, STONE.dark).rect(left, 42, right - left, 5, WALNUT.base).rect(left, 42, right - left, 1, BRASS.light)
    }
    for (const [i, [x, w, h]] of [[8, 22, 26], [38, 34, 24], [80, 18, 22], [106, 24, 27], [320, 34, 25], [390, 32, 24], [428, 16, 22]].entries()) {
      painting(s, x, 11 + (27 - h) / 2, w, h, i * 3 + 1)
      pictureLamp(s, x + w / 2)
    }
  })
  storeyFloor(s, 0, ARTS.left, UPPER_FLOOR_Y, { floor: '#a8784a', edge: STONE })
  storeyFloor(s, ARTS.right, width, UPPER_FLOOR_Y, { floor: '#a8784a', edge: STONE })
  for (const x of [ARTS.left, 170, 277, ARTS.right - 2]) column(s, x, 14, height - 6)
  plinth(s, 190, 68, '#8d7f70')
  colossus(s, ARTS.middle)
  onStorey(s, 0, () => {
    jar(s, 154, 54, TERRACOTTA)
    jar(s, 294, 54, tones('#c9783a'))
    displayCase(s, 58, 54, 17, OCHRE)
    coffin(s, 356, 54)
  })
  onStorey(s, 1, () => {
    jar(s, 372, 53, tones('#b8603a'))
    ottoman(s, 50, 30, COGNAC)
  })

  standInFront(s)
  glassRail(s, 0, ARTS.left, UPPER_FLOOR_Y)
  glassRail(s, ARTS.right, width, UPPER_FLOOR_Y)
  onStorey(s, 0, () => {
    ticketDesk(s, 394, 46, '#5f3f28')
    ropes(s, 198, 52)
    ottoman(s, 92, 34, GREEN)
  })
}

export const MUSEUM: Designs = {
  museum: { lampColor: [1, 0.92, 0.74], levels: 'above', plans: [naturalHistory, fineArts] },
}
