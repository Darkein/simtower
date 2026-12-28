import {
  BURGUNDY, COGNAC, GREEN, IVORY, OAK, OCHRE, OLIVE, PETROL, PLUM, RED, SAGE, TERRACOTTA, WALNUT, tones, type Color, type Tones,
} from '../../colors.ts'
import { onStorey, standInFront, type Designs } from '../design.ts'
import {
  armchair, asFurniture, bedFromFront, bookcase, chair, cup, cushion, kitchen, nightstand, painting, plant, plate, rug, sofa, table, vase,
} from '../furniture.ts'
import { domeLamp, paperLantern, tableLamp, wallLamp } from '../lamps.ts'
import type { Scene, Side } from '../scene.ts'
import { boards } from '../surfaces.ts'
import { highWindow } from '../windows.ts'
import { WALLPAPERS, homeWalls, pick } from './homes.ts'
import { bunkFromFront } from './hostel.ts'
import { smallBed, toys } from './hotel.ts'

const [LEFT, RIGHT] = [-1, 1] as const

/* Two floors of a home: 128 × 122. People stand at y = 54 on the upper one and at y = 118 below; the floor between them is painted at y = 58. */

/** Open over the two floors: the stairs and the high window are there. */
interface Well {
  x: number
  width: number
  /** Where people get off the stairs. */
  landing: Side
}

const SLAB = { y: 58, height: 6 }
const FEET = { upper: 55, lower: 118 }
const STEPS = 12
const RAIL_HEIGHT = 15

const bedroomPaper = (s: Scene) => WALLPAPERS[(s.seed + 2) % WALLPAPERS.length]
const woodOf = (s: Scene): Tones => pick(s, [OAK, WALNUT, tones('#9c6838')])

/** The walls of both floors, the wooden floor between them, and the well with its window. */
function twoFloors(s: Scene, { x, width }: Well): void {
  const { pixels } = s
  const wood = woodOf(s)
  onStorey(s, 1, () => homeWalls(s, bedroomPaper(s)))
  onStorey(s, 0, () => homeWalls(s))
  boards(s, x, 3, width, 106, '#e4d3b0', 6)
  highWindow(s, x + 6, width - 12, { y: 9, height: 84, crossbar: SLAB.y + 1 })
  for (const [left, right] of [[0, x], [x + width, s.width]]) {
    if (right <= left) continue
    pixels.rect(left, SLAB.y, right - left, SLAB.height, wood.base).rect(left, SLAB.y, right - left, 1, wood.rim).rect(left, SLAB.y + 4, right - left, 2, wood.dark)
    for (let beam = left + 6; beam < right - 4; beam += 14) pixels.rect(beam, SLAB.y + 4, 4, 4, wood.dark).rect(beam, SLAB.y + 4, 1, 4, wood.base)
    pixels.shade(left, SLAB.y + SLAB.height, right - left, 5, 0.78)
  }
  for (const edge of [x - 1, x + width]) if (edge > 0 && edge < s.width) pixels.rect(edge, 48, 1, 16, wood.dark)
}

/** Steps without risers: the window shows between them. */
function openStairs(s: Scene, { x, width, landing }: Well): void {
  const wood = woodOf(s)
  const [foot, top] = landing > 0 ? [x, x + width - 1] : [x + width - 1, x]
  const rise = (FEET.lower - FEET.upper) / STEPS
  const run = (top - foot) / STEPS
  asFurniture(s, (pixels) => {
    const slope = (height: number, color: Color, thickness = 1) => pixels.line(foot, FEET.lower - height, top, FEET.upper - height, color, thickness)
    slope(-3, wood.deep)
    slope(0, wood.dark, 3)
    slope(1, wood.base, 2)
    for (let step = 1; step < STEPS; step++) {
      const left = Math.round(foot + (step - 0.5) * run) - 3
      const y = Math.round(FEET.lower - step * rise)
      pixels.rect(left, y - 1, 7, 1, wood.rim).rect(left, y, 7, 1, wood.light).rect(left, y + 1, 7, 1, wood.deep)
      if (step % 2) pixels.rect(left + 3, y - RAIL_HEIGHT, 1, RAIL_HEIGHT - 1, wood.dark)
    }
    slope(RAIL_HEIGHT + 2, wood.rim)
    slope(RAIL_HEIGHT + 1, wood.base)
    slope(RAIL_HEIGHT, wood.dark)
  })
}

/** From one side of the well to the other, in front of the window. */
function footbridge(s: Scene, { x, width }: Well): void {
  const { pixels } = s
  const wood = woodOf(s)
  pixels.rect(x, SLAB.y - 2, width, 1, wood.rim).rect(x, SLAB.y - 1, width, 3, wood.base).rect(x, SLAB.y + 2, width, 1, wood.deep)
  for (let i = 3; i < width; i += 4) pixels.rect(x + i, SLAB.y - 16, 1, 14, wood.dark)
  pixels.rect(x, SLAB.y - 18, width, 1, wood.rim).rect(x, SLAB.y - 17, width, 1, wood.base)
}

/** Hung from the high ceiling. */
const wellLamp = (s: Scene, x: number): void => onStorey(s, 1, () => paperLantern(s, x, 22))

const throwOf = (s: Scene, bed: number): Tones => [OCHRE, PETROL, TERRACOTTA, SAGE, PLUM][(s.seed + bed * 2) % 5]

function parentsBed(s: Scene, x: number): void {
  bedFromFront(s, x, 54, 34, pick(s, [GREEN, BURGUNDY, OLIVE]), throwOf(s, 0))
}

const homeKitchen = (s: Scene, x: number): void => kitchen(s, x, 54, 36, pick(s, [GREEN, PETROL, SAGE]))
const homeSofa = (s: Scene, x: number): void => sofa(s, x, 55, 42, pick(s, [TERRACOTTA, GREEN, BURGUNDY]))

function bedside(s: Scene, x: number): void {
  nightstand(s, x, 53, 9)
  tableLamp(s, x + 3, 39)
}

/** Kitchen and sofa below, a bunk and the bed of the parents above. */
function stairsOnTheRight(s: Scene): void {
  const well: Well = { x: 88, width: 40, landing: LEFT }
  twoFloors(s, well)
  wellLamp(s, 112)
  onStorey(s, 0, () => {
    homeKitchen(s, 3)
    painting(s, 50, 10, 28, 16, s.seed)
    rug(s, 42, 50, pick(s, [PETROL, OCHRE, SAGE]))
    homeSofa(s, 44)
    cushion(s, 74, 43, IVORY)
    wallLamp(s, 83, 18)
    plant(s, 98, 54, 26, 'snake')
  })
  onStorey(s, 1, () => {
    bunkFromFront(s, 3, 0, woodOf(s))
    painting(s, 45, 8, 18, 13, s.seed + 2)
    parentsBed(s, 37)
    bedside(s, 74)
  })
  openStairs(s, well)
  standInFront(s)
  onStorey(s, 0, () => {
    table(s, 58, 58, 15, { height: 9, top: WALNUT })
    cup(s, 63, 49)
  })
}

/** A table for the family and a corner to read under the stairs, three beds in a row above. */
function stairsOnTheLeft(s: Scene): void {
  const well: Well = { x: 0, width: 40, landing: RIGHT }
  twoFloors(s, well)
  wellLamp(s, 14)
  onStorey(s, 0, () => {
    homeKitchen(s, 89)
    painting(s, 48, 10, 16, 18, s.seed + 1)
    domeLamp(s, 67, 9, pick(s, [RED, GREEN, OCHRE]))
    chair(s, 52, 55, RIGHT, OAK, RED)
    chair(s, 82, 55, LEFT, OAK, RED)
    armchair(s, 31, 56, LEFT, pick(s, [COGNAC, OCHRE, PETROL]))
  })
  onStorey(s, 1, () => {
    painting(s, 51, 8, 18, 13, s.seed + 4)
    parentsBed(s, 43)
    wallLamp(s, 78, 14)
    bunkFromFront(s, 80, 0, woodOf(s))
    painting(s, 109, 13, 13, 12, s.seed + 6)
    smallBed(s, 106, 54, woodOf(s), throwOf(s, 3))
  })
  openStairs(s, well)
  standInFront(s)
  onStorey(s, 0, () => {
    table(s, 57, 57, 21)
    vase(s, 66, 38, TERRACOTTA)
    plate(s, 58, 38)
  })
}

/** The stairs between the kitchen and the sofa. Above, a footbridge between the children and their parents. */
function stairsInTheMiddle(s: Scene): void {
  const well: Well = { x: 43, width: 40, landing: RIGHT }
  twoFloors(s, well)
  footbridge(s, well)
  onStorey(s, 0, () => {
    homeKitchen(s, 3)
    painting(s, 90, 9, 14, 17, s.seed + 3)
    domeLamp(s, 115, 8, pick(s, [GREEN, OCHRE, RED]))
    homeSofa(s, 85)
    cushion(s, 89, 43, OCHRE)
    bookcase(s, 60, 48, 20, 20, woodOf(s))
    wallLamp(s, 41, 18)
  })
  onStorey(s, 1, () => {
    bunkFromFront(s, 3, 2, woodOf(s))
    wallLamp(s, 34, 18)
    painting(s, 99, 8, 18, 13, s.seed + 2)
    parentsBed(s, 91)
    wallLamp(s, 122, 16)
  })
  openStairs(s, well)
  standInFront(s)
  onStorey(s, 1, () => toys(s, 29, 57))
  onStorey(s, 0, () => {
    table(s, 98, 58, 15, { height: 9, top: WALNUT })
    cup(s, 103, 49)
  })
}

export const DUPLEX: Designs = {
  duplex: { lampColor: [1, 0.82, 0.54], schemes: 3, levels: 'above', plans: [stairsOnTheRight, stairsOnTheLeft, stairsInTheMiddle] },
}
