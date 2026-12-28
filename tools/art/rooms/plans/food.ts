import {
  BRASS, COGNAC, COPPER, GREEN, GREY, IVORY, MARBLE, RED, STEEL, VELVET, WALNUT, ZINC, tones,
} from '../../colors.ts'
import { Surface } from '../../engine.ts'
import { mirrored, standInFront, type Designs } from '../design.ts'
import { grandPiano } from '../equipment.ts'
import {
  armchair, asFurniture, barShelves, bottles, chair, coffeeMachine, cup, plate, rug, sofa, stool, table, wallBench, wineGlass, zincCounter,
} from '../furniture.ts'
import { bulb, candle, domeLamp, floorLamp, globeLamp, glow, shine, spotLamp } from '../lamps.ts'
import { neonSign } from '../neon.ts'
import type { Canvas, Scene } from '../scene.ts'
import { brassLine, checkerFloor, tiles } from '../surfaces.ts'
import { panorama, shopWindow } from '../windows.ts'

/** Bottle green above glazed tiles, on a checkered floor. */
function bistroWalls(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#2a5c47').rect(0, 0, width, 3, '#1b3d30')
  tiles(s, 0, 28, width, 18, '#2f7257', { tileWidth: 5, tileHeight: 4, joint: 0.5, variety: 0.35 })
  brassLine(s, 27)
  pixels.rect(0, 26, width, 1, '#183629').rect(0, 46, width, 2, '#15291f')
  checkerFloor(s, '#d8cdb0', '#4a3a32', 12)
}

/** A cake under its glass, on the counter. */
const cake = ({ pixels }: Canvas, x: number) => pixels.rect(x, 26, 7, 3, IVORY.light).rect(x + 1, 24, 5, 2, COGNAC.light)

const drink = (s: Scene, x: number, y: number) => (s.isNight ? wineGlass(s, x, y) : cup(s, x, y))

function counterOnTheLeft(s: Scene): void {
  bistroWalls(s)
  barShelves(s, 4, 38, 10)
  shopWindow(s, 60, 62)
  for (const x of [12, 24, 36]) spotLamp(s, x, 6)
  spotLamp(s, 78, 4)
  spotLamp(s, 107, 4)
  if (!s.isBasement) neonSign(s, 'CAFÉ', 74, 7, '#ff4a2e')
  chair(s, 64, 55, 1, WALNUT, RED)
  chair(s, 90, 55, -1, WALNUT, RED)
  chair(s, 119, 55, -1, WALNUT, RED)
  standInFront(s)
  zincCounter(s, 3, 40)
  coffeeMachine(s, 5, 29)
  cake(s, 24)
  stool(s, 51, 57, 17, COPPER)
  table(s, 69, 57, 16, { top: MARBLE, legStyle: 'central' })
  drink(s, 74, 38)
  candle(s, 79, 38)
  table(s, 100, 57, 13, { top: MARBLE, legStyle: 'central' })
  cup(s, 103, 38)
  candle(s, 108, 38)
}

function counterOnTheRight(s: Scene): void {
  bistroWalls(s)
  shopWindow(s, 7, 58)
  barShelves(s, 86, 38, 10)
  for (const x of [92, 104, 116]) spotLamp(s, x, 6)
  spotLamp(s, 20, 4)
  spotLamp(s, 52, 4)
  if (!s.isBasement) neonSign(s, 'CAFÉ', 19, 7, '#ff4a2e')
  chair(s, 10, 55, 1, WALNUT, RED)
  chair(s, 38, 55, -1, WALNUT, RED)
  chair(s, 66, 55, -1, WALNUT, RED)
  standInFront(s)
  zincCounter(s, 85, 40)
  coffeeMachine(s, 110, 29)
  cake(s, 92)
  stool(s, 77, 57, 17, COPPER)
  table(s, 16, 57, 16, { top: MARBLE, legStyle: 'central' })
  drink(s, 21, 38)
  candle(s, 27, 38)
  table(s, 46, 57, 13, { top: MARBLE, legStyle: 'central' })
  cup(s, 50, 38)
}

/* ---------- restaurant ---------- */

const KITCHEN_WIDTH = 60

/** White tiles, a copper hood and hanging pans, starting at `x`. */
function openKitchenBack(s: Scene, x: number): void {
  const { pixels } = s
  tiles(s, x, 3, KITCHEN_WIDTH, 45, '#e6dfcc', { tileWidth: 6, tileHeight: 4, joint: 0.25, variety: 0.12 })
  pixels.rect(x, 48, KITCHEN_WIDTH, 10, GREY.base)
  pixels.polygon([[x + 14, 3], [x + 42, 3], [x + 48, 14], [x + 8, 14]], COPPER.base).rect(x + 8, 13, 40, 2, COPPER.rim).rect(x + 16, 3, 3, 10, COPPER.light)
  shine(s, () => pixels.rect(x + 12, 15, 32, 1, bulb(s)))
  glow(s, x + 28, 16, 44, 40, { radiusUp: 8, color: [1, 0.92, 0.76] })
  for (let i = 0; i < 5; i++) pixels.rect(x + 12 + i * 7, 18, 1, 3, STEEL.dark).rect(x + 10 + i * 7, 21, 5, 3, i % 2 ? COPPER.base : STEEL.base)
}

function openKitchenFront(s: Scene, x: number): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x + 1, 33, 58, 24, ZINC.base).rect(x, 31, KITCHEN_WIDTH, 2, ZINC.rim).rect(x, 33, KITCHEN_WIDTH, 1, ZINC.deep)
    for (let i = 16; i < 58; i += 15) pixels.rect(x + i, 36, 1, 19, ZINC.dark)
    pixels.rect(x + 31, 27, 8, 4, COPPER.base).rect(x + 31, 27, 8, 1, COPPER.rim).rect(x + 5, 29, 9, 2, IVORY.light)
  })
}

const post = ({ pixels }: Canvas, x: number) => pixels.rect(x, 3, 3, 53, WALNUT.base).rect(x, 3, 1, 53, WALNUT.rim).rect(x + 2, 3, 1, 53, WALNUT.deep)

function wineWall(s: Scene, x: number, width = 48): void {
  const { pixels, random } = s
  const caps = ['#8a2836', '#3f7040', '#a65c30']
  pixels.rect(x, 4, width, 42, WALNUT.dark).outline(x, 4, width, 42, BRASS.base)
  for (let row = 0; row < 5; row++) {
    for (let i = 2; i + 3 < width; i += 3) {
      if (random() < 0.88) pixels.rect(x + i, 9 + row * 8, 2, 2, caps[Math.floor(random() * 3)]).dot(x + i, 9 + row * 8, BRASS.rim)
    }
    pixels.rect(x + 1, 12 + row * 8, width - 2, 1, WALNUT.light)
  }
  glow(s, x + width / 2, 14, 34, 34, { strength: 0.6 })
}

function laidTable(s: Scene, x: number): void {
  table(s, x - 8, 57, 17, { legStyle: 'cloth' })
  plate(s, x - 7, 38)
  wineGlass(s, x + 5, 38)
  candle(s, x + 1, 38)
}

/** Benches, laid tables and the city behind, between a kitchen and a wine wall. */
function restaurantRoom(s: Scene, { kitchenX, postX, windowX, wineX, tables }: { kitchenX: number; postX: number; windowX: number; wineX: number; tables: readonly number[] }): void {
  bistroWalls(s)
  openKitchenBack(s, kitchenX)
  post(s, postX)
  shopWindow(s, windowX, 122, { bottom: 28, halfCurtain: 0 })
  for (const x of [30, 61, 92]) s.pixels.rect(windowX + x, 5, 2, 23, RED.base)
  wineWall(s, wineX)
  wallBench(s, windowX - 8, 134)
  tables.forEach((x) => {
    domeLamp(s, x, 8, COPPER)
    chair(s, x - 14, 55, 1, WALNUT, RED)
    chair(s, x + 15, 55, -1, WALNUT, RED)
  })
  standInFront(s)
  openKitchenFront(s, kitchenX)
  for (const x of tables) laidTable(s, x)
}

function kitchenOnTheLeft(s: Scene): void {
  restaurantRoom(s, { kitchenX: 0, postX: 60, windowX: 74, wineX: 204, tables: [86, 129, 172, 231] })
}

function kitchenOnTheRight(s: Scene): void {
  restaurantRoom(s, { kitchenX: 196, postX: 193, windowX: 64, wineX: 4, tables: [25, 74, 117, 160] })
}

/* ---------- sky bar ---------- */

function skyBar(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#2b2320').rect(0, 0, width, 4, '#1b1512').rect(0, 4, width, 1, BRASS.base).rect(0, 46, width, 2, BRASS.dark)
  checkerFloor(s, '#3f2f2b', '#54403a', 16)
  panorama(s, 0, width)
  for (const x of [22, 46, 70, 94]) spotLamp(s, x, 7)
  pixels.rect(14, 14, 88, 1, BRASS.rim).rect(14, 15, 1, 6, BRASS.base).rect(101, 15, 1, 6, BRASS.base).rect(14, 21, 88, 1, BRASS.light)
  pixels.as(s.isEmpty ? Surface.Wall : Surface.Lit, () => bottles(s, 17, 21, 82))
  for (const x of [152, 202, 252]) globeLamp(s, x, 6)
  rug(s, 134, 122, tones('#7c3a34'))
  sofa(s, 140, 55, 46, VELVET)
  armchair(s, 206, 56, -1, GREEN)
  armchair(s, 232, 56, 1, GREEN)
  grandPiano(s, 270, 56)
  floorLamp(s, 262, 54)
  standInFront(s)
  zincCounter(s, 10, 98, '#24503f')
  for (const x of [32, 62, 92]) stool(s, x, 57, 17, BRASS)
  table(s, 158, 58, 16, { height: 8, top: MARBLE, legs: BRASS })
  wineGlass(s, 166, 50)
  table(s, 214, 57, 11, { height: 11, top: MARBLE, legs: BRASS, legStyle: 'central' })
  candle(s, 219, 46)
}

const COPPER_LIGHT = [1, 0.78, 0.48] as const

export const FOOD: Designs = {
  cafe: { lampColor: COPPER_LIGHT, levels: 'both', plans: [counterOnTheLeft, counterOnTheRight] },
  restaurant: { lampColor: COPPER_LIGHT, levels: 'both', plans: [kitchenOnTheLeft, kitchenOnTheRight] },
  skyBar: { lampColor: [1, 0.74, 0.46], levels: 'above', plans: [skyBar, mirrored(skyBar)] },
}
