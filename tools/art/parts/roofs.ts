import type { ShaftKind } from '../../../src/data/catalog.ts'
import { SHAFTS } from '../../../src/data/catalog.ts'
import type { PlaceId } from '../../../src/data/places.ts'
import { CELL_PX, LEVEL_PX } from '../../../src/render/atlas/types.ts'
import {
  BRASS, CHROME, GREEN, GREY, IVORY, LEAF, LINEN, OAK, OCHRE, RED, STEEL, STONE, TERRACOTTA, WALNUT, YELLOW, mix, tones, type Tones,
} from '../colors.ts'
import { Pixels, Surface, random } from '../engine.ts'
import { smallRoof } from './facades.ts'
import { finishOf, paintLattice } from './structure.ts'

/* Painted in daylight; index.ts makes the night from it. What shines at night is painted with Surface.Lit, by `isNight`. */

const ROOF_PX = 20
const EAVES_PX = 12
const SNOW = tones('#eef0ea')
const SHINGLE = tones('#6d4a30')
/** Earth plaster, of the parapets and of what stands on the roofs in the desert. */
const EARTH = tones('#dcc08c')
const CEDAR = tones('#8a5a34')

const lit = (pixels: Pixels, isNight: boolean, paint: (pixels: Pixels) => void) => pixels.as(isNight ? Surface.Lit : Surface.Wall, paint)

/** One cell of roof. City: gravel and a thin rail. Sea: a white terrace. Mountain: shingles under the snow. Desert: a parapet with steps. */
export function paintRoof(place: PlaceId): Pixels {
  const roof = new Pixels(CELL_PX, ROOF_PX)
  const { slab, slabTop, slabUnder } = finishOf(place, false)
  if (place === 'mountain') {
    roof.rect(0, 6, CELL_PX, 14, SHINGLE.base)
    for (let row = 0; row < 3; row++) {
      for (let x = (row % 2) * 4; x < CELL_PX; x += 8) roof.rect(x, 8 + row * 4, 1, 4, SHINGLE.dark)
      roof.rect(0, 11 + row * 4, CELL_PX, 1, SHINGLE.dark).rect(0, 8 + row * 4, CELL_PX, 1, SHINGLE.light)
    }
    roof.rect(0, 1, CELL_PX, 7, SNOW.base).rect(0, 1, CELL_PX, 1, '#ffffff').rect(0, 7, CELL_PX, 1, '#c3d0d2')
    for (const [x, length] of [[3, 3], [11, 5], [17, 2], [25, 4]]) roof.rect(x, 8, 4, length - 1, SNOW.base).rect(x + 1, 7 + length, 2, 1, '#c3d0d2')
    return roof.rect(0, ROOF_PX - 2, CELL_PX, 2, slab).rect(0, ROOF_PX - 1, CELL_PX, 1, slabUnder)
  }
  if (place === 'desert') {
    roof.rect(0, 7, CELL_PX, 11, EARTH.base).rect(0, 7, CELL_PX, 1, EARTH.rim).rect(0, 16, CELL_PX, 1, EARTH.dark)
    for (const x of [4, 20]) {
      roof.rect(x, 4, 8, 4, EARTH.base).rect(x, 4, 8, 1, EARTH.rim).rect(x + 2, 1, 4, 4, EARTH.base).rect(x + 2, 1, 4, 1, EARTH.rim).rect(x + 7, 5, 1, 3, EARTH.dark).rect(x + 5, 2, 1, 3, EARTH.dark)
      // A small opening under each step.
      roof.rect(x + 3, 10, 2, 4, EARTH.deep)
    }
    return roof.rect(0, 17, CELL_PX, 3, slab).rect(0, 17, CELL_PX, 1, slabTop).rect(0, 19, CELL_PX, 1, slabUnder)
  }
  const wall = tones(place === 'sea' ? '#ebe4d2' : '#b9b2a2')
  roof.rect(0, 11, CELL_PX, 7, wall.base).rect(0, 11, CELL_PX, 1, wall.rim).rect(0, 12, CELL_PX, 1, slabTop).rect(0, 13, CELL_PX, 1, wall.dark)
  roof.rect(0, 17, CELL_PX, 3, slab).rect(0, 17, CELL_PX, 1, slabTop).rect(0, 19, CELL_PX, 1, slabUnder)
  const rail = place === 'sea' ? OAK : STEEL
  roof.rect(0, 2, CELL_PX, 1, rail.rim).rect(0, 6, CELL_PX, 1, rail.base)
  for (const x of [0, 16]) roof.rect(x, 2, 1, 9, rail.base)
  if (place === 'sea') for (let x = 4; x < CELL_PX; x += 8) roof.rect(x, 15, 4, 1, TERRACOTTA.light)
  return roof
}

/** The left end of a roof; its right side touches the first cell. */
export function paintRoofEnd(place: PlaceId): Pixels {
  const end = new Pixels(EAVES_PX, ROOF_PX + 8)
  const { slab, slabTop, slabUnder } = finishOf(place, false)
  if (place === 'mountain') {
    end.polygon([[1, 24], [EAVES_PX, 14], [EAVES_PX, 28], [1, 28]], SHINGLE.base).polygon([[0, 21], [EAVES_PX, 9], [EAVES_PX, 16], [0, 25]], SNOW.base).line(0, 21, EAVES_PX, 9, '#ffffff')
    for (const [x, length] of [[2, 4], [5, 2], [8, 3]]) end.rect(x, 25, 1, length, '#d8e4e6')
    return end.rect(1, 26, 11, 2, slab)
  }
  if (place === 'desert') {
    end.rect(2, 13, 10, 15, EARTH.base).rect(2, 13, 1, 15, EARTH.rim).rect(3, 9, 7, 5, EARTH.base).rect(3, 9, 7, 1, EARTH.rim).rect(5, 5, 4, 4, EARTH.base).rect(5, 5, 4, 1, EARTH.rim).rect(9, 10, 1, 4, EARTH.dark).rect(8, 6, 1, 3, EARTH.dark)
    // A beam end, as in houses of earth.
    end.rect(0, 20, 3, 2, CEDAR.base).rect(0, 20, 3, 1, CEDAR.rim)
    return end.rect(0, 25, 12, 3, slab).rect(0, 25, 12, 1, slabTop).rect(0, 27, 12, 1, slabUnder)
  }
  const wall = tones(place === 'sea' ? '#ebe4d2' : '#b9b2a2')
  end.rect(2, 17, 10, 11, wall.base).rect(2, 17, 1, 11, wall.rim).rect(1, 16, 11, 2, slabTop).rect(1, 18, 11, 1, wall.dark)
  end.rect(0, 25, 12, 3, slab).rect(0, 25, 12, 1, slabTop).rect(0, 27, 12, 1, slabUnder).rect(3, 10, 1, 7, STEEL.base).rect(3, 10, 9, 1, place === 'sea' ? OAK.rim : STEEL.rim).rect(3, 14, 9, 1, STEEL.base)
  return end
}

/* ---------- on the roof ---------- */

/** City: a cedar water tank on its legs. */
function waterTank(): Pixels {
  const p = new Pixels(42, 58)
  for (const x of [6, 18, 32]) p.rect(x, 42, 2, 16, STEEL.dark)
  p.line(7, 56, 33, 43, STEEL.base).line(33, 56, 7, 43, STEEL.base).rect(3, 41, 35, 2, STEEL.base)
  p.rect(3, 15, 35, 26, OAK.dark)
  for (let x = 3; x < 38; x += 4) p.rect(x, 15, 3, 26, x < 13 ? OAK.light : x < 27 ? OAK.base : mix(OAK.base, OAK.dark, 0.6)).rect(x, 15, 1, 26, x < 13 ? OAK.rim : OAK.dark)
  for (const y of [19, 28, 37]) p.rect(3, y, 35, 1, STEEL.base)
  return p.polygon([[0, 16], [20.5, 3], [41, 16]], WALNUT.base).polygon([[0, 16], [20.5, 3], [15, 16]], WALNUT.light).rect(20, 1, 2, 3, WALNUT.dark)
}

/** City: a radio mast with its red lamp. */
function radioMast(isNight: boolean): Pixels {
  const p = new Pixels(26, 78)
  for (let y = 6; y < 78; y++) {
    const half = 1 + Math.floor((y - 6) / 14)
    p.dot(13 - half, y, STEEL.rim).dot(13 + half, y, STEEL.base)
  }
  for (let y = 12, side = 1; y < 74; y += 8, side = -side) {
    const half = 1 + Math.floor((y - 6) / 14)
    p.line(13 - half * side, y, 13 + half * side, y + 8, STEEL.base).rect(13 - half, y, half * 2 + 1, 1, STEEL.base)
  }
  p.rect(6, 20, 6, 1, CHROME.base).rect(5, 17, 1, 7, CHROME.light).rect(15, 27, 6, 1, CHROME.base).ellipse(22, 27, 3, 4, CHROME.light).ellipse(23, 27, 2, 3, CHROME.dark)
  lit(p, isNight, () => p.rect(12, 2, 3, 4, isNight ? '#ff5a3c' : RED.base).dot(12, 2, '#ffd2b8'))
  return p
}

/** City: air handling, two fans and a duct. */
function airUnit(): Pixels {
  const p = new Pixels(46, 28)
  p.rect(0, 9, 34, 16, GREY.light).rect(0, 9, 34, 1, GREY.rim).rect(0, 9, 1, 16, GREY.rim).rect(33, 10, 1, 15, GREY.dark).rect(2, 25, 3, 3, STEEL.base).rect(29, 25, 3, 3, STEEL.base)
  for (const x of [9, 24]) p.ellipse(x, 17, 6, 6, GREY.dark).ellipse(x, 17, 5, 5, STEEL.base).line(x - 3, 14, x + 3, 20, GREY.base).line(x + 3, 14, x - 3, 20, GREY.base).rect(x - 1, 16, 2, 2, GREY.rim)
  return p.rect(34, 14, 8, 6, GREY.base).rect(38, 2, 6, 18, GREY.light).rect(38, 2, 1, 18, GREY.rim).rect(43, 3, 1, 17, GREY.dark).rect(37, 0, 8, 3, GREY.base).rect(37, 0, 8, 1, GREY.rim)
}

/** City: a lean-to greenhouse, lit in the evening. */
function skylight(isNight: boolean): Pixels {
  const p = new Pixels(46, 22)
  lit(p, isNight, () => p.polygon([[2, 21], [12, 4], [44, 4], [44, 21]], isNight ? '#f2c777' : '#a9cfd6'))
  p.line(2, 21, 12, 4, STEEL.rim).rect(12, 3, 33, 2, STEEL.base).rect(12, 3, 33, 1, STEEL.rim).rect(44, 4, 2, 18, STEEL.base).rect(0, 20, 46, 2, STEEL.base)
  for (const x of [20, 28, 36]) p.rect(x, 4, 1, 17, STEEL.base)
  return p.rect(8, 12, 37, 1, STEEL.base)
}

/** Sea: two deck chairs under a striped parasol. */
function parasol(): Pixels {
  const p = new Pixels(50, 40)
  p.rect(25, 6, 1, 32, OAK.light).rect(22, 38, 7, 2, STONE.base)
  for (let i = 0; i < 40; i++) {
    const rise = Math.round(Math.sqrt(1 - ((i - 19.5) / 20) ** 2) * 11)
    p.rect(5 + i, 15 - rise, 1, rise + 1, Math.floor(i / 5) % 2 ? IVORY.light : TERRACOTTA.light).dot(5 + i, 15 - rise, IVORY.rim)
  }
  for (const x of [1, 31]) p.line(x, 24, x + 7, 32, OAK.light, 2).rect(x + 6, 32, 11, 2, OAK.light).rect(x + 6, 31, 11, 1, IVORY.rim).rect(x + 4, 33, 1, 7, OAK.dark).rect(x + 14, 34, 1, 6, OAK.dark).line(x + 1, 23, x + 7, 30, OCHRE.light)
  return p
}

/** Sea: a mast dressed with pennants. */
function flagMast(isNight: boolean): Pixels {
  const p = new Pixels(44, 70)
  p.rect(20, 4, 2, 66, IVORY.light).rect(21, 4, 1, 66, IVORY.dark).rect(10, 26, 23, 1, OAK.light)
  const colors = [RED, OCHRE, GREEN, IVORY, TERRACOTTA]
  for (let i = 0; i < 6; i++) {
    const tone = colors[i % 5]
    p.polygon([[19 - i * 3, 8 + i * 9], [19 - i * 3, 13 + i * 9], [14 - i * 3, 10 + i * 9]], tone.base)
    p.polygon([[22 + i * 3, 8 + i * 9], [22 + i * 3, 13 + i * 9], [27 + i * 3, 10 + i * 9]], colors[(i + 2) % 5].base)
  }
  p.line(20, 5, 2, 62, LINEN.dark).line(21, 5, 41, 62, LINEN.dark)
  lit(p, isNight, () => p.rect(19, 1, 4, 4, isNight ? '#ffe3a6' : IVORY.rim))
  return p
}

/** Sea: a pergola with a climbing plant and a string of lamps. */
function pergola(isNight: boolean): Pixels {
  const p = new Pixels(54, 36)
  const next = random(8)
  for (const x of [4, 26, 48]) p.rect(x, 8, 2, 28, OAK.light).rect(x + 1, 8, 1, 28, OAK.dark)
  p.rect(0, 6, 54, 2, OAK.rim).rect(0, 8, 54, 1, OAK.dark)
  for (let x = 2; x < 54; x += 6) p.rect(x, 3, 2, 3, OAK.base)
  for (let i = 0; i < 90; i++) {
    const x = next() * 52
    p.rect(x, 1 + next() * 7 + Math.max(0, 12 - x) * next(), 2, 1, [LEAF.light, LEAF.base, LEAF.dark, '#d85a7a'][Math.floor(next() * 4)])
  }
  lit(p, isNight, () => {
    for (let i = 0; i < 7; i++) p.rect(8 + i * 6, 11 + [0, 2, 3][i % 3], 2, 2, isNight ? '#ffe3a6' : IVORY.light)
  })
  return p.rect(12, 28, 30, 2, OAK.rim).rect(14, 30, 2, 6, OAK.dark).rect(38, 30, 2, 6, OAK.dark)
}

const snowCap = (p: Pixels, x: number, y: number, width: number) => p.rect(x, y, width, 3, SNOW.base).rect(x + 1, y - 1, width - 2, 1, '#ffffff').rect(x, y + 3, width, 1, '#c3d0d2')

/** Mountain: a stone chimney under the snow. */
function chimney(): Pixels {
  const p = new Pixels(28, 46)
  const stone = tones('#8f8371')
  p.rect(4, 10, 20, 36, stone.base).rect(4, 10, 2, 36, stone.light).rect(21, 10, 3, 36, stone.dark)
  for (let y = 13, row = 0; y < 46; y += 6, row++) for (let x = row % 2 ? 4 : 9; x < 24; x += 10) p.rect(4, y, 20, 1, mix(stone.base, stone.dark, 0.6)).rect(x, y, 1, 6, mix(stone.base, stone.dark, 0.6))
  p.rect(2, 7, 24, 4, stone.light).rect(2, 10, 24, 1, stone.deep).rect(9, 2, 10, 5, stone.dark)
  return snowCap(p, 2, 4, 7).rect(19, 4, 7, 3, SNOW.base).rect(19, 7, 7, 1, '#c3d0d2')
}

/** Mountain: a weather vane, a cock on its arrow. */
function weatherVane(): Pixels {
  const p = new Pixels(32, 54)
  p.rect(15, 14, 2, 40, STEEL.base).rect(15, 14, 1, 40, STEEL.rim).rect(4, 20, 24, 1, BRASS.light).polygon([[0, 20.5], [6, 17], [6, 24]], BRASS.rim).polygon([[24, 17], [31, 16], [28, 20.5], [31, 25], [24, 24]], BRASS.base)
  p.ellipse(16, 11, 5, 4, BRASS.light).polygon([[19, 11], [27, 2], [28, 9], [22, 14]], BRASS.base).rect(10, 4, 4, 6, BRASS.light).rect(8, 6, 2, 1, YELLOW.rim).rect(10, 2, 4, 2, RED.base)
  return p.rect(12, 30, 8, 1, STEEL.base).ellipse(16, 34, 2.5, 2.5, BRASS.base)
}

/** Mountain: a dormer window in the snow. */
function dormer(isNight: boolean): Pixels {
  const p = new Pixels(44, 34)
  p.rect(7, 14, 30, 20, OAK.base).rect(7, 14, 2, 20, OAK.light).rect(35, 14, 2, 20, OAK.dark)
  for (let y = 18; y < 34; y += 4) p.rect(7, y, 30, 1, OAK.dark)
  p.rect(13, 16, 18, 15, WALNUT.dark)
  lit(p, isNight, () => p.rect(14, 17, 16, 13, isNight ? '#f4c06a' : '#9cc6cf'))
  p.rect(21, 17, 2, 13, WALNUT.base).rect(14, 23, 16, 1, WALNUT.base)
  p.polygon([[0, 16], [22, 2], [44, 16], [44, 19], [22, 6], [0, 19]], WALNUT.base).polygon([[0, 14], [22, 0], [44, 14], [44, 17], [22, 4], [0, 17]], SNOW.base)
  return p.line(0, 14, 22, 0, '#ffffff').line(3, 17, 22, 5, '#c3d0d2')
}

/** Desert: a wind tower. Its slots catch the breeze, its beams come out of the wall. */
function windTower(isNight: boolean): Pixels {
  const p = new Pixels(38, 66)
  p.rect(4, 8, 28, 58, EARTH.base).rect(4, 8, 3, 58, EARTH.rim).rect(27, 8, 5, 58, EARTH.dark)
  p.rect(2, 4, 32, 4, EARTH.light).rect(2, 4, 32, 1, EARTH.rim).rect(2, 7, 32, 1, EARTH.deep)
  for (const x of [4, 14, 24]) p.rect(x, 1, 6, 3, EARTH.light).rect(x, 1, 6, 1, EARTH.rim)
  for (const x of [9, 15, 21]) {
    p.rect(x, 13, 4, 23, EARTH.deep).rect(x + 1, 11, 2, 2, EARTH.deep)
    lit(p, isNight, () => p.rect(x + 1, 14, 2, 21, isNight ? '#e0a456' : '#5b3f28'))
  }
  for (const y of [42, 54]) {
    for (const x of [8, 16, 24]) p.rect(x, y, 2, 2, CEDAR.dark).rect(x, y + 2, 2, 1, EARTH.dark)
    for (const x of [0, 32]) p.rect(x, y, 5, 2, CEDAR.base).rect(x, y, 5, 1, CEDAR.rim)
  }
  return p
}

/** Desert: a slender mast, two rings and a lantern. */
function lanternMast(isNight: boolean): Pixels {
  const p = new Pixels(20, 72)
  p.rect(9, 18, 2, 54, CEDAR.base).rect(9, 18, 1, 54, CEDAR.rim).rect(5, 66, 10, 6, EARTH.base).rect(5, 66, 10, 1, EARTH.rim).rect(12, 67, 3, 5, EARTH.dark)
  for (const y of [30, 48]) p.rect(7, y, 6, 2, BRASS.base).rect(7, y, 6, 1, BRASS.rim)
  p.rect(9, 0, 2, 5, BRASS.light).polygon([[3, 9], [10, 3], [17, 9]], BRASS.base).rect(3, 8, 14, 1, BRASS.rim)
  lit(p, isNight, () => p.rect(5, 9, 10, 9, isNight ? '#ffd68a' : '#c9b07a'))
  for (const x of [4, 7, 12, 15]) p.rect(x, 9, 1, 9, BRASS.dark)
  return p.rect(4, 13, 12, 1, BRASS.dark).rect(3, 17, 14, 2, BRASS.base).rect(3, 17, 14, 1, BRASS.rim)
}

/** Desert: a striped cloth over cushions, with a lamp in the evening. */
function shadeCloth(isNight: boolean): Pixels {
  const p = new Pixels(56, 36)
  for (const x of [3, 51]) p.rect(x, 9, 2, 27, CEDAR.light).rect(x + 1, 9, 1, 27, CEDAR.dark)
  for (let x = 0; x < 56; x++) {
    const sag = Math.round((1 - ((x - 27.5) / 28) ** 2) * 6)
    const cloth = Math.floor(x / 7) % 2 ? IVORY : TERRACOTTA
    p.rect(x, 3 + sag, 1, 5, cloth.base).dot(x, 3 + sag, cloth.rim).dot(x, 7 + sag, cloth.dark)
    if (x % 3 === 0) p.dot(x, 8 + sag, cloth.base)
  }
  p.rect(10, 31, 36, 5, TERRACOTTA.base).rect(10, 31, 36, 1, TERRACOTTA.rim)
  for (const [x, tone] of [[11, OCHRE], [19, IVORY], [36, GREEN]] as const) p.rect(x, 25, 8, 6, tone.base).rect(x, 25, 8, 1, tone.rim).rect(x + 7, 26, 1, 5, tone.dark)
  p.rect(27, 14, 1, 4, BRASS.dark)
  lit(p, isNight, () => p.rect(25, 18, 5, 5, isNight ? '#ffdc94' : BRASS.light))
  return p
}

/** Desert: a small dome on a drum, whose screens glow in the evening. */
function dome(isNight: boolean): Pixels {
  const p = new Pixels(46, 38)
  for (let y = 0; y < 18; y++) {
    const half = Math.round(Math.sqrt(1 - ((18 - y) / 18.5) ** 2) * 19)
    p.rect(23 - half, 5 + y, half * 2, 1, IVORY.base).rect(23 - half, 5 + y, Math.max(1, half >> 1), 1, IVORY.light).rect(23 + Math.round(half * 0.55), 5 + y, Math.round(half * 0.45), 1, IVORY.dark)
  }
  p.rect(22, 0, 2, 6, BRASS.base).rect(21, 2, 4, 2, BRASS.rim)
  p.rect(2, 22, 42, 16, EARTH.base).rect(2, 22, 42, 2, EARTH.rim).rect(39, 24, 5, 14, EARTH.dark)
  for (const x of [6, 18, 30]) {
    lit(p, isNight, () => p.rect(x, 27, 10, 9, isNight ? '#f2bd68' : '#6b4a2e'))
    paintLattice(p, x, 26, 10, 10, CEDAR.base)
  }
  return p
}

export const ROOF_ORNAMENTS: Record<PlaceId, Record<string, (isNight: boolean) => Pixels>> = {
  city: { tank: waterTank, antenna: radioMast, vent: airUnit, skylight },
  sea: { tank: parasol, antenna: flagMast, vent: pergola, skylight },
  mountain: { tank: chimney, antenna: weatherVane, vent: dormer, skylight: dormer },
  desert: { tank: windTower, antenna: lanternMast, vent: shadeCloth, skylight: dome },
  // Its buildings have their own roofs: see facades.ts.
  oldTown: {},
}

/** The machinery above a shaft: a hut, its door and the wheel behind a grille. The box is one level high. */
export function paintShaftTop(kind: ShaftKind, place: PlaceId, isNight: boolean): Pixels {
  const width = SHAFTS[kind].width * CELL_PX
  const p = new Pixels(width, LEVEL_PX)
  if (kind === 'service') return paintServiceHut(p, place)
  const wall: Tones = tones({ city: '#b9b2a2', sea: '#ebe4d2', mountain: '#9a6c42', desert: '#dcc08c', oldTown: '#e4cfa4' }[place])
  const top = 24
  p.rect(1, top, width - 2, LEVEL_PX - top, wall.base).rect(1, top, 2, LEVEL_PX - top, wall.light).rect(width - 4, top, 3, LEVEL_PX - top, wall.dark)
  if (place === 'mountain') for (let y = top + 5; y < LEVEL_PX; y += 6) p.rect(1, y, width - 2, 1, wall.dark)
  p.rect(0, top - 4, width, 4, wall.light).rect(0, top - 4, width, 1, wall.rim).rect(0, top - 1, width, 1, wall.deep)
  if (place === 'mountain') snowCap(p, 0, top - 7, width)
  if (place === 'desert') for (let x = 6; x + 8 < width; x += 14) p.rect(x, top - 7, 8, 3, wall.light).rect(x, top - 7, 8, 1, wall.rim).rect(x + 2, top - 10, 4, 3, wall.light).rect(x + 2, top - 10, 4, 1, wall.rim)
  if (place === 'oldTown') smallRoof(p, 0, top - 14, width, 14, 9, 57)
  const wheels = kind === 'express' ? [width / 2 - 24, width / 2 + 24] : [width / 2 + 8]
  for (const x of wheels) {
    lit(p, isNight, () => p.rect(x - 13, 31, 26, 22, isNight ? '#b98a4c' : '#5e5950'))
    p.outline(x - 14, 30, 28, 24, STEEL.base).ellipse(x, 42, 9, 9, YELLOW.dark).ellipse(x, 42, 7.5, 7.5, isNight ? '#8a6434' : '#5e5950').line(x - 7, 42, x + 7, 42, YELLOW.base).line(x, 35, x, 49, YELLOW.base).ellipse(x, 42, 2, 2, YELLOW.rim)
    for (let i = -10; i < 13; i += 4) p.rect(x + i, 31, 1, 22, STEEL.dark)
  }
  const door = kind === 'express' ? width / 2 - 6 : 8
  p.rect(door, 34, 13, 30, wall.deep).rect(door + 1, 35, 11, 29, GREEN.base).rect(door + 1, 35, 11, 1, GREEN.rim).rect(door + 9, 48, 2, 3, BRASS.light)
  lit(p, isNight, () => p.rect(door + 4, 30, 5, 2, isNight ? '#ffe3a6' : IVORY.light))
  return p
}

/** Lower than the others: a plain steel box with air slots, and nothing that shines. */
function paintServiceHut(p: Pixels, place: PlaceId): Pixels {
  const [left, top, width] = [6, 36, p.width - 12]
  p.rect(left, top, width, LEVEL_PX - top, '#8b8a84').rect(left, top, 2, LEVEL_PX - top, '#a5a49d').rect(left + width - 3, top, 3, LEVEL_PX - top, '#65645f')
  p.rect(left - 2, top - 3, width + 4, 3, '#a5a49d').rect(left - 2, top - 3, width + 4, 1, '#c2c1b9').rect(left - 2, top - 1, width + 4, 1, '#5b564e')
  for (let y = top + 6; y < LEVEL_PX - 6; y += 4) p.rect(left + 24, y, 20, 2, '#5b5a55').rect(left + 24, y + 2, 20, 1, '#a5a49d')
  p.rect(left + 7, top + 6, 12, LEVEL_PX - top - 6, '#6f6e69').rect(left + 7, top + 6, 12, 1, '#a5a49d').rect(left + 16, top + 16, 1, 3, '#c2c1b9')
  return place === 'mountain' ? snowCap(p, left - 2, top - 6, width + 4) : p
}
