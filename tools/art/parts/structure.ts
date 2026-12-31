import type { PlaceId } from '../../../src/data/places.ts'
import { PARTITION_PX } from '../../../src/render/atlas/parts.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { mix, seeThrough, tones, type Color } from '../colors.ts'
import { Pixels, atNight } from '../engine.ts'

export type FloorKind = 'plain' | 'hall' | 'basement'

interface Finish {
  wall: Color
  slab: Color
  slabTop: Color
  slabUnder: Color
}

/** What the tower is built with. City: pale concrete. Sea: whitewash and pine. Mountain: larch and dark stone. Desert: pale sandstone. Old town: travertine. */
const FINISHES: Record<PlaceId, { day: Finish; night: Finish }> = {
  city: {
    day: { wall: '#9c968a', slab: '#cdc7b9', slabTop: '#fbf5e4', slabUnder: '#6d675d' },
    night: { wall: '#171513', slab: '#37332f', slabTop: '#5c554c', slabUnder: '#12100f' },
  },
  sea: {
    day: { wall: '#b5ab98', slab: '#ebe4d2', slabTop: '#fffcf0', slabUnder: '#8f8570' },
    night: { wall: '#1a1714', slab: '#443f37', slabTop: '#6d6658', slabUnder: '#14110f' },
  },
  mountain: {
    day: { wall: '#8e7f6c', slab: '#a67b50', slabTop: '#d8b080', slabUnder: '#4e3522' },
    night: { wall: '#16120f', slab: '#3b2a1c', slabTop: '#614730', slabUnder: '#100b08' },
  },
  desert: {
    day: { wall: '#b39a72', slab: '#e2c794', slabTop: '#fbeac2', slabUnder: '#8c6b43' },
    night: { wall: '#1b1510', slab: '#46382a', slabTop: '#725c42', slabUnder: '#150f0a' },
  },
  // Only for shafts and stairs: its buildings have their own fronts and floors, see facades.ts and rubble.ts.
  oldTown: {
    day: { wall: '#b8a88e', slab: '#d6c4a2', slabTop: '#f3e5c8', slabUnder: '#7d6a52' },
    night: { wall: '#1b1614', slab: '#4a4038', slabTop: '#6f6152', slabUnder: '#171210' },
  },
}

/** Turned wood of the moucharabiehs, the screens that give shade in the desert. */
const LATTICE = { day: '#8a5a34', night: '#2a1a10' }

/** A wooden screen: small crosses that leave light through. The rim is one pixel wide. */
export function paintLattice(pixels: Pixels, x: number, y: number, width: number, height: number, color: Color): Pixels {
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) if ((i + j) % 4 === 0 || (i - j + 400) % 4 === 0) pixels.dot(x + i, y + j, color)
  }
  return pixels.outline(x, y, width, height, mix(color, '#000000', 0.2)).rect(x, y, width, 1, mix(color, '#ffe8c6', 0.25))
}

const HALL_SLAB = { day: { base: '#c0914a', top: '#f3d28a' }, night: { base: '#c0914a', top: '#f3d28a' } }
const FLOOR_PX = 2 * CELL_PX
const WINDOW = { top: 14, height: 26 }

export const finishOf = (place: PlaceId, isNight: boolean): Finish => FINISHES[place][isNight ? 'night' : 'day']

/** The slab under a floor, in the last six rows of a level. */
function paintSlab(pixels: Pixels, place: PlaceId, isNight: boolean, isHall: boolean): void {
  const { slab, slabTop, slabUnder } = finishOf(place, isNight)
  const thickness = LEVEL_PX - ROOM_PX
  pixels.rect(0, ROOM_PX, FLOOR_PX, thickness, slab).rect(0, ROOM_PX, FLOOR_PX, 1, slabTop).rect(0, LEVEL_PX - 1, FLOOR_PX, 1, slabUnder)
  if (place === 'mountain') for (let x = 14; x < FLOOR_PX; x += 32) pixels.rect(x, ROOM_PX + 1, 1, thickness - 2, slabUnder)
  if (!isHall) return
  const { base, top } = HALL_SLAB[isNight ? 'night' : 'day']
  pixels.rect(0, ROOM_PX, FLOOR_PX, 3, base).rect(0, ROOM_PX, FLOOR_PX, 1, top)
}

/** A bare floor, the darkest and simplest thing in the tower: a column every two cells, an opening on the city. */
export function paintFloor(place: PlaceId, kind: FloorKind, isNight: boolean): Pixels {
  const pixels = new Pixels(FLOOR_PX, LEVEL_PX)
  const { wall } = finishOf(place, isNight)
  const isSandy = place === 'desert' && !isNight
  const base = kind === 'hall' ? (isNight ? '#2b2621' : isSandy ? '#bca67c' : '#a89f8c') : kind === 'basement' ? mix(wall, isNight ? '#0a0807' : '#5e564b', 0.45) : wall
  const column = mix(base, isNight ? '#3a352f' : isSandy ? '#a5804f' : '#968d7d', 0.45)
  pixels.rect(0, 0, FLOOR_PX, ROOM_PX, base).rect(0, 0, FLOOR_PX, 9, mix(base, '#000000', 0.25)).rect(0, 0, FLOOR_PX, 3, mix(base, '#000000', 0.5))
  pixels.rect(0, 48, FLOOR_PX, 10, mix(base, isNight ? '#2a2622' : isSandy ? '#94744a' : '#8d8576', 0.5)).rect(0, 48, FLOOR_PX, 1, mix(base, '#000000', 0.4))
  if (kind === 'basement') {
    for (const y of [15, 27, 39]) pixels.rect(5, y, FLOOR_PX - 5, 1, mix(base, '#000000', 0.16))
    for (const [x, y] of [[20, 21], [44, 21], [20, 33], [44, 33]]) pixels.rect(x, y, 1, 1, mix(base, '#000000', 0.35))
    pixels.rect(0, 6, FLOOR_PX, 2, mix(base, '#000000', 0.42)).rect(0, 6, FLOOR_PX, 1, column)
  } else {
    pixels.hole(5, WINDOW.top, FLOOR_PX - 5, WINDOW.height)
    pixels.rect(5, WINDOW.top, FLOOR_PX - 5, WINDOW.height, isNight ? seeThrough('#050302', 0.58) : seeThrough('#786749', 0.3))
    if (place === 'desert') {
      const wood = LATTICE[isNight ? 'night' : 'day']
      paintLattice(pixels, 5, WINDOW.top, FLOOR_PX - 5, 8, wood)
      for (const x of [5, FLOOR_PX - 12]) paintLattice(pixels, x, WINDOW.top + 7, 12, WINDOW.height - 7, wood)
    } else pixels.rect(34, WINDOW.top, 1, WINDOW.height, mix(base, '#000000', 0.3))
  }
  pixels.rect(0, 3, 5, 45, column).rect(4, 3, 1, 45, mix(base, '#000000', 0.4))
  paintSlab(pixels, place, isNight, kind === 'hall')
  return pixels
}

const WALL_PX = 14
const FRAMES: Record<PlaceId, { day: Color; night: Color }> = {
  city: { day: '#b9b2a2', night: '#24211e' },
  sea: { day: '#e2dac6', night: '#24211e' },
  mountain: { day: '#9a6c42', night: '#38281b' },
  desert: { day: '#d8bb86', night: '#2e251b' },
  oldTown: { day: '#b9b2a2', night: '#24211e' },
}

/** Outer face on the left of a floor: a strip of glass in its frame, with the slab ending in front of it. */
export function paintWall(place: PlaceId, isBasement: boolean, isNight: boolean): Pixels {
  const pixels = new Pixels(WALL_PX, LEVEL_PX)
  const { slab, slabTop, slabUnder } = finishOf(place, isNight)
  if (isBasement) {
    const stone = place === 'desert' ? (isNight ? '#2a2119' : '#94795a') : isNight ? '#262220' : '#7d756a'
    pixels.rect(2, 0, 12, LEVEL_PX, stone).rect(2, 0, 1, LEVEL_PX, mix(stone, '#ffffff', 0.18)).rect(13, 0, 1, LEVEL_PX, mix(stone, '#000000', 0.45))
    for (let y = 5; y < LEVEL_PX; y += 12) pixels.rect(3, y, 10, 1, mix(stone, '#000000', 0.25))
    return pixels
  }
  const frame = tones(FRAMES[place][isNight ? 'night' : 'day'])
  const glass = isNight ? '#0d2a33' : place === 'sea' ? '#8fc9cf' : '#79bcd4'
  const shine = isNight ? '#1a414a' : '#d2ecf0'
  pixels.rect(2, 0, 12, ROOM_PX, frame.base).rect(2, 0, 1, ROOM_PX, isNight ? slabTop : frame.rim)
  pixels.rect(3, 4, 8, 50, glass).rect(3, 4, 2, 50, shine).rect(3, 28, 8, 1, frame.dark).rect(11, 4, 1, 50, frame.dark)
  if (place === 'sea') {
    pixels.rect(0, 40, 4, 1, frame.rim)
    for (let y = 41; y < ROOM_PX; y += 1) pixels.dot(1, y, y % 2 ? frame.light : frame.dark)
  }
  if (place === 'desert') {
    // A screen that hangs out over the street, on its corbel.
    const wood = LATTICE[isNight ? 'night' : 'day']
    pixels.rect(1, 20, 9, 26, mix(wood, '#000000', 0.35))
    paintLattice(pixels, 1, 20, 9, 26, mix(wood, isNight ? '#5a4028' : '#e0a868', 0.35))
    pixels.rect(0, 18, 11, 2, frame.rim).rect(0, 46, 11, 2, frame.light).rect(1, 48, 8, 1, frame.dark).rect(2, 49, 5, 1, frame.dark)
  }
  if (place === 'mountain') for (let y = 6; y < 54; y += 8) pixels.rect(12, y, 2, 1, frame.deep)
  pixels.rect(0, ROOM_PX, WALL_PX, 6, slab).rect(0, ROOM_PX, WALL_PX, 1, slabTop).rect(0, LEVEL_PX - 1, WALL_PX, 1, slabUnder).rect(0, ROOM_PX, 1, 6, slabTop)
  return pixels
}

const PARTITIONS: Record<PlaceId, Color> = { city: '#b9ad97', sea: '#e0d6bf', mountain: '#a47a4e', desert: '#d3b98c', oldTown: '#cdb893' }

/** The edge of the wall between two rooms, laid over the line where they meet. */
export function paintPartition(place: PlaceId, isNight: boolean): Pixels {
  const pixels = new Pixels(PARTITION_PX, ROOM_PX)
  const wall = tones(PARTITIONS[place])
  pixels.rect(0, 0, PARTITION_PX, ROOM_PX, wall.deep).rect(1, 0, 4, ROOM_PX, wall.base).rect(1, 0, 1, ROOM_PX, wall.rim).rect(4, 0, 1, ROOM_PX, wall.dark)
  pixels.rect(0, 0, PARTITION_PX, 3, wall.deep).rect(1, 48, 4, 10, wall.dark).rect(1, 48, 1, 10, wall.light)
  return isNight ? atNight(pixels, [0.4, 0.38, 0.36]) : pixels
}
