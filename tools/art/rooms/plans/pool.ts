import {
  BRASS, CELADON, CHROME, CORAL, FAIENCE, IVORY, JADE, LINEN, OAK, OCHRE, RED, STEEL, STONE, TERRACOTTA, YELLOW, mix, tones, type Color, type Tones,
} from '../../colors.ts'
import { Surface, type Point } from '../../engine.ts'
import { onStorey, standInFront, type Designs } from '../design.ts'
import { gardenBench } from '../equipment.ts'
import { asFurniture, plant, wineGlass } from '../furniture.ts'
import { glow, globeLamp, shine, wallLamp } from '../lamps.ts'
import type { Scene, Side } from '../scene.ts'
import { slabFloor, tiles } from '../surfaces.ts'
import { glass, letDaylightIn, reflection, tallWindow } from '../windows.ts'
import { UPPER_FLOOR_Y, glassRail, ironRail, storeyFloor } from './tall.ts'

/* A pool over two floors, 384 × 122. Nobody is painted: bathers are at spots, behind the water of the front layer. */

const WATER = tones('#4fae98')
const DEEP_WATER = '#2f8278'
const FOAM = '#eefbe0'
/** Under water, the lamps are green. */
const WATER_GLOW = [0.55, 1, 0.82] as const

interface Basin { x: number; width: number; surface: number; bottom: number }

/* ---------- basins ---------- */

/** The inside of a basin seen through its glass side: tiles, the lines of the lanes, the lamps. */
function basinInside(s: Scene, { x, width, surface, bottom }: Basin): void {
  const { pixels } = s
  const depth = bottom - surface
  pixels.rect(x - 4, surface - 4, width + 8, 4, STONE.light).rect(x - 4, surface - 4, width + 8, 1, STONE.rim).rect(x - 4, surface - 1, width + 8, 1, STONE.dark)
  tiles(s, x, surface, width, depth, '#8fd4bc', { tileWidth: 6, tileHeight: 4, joint: 0.25, variety: 0.12 })
  pixels.rect(x, surface, width, 2, DEEP_WATER)
  for (let left = x + 30; left < x + width - 20; left += 60) pixels.rect(left, surface + 6, 3, depth - 9, '#2f6f66').rect(left - 4, bottom - 4, 11, 2, '#2f6f66')
  pixels.rect(x, bottom - 3, width, 3, '#6fb8a4')
  shine(s, () => {
    for (let left = x + 14; left < x + width; left += 60) pixels.ellipse(left, surface + 14, 3, 3, s.isEmpty ? '#7fae9c' : '#f4ffe2')
  })
  for (let left = x + 14; left < x + width; left += 60) glow(s, left, surface + 14, 46, 26, { strength: 1, color: WATER_GLOW })
}

/** The water in front of the bathers, its surface, and the edge of the glass. */
function basinWater(s: Scene, { x, width, surface, bottom }: Basin): void {
  const { pixels, isEmpty } = s
  const depth = bottom - surface
  pixels.as(Surface.Furniture, () => {
    // Clearer near the surface, where people swim.
    pixels.rect(x, surface, width, 10, '#4fae9840').rect(x, surface + 10, width, depth - 10, '#46a08c88')
    for (let left = x + 6; left < x + width - 14; left += 26) pixels.line(left + 8, surface + 4, left, bottom - 4, '#d8ffea30', 2)
    pixels.rect(x - 5, surface - 4, 5, depth + 10, STONE.base).rect(x - 5, surface - 4, 1, depth + 10, STONE.rim).rect(x + width, surface - 4, 5, depth + 10, STONE.base).rect(x + width + 4, surface - 4, 1, depth + 10, STONE.dark)
    pixels.rect(x - 5, bottom, width + 10, 6, STONE.base).rect(x - 5, bottom, width + 10, 1, STONE.rim).rect(x - 5, bottom + 5, width + 10, 1, STONE.dark)
    for (let left = x + 4; left < x + width; left += 12) pixels.rect(left, bottom + 2, 8, 2, left % 24 < 12 ? CORAL.base : CELADON.base)
    for (let left = x + 64; left < x + width; left += 64) pixels.rect(left, surface, 1, depth, '#e8fff440')
  })
  pixels.as(isEmpty ? Surface.Furniture : Surface.Lit, () => {
    for (let i = 0; i < width; i++) pixels.rect(x + i, surface + (Math.floor(i / 5) % 2), 1, 1, isEmpty ? '#8fc4b2' : i % 23 < 12 ? FOAM : '#bfeed4')
  })
}

/** A basin with a mosaic rim: only its surface can be seen, from a little above. */
function mosaicBasin(s: Scene, { x, width, surface }: Basin): void {
  const { pixels } = s
  pixels.rect(x - 4, surface - 9, width + 8, 4, STONE.light).rect(x - 4, surface - 9, width + 8, 1, STONE.rim)
  pixels.rect(x, surface - 5, width, 9, WATER.base).rect(x, surface - 5, width, 1, DEEP_WATER)
  for (let i = 0; i < width - 12; i += 19) pixels.rect(x + i + 4, surface - 3 + ((i / 19) % 3) * 2, 11, 1, WATER.light)
  glow(s, x + width / 2, surface, width * 0.6, 26, { strength: 0.5, color: WATER_GLOW })
  if (!s.isEmpty) shine(s, () => {
    for (let i = 10; i < width - 8; i += 37) pixels.rect(x + i, surface - 2 + ((i / 37) % 2) * 3, 5, 1, FOAM)
  })
}

function mosaicRim(s: Scene, { x, width, surface, bottom }: Basin): void {
  const colors = [CELADON.base, OCHRE.base, CELADON.light, TERRACOTTA.base]
  asFurniture(s, (pixels) => {
    const top = surface + 2
    pixels.rect(x - 6, top, width + 12, 3, STONE.light).rect(x - 6, top, width + 12, 1, STONE.rim).rect(x - 6, top + 2, width + 12, 1, STONE.dark)
    pixels.rect(x - 4, top + 3, width + 8, bottom - top - 3, FAIENCE.base).rect(x - 4, bottom - 1, width + 8, 1, FAIENCE.dark)
    for (let row = 0, y = top + 5; y + 3 < bottom; y += 4, row++) for (let i = 0; i + 4 < width + 8; i += 5) if ((i / 5 + row) % 3 !== 1) pixels.rect(x - 3 + i, y, 4, 3, colors[(Math.floor(i / 15) + row) % 4])
  })
}

/** The rail and the rungs by which people get out. */
function ladder(s: Scene, x: number, surface: number, bottom: number): void {
  asFurniture(s, (pixels) => {
    for (const left of [x, x + 8]) pixels.rect(left, surface - 14, 1, bottom - surface + 8, CHROME.rim).rect(left + 1, surface - 13, 1, bottom - surface + 7, CHROME.dark)
    for (const left of [x - 4, x + 9]) pixels.rect(left, surface - 14, 4, 1, CHROME.rim).rect(left < x ? left : left + 3, surface - 14, 1, 10, CHROME.light)
    for (let y = surface + 4; y < bottom - 2; y += 5) pixels.rect(x, y, 9, 1, CHROME.light)
  })
}

/* ---------- around the water ---------- */

/** Doors with slats, in turn of two colours; the number of doors that fit is painted. */
function cabins(s: Scene, x: number, width: number, colors: readonly Tones[], top = 10): void {
  const { pixels } = s
  const step = 24
  for (let i = 0; i + step <= width + 2; i += step) {
    const tone = colors[(i / step) % colors.length]
    const left = x + i
    pixels.rect(left, top, step, 48 - top, IVORY.base).rect(left, top, step, 1, IVORY.rim).rect(left, top, 1, 48 - top, IVORY.dark)
    pixels.rect(left + 4, top + 4, 17, 42 - top, tone.base).rect(left + 4, top + 4, 17, 1, tone.rim).rect(left + 20, top + 4, 1, 42 - top, tone.dark)
    for (let y = top + 8; y < 42; y += 3) pixels.rect(left + 7, y, 11, 1, tone.dark)
    pixels.rect(left + 18, 28, 1, 3, BRASS.rim).ellipse(left + 12.5, top + 6, 1.5, 1.5, BRASS.light)
  }
  pixels.rect(x, top - 2, Math.floor((width + 2) / step) * step, 2, STONE.base)
}

/** Hung on pegs. */
function towels({ pixels }: Scene, x: number, y: number): void {
  for (const [i, tone] of [CORAL, IVORY, YELLOW].entries()) pixels.rect(x + i * 8, y, 6, 14, tone.base).rect(x + i * 8, y, 1, 14, tone.rim).rect(x + 5 + i * 8, y, 1, 14, tone.dark).rect(x + i * 8, y + 10, 6, 1, tone.dark).rect(x + 2 + i * 8, y - 2, 2, 2, BRASS.base)
}

function lifebuoy({ pixels }: Scene, x: number, y: number): void {
  pixels.ellipse(x + 0.5, y + 0.5, 6, 6, CORAL.base).ellipse(x + 0.5, y + 0.5, 3, 3, FAIENCE.dark)
  for (const [dx, dy] of [[-5, -1], [3, -1], [-1, -5], [-1, 3]]) pixels.rect(x + dx, y + dy, 3, 3, IVORY.light)
}

/** The high chair of the lifeguard; its seat is 13 above `y - 14`. */
function highChair(s: Scene, x: number, y: number, side: Side): void {
  asFurniture(s, (pixels) => {
    pixels.line(x - 5, y - 27, x - 9, y - 1, OAK.light, 2).line(x + 6, y - 27, x + 10, y - 1, OAK.dark, 2)
    for (const up of [6, 13, 20]) pixels.rect(x - 8 + (up >> 2), y - up, 17 - (up >> 1), 1, OAK.base)
    pixels.rect(x - 7, y - 28, 15, 3, CORAL.base).rect(x - 7, y - 28, 15, 1, CORAL.rim)
    pixels.rect(side > 0 ? x - 8 : x + 7, y - 45, 2, 18, CORAL.dark)
  })
}

/** Points along a slide that turns: down to one side, back to the other, then into the water. */
const SLIDE: readonly Point[] = [[309, 46], [292, 48], [274, 52], [262, 58], [259, 65], [266, 71], [282, 74], [297, 77], [304, 82], [301, 88], [290, 92]]

function slide(s: Scene): void {
  asFurniture(s, (pixels) => {
    for (const [x, top] of [[272, 56], [298, 80]]) pixels.rect(x, top, 2, 90 - top, STEEL.light).rect(x, top, 1, 90 - top, CHROME.base)
    const strip = (shift: number, color: Color, thickness: number) => {
      for (let i = 0; i + 1 < SLIDE.length; i++) pixels.line(SLIDE[i][0], SLIDE[i][1] + shift, SLIDE[i + 1][0], SLIDE[i + 1][1] + shift, color, thickness)
    }
    strip(0, YELLOW.dark, 8)
    strip(-1, YELLOW.base, 7)
    strip(0, mix(YELLOW.base, WATER.base, 0.55), 4)
    strip(-2, YELLOW.rim, 1)
  })
}

/* ---------- first plan ---------- */

const LAP_BASIN: Basin = { x: 90, width: 236, surface: 92, bottom: 116 }
const LEFT_GALLERY = 100
const RIGHT_GALLERY = 304

/** Great windows over a basin seen from its glass side; a slide comes down from the gallery. */
function slidePool(s: Scene): void {
  const { pixels, width, height } = s
  tiles(s, 0, 0, width, height - 10, '#e6e6d2', { tileWidth: 8, tileHeight: 6, joint: 0.2 })
  pixels.rect(0, 0, width, 4, '#c4c8b4').rect(0, 4, width, 1, '#9aa08c')
  slabFloor(s, '#cfc6ac', 24)
  tallWindow(s, 112, 180, { y: 10, height: 72, columns: 6, bars: [22, 47], frame: tones('#dfe4d2') })
  for (const x of [140, 202, 264]) globeLamp(s, x, 5)
  pixels.rect(0, 84, width, 4, CELADON.base).rect(0, 84, width, 1, CELADON.light)

  onStorey(s, 0, () => {
    pixels.rect(0, 0, LEFT_GALLERY - 18, 48, '#dcd6bc')
    cabins(s, 5, 74, [CORAL, CELADON, YELLOW])
    pixels.rect(RIGHT_GALLERY + 26, 0, 54, 48, CELADON.base)
    tiles(s, RIGHT_GALLERY + 26, 0, 54, 47, '#a9d0b6', { tileWidth: 6, tileHeight: 5, joint: 0.25 })
    towels(s, 338, 12)
    lifebuoy(s, 371, 17)
  })
  onStorey(s, 1, () => {
    for (let x = 4; x < 92; x += 22) pixels.rect(x, 10, 18, 26, x % 44 < 22 ? '#d8e2c8' : '#e9d9b0').rect(x, 10, 18, 1, FAIENCE.rim)
    pixels.rect(8, 14, 78, 1, OAK.light).rect(8, 25, 78, 1, OAK.light)
    for (let x = 12; x < 82; x += 7) pixels.rect(x, 9 + ((x * 3) % 2), 3, 5, [CORAL.base, YELLOW.base, JADE.base][x % 3]).rect(x + 1, 20, 3, 5, [IVORY.light, JADE.light, CORAL.light][x % 3])
    lifebuoy(s, 350, 22)
    for (const x of [24, 78, 330, 366]) globeLamp(s, x, 5)
  })
  storeyFloor(s, 0, LEFT_GALLERY, UPPER_FLOOR_Y, { floor: '#d6cba8', edge: FAIENCE })
  storeyFloor(s, RIGHT_GALLERY, width, UPPER_FLOOR_Y, { floor: '#d6cba8', edge: FAIENCE })
  onStorey(s, 1, () => {
    gardenBench(s, 38, 54, 44)
    plant(s, 92, 54, 32, 'palm', FAIENCE)
    for (const x of [5, 10]) wineGlass(s, x, 30)
    plant(s, 378, 54, 30, 'palm', FAIENCE)
  })
  slide(s)
  basinInside(s, LAP_BASIN)
  highChair(s, 206, 89, -1)
  plant(s, 336, 118, 34, 'palm', TERRACOTTA)

  standInFront(s)
  basinWater(s, LAP_BASIN)
  ladder(s, 98, LAP_BASIN.surface, LAP_BASIN.bottom)
  ironRail(s, 0, LEFT_GALLERY, UPPER_FLOOR_Y, '#5f8a74', CHROME)
  ironRail(s, RIGHT_GALLERY + 10, width, UPPER_FLOOR_Y, '#5f8a74', CHROME)
  onStorey(s, 1, () => {
    asFurniture(s, () => s.pixels.rect(2, 33, 30, 23, CORAL.base).rect(2, 33, 30, 1, CORAL.dark).rect(0, 30, 34, 3, FAIENCE.light).rect(0, 30, 34, 1, FAIENCE.rim))
  })
  onStorey(s, 0, () => asFurniture(s, () => {
    s.pixels.rect(352, 34, 32, 23, CELADON.dark).rect(354, 37, 13, 17, CELADON.base).rect(369, 37, 13, 17, CELADON.base).rect(350, 31, 34, 3, FAIENCE.light).rect(350, 31, 34, 1, FAIENCE.rim)
    for (const [i, tone] of [IVORY, YELLOW, CORAL].entries()) s.pixels.rect(353, 28 - i * 3, 10, 3, tone.base).rect(353, 28 - i * 3, 10, 1, tone.rim)
  }))
}

/* ---------- second plan ---------- */

const BATH: Basin = { x: 32, width: 222, surface: 104, bottom: 122 }
const PADDLING: Basin = { x: 288, width: 86, surface: 108, bottom: 122 }
const ARCHES = [26, 98, 170]

/** Bathing as a century ago: cabins all along a gallery, arches, a mosaic, and a small pool for the children. */
function oldBaths(s: Scene): void {
  const { pixels, width, height } = s
  pixels.rect(0, 0, width, height, '#efe0b8')
  // A glass roof over the gallery.
  pixels.rect(0, 0, width, 11, CELADON.dark)
  glass(s, 6, 2, width - 12, 7)
  for (let x = 6; x <= width - 6; x += 12) pixels.rect(x, 2, 1, 7, CELADON.base)
  if (!s.isNight) s.lamps.push({ kind: 'window', x: 6, y: 2, width: width - 12, height: 7, radiusX: 40, radiusY: 70, color: [1, 0.98, 0.93], strength: 0.2 })
  onStorey(s, 1, () => {
    pixels.rect(0, 11, width, 37, '#e2c98e')
    cabins(s, 12, 360, [CELADON, OCHRE, CELADON, CORAL], 14)
    for (let x = 34; x < width - 24; x += 48) {
      wallLamp(s, x, 20)
      glow(s, x, 26, 40, 40, { strength: 0.35 })
    }
  })
  storeyFloor(s, 0, width, UPPER_FLOOR_Y, { floor: '#c98a5a', edge: CELADON })

  onStorey(s, 0, () => {
    pixels.rect(0, 6, width, 40, '#e9cf97')
    for (const x of ARCHES) {
      pixels.rect(x - 4, 8, 64, 34, IVORY.base).rect(x - 4, 8, 64, 1, IVORY.rim)
      glass(s, x, 11, 56, 26)
      reflection(s, x, 11, 28, 26)
      reflection(s, x + 28, 11, 28, 26)
      for (let i = 0; i < 56; i++) pixels.rect(x + i, 11, 1, Math.round(((i / 55 - 0.5) * 2) ** 2 * 9), IVORY.base)
      for (const bar of [14, 28, 42]) pixels.rect(x + bar, 11, 1, 26, CELADON.base)
      pixels.rect(x, 24, 56, 1, CELADON.base)
      letDaylightIn(s, x, 11, 56, 26, 4, 2)
    }
    slabFloor(s, '#d8b98a', 22)
    lifebuoy(s, 270, 18)
    towels(s, 292, 14)
    towels(s, 352, 14)
  })
  for (const x of [12, 84, 156, 228, 282, 380]) {
    pixels.rect(x - 2, 64, 5, 50, CELADON.base).rect(x - 2, 64, 1, 50, CELADON.rim).rect(x + 2, 64, 1, 50, CELADON.dark).rect(x - 4, 64, 9, 3, BRASS.light).rect(x - 4, 110, 9, 4, CELADON.dark)
  }
  for (const [i, tone] of [CELADON, IVORY, OCHRE].entries()) pixels.rect(353, 27 - i * 3, 9, 3, tone.base).rect(353, 27 - i * 3, 9, 1, tone.rim)
  mosaicBasin(s, BATH)
  mosaicBasin(s, PADDLING)
  mushroom(s, 331, PADDLING.surface)
  plant(s, 271, 118, 40, 'palm', TERRACOTTA)

  standInFront(s)
  mosaicRim(s, BATH)
  mosaicRim(s, PADDLING)
  ladder(s, 236, BATH.surface, BATH.surface + 4)
  glassRail(s, 0, width, UPPER_FLOOR_Y, BRASS)
  onStorey(s, 1, () => asFurniture(s, () => {
    s.pixels.rect(352, 33, 30, 23, OAK.base).rect(352, 33, 30, 1, OAK.dark).rect(350, 30, 34, 3, LINEN.light).rect(350, 30, 34, 1, LINEN.rim)
  }))
}

/** Water falls all around its cap. */
function mushroom(s: Scene, x: number, surface: number): void {
  const { pixels } = s
  asFurniture(s, () => {
    pixels.rect(x - 2, surface - 22, 5, 22, IVORY.base).rect(x - 2, surface - 22, 1, 22, IVORY.rim).rect(x + 2, surface - 22, 1, 22, IVORY.dark)
    pixels.ellipse(x + 0.5, surface - 23, 15, 7, RED.base).ellipse(x - 3, surface - 26, 7, 2.5, RED.light)
    for (const [dx, dy] of [[-9, -24], [-1, -27], [7, -25], [3, -22]]) pixels.rect(x + dx, surface + dy, 3, 2, IVORY.light)
  })
  if (s.isEmpty) return
  pixels.as(Surface.Lit, () => {
    for (let i = -14; i <= 14; i += 2) pixels.rect(x + i, surface - 20 + (Math.abs(i) % 4), 1, 19, i % 4 ? '#e6fbe490' : '#bfeed490')
  })
}

export const POOL: Designs = {
  pool: { lampColor: [1, 0.95, 0.8], levels: 'above', plans: [slidePool, oldBaths] },
}
