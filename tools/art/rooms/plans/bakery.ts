import {
  BRASS, CHROME, COGNAC, COPPER, IVORY, MARBLE, OAK, OCHRE, RED, STEEL, TERRACOTTA, WALNUT, ZINC, mix, tones, type Color, type Tones,
} from '../../colors.ts'
import { Surface } from '../../engine.ts'
import { standInFront, type Designs } from '../design.ts'
import { asFurniture, cup, plate, stool, table } from '../furniture.ts'
import { bulb, cone, globeLamp, glow, shine } from '../lamps.ts'
import type { Canvas, Scene } from '../scene.ts'
import { boards, checkerFloor, tiles } from '../surfaces.ts'
import { shopWindow } from '../windows.ts'

const CRUST = tones('#c98238')
const DARK_CRUST = tones('#a05c28')
const WICKER = tones('#b98a4c')
const STRAWBERRY = tones('#d8485a')
const CREAM = tones('#f6e3b4')
const CHOCOLATE = tones('#5e3420')
const FIRE = ['#ffd873', '#ff9a34', '#e8542a']

/** Butter-coloured plaster above white tiles: the café is dark and green, this one is pale and golden. */
function bakeryWalls(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#ecc883').rect(0, 0, width, 3, WALNUT.base).rect(0, 3, width, 1, WALNUT.deep)
  tiles(s, 0, 29, width, 17, '#f1e6cc', { tileWidth: 6, tileHeight: 4, joint: 0.28, variety: 0.14 })
  pixels.rect(0, 27, width, 1, OCHRE.rim).rect(0, 28, width, 1, OCHRE.dark).rect(0, 46, width, 2, WALNUT.base)
  checkerFloor(s, '#d9b27a', '#b5673f', 11)
}

/** A striped awning above the counter, with a lamp under it. */
function awning(s: Scene, x: number, width: number): void {
  const { pixels } = s
  for (let i = 0; i < width; i++) {
    const stripe = Math.floor(i / 5)
    const tone = stripe % 2 ? IVORY : OCHRE
    const place = i % 5
    pixels.rect(x + i, 4, 1, 4, tone.light).rect(x + i, 8, 1, place === 0 || place === 4 ? 2 : 3, tone.base)
  }
  pixels.rect(x - 1, 3, width + 2, 1, WALNUT.deep).shade(x, 11, width, 2, 0.85)
  shine(s, () => pixels.rect(x + 6, 11, width - 12, 1, bulb(s)))
  cone(s, x + width / 2, 4, 60, { strength: 0.9, opening: 0.9, base: width / 2 })
}

/* ---------- bread ---------- */

function roundLoaf({ pixels }: Canvas, x: number, y: number, crust: Tones): void {
  pixels.rect(x + 1, y - 4, 5, 1, crust.light).rect(x, y - 3, 7, 3, crust.base).rect(x, y - 1, 7, 1, crust.dark)
  pixels.dot(x + 2, y - 3, crust.rim).dot(x + 4, y - 3, crust.rim).dot(x + 3, y - 2, crust.rim)
}

function longLoaf({ pixels }: Canvas, x: number, y: number, crust: Tones): void {
  pixels.rect(x + 1, y - 3, 9, 1, crust.light).rect(x, y - 2, 11, 2, crust.base).rect(x, y - 1, 11, 1, crust.dark)
  for (const slash of [2, 5, 8]) pixels.dot(x + slash, y - 3, crust.rim).dot(x + slash + 1, y - 2, crust.rim)
}

const croissant = ({ pixels }: Canvas, x: number, y: number) => pixels.rect(x + 1, y - 3, 3, 1, CRUST.light).rect(x, y - 2, 5, 1, CRUST.base).dot(x, y - 1, CRUST.dark).dot(x + 4, y - 1, CRUST.dark)

/** Baguettes standing in a basket. */
function baguettes(s: Scene, x: number, y: number, width: number): void {
  asFurniture(s, (pixels) => {
    for (let i = 1; i + 2 < width; i += 3) {
      const crust = (i + s.seed) % 2 ? CRUST : DARK_CRUST
      const top = y - 22 - ((i * 5 + s.seed) % 4)
      pixels.rect(x + i, top + 1, 2, y - top - 6, crust.base).rect(x + i, top, 1, y - top - 6, crust.light)
      for (let slash = top + 3; slash < y - 10; slash += 4) pixels.dot(x + i + 1, slash, crust.rim)
    }
    pixels.rect(x, y - 11, width, 11, WICKER.base).rect(x - 1, y - 12, width + 2, 2, WICKER.light).rect(x, y - 1, width, 1, WICKER.deep)
    for (let row = 0; row < 3; row++) for (let i = row % 2 ? 2 : 0; i < width; i += 4) pixels.rect(x + i, y - 9 + row * 3, 2, 1, WICKER.dark)
  })
}

/** Boards of loaves on the wall. One board in two holds round ones. */
function breadShelves(s: Scene, x: number, width: number, shelfYs: readonly number[]): void {
  const { pixels, seed } = s
  pixels.rect(x, shelfYs[0] - 9, width, shelfYs.at(-1)! - shelfYs[0] + 11, mix(OAK.dark, '#000000', 0.12))
  shelfYs.forEach((y, board) => {
    const isRound = (board + seed) % 2 === 0
    const step = isRound ? 9 : 13
    const crust = board % 2 ? DARK_CRUST : CRUST
    for (let i = 2; i + step - 2 <= width; i += step) (isRound ? roundLoaf : longLoaf)(s, x + i, y, crust)
    pixels.rect(x - 1, y, width + 2, 1, OAK.rim).rect(x - 1, y + 1, width + 2, 1, OAK.dark)
  })
}

/* ---------- ovens ---------- */

/** Fire behind the opening of an oven; ashes when nobody is there. */
function fire(s: Scene, x: number, y: number, width: number): void {
  if (s.isEmpty) return
  s.pixels.as(Surface.Lit, (pixels) => {
    for (let i = 0; i < width; i++) {
      const height = 2 + ((i * 7 + s.seed) % 4) + (i > 2 && i < width - 3 ? 2 : 0)
      pixels.rect(x + i, y - height, 1, height, FIRE[2]).rect(x + i, y - height + 2, 1, Math.max(1, height - 2), FIRE[1])
      if (i % 3 === 1) pixels.rect(x + i, y - 2, 1, 2, FIRE[0])
    }
  })
  glow(s, x + width / 2, y - 3, 34, 30, { strength: 0.9, radiusUp: 26, color: [1.15, 0.66, 0.3] })
}

/** Bricks, an arched mouth and a copper hood, 32 wide; logs below. */
function brickOven(s: Scene, x: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 32, 12, 3, 42, 0.75)
    pixels.polygon([[x + 7, 4], [x + 25, 4], [x + 32, 14], [x, 14]], COPPER.base).rect(x, 13, 32, 2, COPPER.rim).rect(x + 9, 4, 2, 9, COPPER.light)
    tiles(s, x, 15, 32, 40, '#b0603f', { tileWidth: 8, tileHeight: 4, joint: 0.45, variety: 0.3 })
    pixels.ellipse(x + 16, 29, 11, 11, '#d8a878').rect(x + 5, 29, 22, 6, '#d8a878').ellipse(x + 16, 29, 9, 9, '#1c100c').rect(x + 7, 29, 18, 6, '#1c100c')
    pixels.rect(x + 1, 35, 30, 3, MARBLE.base).rect(x + 1, 35, 30, 1, MARBLE.rim).rect(x + 1, 38, 30, 1, MARBLE.deep)
    pixels.rect(x + 5, 42, 22, 12, '#2a1712')
    for (const [left, y] of [[6, 48], [11, 48], [16, 48], [21, 48], [8, 43], [13, 43], [18, 43]]) {
      pixels.rect(x + left + 1, y, 3, 5, OAK.dark).rect(x + left, y + 1, 5, 3, OAK.dark).rect(x + left + 1, y + 1, 3, 3, OAK.light).dot(x + left + 2, y + 2, OAK.base)
    }
  })
  fire(s, x + 9, 35, 14)
}

/** The wooden shovel, leaning on the wall. */
const peel = (s: Scene, x: number): void =>
  asFurniture(s, (pixels) => pixels.line(x, 53, x + 1, 22, WALNUT.base).shade(x, 14, 7, 11, 0.8).rect(x - 2, 12, 7, 11, OAK.light).rect(x - 2, 12, 1, 11, OAK.rim).rect(x + 4, 13, 1, 10, OAK.dark))

const DECKS = [14, 22]

/** Two steel decks one above the other, each with its window. The counter hides the rest. */
function deckOven(s: Scene, x: number): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, 13, 30, 41, ZINC.base).rect(x, 13, 30, 1, ZINC.rim).rect(x, 13, 1, 41, ZINC.light).rect(x + 29, 14, 1, 40, ZINC.dark)
    for (const y of DECKS) pixels.rect(x + 3, y, 20, 6, STEEL.dark).rect(x + 3, y + 6, 20, 1, CHROME.rim).rect(x + 25, y + 1, 2, 2, RED.base).rect(x + 25, y + 4, 2, 1, STEEL.base)
  })
  if (s.isEmpty) return
  for (const y of DECKS) {
    s.pixels.as(Surface.Lit, (pixels) => pixels.rect(x + 4, y + 1, 18, 5, FIRE[1]).rect(x + 4, y + 1, 18, 1, FIRE[0]))
    for (let i = 4; i < 20; i += 6) s.pixels.rect(x + i, y + 3, 5, 1, CRUST.base).rect(x + i, y + 4, 5, 2, DARK_CRUST.dark)
  }
  glow(s, x + 13, 30, 34, 36, { strength: 0.8, color: [1.1, 0.72, 0.38] })
}

/* ---------- counter ---------- */

type Cake = (s: Canvas, x: number, y: number) => void

const tart: Cake = ({ pixels }, x, y) => pixels.rect(x, y - 2, 6, 2, CRUST.base).rect(x + 1, y - 3, 4, 1, STRAWBERRY.base).dot(x + 1, y - 4, STRAWBERRY.light).dot(x + 3, y - 4, STRAWBERRY.light)
const eclair: Cake = ({ pixels }, x, y) => pixels.rect(x, y - 2, 7, 2, CRUST.light).rect(x, y - 3, 7, 1, CHOCOLATE.base).dot(x + 1, y - 3, CHOCOLATE.rim)
const creamCake: Cake = ({ pixels }, x, y) => pixels.rect(x, y - 4, 6, 4, CREAM.base).rect(x, y - 4, 6, 1, CREAM.rim).rect(x, y - 2, 6, 1, STRAWBERRY.base).dot(x + 2, y - 5, RED.base)
const CAKES = [tart, eclair, creamCake, tart]

/** Cakes behind glass, lit from inside, on a wooden base. The sellers stand behind it. */
function cakeCounter(s: Scene, x: number, width: number): void {
  const { pixels } = s
  const isOn = !s.isEmpty
  const back: Color = isOn ? '#fbeccb' : '#cdbf9f'
  asFurniture(s, () => {
    pixels.shade(x + width, 33, 4, 21, 0.7)
    boards(s, x, 46, width, 11, '#b97b45', 6)
    pixels.rect(x, 45, width, 1, BRASS.rim).rect(x + 1, 55, width - 2, 2, WALNUT.deep)
  })
  pixels.as(isOn ? Surface.Lit : Surface.Furniture, () => pixels.rect(x, 32, width, 13, back))
  asFurniture(s, () => {
    for (const [row, y] of [38, 44].entries()) {
      for (let i = 3, kind = row + s.seed; i + 7 < width; i += 9, kind++) CAKES[kind % 4](s, x + i, y)
      pixels.rect(x, y, width, 1, row === 0 ? '#d9e4da' : CHROME.light)
    }
    pixels.rect(x - 1, 29, width + 2, 3, MARBLE.light).rect(x - 1, 29, width + 2, 1, MARBLE.rim).rect(x - 1, 31, width + 2, 1, MARBLE.dark)
    pixels.rect(x, 32, 1, 13, BRASS.light).rect(x + width - 1, 32, 1, 13, BRASS.base)
    for (let i = 0; i < 9; i++) pixels.rect(x + 12 - Math.floor(i / 2), 33 + i, 2, 1, '#ffffff66')
  })
  glow(s, x + width / 2, 40, width * 0.7, 22, { strength: 0.35 })
}

const till = (s: Scene, x: number): void =>
  asFurniture(s, (pixels) => pixels.rect(x, 23, 9, 6, RED.base).rect(x, 23, 9, 1, RED.rim).rect(x + 1, 21, 5, 2, IVORY.light).rect(x + 1, 25, 6, 1, IVORY.base).rect(x + 8, 24, 1, 5, RED.dark))

/** Croissants piled on a plate. */
function croissantPile(s: Scene, x: number, y: number): void {
  s.pixels.rect(x, y - 1, 13, 1, IVORY.rim)
  for (const [left, up] of [[0, 1], [4, 1], [8, 1], [2, 4], [6, 4], [4, 7]]) croissant(s, x + left, y - up + 1)
}

/** A golden pretzel hangs at the window: no word needed. */
function pretzel(s: Scene, x: number, y: number): void {
  const rows = ['..###...###..', '.#...#.#...#.', '#.....#.....#', '#....#.#....#', '#...#...#...#', '.#.#.....#.#.', '..#.......#..', '.#.#######.#.']
  s.pixels.rect(x + 6, 4, 1, y - 4, STEEL.dark)
  const isOn = s.isNight && !s.isEmpty
  s.pixels.as(isOn ? Surface.Lit : Surface.Wall, (pixels) => {
    pixels.map(x, y + 1, rows, { '#': isOn ? '#c9772a' : DARK_CRUST.dark }).map(x, y, rows, { '#': isOn ? '#ffc861' : CRUST.light })
  })
  if (isOn) glow(s, x + 6, y + 4, 26, 24, { strength: 0.5, color: [1.1, 0.7, 0.3] })
}

const WINDOW_FRAME = '#c08a4a'

/** The brick oven, the counter, then stools along the window. */
function brickOvenBakery(s: Scene): void {
  bakeryWalls(s)
  brickOven(s, 2)
  peel(s, 37)
  breadShelves(s, 43, 38, [19, 27])
  awning(s, 41, 42)
  shopWindow(s, 89, 34, { bottom: 35, halfCurtain: 0, color: WINDOW_FRAME })
  pretzel(s, 91, 11)
  globeLamp(s, 36, 5)
  globeLamp(s, 114, 5)
  asFurniture(s, (pixels) => pixels.rect(86, 38, 41, 2, OAK.base).rect(86, 38, 41, 1, OAK.rim).rect(86, 40, 41, 1, OAK.deep).rect(88, 41, 1, 13, STEEL.base).rect(124, 41, 1, 13, STEEL.dark))
  for (const x of [92, 107, 121]) stool(s, x, 55, 15, TERRACOTTA)
  cup(s, 98, 38)
  plate(s, 112, 38)
  standInFront(s)
  cakeCounter(s, 42, 40)
  till(s, 71)
  croissantPile(s, 45, 29)
}

/** A table at the window, a wall of bread to help oneself, the counter in front of the steel oven. */
function breadWallBakery(s: Scene): void {
  bakeryWalls(s)
  shopWindow(s, 6, 34, { bottom: 41, halfCurtain: 0, color: WINDOW_FRAME })
  pretzel(s, 25, 11)
  breadShelves(s, 48, 32, [15, 23, 31])
  baguettes(s, 48, 54, 14)
  baguettes(s, 66, 54, 14)
  deckOven(s, 96)
  awning(s, 84, 43)
  globeLamp(s, 14, 5)
  globeLamp(s, 64, 5)
  stool(s, 9, 55, 15, TERRACOTTA)
  stool(s, 39, 55, 15, TERRACOTTA)
  standInFront(s)
  table(s, 15, 57, 18, { height: 20, top: MARBLE, legStyle: 'central' })
  cup(s, 18, 37)
  croissant(s, 25, 38)
  cakeCounter(s, 86, 40)
  till(s, 88)
  asFurniture(s, (pixels) => pixels.rect(116, 27, 1, 2, CHROME.base).rect(112, 26, 9, 1, CHROME.rim).rect(113, 21, 7, 5, CREAM.base).rect(113, 21, 7, 1, STRAWBERRY.light).rect(113, 23, 7, 1, COGNAC.base).dot(116, 20, RED.base))
}

export const BAKERY: Designs = {
  bakery: { lampColor: [1, 0.86, 0.58], levels: 'both', plans: [brickOvenBakery, breadWallBakery] },
}
