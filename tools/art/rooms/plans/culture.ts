import {
  BRASS, BURGUNDY, CELADON, COGNAC, EBONY, GREEN, IVORY, OAK, OCHRE, PETROL, RED, STEEL, TERRACOTTA, WALNUT, YELLOW, mix, tones, type Color, type Tones,
} from '../../colors.ts'
import { standInFront, type Designs } from '../design.ts'
import { desk, displayCase, spotlight, statue, theaterSeat } from '../equipment.ts'
import {
  armchair, asFurniture, bookcase, chair, painting, rug, table, wineGlass, zincCounter,
} from '../furniture.ts'
import { bulb, chandelier, cone, globeLamp, glow, shine, spotLamp, tableLamp, wallLamp } from '../lamps.ts'
import type { Scene, Side } from '../scene.ts'
import { carpet, cornice, mouldedPanels, skirting, slabFloor, woodFloor } from '../surfaces.ts'
import { curtain, glass, letDaylightIn, reflection } from '../windows.ts'

/* ---------- gallery ---------- */

/** White walls, polished concrete, and a rail of small lamps, each one for a picture. */
function whiteCube(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#eae5d8').rect(0, 0, width, 4, '#4b4640').rect(0, 4, width, 1, '#2f2b27')
  skirting(s, '#cfc7b6')
  slabFloor(s, '#a59c8d', 44)
}

export function pictureLamp(s: Scene, x: number): void {
  s.pixels.rect(x - 1, 5, 3, 3, STEEL.dark).rect(x - 1, 5, 1, 3, STEEL.rim)
  shine(s, (pixels) => pixels.rect(x - 1, 8, 3, 1, bulb(s)))
  cone(s, x + 0.5, 5, 60, { strength: 1.05, opening: 0.62, base: 7 })
}

/** A label beside a work. */
export const label = ({ pixels }: Scene, x: number) => pixels.rect(x, 30, 4, 3, IVORY.rim).rect(x + 1, 31, 2, 1, '#8f8778')

/** One great abstract canvas, 66 × 32: a sun, a hill and a boat, as three flat shapes. */
function greatCanvas({ pixels, seed }: Scene, x: number, y: number): void {
  const [ground, sun, hill, sail] = seed % 2 ? ['#efdcae', '#d5573a', '#2f6a5a', '#74345a'] : ['#e9c079', '#8a2836', '#3a4f43', '#efe6d0']
  pixels.shade(x + 2, y + 3, 66, 32, 0.72).rect(x, y, 66, 32, ground).outline(x, y, 66, 32, WALNUT.base).rect(x, y, 66, 1, WALNUT.light)
  pixels.ellipse(x + 20, y + 13, 8.5, 8.5, sun).ellipse(x + 17, y + 11, 3, 3, mix(sun, '#fff0d4', 0.3))
  pixels.polygon([[x + 1, y + 31], [x + 1, y + 24], [x + 26, y + 19], [x + 48, y + 26], [x + 65, y + 21], [x + 65, y + 31]], hill)
  pixels.polygon([[x + 46, y + 23], [x + 52, y + 5], [x + 59, y + 23]], sail).rect(x + 51, y + 5, 1, 20, WALNUT.deep).rect(x + 44, y + 24, 17, 2, mix(sun, '#000000', 0.35))
}

/** A mobile of coloured leaves on brass rods. */
function mobile(s: Scene, x: number): void {
  const { pixels } = s
  const leaf = (left: number, y: number, size: number, tone: Tones) => {
    pixels.rect(left, y - 3, 1, 3, STEEL.base).polygon([[left - size, y + size], [left, y], [left + size, y + 1], [left + size * 0.4, y + size * 1.7]], tone.base).rect(left - 1, y + 1, 2, 2, tone.rim)
  }
  pixels.rect(x, 5, 1, 6, STEEL.base).line(x - 26, 14, x + 20, 9, BRASS.base).line(x - 40, 22, x - 14, 18, BRASS.base).line(x + 8, 19, x + 34, 16, BRASS.base)
  pixels.rect(x - 26, 14, 1, 6, STEEL.base).rect(x + 20, 10, 1, 8, STEEL.base)
  leaf(x - 40, 25, 5, RED)
  leaf(x - 14, 21, 4, OCHRE)
  leaf(x + 8, 22, 5, PETROL)
  leaf(x + 34, 19, 4, TERRACOTTA)
  leaf(x + 1, 14, 3, EBONY)
}

export function ropes(s: Scene, x: number, width: number): void {
  asFurniture(s, (pixels) => {
    for (const post of [x, x + width]) pixels.rect(post, 40, 2, 16, BRASS.base).rect(post, 40, 1, 16, BRASS.rim).rect(post - 1, 56, 4, 1, BRASS.dark).rect(post - 1, 39, 4, 2, BRASS.light)
    for (let i = 2; i < width; i++) pixels.rect(x + i, 43 + Math.round(Math.sin((i / width) * Math.PI) * 5), 1, 2, RED.base)
  })
}

export function ottoman(s: Scene, x: number, width: number, leather: Tones): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, 55, width, 2, 0.6).rect(x, 43, width, 7, leather.base).rect(x, 43, width, 1, leather.rim).rect(x, 49, width, 1, leather.dark)
    for (let i = 9; i < width; i += 10) pixels.rect(x + i, 44, 1, 5, leather.dark)
    pixels.rect(x + 3, 50, 2, 6, STEEL.base).rect(x + width - 5, 50, 2, 6, STEEL.base)
  })
}

function galleryWindow(s: Scene, x: number, width: number): void {
  if (s.isBasement) {
    painting(s, x + 4, 11, 22, 24, s.seed + 1)
    painting(s, x + width - 28, 11, 22, 24, s.seed + 4)
    pictureLamp(s, x + 15)
    pictureLamp(s, x + width - 17)
    return
  }
  s.pixels.rect(x - 2, 6, width + 4, 42, '#cfc7b6').rect(x - 2, 6, width + 4, 1, '#f8f4ea')
  glass(s, x, 8, width, 38)
  reflection(s, x, 8, width / 2, 38)
  reflection(s, x + width / 2, 8, width / 2, 38)
  s.pixels.rect(x + width / 2, 8, 1, 38, STEEL.base)
  letDaylightIn(s, x, 8, width, 38, 2)
}

function paintingGallery(s: Scene): void {
  whiteCube(s)
  galleryWindow(s, 6, 40)
  painting(s, 58, 12, 22, 25, s.seed + 5)
  label(s, 83)
  greatCanvas(s, 100, 9)
  label(s, 169)
  painting(s, 184, 14, 16, 20, s.seed + 3)
  painting(s, 206, 10, 18, 26, s.seed + 2)
  for (const x of [69, 118, 148, 192, 215, 240]) pictureLamp(s, x)
  s.pixels.rect(228, 5, 1, 43, '#cfc7b6').rect(229, 5, 27, 43, '#8f3226').rect(234, 13, 16, 2, IVORY.light).rect(234, 18, 11, 1, IVORY.dark).rect(234, 21, 14, 1, IVORY.dark).rect(234, 24, 9, 1, IVORY.dark)
  statue(s, 32, 54)
  ottoman(s, 118, 32, COGNAC)
  standInFront(s)
  desk(s, 232, 56, 22, '#e5dfd0')
  s.pixels.rect(236, 31, 6, 3, OCHRE.base).rect(244, 32, 5, 2, PETROL.base)
}

function sculptureGallery(s: Scene): void {
  whiteCube(s)
  painting(s, 10, 11, 26, 27, s.seed + 4)
  label(s, 39)
  mobile(s, 92)
  galleryWindow(s, 138, 48)
  painting(s, 200, 12, 20, 24, s.seed)
  painting(s, 230, 12, 20, 24, s.seed + 6)
  label(s, 223)
  for (const x of [23, 70, 112, 210, 240]) pictureLamp(s, x)
  displayCase(s, 52, 55, 17, COGNAC)
  displayCase(s, 110, 55, 17, CELADON)
  statue(s, 154, 54)
  standInFront(s)
  ropes(s, 146, 34)
}

/* ---------- library ---------- */

const LIBRARY_WOOD = WALNUT

/** Shelves up to the ceiling, a brass rail and a ladder that slides along it. */
function wallOfBooks(s: Scene, x: number, width: number, ladderAt?: number): void {
  bookcase(s, x, 48, width, 44, LIBRARY_WOOD, false)
  const { pixels } = s
  pixels.rect(x, 4, width, 2, LIBRARY_WOOD.light).rect(x, 4, width, 1, LIBRARY_WOOD.rim).rect(x, 15, width, 1, BRASS.light)
  if (ladderAt === undefined) return
  asFurniture(s, () => {
    for (let y = 19; y < 52; y += 5) pixels.rect(ladderAt + 1 - Math.round((y - 14) * 0.18), y, 10, 2, OAK.base).rect(ladderAt + 1 - Math.round((y - 14) * 0.18), y, 10, 1, OAK.light)
    for (const x of [ladderAt, ladderAt + 10]) pixels.line(x + 1, 13, x - 6, 54, WALNUT.deep, 2).line(x, 13, x - 7, 54, OAK.rim, 2)
  })
}

function libraryRoom(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#4d5f45').rect(0, 0, width, 48, '#5a6a4c')
  cornice(s, '#8a6a42')
  woodFloor(s, '#8d5f38', 14)
}

/** An arched window in the middle of the books; below ground, a lit niche with a map of the stars. */
function archWindow(s: Scene, x: number, width: number): void {
  const { pixels } = s
  pixels.rect(x - 4, 3, width + 8, 45, '#d9cba8').rect(x - 4, 3, 2, 45, '#f0e4c6').rect(x + width + 2, 3, 2, 45, '#ab9c78')
  if (s.isBasement) {
    const stars = [[6, 11], [14, 17], [22, 12], [30, 19], [9, 25], [19, 29], [36, 26], [27, 24]].filter(([u]) => u < width - 3)
    shine(s, () => {
      pixels.rect(x, 7, width, 36, s.isEmpty ? '#33302a' : '#2f4a42')
      stars.forEach(([u, v], i) => {
        const [nextU, nextV] = stars[(i + 1) % stars.length]
        if (i !== 3 && i < stars.length - 1) pixels.line(x + u, 7 + v, x + nextU, 7 + nextV, s.isEmpty ? '#4a4438' : '#8f8a62')
      })
      for (const [u, v] of stars) pixels.rect(x + u - 1, 6 + v, 3, 3, s.isEmpty ? '#5e5644' : '#f4e3b4')
    })
    glow(s, x + width / 2, 22, width, 36, { strength: 0.45 })
  } else {
    glass(s, x, 7, width, 36)
    reflection(s, x, 7, width / 2, 36)
    reflection(s, x + width / 2, 7, width / 2, 36)
    for (let i = 10; i < width; i += 10) pixels.rect(x + i, 7, 1, 36, '#e9dcba')
    for (const y of [18, 30]) pixels.rect(x, y, width, 1, '#e9dcba')
    letDaylightIn(s, x, 7, width, 36, Math.round(width / 10), 3)
  }
  for (let i = 0; i < width; i++) pixels.rect(x + i, 7, 1, Math.round(((i / (width - 1) - 0.5) * 2) ** 2 * 9), '#d9cba8')
  pixels.rect(x - 5, 43, width + 10, 2, '#f0e4c6').rect(x - 5, 45, width + 10, 1, '#8f8262')
}

function globe(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x - 5, y - 1, 14, 1, 0.6).rect(x, y - 12, 1, 11, WALNUT.base).rect(x - 5, y - 1, 11, 1, WALNUT.dark).line(x - 4, y - 1, x, y - 6, WALNUT.base).line(x + 4, y - 1, x, y - 6, WALNUT.dark)
    pixels.ellipse(x + 0.5, y - 19, 8, 8, BRASS.dark).ellipse(x + 0.5, y - 19, 7, 7, '#5f8f86').rect(x - 4, y - 23, 5, 4, '#d9b46a').rect(x + 1, y - 19, 4, 5, '#d9b46a').rect(x - 5, y - 17, 3, 2, '#c49a52').rect(x - 4, y - 25, 3, 1, '#a9cdbf')
  })
}

/** Green shades in a line over a long reading table. */
function readingTableFront(s: Scene, x: number, width: number): void {
  table(s, x, 57, width, { top: LIBRARY_WOOD, legs: WALNUT })
  for (let lamp = x + 14; lamp < x + width - 6; lamp += 34) {
    s.pixels.rect(lamp, 34, 1, 4, BRASS.base).rect(lamp - 1, 37, 3, 1, BRASS.rim)
    s.pixels.rect(lamp - 4, 31, 9, 3, GREEN.base).rect(lamp - 4, 31, 9, 1, GREEN.rim)
    shine(s, (pixels) => pixels.rect(lamp - 3, 34, 7, 1, bulb(s)))
    glow(s, lamp, 36, 26, 24, { strength: 0.8, radiusUp: 9 })
  }
  for (let i = 5; i < width - 12; i += 34) {
    s.pixels.rect(x + i, 36, 6, 1, IVORY.rim).rect(x + i, 37, 6, 1, RED.dark).rect(x + i + 17, 35, 5, 3, PETROL.base).rect(x + i + 17, 35, 5, 1, PETROL.rim)
  }
}

function readingSeats(s: Scene, positions: readonly (readonly [number, Side])[]): void {
  for (const [x, side] of positions) chair(s, x, 55, side, WALNUT, GREEN)
}

function libraryLamps(s: Scene, positions: readonly number[]): void {
  for (const x of positions) globeLamp(s, x, 3)
}

function readingRoom(s: Scene): void {
  libraryRoom(s)
  wallOfBooks(s, 0, 92, 62)
  archWindow(s, 102, 42)
  wallOfBooks(s, 156, 84, 214)
  libraryLamps(s, [50, 123, 198, 262])
  painting(s, 250, 9, 24, 17, s.seed + 6)
  mouldedPanels(s, 240, 30, 80, 16, '#744628', 16)
  bookcase(s, 288, 48, 32, 40, LIBRARY_WOOD, false)
  readingSeats(s, [[92, 1], [120, -1], [134, 1], [160, -1], [176, 1], [204, -1]])
  globe(s, 226, 55)
  armchair(s, 24, 56, 1, COGNAC)
  standInFront(s)
  readingTableFront(s, 98, 100)
  desk(s, 270, 56, 44, '#5f3a22', COGNAC)
  tableLamp(s, 304, 34, GREEN)
  s.pixels.rect(276, 31, 7, 3, RED.base).rect(276, 31, 7, 1, RED.rim).rect(277, 29, 6, 2, OCHRE.base).rect(277, 27, 7, 2, PETROL.base)
}

/** Music and films: listening posts, low shelves for children, a reading table. */
function mediaRoom(s: Scene): void {
  const { pixels } = s
  libraryRoom(s)
  wallOfBooks(s, 0, 66, 22)
  archWindow(s, 76, 32)
  wallOfBooks(s, 118, 58)
  // Listening wall: sleeves in rows, under a felt panel.
  pixels.rect(176, 3, 84, 45, '#7a3f2c')
  const sleeves = ['#d99a26', '#efe6d0', '#2f7257', '#c8402c', '#74345a', '#1f6a66', '#e6c670']
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 9; i++) {
      const sleeve = sleeves[(i * 3 + j * 5 + s.seed) % sleeves.length]
      pixels.rect(180 + i * 9, 8 + j * 9, 7, 7, sleeve).rect(180 + i * 9, 8 + j * 9, 7, 1, mix(sleeve, '#ffffff', 0.3)).rect(182 + i * 9, 10 + j * 9, 3, 3, mix(sleeve, '#201010', 0.55))
    }
    pixels.rect(178, 15 + j * 9, 82, 1, OAK.light)
  }
  libraryLamps(s, [33, 147, 285])
  for (const x of [196, 218, 240]) spotLamp(s, x, 5, BRASS)
  // Children's corner.
  pixels.rect(260, 3, 60, 43, '#d9a24c').rect(260, 3, 1, 45, WALNUT.base)
  pixels.ellipse(290, 18, 9, 9, '#f0cf82').polygon([[262, 46], [280, 24], [296, 46]], '#7f9a4c').polygon([[284, 46], [304, 28], [319, 46]], '#5f8048')
  skirting(s, '#8a6a42')
  bookcase(s, 268, 54, 30, 21, OAK, false)
  rug(s, 262, 54, RED, 53)
  for (const [x, tone] of [[186, OCHRE], [246, PETROL]] as const) armchair(s, x, 56, x < 200 ? 1 : -1, tone)
  readingSeats(s, [[62, 1], [92, -1], [106, 1], [136, -1]])
  standInFront(s)
  readingTableFront(s, 68, 62)
  table(s, 206, 57, 22, { height: 15, top: OAK })
  s.pixels.rect(209, 39, 9, 3, EBONY.base).ellipse(213, 39, 3, 1.5, '#3b3833').rect(220, 37, 6, 5, STEEL.base).rect(221, 38, 4, 1, YELLOW.light)
}

/* ---------- theatre ---------- */

const STAGE = { left: 14, right: 206, floor: 50 }

/** A gilded frame, a swag of velvet and two heavy curtains. */
function proscenium(s: Scene, velvet: Color): void {
  const { pixels } = s
  const { left, right } = STAGE
  const width = right - left
  curtain(s, left, 5, 22, 45, velvet)
  curtain(s, right - 22, 5, 22, 45, velvet)
  const tone = tones(velvet)
  for (let i = 0; i < width; i++) {
    const swag = 7 + Math.round(Math.abs(Math.sin((i / width) * Math.PI * 6)) * 5)
    pixels.rect(left + i, 4, 1, swag, [tone.base, tone.light, tone.base, tone.dark][i % 4]).rect(left + i, 4 + swag, 1, 1, BRASS.light)
  }
  for (const x of [left - 12, right]) {
    pixels.rect(x, 2, 12, 56, BRASS.base).rect(x, 2, 2, 56, BRASS.rim).rect(x + 10, 2, 2, 56, BRASS.dark).rect(x + 4, 8, 4, 38, BURGUNDY.base).outline(x + 4, 8, 4, 38, BRASS.dark)
    pixels.rect(x - 1, 2, 14, 4, BRASS.light).rect(x - 1, 48, 14, 4, BRASS.dark)
  }
  pixels.rect(left - 12, 0, width + 24, 4, BRASS.base).rect(left - 12, 0, width + 24, 1, BRASS.rim).rect(left - 12, 3, width + 24, 1, BRASS.deep)
}

function stageFloor(s: Scene): void {
  const { pixels } = s
  const { left, right, floor } = STAGE
  const width = right - left
  pixels.rect(left, floor, width, 8, OAK.dark).rect(left, floor, width, 1, OAK.rim).rect(left, 53, width, 5, WALNUT.deep).rect(left, 53, width, 1, BRASS.base)
  shine(s, () => {
    for (let x = left + 10; x < right - 6; x += 14) pixels.rect(x, 51, 5, 2, s.isEmpty ? '#8f8468' : '#fff0c4')
  })
  if (!s.isEmpty) glow(s, (left + right) / 2, 50, width * 0.62, 44, { strength: s.isNight ? 0.5 : 0.35, color: [1, 0.86, 0.6] })
}

/** A painted wood under the moon. */
function forestSet({ pixels }: Scene): void {
  const { left, right } = STAGE
  const width = right - left
  pixels.rect(left, 4, width, 46, '#2c4a44').rect(left, 28, width, 22, '#3c5f4e')
  pixels.ellipse(left + 128, 25, 9, 9, '#f3e6bd').ellipse(left + 125, 23, 2, 2, '#ddcb98')
  for (const [x, trunk, tone] of [[34, 5, '#1d332c'], [58, 4, '#264238'], [88, 6, '#1d332c'], [152, 5, '#264238']] as const) {
    pixels.rect(left + x, 12, trunk, 38, tone).ellipse(left + x + 2, 17, 16, 9, mix(tone, '#5c8a45', 0.35)).ellipse(left + x - 6, 23, 9, 6, mix(tone, '#5c8a45', 0.22))
  }
  pixels.polygon([[left, 50], [left + 50, 42], [left + 110, 47], [left + 170, 41], [right, 50]], '#4d7048')
}

/** A drawing room for a comedy: striped paper, a door, a sofa. */
function comedySet(s: Scene): void {
  const { pixels } = s
  const { left, right } = STAGE
  pixels.rect(left, 4, right - left, 46, '#d9a24c')
  for (let x = left + 4; x < right; x += 9) pixels.rect(x, 4, 3, 42, '#cb923d')
  pixels.rect(left, 44, right - left, 6, '#efe3c8').rect(left, 44, right - left, 1, '#fff6e0')
  pixels.rect(left + 40, 16, 20, 34, '#efe3c8').rect(left + 42, 18, 16, 32, TERRACOTTA.base).rect(left + 44, 21, 12, 10, TERRACOTTA.dark).rect(left + 44, 34, 12, 13, TERRACOTTA.dark).rect(left + 54, 34, 2, 2, BRASS.rim)
  painting(s, left + 78, 16, 26, 16, 5)
  pixels.rect(left + 122, 15, 26, 22, '#efe3c8').rect(left + 124, 17, 22, 18, '#7fb0b8').rect(left + 134, 17, 2, 18, '#efe3c8').rect(left + 124, 25, 22, 1, '#efe3c8')
}

const RAKE_STEP = 3

/** Red velvet seats in profile on a slope: each group of seats stands a little higher. */
function stalls(s: Scene, x: number, groups: number, perGroup: number): number {
  const { pixels } = s
  const step = 23
  const groupWidth = perGroup * step + 4
  const velvet = tones('#a82a30')
  for (let g = 0; g < groups; g++) {
    const left = x + g * groupWidth
    const lift = g * RAKE_STEP
    if (lift > 0) pixels.rect(left - 8, 57 - lift, groupWidth, lift + 1, '#4b1f27').rect(left - 8, 57 - lift, groupWidth, 1, '#8c3f49').rect(left - 8, 57 - lift, 1, lift + 1, BRASS.base)
    for (let i = 0; i < perGroup; i++) {
      theaterSeat(s, left + i * step + 11, 53 - lift, -1, tones('#7d1f27'))
    }
    for (let i = 0; i < perGroup; i++) {
      theaterSeat(s, left + i * step, 57 - lift, -1, velvet)
    }
  }
  return x + groups * groupWidth
}

function auditoriumWalls(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#6a2029').rect(0, 0, width, 3, '#2b0f13')
  for (let x = 0; x < width; x += 7) pixels.rect(x, 3, 1, 27, '#7a2a33')
  mouldedPanels(s, 0, 30, width, 16, '#5a2f22', 20)
  pixels.rect(0, 46, width, 2, '#25100d').rect(0, 5, width, 1, BRASS.base)
  carpet(s, '#5a1b26', '#a8803c')
}

function controlBooth(s: Scene, x: number): void {
  const { pixels } = s
  pixels.rect(x, 3, 40, 55, '#2f2522').rect(x, 3, 1, 55, BRASS.base).rect(x + 39, 3, 1, 55, BRASS.dark)
  shine(s, () => pixels.rect(x + 4, 10, 32, 20, s.isEmpty ? '#2a2622' : '#c99a5c'))
  pixels.outline(x + 3, 9, 34, 22, BRASS.dark).rect(x + 6, 40, 28, 1, '#4b3c34')
  if (!s.isEmpty) glow(s, x + 14, 22, 26, 24, { strength: 0.5 })
}

function controlBoothFront(s: Scene, x: number): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x + 1, 32, 38, 26, '#3a2d28').rect(x + 1, 31, 38, 2, STEEL.rim).rect(x + 1, 33, 38, 1, '#1a1412')
    for (let i = 0; i < 8; i++) pixels.rect(x + 4 + i * 4, 29, 2, 2, [RED.light, YELLOW.light, IVORY.light, GREEN.rim][i % 4])
  })
}

/** Posters, a small chandelier and the bar of the interval. */
function theatreFoyer(s: Scene, x: number): void {
  const { pixels, width } = s
  const room = width - x
  pixels.rect(x, 0, room, 48, '#d8c08a').rect(x, 0, room, 3, BRASS.base).rect(x, 0, 2, 58, BRASS.light)
  for (let i = 6; i < room; i += 9) pixels.rect(x + i, 3, 1, 43, '#c9ae74')
  mouldedPanels(s, x + 2, 32, room - 2, 14, '#7a3b2a', 18)
  for (const left of [x + 6, x + 44]) pixels.shade(left + 2, 9, 18, 24, 0.75).rect(left, 7, 18, 24, left < x + 20 ? '#8f2f2c' : '#234a40').outline(left, 7, 18, 24, BRASS.dark)
  const mask = x + 15
  pixels.ellipse(mask, 16, 5, 5, '#f0cf82').rect(mask - 3, 15, 2, 2, '#8f2f2c').rect(mask + 1, 15, 2, 2, '#8f2f2c').rect(mask - 2, 18, 4, 1, '#8f2f2c')
  pixels.polygon([[x + 48, 23], [x + 53, 10], [x + 58, 23]], '#e58f5a').ellipse(x + 53, 12, 2.5, 2.5, IVORY.light)
  for (const [left, ink] of [[x + 9, '#f0cf82'], [x + 47, '#e58f5a']] as const) pixels.rect(left, 26, 12, 1, ink).rect(left + 2, 28, 8, 1, ink)
  chandelier(s, x + 33, 3, [[9, 7]], 56)
}

const BOOTH_X = 534
const FOYER_X = BOOTH_X + 40

function theatreRoom(s: Scene, paintSet: (s: Scene) => void, velvet: Color): void {
  auditoriumWalls(s)
  paintSet(s)
  stageFloor(s)
  for (const [x, slant] of [[62, 2], [110, 0], [158, -2]]) spotlight(s, x, 14, slant, [1, 0.88, 0.62], 0.75, 60)
  proscenium(s, velvet)
  stalls(s, 244, 4, 3)
  for (const x of [232, 306, 380, 454, 526]) wallLamp(s, x, 14)
  controlBooth(s, BOOTH_X)
  theatreFoyer(s, FOYER_X)
  standInFront(s)
  controlBoothFront(s, BOOTH_X)
  zincCounter(s, 608, 31, '#7a2a30')
  for (const x of [614, 619, 624]) wineGlass(s, x, 29)
}

const moonlitPlay = (s: Scene) => theatreRoom(s, forestSet, '#a4262e')
const comedy = (s: Scene) => theatreRoom(s, comedySet, '#2f6a50')

const SHOW_LIGHT = [1, 0.84, 0.56] as const

export const CULTURE: Designs = {
  gallery: { lampColor: [1, 0.94, 0.8], levels: 'both', plans: [paintingGallery, sculptureGallery] },
  library: { lampColor: [1, 0.85, 0.58], levels: 'both', plans: [readingRoom, mediaRoom] },
  theater: { lampColor: SHOW_LIGHT, levels: 'both', plans: [moonlitPlay, comedy] },
}
