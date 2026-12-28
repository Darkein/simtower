import {
  BRASS, COGNAC, FAIENCE, GREEN, IVORY, JADE, LINEN, OAK, OCHRE, OLIVE, PLUM, RED, STONE, TERRACOTTA, WALNUT,
} from '../../colors.ts'
import { mirrored, standInFront, type Designs } from '../design.ts'
import {
  cashDesk, clothesRail, deckChair, gardenBench, handbag, mannequin, planter, pool, sauna, saunaGlass, shelves, tree,
} from '../equipment.ts'
import { asFurniture, bookcase, painting, plant, table } from '../furniture.ts'
import { bulb, candle, domeLamp, glow, paperLantern, shine, wallLamp } from '../lamps.ts'
import type { Scene } from '../scene.ts'
import { skirting, slabFloor, tiles, woodFloor } from '../surfaces.ts'
import { curtain, greenhouse, shopWindow, spaWindow } from '../windows.ts'

function spa(s: Scene): void {
  const { pixels, width } = s
  tiles(s, 0, 2, width, 46, '#a9cfb6', { tileWidth: 8, tileHeight: 6, joint: 0.28, variety: 0.22 })
  pixels.rect(0, 0, width, 3, '#6b5a40').rect(0, 3, width, 1, '#c9b684')
  pixels.rect(0, 38, width, 8, STONE.base).rect(0, 38, width, 1, STONE.rim).rect(0, 46, width, 2, STONE.deep)
  slabFloor(s, '#d3c5a4', 22)
  spaWindow(s, 74, 104)
  // Massage room, behind wooden slats.
  pixels.rect(0, 3, 58, 45, OAK.dark)
  for (let x = 1; x < 58; x += 5) pixels.rect(x, 3, 4, 43, OAK.base).rect(x, 3, 1, 43, OAK.light)
  paperLantern(s, 28, 9)
  pixels.rect(58, 3, 3, 53, OAK.dark).rect(58, 3, 1, 53, OAK.rim)
  asFurniture(s, () => {
    pixels.shade(8, 55, 42, 1, 0.6)
    pixels.rect(9, 42, 3, 13, OAK.dark).rect(44, 42, 3, 13, OAK.dark).rect(5, 38, 46, 5, FAIENCE.light).rect(5, 38, 46, 1, FAIENCE.rim).rect(5, 42, 46, 1, FAIENCE.dark)
    pixels.rect(30, 38, 21, 8, JADE.light).rect(30, 38, 21, 1, JADE.rim).rect(7, 35, 9, 3, LINEN.light)
  })
  pool(s, 68, 57, 66)
  plant(s, 141, 54, 34, 'palm', STONE)
  wallLamp(s, 66, 16)
  wallLamp(s, 186, 16)
  deckChair(s, 158, 56)
  sauna(s, 196, 58)
  if (s.isNight) {
    for (const x of [72, 98, 128]) {
      pixels.rect(x, 40, 2, 3, IVORY.light)
      candle(s, x, 40)
    }
  }
  standInFront(s)
  saunaGlass(s, 196, 58)
}

/* ---------- shops ---------- */

function shopWalls(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#e6d6b8').rect(0, 0, width, 3, '#2a5c47').rect(0, 3, width, 1, BRASS.light)
  for (let x = 0; x < width; x += 32) pixels.rect(x, 4, 1, 40, '#cdbb98').rect(x + 1, 4, 1, 40, '#f3e7cd')
  skirting(s, '#2f6a50')
  woodFloor(s, '#c8a06a', 9)
}

function clothesShop(s: Scene): void {
  const { pixels, seed } = s
  shopWalls(s)
  if (s.isBasement) {
    pixels.rect(6, 6, 58, 40, '#2a5c47')
    shine(s, () => pixels.rect(8, 8, 54, 36, s.isEmpty ? '#8d8268' : '#f2ddb0'))
    glow(s, 35, 24, 60, 44, { strength: 0.6 })
  } else shopWindow(s, 8, 54, { halfCurtain: 0 })
  mannequin(s, 18, 53, seed % 2 ? RED : GREEN)
  mannequin(s, 52, 53, seed % 2 ? OCHRE : PLUM)
  clothesRail(s, 72, 54, 38)
  domeLamp(s, 90, 7, GREEN)
  domeLamp(s, 150, 7, GREEN)
  pixels.rect(116, 6, 22, 1, BRASS.rim)
  curtain(s, 117, 7, 20, 41, '#a8503c')
  shelves(s, 143, 34, 46, 24, (y, board) => {
    for (let i = 0; i < 4; i++) handbag(s, 145 + i * 11, y, [COGNAC, GREEN, RED, OCHRE, PLUM][(i + board * 2 + seed) % 5])
  })
  standInFront(s)
  cashDesk(s, 148, 56, 40)
}

function bookshop(s: Scene): void {
  shopWalls(s)
  bookcase(s, 5, 52, 52, 44, OAK, false)
  bookcase(s, 135, 34, 52, 26, OAK, false)
  if (s.isBasement) {
    painting(s, 72, 10, 22, 26, s.seed)
    painting(s, 100, 10, 22, 26, s.seed + 3)
    wallLamp(s, 66, 18)
    wallLamp(s, 126, 18)
  } else shopWindow(s, 66, 60, { halfCurtain: 0 })
  for (const x of [30, 96, 160]) domeLamp(s, x, 6, RED)
  standInFront(s)
  cashDesk(s, 146, 56, 40)
  table(s, 78, 57, 36, { height: 14, top: WALNUT })
  asFurniture(s, (pixels) => {
    for (let i = 0; i < 5; i++) {
      const cover = [RED, OCHRE, GREEN, IVORY, PLUM][(i + s.seed) % 5]
      const height = 2 + ((i * 2) % 3) * 2
      pixels.rect(80 + i * 7, 43 - height, 6, height, cover.base).rect(80 + i * 7, 43 - height, 6, 1, cover.rim)
    }
  })
}

/* ---------- garden ---------- */

function gardenRoom(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#d9d6c4').rect(0, 0, width, 3, '#e9e6d6')
  tiles(s, 0, 40, width, 8, '#b5674a', { tileWidth: 6, tileHeight: 3, joint: 0.5, variety: 0.35 })
  slabFloor(s, '#b9a583', 13)
  for (let x = 5; x < width; x += 19) pixels.rect(x, 53, 5, 1, '#8f9a5c')
  greenhouse(s, 4, 184)
}

/** A string of small lamps under the glass. */
function garland(s: Scene): void {
  for (let i = 0; i <= 12; i++) {
    const x = 8 + i * 15
    const y = 9 + [0, 2, 3, 2][i % 4]
    s.pixels.dot(x, y - 1, '#4a4438')
    shine(s, (pixels) => pixels.rect(x - 1, y, 2, 2, bulb(s)))
    if (i % 3 === 1) glow(s, x, y + 6, 42, 50, { strength: 0.75 })
  }
}

const pot = (s: Scene, x: number) =>
  asFurniture(s, (pixels) => pixels.rect(x, 46, 12, 7, TERRACOTTA.base).rect(x, 46, 12, 1, TERRACOTTA.rim).rect(x + 10, 47, 2, 6, TERRACOTTA.dark))

function benchUnderTheTrees(s: Scene): void {
  gardenRoom(s)
  planter(s, 2, 53, 38)
  tree(s, 26, 47, 40, 15)
  planter(s, 150, 53, 40)
  tree(s, 168, 47, 41, 16, OLIVE)
  tree(s, 98, 50, 32, 10)
  pot(s, 93)
  gardenBench(s, 50, 55, 36)
  garland(s)
  standInFront(s)
  planter(s, 104, 57, 14)
}

function fountainCourt(s: Scene): void {
  gardenRoom(s)
  planter(s, 2, 53, 26)
  tree(s, 15, 47, 41, 14, OLIVE)
  planter(s, 118, 53, 26)
  tree(s, 131, 47, 38, 14)
  plant(s, 38, 54, 30, 'palm')
  plant(s, 110, 54, 26, 'olive', STONE)
  gardenBench(s, 150, 55, 34)
  asFurniture(s, (pixels) => {
    pixels.rect(73, 30, 4, 17, STONE.base).rect(73, 30, 1, 17, STONE.rim).rect(64, 29, 22, 3, STONE.light).rect(64, 29, 22, 1, STONE.rim).rect(71, 23, 8, 2, STONE.light).rect(74, 25, 2, 4, STONE.base)
  })
  pool(s, 54, 57, 42)
  if (!s.isEmpty) asFurniture(s, (pixels) => {
    for (const x of [66, 71, 79, 84]) pixels.rect(x, 32, 1, 7, '#dff0dccc')
    pixels.rect(74, 18, 2, 5, '#eef8eacc').rect(72, 20, 1, 3, '#dff0dc99').rect(77, 20, 1, 3, '#dff0dc99')
  })
  garland(s)
}

export const LEISURE: Designs = {
  spa: { lampColor: [1, 0.86, 0.62], levels: 'both', plans: [spa, mirrored(spa)] },
  shop: { lampColor: [1, 0.9, 0.7], schemes: 2, levels: 'both', plans: [clothesShop, bookshop] },
  garden: { lampColor: [1, 0.86, 0.58], levels: 'above', plans: [benchUnderTheTrees, fountainCourt] },
}
