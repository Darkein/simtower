import {
  BRASS, CELADON, COGNAC, CORAL, EBONY, GREEN, IVORY, MARBLE, OAK, OCHRE, PETROL, PLUM, RED, SAGE, STEEL, WALNUT, YELLOW, mix, tones, type Color,
} from '../../colors.ts'
import { Surface } from '../../engine.ts'
import { onStorey, standInFront, type Designs } from '../design.ts'
import { clothesRail, handbag, mannequin } from '../equipment.ts'
import { asFurniture, plant, rug } from '../furniture.ts'
import { bulb, chandelier, glow, globeLamp, shine } from '../lamps.ts'
import type { Canvas, Scene } from '../scene.ts'
import { checkerFloor, mouldedPanels } from '../surfaces.ts'
import { curtain, glass, letDaylightIn, reflection } from '../windows.ts'
import { UPPER_FLOOR_Y, ironRail, storeyFloor } from './tall.ts'

/* A department store on three floors around a well of light: 320 × 186. Floors at y = 58, 122 and 186. */

const FLOORS = [UPPER_FLOOR_Y, 122]
const [GROUND, MIDDLE, TOP] = [0, 1, 2]

/* ---------- what is sold ---------- */

const SCENTS = [CORAL, OCHRE, CELADON, PLUM, IVORY, SAGE]

/** A bottle of perfume, in one of three shapes. */
function flask({ pixels }: Canvas, x: number, y: number, kind: number): void {
  const tone = SCENTS[kind % SCENTS.length]
  if (kind % 3 === 0) pixels.rect(x, y - 5, 5, 5, tone.base).rect(x, y - 5, 5, 1, tone.rim).rect(x + 1, y - 8, 3, 3, BRASS.light)
  else if (kind % 3 === 1) pixels.rect(x + 1, y - 7, 3, 7, tone.base).rect(x + 1, y - 7, 1, 7, tone.rim).rect(x + 1, y - 9, 3, 2, EBONY.light)
  else pixels.ellipse(x + 2.5, y - 3, 2.6, 2.6, tone.base).dot(x + 1, y - 5, tone.rim).rect(x + 2, y - 8, 1, 3, BRASS.rim)
}

type Goods = (s: Scene, x: number, y: number, kind: number) => void

/** A glass counter lit from inside, with a marble top. In front of the seller. */
function glassCounter(s: Scene, x: number, width: number, base: Color, goods: Goods, step = 8): void {
  const { pixels } = s
  asFurniture(s, () => {
    pixels.shade(x + width, 33, 3, 23, 0.7)
    mouldedPanels(s, x, 44, width, 13, base, 14)
    pixels.rect(x, 55, width, 2, BRASS.base).rect(x, 55, width, 1, BRASS.rim)
  })
  pixels.as(s.isEmpty ? Surface.Furniture : Surface.Lit, () => pixels.rect(x, 32, width, 12, s.isEmpty ? '#b3a88e' : '#fdf0cf'))
  asFurniture(s, () => {
    for (let i = 3, kind = s.seed; i + step <= width; i += step, kind++) goods(s, x + i, 43, kind)
    pixels.rect(x, 43, width, 1, BRASS.light).rect(x, 32, 1, 12, BRASS.light).rect(x + width - 1, 32, 1, 12, BRASS.base)
    pixels.rect(x - 1, 29, width + 2, 3, MARBLE.light).rect(x - 1, 29, width + 2, 1, MARBLE.rim).rect(x - 1, 31, width + 2, 1, MARBLE.dark)
    for (let i = 0; i < 8; i++) pixels.rect(x + 11 - (i >> 1), 33 + i, 2, 1, '#ffffff70')
  })
  glow(s, x + width / 2, 38, width * 0.7, 22, { strength: 0.35 })
}

/** Boards of brass and light on the wall. */
function litShelves(s: Scene, x: number, width: number, boardYs: readonly number[], goods: Goods, step: number, back: Color): void {
  const { pixels } = s
  const [top, bottom] = [boardYs[0] - 12, boardYs.at(-1)! + 2]
  pixels.rect(x - 2, top - 2, width + 4, bottom - top + 4, BRASS.base).rect(x - 2, top - 2, width + 4, 1, BRASS.rim)
  pixels.rect(x, top, width, bottom - top, s.isEmpty ? mix(back, '#000000', 0.25) : back)
  boardYs.forEach((y, board) => {
    for (let i = 2, kind = s.seed + board * 4; i + step - 2 <= width; i += step, kind++) goods(s, x + i, y, kind)
    pixels.rect(x, y, width, 1, BRASS.rim).rect(x, y + 1, width, 1, BRASS.dark)
  })
  glow(s, x + width / 2, (top + bottom) / 2, width * 0.8, 34, { strength: 0.6 })
}

const HAT_COLORS = [CORAL, OCHRE, EBONY, PETROL, IVORY, PLUM, RED, SAGE]

/** A hat on its little stand: wide, bell-shaped or high. */
function hat({ pixels }: Canvas, x: number, y: number, kind: number): void {
  const tone = HAT_COLORS[(kind * 3) % HAT_COLORS.length]
  const band = kind % 2 ? IVORY.light : EBONY.base
  pixels.rect(x + 5, y - 4, 1, 4, BRASS.base).rect(x + 3, y - 1, 5, 1, BRASS.light)
  if (kind % 3 === 0) pixels.rect(x, y - 5, 11, 2, tone.base).rect(x, y - 5, 11, 1, tone.rim).rect(x + 3, y - 9, 5, 4, tone.base).rect(x + 3, y - 9, 5, 1, tone.light).rect(x + 3, y - 6, 5, 1, band)
  else if (kind % 3 === 1) pixels.rect(x + 2, y - 8, 7, 4, tone.base).rect(x + 3, y - 9, 5, 1, tone.rim).rect(x + 1, y - 4, 9, 1, tone.dark).rect(x + 2, y - 5, 7, 1, band).rect(x + 8, y - 8, 2, 2, YELLOW.light)
  else pixels.rect(x + 3, y - 11, 5, 7, tone.base).rect(x + 3, y - 11, 5, 1, tone.rim).rect(x + 3, y - 6, 5, 1, band).rect(x + 1, y - 4, 9, 1, tone.light)
}

/** A teddy bear, a ball, a train, a rocket or a drum. */
function toy({ pixels }: Canvas, x: number, y: number, kind: number): void {
  const bear = tones('#b0713a')
  switch (kind % 5) {
    case 0:
      pixels.rect(x + 2, y - 5, 6, 5, bear.base).rect(x + 2, y - 10, 6, 5, bear.light).rect(x + 1, y - 11, 2, 2, bear.base).rect(x + 7, y - 11, 2, 2, bear.base).rect(x + 4, y - 7, 2, 1, IVORY.light).dot(x + 3, y - 8, EBONY.base).dot(x + 6, y - 8, EBONY.base).rect(x + 4, y - 5, 2, 1, RED.base).rect(x + 1, y - 2, 2, 2, bear.dark).rect(x + 7, y - 2, 2, 2, bear.dark)
      return
    case 1:
      pixels.ellipse(x + 4.5, y - 4, 4, 4, RED.base).rect(x + 3, y - 8, 2, 8, IVORY.light).dot(x + 2, y - 6, RED.rim)
      return
    case 2:
      pixels.rect(x, y - 5, 5, 3, GREEN.base).rect(x + 5, y - 8, 4, 6, RED.base).rect(x + 6, y - 7, 2, 2, IVORY.light).rect(x + 1, y - 8, 2, 3, EBONY.base).ellipse(x + 2, y - 1, 1.5, 1.5, BRASS.light).ellipse(x + 7, y - 1, 1.5, 1.5, BRASS.light)
      return
    case 3:
      pixels.polygon([[x + 4, y - 12], [x + 7, y - 7], [x + 7, y - 1], [x + 1, y - 1], [x + 1, y - 7]], IVORY.base).rect(x + 3, y - 11, 3, 3, RED.base).rect(x + 3, y - 6, 2, 2, PETROL.light).rect(x, y - 3, 2, 3, RED.base).rect(x + 7, y - 3, 2, 3, RED.dark)
      return
    default:
      pixels.rect(x, y - 7, 9, 7, PLUM.light).rect(x, y - 7, 9, 1, YELLOW.rim).rect(x, y - 1, 9, 1, YELLOW.base).line(x + 1, y - 6, x + 4, y - 2, YELLOW.light).line(x + 4, y - 2, x + 8, y - 6, YELLOW.light)
  }
}

const GIFTS = [CORAL, CELADON, OCHRE, PLUM, IVORY, GREEN]

/** A parcel with its ribbon. */
function parcel({ pixels }: Canvas, x: number, y: number, width: number, height: number, kind: number): void {
  const paper = GIFTS[kind % GIFTS.length]
  const ribbon = kind % 2 ? RED.light : YELLOW.light
  pixels.rect(x, y - height, width, height, paper.base).rect(x, y - height, width, 1, paper.rim).rect(x + width - 1, y - height, 1, height, paper.dark)
  const middle = x + (width >> 1)
  pixels.rect(middle, y - height, 2, height, ribbon).rect(x, y - (height >> 1), width, 1, ribbon).rect(middle - 2, y - height - 2, 2, 2, ribbon).rect(middle + 2, y - height - 2, 2, 2, ribbon)
}
const smallParcel: Goods = (s, x, y, kind) => parcel(s, x, y, 7, 6 + (kind % 3), kind)

/** Rolls of paper and of ribbon on the wall. */
function ribbonWall({ pixels }: Scene, x: number, y: number, width: number): void {
  pixels.rect(x, y, width, 30, OAK.dark).outline(x, y, width, 30, BRASS.base).rect(x, y, width, 1, BRASS.rim)
  for (let i = 0; i * 9 + 9 < width; i++) {
    const [roll, ribbon] = [GIFTS[i % 6], GIFTS[(i * 2 + 3) % 6]]
    pixels.rect(x + 3 + i * 9, y + 3, 6, 11, roll.base).rect(x + 3 + i * 9, y + 3, 1, 11, roll.rim).rect(x + 8 + i * 9, y + 3, 1, 11, roll.dark)
    pixels.ellipse(x + 6 + i * 9, y + 20, 3, 3, ribbon.base).dot(x + 5 + i * 9, y + 19, EBONY.base).rect(x + 7 + i * 9, y + 20, 1, 7, ribbon.light)
  }
}

/** Dressing room: a curtain drawn half way, a mirror. */
function fittingRoom(s: Scene, x: number, fabric: Color): void {
  const { pixels } = s
  pixels.rect(x, 8, 26, 46, WALNUT.dark).rect(x + 2, 10, 22, 42, '#e9d8b0').rect(x + 14, 14, 7, 32, '#b9d0c0').rect(x + 14, 14, 7, 1, BRASS.rim).line(x + 15, 26, x + 19, 18, '#ffffff80')
  curtain(s, x + 1, 9, 13, 44, fabric)
  pixels.rect(x, 7, 26, 2, BRASS.light)
}

const till = (s: Scene, x: number): void => asFurniture(s, (pixels) => pixels.rect(x, 22, 9, 7, EBONY.light).rect(x, 22, 9, 1, BRASS.rim).rect(x + 1, 20, 6, 2, IVORY.light).rect(x + 1, 25, 6, 1, BRASS.light))

/** A horse on rockers. */
function rockingHorse(s: Scene, x: number, y: number): void {
  const coat = tones('#e8d2a8')
  asFurniture(s, (pixels) => {
    for (let i = -11; i <= 11; i++) pixels.rect(x + i, y - 1 - Math.round((i / 11) ** 2 * 3), 1, 2, RED.base)
    pixels.rect(x - 6, y - 9, 2, 7, coat.dark).rect(x + 4, y - 9, 2, 7, coat.dark).rect(x - 7, y - 15, 14, 7, coat.base).rect(x - 7, y - 15, 14, 1, coat.rim).rect(x - 3, y - 16, 6, 4, RED.base)
    pixels.polygon([[x - 7, y - 12], [x - 10, y - 21], [x - 6, y - 23], [x - 3, y - 14]], coat.base).rect(x - 14, y - 22, 6, 4, coat.light).dot(x - 10, y - 21, EBONY.base).line(x - 6, y - 23, x - 3, y - 15, COGNAC.base, 2).line(x + 7, y - 14, x + 10, y - 7, COGNAC.base, 2)
  })
}

/* ---------- walls ---------- */

/** One storey of a wing: painted wall, cornice and floor. `left` to `right`. */
function department(s: Scene, storey: number, left: number, right: number, wall: Color, paint: () => void): void {
  onStorey(s, storey, () => {
    const { pixels } = s
    const width = right - left
    const tone = tones(wall)
    pixels.rect(left, 0, width, 48, wall)
    for (let x = left + 5; x < right; x += 10) pixels.rect(x, 5, 1, 42, mix(wall, tone.light, 0.4))
    pixels.rect(left, 0, width, 3, IVORY.base).rect(left, 3, width, 1, BRASS.base).rect(left, 45, width, 2, IVORY.dark).rect(left, 47, width, 1, tone.deep)
    paint()
  })
}

/** Stairs with a red carpet that come towards us, then part to the left and to the right. */
function splitStairs(s: Scene, x: number, ground: number, landing: number, top: number, reach: number): void {
  const { pixels } = s
  const flightTop = (step: number) => Math.round(landing - ((landing - top) * (step + 1)) / 6)
  asFurniture(s, () => {
    for (const side of [-1, 1]) {
      for (let step = 5; step >= 0; step--) {
        const edge = x + side * (18 + ((reach - 18) * step) / 6)
        const width = (reach - 18) / 6 + 1
        const left = Math.round(side > 0 ? edge : edge - width)
        const y = flightTop(step)
        pixels.rect(left, y, Math.ceil(width), landing - y + 6, step % 2 ? '#d8c69c' : '#d1be92').rect(left, y, Math.ceil(width), 2, '#b8323a').rect(left, y, Math.ceil(width), 1, '#dc5a54')
      }
      pixels.line(x + side * 18, landing - 14, x + side * reach, top - 14, BRASS.rim).line(x + side * 18, landing - 13, x + side * reach, top - 13, BRASS.base)
      for (let step = 0; step <= 6; step++) pixels.rect(x + side * (18 + Math.round(((reach - 18) * step) / 6)), Math.round(landing - 13 - ((landing - top) * step) / 6), 1, 13, BRASS.dark)
    }
    const steps = Math.round((ground - landing) / 4)
    for (let step = 0; step < steps; step++) {
      const half = 19 + Math.round((step * 13) / steps)
      const y = landing + step * 4
      pixels.rect(x - half, y, half * 2, 4, '#d1be92').rect(x - half, y, half * 2, 1, '#f3e7c8').rect(x - half + 6, y, half * 2 - 12, 4, '#a82c34').rect(x - half + 6, y, half * 2 - 12, 1, '#dc5a54')
      pixels.rect(x - half + 6, y, 1, 4, BRASS.light).rect(x + half - 7, y, 1, 4, BRASS.base)
    }
    for (const side of [-1, 1]) {
      pixels.line(x + side * 20, landing - 12, x + side * 33, ground - 14, BRASS.rim, 2)
      for (let step = 0; step <= steps; step += 2) pixels.rect(x + side * (20 + Math.round((step * 13) / steps)), landing - 11 + step * 4, 1, 12, BRASS.dark)
      pixels.rect(side < 0 ? x - 37 : x + 32, ground - 20, 5, 20, '#e4d5b0').rect(side < 0 ? x - 37 : x + 32, ground - 20, 5, 1, IVORY.rim)
      shine(s, (lit) => lit.ellipse(side < 0 ? x - 34 : x + 35, ground - 24, 3.4, 3.4, bulb(s)))
      glow(s, side < 0 ? x - 34 : x + 35, ground - 24, 34, 34, { strength: 0.7 })
    }
  })
}

/** Glass between golden ribs. */
function dome(s: Scene, x: number, y: number, radiusX: number, radiusY: number, tints: readonly Color[]): void {
  const { pixels } = s
  /** Half the width of an arch at some height. */
  const halfAt = (row: number, more: number) => Math.floor(Math.sqrt(Math.max(0, 1 - ((row + 0.5 - y) / (radiusY + more)) ** 2)) * (radiusX + more))
  for (let row = y - radiusY - 3; row < y; row++) {
    for (const [more, color] of [[4, BRASS.dark], [2, BRASS.light]] as const) pixels.rect(x - halfAt(row, more), row, halfAt(row, more) * 2, 1, color)
    const half = halfAt(row, 0)
    if (half < 1) continue
    glassRow(s, x - half, row, half * 2)
    const isRing = (y - row) % 11 < 4
    if (isRing) pixels.as(Surface.Glass, () => { for (let i = -half; i < half; i += 1) pixels.dot(x + i, row, tints[Math.floor(((i / half) * 4 + 4) % tints.length)] + 'a0') })
  }
  for (const share of [-0.94, -0.66, -0.34, 0, 0.34, 0.66, 0.94]) {
    for (let up = 0; up < radiusY; up++) pixels.rect(x + share * radiusX * Math.sqrt(1 - (up / radiusY) ** 2), y - up, 1, 1, BRASS.light)
  }
  for (const up of [11, 22]) if (up < radiusY) {
    const half = Math.floor(Math.sqrt(1 - (up / radiusY) ** 2) * radiusX)
    pixels.rect(x - half, y - up, half * 2, 1, BRASS.base)
  }
  pixels.rect(x - radiusX - 4, y, radiusX * 2 + 8, 4, IVORY.base).rect(x - radiusX - 4, y, radiusX * 2 + 8, 1, IVORY.rim).rect(x - radiusX - 4, y + 3, radiusX * 2 + 8, 1, BRASS.base)
  letDaylightIn(s, x - radiusX + 8, y - radiusY + 6, radiusX * 2 - 16, radiusY - 6, 7, 2)
}

function glassRow({ pixels, isNight, isEmpty }: Scene, x: number, y: number, width: number): void {
  pixels.hole(x, y, width, 1)
  pixels.rect(x, y, width, 1, isEmpty ? '#05141b3b' : isNight ? '#05141b00' : '#05141b08')
}

/** A long cloth with a golden star. */
function banner({ pixels }: Scene, x: number, y: number): void {
  pixels.shade(x + 2, y + 2, 16, 44, 0.8).rect(x - 1, y - 2, 18, 2, BRASS.light)
  pixels.polygon([[x, y], [x + 16, y], [x + 16, y + 40], [x + 8, y + 46], [x, y + 40]], CORAL.base).rect(x, y, 2, 40, CORAL.light).rect(x + 14, y, 2, 40, CORAL.dark)
  pixels.polygon([[x + 8, y + 12], [x + 10, y + 18], [x + 8, y + 25], [x + 6, y + 18]], BRASS.rim).polygon([[x + 2, y + 18], [x + 8, y + 16], [x + 14, y + 18], [x + 8, y + 21]], BRASS.rim)
}

function clock({ pixels }: Scene, x: number, y: number): void {
  pixels.ellipse(x, y, 11, 11, BRASS.dark).ellipse(x, y, 10, 10, BRASS.light).ellipse(x, y, 8, 8, IVORY.light)
  pixels.line(x - 0.5, y, x - 0.5, y - 6, EBONY.base).line(x - 0.5, y, x + 4, y + 2, EBONY.base)
  for (const [dx, dy] of [[0, -7], [6, 0], [0, 6], [-7, 0]]) pixels.dot(x + dx, y + dy, BRASS.dark)
}

/* ---------- first plan ---------- */

const WELL = { left: 108, right: 212, middle: 160 }

/** Cream and gold around a round well: a glass dome above, stairs of honour below. */
function domeStore(s: Scene): void {
  const { pixels, width, height } = s
  pixels.rect(0, 0, width, height, '#ecdcb6')
  checkerFloor(s, '#efe4c8', '#b98a5a', 13)
  // The well: tall niches between pilasters.
  pixels.rect(WELL.left, 0, WELL.right - WELL.left, height - 10, '#e2cd9c')
  for (const [y, bottom] of [[46, 112], [122, 172]]) {
    for (const x of [118, 146, 174]) pixels.rect(x, y, 28, bottom - y, '#d3b980').rect(x + 2, y + 2, 24, bottom - y - 2, '#e9d8ae').ellipse(x + 14, y + 9, 12, 8, '#f3e6c4')
    for (const x of [116, 144, 172, 200]) pixels.rect(x, y - 6, 4, bottom - y + 6, IVORY.base).rect(x, y - 6, 1, bottom - y + 6, IVORY.rim).rect(x + 3, y - 6, 1, bottom - y + 6, IVORY.dark).rect(x - 1, y - 7, 6, 2, BRASS.light)
  }
  for (const x of [124, 180]) banner(s, x, 50)
  clock(s, WELL.middle, 104)
  dome(s, WELL.middle, 36, 50, 33, [CORAL.light, OCHRE.light, CELADON.base])

  department(s, GROUND, 0, WELL.left, '#e3b7a0', () => {
    litShelves(s, 10, 78, [15, 26], flask, 9, '#fbeccb')
    globeLamp(s, 50, 2)
  })
  department(s, GROUND, WELL.right, width, '#b9cfb4', () => {
    ribbonWall(s, 240, 6, 66)
    globeLamp(s, 226, 2)
    globeLamp(s, 312, 2)
  })
  department(s, MIDDLE, 0, WELL.left, '#c4d3b8', () => {
    litShelves(s, 8, 56, [17, 31], hat, 14, '#f6e4bf')
    mirrorOnFoot(s, 80)
    globeLamp(s, 72, 4)
  })
  department(s, MIDDLE, WELL.right, width, '#e6c49a', () => {
    fittingRoom(s, 292, '#a8323c')
    globeLamp(s, 252, 4)
    globeLamp(s, 284, 4)
  })
  department(s, TOP, 0, WELL.left, '#efcf86', () => {
    litShelves(s, 8, 60, [16, 30], toy, 12, '#fdf0cf')
    for (let x = 4; x < 104; x += 10) pixels.polygon([[x, 5], [x + 8, 5], [x + 4, 10]], [CORAL.base, CELADON.base, YELLOW.base][(x / 10 | 0) % 3])
    globeLamp(s, 84, 5)
  })
  department(s, TOP, WELL.right, width, '#cdb7b4', () => {
    litShelves(s, 226, 50, [16, 27], (each, x, y, kind) => handbag(each, x, y, [COGNAC, RED, PETROL, OCHRE, PLUM, GREEN][kind % 6]), 10, '#fbeccb')
    globeLamp(s, 290, 5)
  })
  for (const y of FLOORS) {
    storeyFloor(s, 0, WELL.left, y, { floor: '#c9905c', edge: IVORY })
    storeyFloor(s, WELL.right, width, y, { floor: '#c9905c', edge: IVORY })
  }
  splitStairs(s, WELL.middle, 180, 146, 122, 52)
  chandelier(s, WELL.middle, 40, [[60, 22], [69, 15], [77, 8]], 110)
  onStorey(s, MIDDLE, () => {
    clothesRail(s, 222, 54, 38)
    mannequin(s, 274, 54, CORAL)
  })
  onStorey(s, TOP, () => {
    rockingHorse(s, 88, 54)
    mannequin(s, 304, 54, PLUM)
  })
  onStorey(s, GROUND, () => plant(s, 216, 54, 34, 'palm', BRASS))

  standInFront(s)
  for (const y of FLOORS) {
    ironRail(s, 78, WELL.left, y, '#4a7a62')
    ironRail(s, WELL.right, WELL.right + 30, y, '#4a7a62')
  }
  onStorey(s, GROUND, () => {
    glassCounter(s, 6, 40, '#f0dcc0', flask)
    glassCounter(s, 54, 34, '#f0dcc0', flask)
    till(s, 36)
    for (const [i, x] of [60, 68, 76].entries()) flask(s, x, 29, i + 1)
    glassCounter(s, 246, 60, '#5f8a74', smallParcel, 10)
    till(s, 294)
    parcel(s, 249, 29, 11, 9, 1)
    parcel(s, 262, 29, 8, 6, 2)
  })
  onStorey(s, MIDDLE, () => {
    glassCounter(s, 6, 36, '#8a5a34', hat, 13)
    hat(s, 10, 29, 3)
  })
  onStorey(s, TOP, () => {
    glassCounter(s, 6, 40, '#d8574a', toy, 12)
    toy(s, 10, 29, 0)
    glassCounter(s, 252, 34, '#74506a', (each, x, y, kind) => handbag(each, x, y, [RED, OCHRE, GREEN, COGNAC][kind % 4]), 10)
  })
}

function mirrorOnFoot(s: Scene, x: number): void {
  asFurniture(s, (pixels) => {
    pixels.ellipse(x, 30, 8, 19, BRASS.base).ellipse(x, 30, 6.5, 17.5, '#bcd3c4').line(x - 3, 34, x + 3, 20, '#ffffff80', 2).rect(x - 1, 49, 2, 4, BRASS.dark).rect(x - 6, 53, 13, 1, BRASS.light)
  })
}

/* ---------- second plan ---------- */

const HALL = { left: 0, right: 104 }
const SHOP_WIDTH = 216

/** The well on the side, with a window over three floors, two flights one above the other and a balloon. */
function balloonStore(s: Scene): void {
  const { pixels, width, height } = s
  pixels.rect(0, 0, width, height, '#d9c08e')
  checkerFloor(s, '#e9dcc0', '#3f6a62', 16)
  pixels.rect(0, 0, HALL.right, height - 10, '#dcc594')
  stainedWindow(s, 10, 84, 10, 158)

  const [first, second] = [HALL.right, HALL.right + SHOP_WIDTH / 2]
  department(s, GROUND, first, width, '#9fb8a0', () => {
    litShelves(s, 120, 72, [15, 26], flask, 9, '#fbeccb')
    ribbonWall(s, 226, 6, 74)
    for (const x of [112, 208, 312]) globeLamp(s, x, 2)
  })
  department(s, MIDDLE, first, width, '#d9a08a', () => {
    litShelves(s, 118, 56, [17, 31], hat, 14, '#f6e4bf')
    fittingRoom(s, 290, '#1f6a66')
    for (const x of [186, 226, 280]) globeLamp(s, x, 4)
  })
  department(s, TOP, first, width, '#d9b866', () => {
    litShelves(s, second + 30, 60, [16, 30], toy, 12, '#fdf0cf')
    litShelves(s, 118, 50, [16, 27], (each, x, y, kind) => handbag(each, x, y, [COGNAC, RED, PETROL, OCHRE, PLUM, GREEN][kind % 6]), 10, '#fbeccb')
    for (const x of [182, 222, 312]) globeLamp(s, x, 5)
  })
  for (const y of FLOORS) storeyFloor(s, first, width, y, { floor: '#8a5a3a', edge: PETROL })
  // The footbridge from which the second flight starts.
  pixels.rect(0, 122, first, 4, PETROL.base).rect(0, 122, first, 1, PETROL.rim).rect(0, 125, first, 1, PETROL.dark)
  for (const [y, x] of [[186, 14], [122, 14]] as const) movingStairs(s, x, y, first)
  balloon(s, 34, 40)
  onStorey(s, MIDDLE, () => {
    clothesRail(s, 236, 54, 40)
    mannequin(s, 218, 54, OCHRE)
    mannequin(s, 194, 54, PETROL)
  })
  onStorey(s, TOP, () => rockingHorse(s, 206, 54))
  onStorey(s, GROUND, () => rug(s, 112, 92, RED, 52))

  standInFront(s)
  onStorey(s, GROUND, () => {
    glassCounter(s, 122, 66, '#2f6a60', flask)
    till(s, 176)
    for (const [i, x] of [126, 135, 144].entries()) flask(s, x, 29, i + 2)
    glassCounter(s, 234, 62, '#b8553a', smallParcel, 10)
    till(s, 238)
    parcel(s, 274, 29, 11, 9, 0)
    parcel(s, 264, 29, 8, 6, 3)
  })
  onStorey(s, MIDDLE, () => {
    glassCounter(s, 116, 44, '#5a3a4a', hat, 13)
    hat(s, 120, 29, 4)
  })
  onStorey(s, TOP, () => {
    glassCounter(s, 122, 40, '#74506a', (each, x, y, kind) => handbag(each, x, y, [RED, OCHRE, GREEN, COGNAC][kind % 4]), 10)
    glassCounter(s, 250, 48, '#2f6a60', toy, 12)
    toy(s, 254, 29, 0)
  })
}

const PANES = [CORAL.light, OCHRE.light, CELADON.base, IVORY.light, SAGE.light]

/** Clear panes, with coloured ones in its arch and along its sides. */
function stainedWindow(s: Scene, x: number, width: number, y: number, bottom: number): void {
  const { pixels } = s
  const height = bottom - y
  pixels.rect(x - 4, y - 4, width + 8, height + 8, BRASS.dark).rect(x - 4, y - 4, width + 8, 1, BRASS.rim).rect(x - 2, y - 2, width + 4, height + 4, PETROL.dark)
  glass(s, x, y, width, height)
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) reflection(s, x + i * 28, y + row * 49, 28, 49)
  pixels.as(Surface.Glass, () => {
    for (let j = 0; j < height; j += 7) {
      for (let i = 0; i < width; i += 7) {
        const [across, down] = [(i + 3.5) / width - 0.5, (j + 3.5) / 44]
        const isColored = i === 0 || i >= width - 7 || Math.hypot(across * 2, 1 - Math.min(1, down)) > 0.72
        if (isColored) pixels.rect(x + i, y + j, 7, 7, `${PANES[(i / 7 + (j / 7) * 2) % 5]}${s.isNight ? '66' : 'b0'}`)
      }
    }
  })
  for (let i = 7; i < width; i += 14) pixels.rect(x + i, y, 1, height, PETROL.dark)
  for (let j = 14; j < height; j += 21) pixels.rect(x, y + j, width, 1, PETROL.dark)
  letDaylightIn(s, x, y, width, height, 6, 5)
}

/** A flight that goes up to the right, one floor high, with a solid side. */
function movingStairs(s: Scene, x: number, bottom: number, right: number): void {
  const top = bottom - 64
  const run = right - 8 - x
  asFurniture(s, (pixels) => {
    pixels.polygon([[x, bottom - 1], [x + run, top + 1], [right, top + 1], [right, top + 6], [x + run + 2, top + 8], [x + 12, bottom + 1], [x, bottom + 1]], PETROL.dark)
    for (let step = 0; step < 16; step++) {
      const left = x + 2 + (step * run) / 16
      const y = Math.round(bottom - 3 - (step * 63) / 16)
      pixels.rect(left, y, 6, 2, '#b8323a').rect(left, y, 6, 1, '#dc5a54')
    }
    for (const [shift, color] of [[0, BRASS.base], [-1, BRASS.rim]] as const) pixels.line(x, bottom - 16 + shift, x + run, top - 14 + shift, color).rect(x + run, top - 14 + shift, 8, 1, color)
    for (let i = 6; i < run; i += 10) pixels.rect(x + i, bottom - 15 - (i * 64) / run, 1, 12, BRASS.dark)
  })
}

/** Striped, with its basket full of parcels. */
function balloon(s: Scene, x: number, y: number): void {
  const stripes = [CORAL.base, IVORY.light, CORAL.base, OCHRE.base, CORAL.light, IVORY.light, CORAL.base]
  asFurniture(s, (pixels) => {
    pixels.rect(x, 4, 1, y - 28, STEEL.light)
    for (let row = -24; row < 24; row++) {
      const half = Math.max(1, Math.round(row < 0 ? Math.sqrt(1 - (row / 24) ** 2) * 22 : 22 - (row / 24) ** 1.6 * 16))
      for (let i = -half; i < half; i++) pixels.dot(x + i, y + row, stripes[Math.floor(((i / half) * 0.5 + 0.5) * stripes.length)])
      pixels.dot(x + half - 1, y + row, CORAL.dark)
    }
    pixels.rect(x - 7, y + 24, 14, 1, BRASS.light).line(x - 6, y + 25, x - 5, y + 32, WALNUT.base).line(x + 5, y + 25, x + 4, y + 32, WALNUT.base)
    pixels.rect(x - 6, y + 32, 12, 8, OAK.base).rect(x - 6, y + 32, 12, 1, OAK.rim).rect(x - 6, y + 35, 12, 1, OAK.dark).rect(x - 6, y + 38, 12, 1, OAK.dark).rect(x - 4, y + 29, 4, 3, CELADON.base).rect(x + 1, y + 28, 4, 4, PLUM.light)
  })
  if (!s.isEmpty) glow(s, x, y, 54, 54, { strength: 0.5 })
}

export const DEPARTMENT_STORE: Designs = {
  departmentStore: { lampColor: [1, 0.88, 0.62], levels: 'above', plans: [domeStore, balloonStore] },
}
