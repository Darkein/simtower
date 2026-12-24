import type { PlaceId } from '../../data/places.ts'
import type { Color } from './palette.ts'
import { Pixels } from './pixels.ts'

export type Layer = 0 | 1 | 2

export interface Scenery {
  /** Four colors from top to bottom, for each part of the day: night, dawn, day, sunset, evening. */
  skies: [Color[], Color[], Color[], Color[], Color[]]
  /** A landscape that repeats sideways, from the farthest to the nearest. `isLit` only draws the lights of the night. */
  drawLayer(layer: Layer, isLit: boolean): Pixels
  /** Sideways speed of each layer, in pixels per second. */
  drift: [number, number, number]
  /** What stands along the street besides the lamps. */
  drawTree?: () => Pixels
  /** Each one drives to the right. */
  movers: (() => Pixels)[]
  hasGulls?: boolean
  hasMist?: boolean
}

export const LAYER_WIDTH = 640
const DEPTHS: Color[] = ['far', 'mid', 'near']

/** Repeatable pseudo random numbers, for the display only. */
function sequence(seed: number): (max: number) => number {
  let value = seed
  return (max) => {
    value = (value * 1103515245 + 12345) % 2147483648
    return Math.floor((value / 2147483648) * max)
  }
}

function drawBuildings(layer: Layer, isLit: boolean): Pixels {
  const height = [210, 160, 110][layer]
  const p = new Pixels(LAYER_WIDTH, height)
  const wall: Color = DEPTHS[layer]
  const random = sequence(layer * 77 + 5)
  for (let x = 0; x < LAYER_WIDTH; ) {
    const width = Math.min(LAYER_WIDTH - x, 26 + random(34))
    const top = random(Math.floor(height * 0.6))
    if (!isLit) {
      p.rect(x, top, width, height - top, wall).rect(x, top, 1, height - top, layer === 2 ? 'windowOff' : 'near')
      if (random(3) === 0) p.rect(x + 6, Math.max(0, top - 12), 1, 12, wall)
      if (random(3) === 0) p.rect(x + 12, Math.max(0, top - 6), 10, 6, wall)
    } else {
      random(3)
      random(3)
    }
    for (let y = top + 5; y < height - 6; y += 8) {
      for (let column = x + 4; column < x + width - 4; column += 6) {
        const isOn = random(100) < 38
        if (!isLit) p.rect(column, y, 3, 4, layer === 0 ? 'mid' : 'windowOff')
        else if (isOn) p.rect(column, y, 3, 4, 'windowOn')
      }
    }
    const hasSign = random(4) === 0
    const sign = (['neonPink', 'neonCyan', 'neonViolet', 'neonYellow'] as const)[random(4)]
    if (hasSign && isLit && layer > 0) p.outline(x + width - 9, top + 12, 7, 26, sign).rect(x + width - 7, top + 16, 3, 4, sign).rect(x + width - 7, top + 24, 3, 8, sign)
    x += width
  }
  return p
}

function drawCoast(layer: Layer, isLit: boolean): Pixels {
  const p = new Pixels(LAYER_WIDTH, [130, 74, 92][layer])
  const random = sequence(layer * 31 + 7)
  if (layer === 0) {
    if (!isLit) {
      for (const [center, width, height] of [[90, 130, 44], [170, 90, 28], [440, 160, 34], [540, 70, 20]]) {
        for (let x = -width / 2; x < width / 2; x++) {
          const top = Math.round(height * (1 - (2 * x / width) ** 2)) + ((x * 7) % 5 === 0 ? 1 : 0)
          p.rect(center + x, 52 - top, 1, top, 'far').rect(center + x, 52 - Math.round(top * 0.6), 1, Math.round(top * 0.6), 'windowOff')
        }
      }
      p.rect(0, 50, LAYER_WIDTH, 80, 'mid').rect(0, 50, LAYER_WIDTH, 1, 'weather').dither(0, 51, LAYER_WIDTH, 12, 'far')
      p.rect(118, 0, 5, 21, 'white').rect(118, 5, 5, 3, 'coral').rect(118, 12, 5, 3, 'coral').rect(117, 0, 7, 1, 'slate')
    } else {
      p.rect(118, 1, 5, 3, 'lemon')
      for (let light = 0; light < 14; light++) p.rect(60 + random(90), 34 + random(14), 2, 2, 'windowOn').rect(390 + random(110), 36 + random(12), 2, 2, 'windowOn')
    }
    return p
  }
  if (layer === 1) {
    if (isLit) return p
    p.rect(0, 26, LAYER_WIDTH, 48, 'mid')
    for (let wave = 0; wave < 90; wave++) {
      const y = 27 + random(44)
      p.rect(random(LAYER_WIDTH - 16), y, 5 + random(9), 1, y < 40 ? 'far' : 'weather')
    }
    for (const [x, sail] of [[60, 'white'], [250, 'coral'], [410, 'white'], [560, 'lemon']] as const) {
      p.rect(x - 9, 25, 20, 4, 'white').rect(x - 7, 29, 16, 1, 'red').rect(x, 1, 1, 24, 'wood')
      for (let row = 0; row < 20; row++) p.rect(x + 2, 3 + row, Math.floor(row / 2.2), 1, sail).rect(x - 1 - Math.floor(row / 4), 5 + row, Math.floor(row / 4), 1, 'cream')
    }
    return p
  }
  if (!isLit) {
    const shells = sequence(77)
    p.rect(0, 74, LAYER_WIDTH, 18, 'near').rect(0, 72, LAYER_WIDTH, 3, 'weather').dither(0, 78, LAYER_WIDTH, 3, 'earthLight')
    for (let shell = 0; shell < 70; shell++) p.rect(shells(LAYER_WIDTH), 78 + shells(12), 2, 1, shell % 3 ? 'earth' : 'white')
  }
  for (let x = 10; x < LAYER_WIDTH - 50; x += 46 + random(30)) {
    const kind = random(4)
    const color = (['coral', 'amber', 'neonCyan', 'pink'] as const)[random(4)]
    if (kind === 0) {
      if (!isLit) p.draw(drawPalm(), x, 92 - 74)
    } else if (kind === 1) {
      for (let cabin = 0; cabin < 3; cabin++) {
        const left = x + cabin * 14
        const stripe = (['coral', 'sky', 'lemon'] as const)[cabin]
        if (isLit) p.rect(left + 4, 66, 4, 4, 'windowOn')
        else {
          p.rect(left, 62, 12, 20, 'white').rect(left + 2, 62, 2, 20, stripe).rect(left + 8, 62, 2, 20, stripe).rect(left + 4, 70, 4, 12, 'windowOff')
          for (let row = 0; row < 6; row++) p.rect(left + 5 - row, 56 + row, 2 + row * 2, 1, stripe)
        }
      }
    } else if (!isLit) {
      p.rect(x + 10, 60, 1, 24, 'wood')
      for (let row = 0; row < 6; row++) p.rect(x + 9 - row * 2, 56 + row, 3 + row * 4, 1, row % 2 ? 'white' : color)
      p.rect(x + 14, 82, 12, 2, color).rect(x + 25, 79, 2, 4, color)
    }
  }
  return p
}

function drawPalm(): Pixels {
  const p = new Pixels(40, 74)
  for (let y = 16; y < 74; y++) p.rect(20 - Math.round((74 - y) ** 2 / 900), y, 3, 1, y % 5 === 0 ? 'brown' : 'wood')
  for (const [rise, bend, length] of [[1, 0.075, 15], [0.45, 0.05, 18], [-0.2, 0.055, 14]]) {
    for (const direction of [-1, 1]) {
      for (let step = 0; step < length; step++) {
        const y = 14 + Math.round(step * step * bend - step * rise)
        const thickness = step > length - 4 ? 1 : 2
        p.rect(18 + direction * step, y, 1, thickness, 'leaf').rect(18 + direction * step, y + thickness, 1, step % 2 ? 3 : 1, 'green')
      }
    }
  }
  return p.rect(15, 14, 3, 3, 'brown').rect(20, 15, 2, 3, 'brown')
}

function drawFir(height: number, hasSnow: boolean): Pixels {
  const width = Math.round(height * 0.55)
  const p = new Pixels(width, height)
  const center = Math.floor(width / 2)
  p.rect(center - 1, height - 5, 3, 5, 'brown')
  const tiers = 4
  for (let y = 0; y < height - 4; y++) {
    const tierHeight = (height - 4) / tiers
    const inTier = (y % tierHeight) / tierHeight
    const half = Math.round(((Math.floor(y / tierHeight) + 0.6 + inTier) / (tiers + 0.6)) * (width / 2 - 1))
    p.rect(center - half, y, half * 2 + 1, 1, 'near').rect(center + Math.ceil(half / 3), y, Math.floor(half / 1.6), 1, 'forest')
    if (hasSnow && inTier < 0.35) p.rect(center - half, y, Math.ceil(half * 1.2), 1, 'white')
  }
  return p
}

/** Each peak is a triangle; the highest one wins at every column. */
function heightAt(x: number, peaks: readonly (readonly [number, number, number])[]): number {
  let best = 0
  for (const [center, height, slope] of peaks) {
    const distance = Math.min(Math.abs(x - center), LAYER_WIDTH - Math.abs(x - center))
    best = Math.max(best, height - distance * slope)
  }
  return Math.round(best + ((x * 13) % 7) / 3)
}

const PEAKS = [[70, 196, 1.3], [190, 244, 1.5], [270, 170, 1.1], [390, 218, 1.4], [500, 186, 1.2], [590, 150, 0.9]] as const
const HILLS = [[40, 96, 0.5], [200, 120, 0.6], [340, 84, 0.45], [470, 128, 0.7], [600, 90, 0.5]] as const

function drawMountains(layer: Layer, isLit: boolean): Pixels {
  const height = [250, 134, 96][layer]
  const p = new Pixels(LAYER_WIDTH, height)
  const random = sequence(layer * 53 + 3)
  if (layer === 0) {
    if (isLit) return p
    for (let x = 0; x < LAYER_WIDTH; x++) {
      const top = heightAt(x, PEAKS)
      const isShaded = heightAt((x + 1) % LAYER_WIDTH, PEAKS) < top || heightAt((x + 4) % LAYER_WIDTH, PEAKS) < top
      const snow = Math.max(0, Math.round((top - 105) * 0.6 + ((x * 17) % 13)))
      p.rect(x, height - top, 1, top, isShaded ? 'mid' : 'far').rect(x, height - top, 1, snow, isShaded ? 'ice' : 'white')
    }
    return p
  }
  if (layer === 1) {
    if (!isLit) {
      for (let x = 0; x < LAYER_WIDTH; x++) {
        const top = heightAt(x, HILLS)
        p.rect(x, height - top, 1, top, 'mid').rect(x, height - top, 1, 5 + ((x * 11) % 6), 'kerb')
      }
      for (let fir = 0; fir < 70; fir++) {
        const x = random(LAYER_WIDTH - 12)
        const size = 12 + random(8)
        p.draw(drawFir(size, false), x, height - Math.max(size, heightAt(x + 4, HILLS) - 8 - random(50)))
      }
      for (let mast = 0; mast < 5; mast++) p.rect(210 + mast * 52, 14 + mast * 13, 2, 34, 'slate')
      for (let x = 200; x < 470; x++) p.dot(x, 6 + Math.round((x - 200) * 0.25), 'slate')
      for (const x of [240, 300, 360, 420]) p.rect(x, 9 + Math.round((x - 200) * 0.25), 7, 5, 'red').rect(x + 1, 10 + Math.round((x - 200) * 0.25), 5, 2, 'ice')
    }
    return p
  }
  if (!isLit) {
    p.rect(0, 80, LAYER_WIDTH, 16, 'kerb').dither(0, 88, LAYER_WIDTH, 8, 'ice', 5)
    for (let fir = 0; fir < 46; fir++) {
      const size = 38 + random(38)
      p.draw(drawFir(size, true), random(LAYER_WIDTH - 40), 88 - size + random(6))
    }
  }
  for (const x of [70, 300, 505]) {
    if (isLit) {
      for (const [dx, dy] of [[8, 58], [20, 58], [32, 58], [20, 46]]) p.rect(x + dx, dy, 6, 6, 'windowOn')
      continue
    }
    p.rect(x, 54, 46, 34, 'brown').rect(x, 70, 46, 18, 'pearl')
    for (let y = 56; y < 70; y += 4) p.rect(x, y, 46, 1, 'umber')
    for (let row = 0; row < 18; row++) p.rect(x + 22 - row * 1.6 | 0, 38 + row, 3 + row * 3.2 | 0, 1, row < 4 ? 'white' : 'brown').rect(x + 20 - row * 1.6 | 0, 38 + row, 5, 1, 'white').rect(x + 24 + row * 1.6 | 0, 38 + row, 5, 1, 'white')
    for (const [dx, dy] of [[8, 58], [20, 58], [32, 58], [20, 46]]) p.rect(x + dx, dy, 6, 6, 'windowOff').rect(x + dx - 1, dy + 6, 8, 1, 'red')
    p.rect(x + 19, 74, 8, 14, 'umber').rect(x + 36, 36, 5, 10, 'steel').rect(x + 35, 35, 7, 2, 'white')
  }
  return p
}

export function drawStreet(): Pixels {
  const p = new Pixels(128, 22)
  p.rect(0, 0, 128, 4, 'kerb').rect(0, 0, 128, 1, 'pearl').rect(0, 4, 128, 18, 'asphalt').rect(0, 4, 128, 1, 'ink')
  for (let x = 0; x < 128; x += 16) p.dot(x, 2, 'steel').rect(x, 12, 8, 1, 'cream')
  return p
}

export function drawEarth(): Pixels {
  const p = new Pixels(64, 64)
  const random = sequence(9)
  p.rect(0, 0, 64, 64, 'earth')
  for (let stone = 0; stone < 34; stone++) {
    const x = random(60)
    const y = random(62)
    p.rect(x, y, 2 + random(4), 1 + random(2), stone % 2 ? 'earthDark' : 'earthLight')
  }
  return p
}

export function drawStreetLamp(isLit: boolean): Pixels {
  const p = new Pixels(18, 46)
  p.rect(3, 6, 2, 40, 'slate').rect(1, 43, 6, 3, 'slate').rect(4, 5, 10, 2, 'slate').rect(11, 7, 6, 3, isLit ? 'lemon' : 'pearl')
  return p
}

/** Drives to the right, like every vehicle. */
function drawCarOf(color: Color, load?: Color): Pixels {
  const p = new Pixels(32, 15)
  p.rect(0, 7, 32, 6, color).rect(6, 2, 18, 5, color).rect(8, 3, 7, 4, 'ice').rect(17, 3, 6, 4, 'ice')
  p.rect(30, 8, 2, 2, 'lemon').rect(0, 8, 1, 2, 'red').rect(2, 11, 28, 1, 'slate')
  if (load) p.rect(5, 0, 20, 1, load).rect(9, 1, 1, 1, 'slate').rect(20, 1, 1, 1, 'slate')
  for (const x of [4, 22]) p.rect(x, 11, 6, 4, 'ink').rect(x + 2, 12, 2, 2, 'silver')
  return p
}

function drawBus(color: Color, trim: Color): Pixels {
  const p = new Pixels(58, 20)
  p.rect(0, 0, 58, 17, color).rect(0, 0, 58, 1, trim).rect(0, 11, 58, 2, 'cream')
  for (let x = 3; x < 50; x += 9) p.rect(x, 3, 7, 6, 'ice')
  return p.rect(52, 3, 6, 9, 'ice').rect(56, 13, 2, 2, 'lemon').rect(8, 14, 7, 6, 'ink').rect(42, 14, 7, 6, 'ink').rect(10, 16, 3, 2, 'silver').rect(44, 16, 3, 2, 'silver')
}

/** The small train that carries tourists along the beach. */
function drawTouristTrain(): Pixels {
  const p = new Pixels(84, 19)
  for (const x of [0, 27]) {
    p.rect(x, 0, 25, 2, 'coral').rect(x, 2, 1, 9, 'white').rect(x + 12, 2, 1, 9, 'white').rect(x + 24, 2, 1, 9, 'white')
    p.rect(x, 9, 25, 6, 'white').rect(x, 12, 25, 2, 'coral').rect(x + 25, 13, 2, 1, 'slate')
    for (const seat of [4, 9, 16, 20]) p.rect(x + seat, 5, 3, 3, seat % 2 ? 'sand' : 'wood').rect(x + seat, 7, 3, 3, seat % 2 ? 'sky' : 'leaf')
    for (const wheel of [3, 18]) p.rect(x + wheel, 14, 4, 5, 'ink').dot(x + wheel + 1, 16, 'silver')
  }
  p.rect(55, 1, 13, 2, 'white').rect(56, 3, 10, 6, 'ice').rect(55, 8, 29, 7, 'coral').rect(76, 2, 4, 6, 'umber').rect(75, 1, 6, 2, 'amber').rect(82, 9, 2, 3, 'lemon')
  return p.rect(58, 13, 6, 6, 'ink').rect(74, 13, 6, 6, 'ink').rect(60, 15, 2, 2, 'silver').rect(76, 15, 2, 2, 'silver')
}

function drawSnowPlough(): Pixels {
  const p = new Pixels(48, 21)
  p.rect(0, 6, 26, 9, 'orange').rect(2, 3, 22, 3, 'tan').rect(26, 2, 13, 13, 'amber').rect(30, 4, 8, 5, 'ice').rect(29, 0, 4, 2, 'red').rect(0, 13, 39, 2, 'slate')
  p.rect(40, 12, 2, 4, 'slate').rect(42, 9, 3, 11, 'steel').rect(44, 9, 3, 2, 'silver').rect(43, 18, 5, 3, 'white')
  for (const x of [3, 12, 29]) p.rect(x, 14, 7, 7, 'ink').rect(x + 2, 16, 3, 3, 'silver')
  return p
}

export function drawGull(isFlapping: boolean): Pixels {
  const p = new Pixels(13, 7)
  p.rect(4, 3, 6, 2, 'white').rect(10, 3, 1, 1, 'white').dot(11, 4, 'orange').rect(2, 4, 2, 1, 'pearl')
  return isFlapping ? p.rect(5, 5, 3, 1, 'pearl').rect(4, 6, 2, 1, 'slate') : p.rect(5, 1, 3, 2, 'pearl').rect(4, 0, 2, 1, 'slate')
}

export function drawMist(): Pixels {
  const p = new Pixels(320, 48)
  const random = sequence(21)
  for (let patch = 0; patch < 16; patch++) {
    const y = 4 + random(34)
    const x = random(240)
    const width = 60 + random(80)
    p.rect(x, y, width, 4, 'weather').dither(x - 12, y, width + 24, 7, 'weather').dither(x + 10, y - 3, width - 20, 3, 'weather')
  }
  return p
}

export function drawCloud(variant: number): Pixels {
  const p = new Pixels(70, 18)
  const puffs = variant ? [[14, 11, 8], [28, 8, 9], [44, 9, 9], [57, 12, 6]] : [[12, 12, 6], [24, 9, 9], [40, 7, 8], [54, 11, 7]]
  for (const [centerX, centerY, radius] of puffs) {
    for (let y = -radius; y <= radius; y++) {
      const half = Math.round(Math.sqrt(radius * radius - y * y) * 1.25)
      if (centerY + y < 16) p.rect(centerX - half, centerY + y, half * 2, 1, 'white')
    }
  }
  return p.rect(8, 13, 54, 3, 'white').dither(8, 14, 54, 2, 'pearl')
}

export const SCENERY: Record<PlaceId, Scenery> = {
  city: {
    skies: [
      ['ink', 'night', 'night', 'navy'], ['navy', 'plum', 'violet', 'peach'], ['sky', 'sky', 'ice', 'cream'],
      ['blue', 'violet', 'coral', 'amber'], ['ink', 'night', 'navy', 'plum'],
    ],
    drawLayer: drawBuildings,
    drift: [0, 0, 0],
    movers: [
      ...(['coral', 'sky', 'amber', 'pearl', 'leaf'] as const).map((color) => () => drawCarOf(color)),
      () => drawBus('red', 'coral'),
    ],
  },
  sea: {
    skies: [
      ['ink', 'night', 'navy', 'blue'], ['blue', 'violet', 'pink', 'sand'], ['sky', 'sky', 'ice', 'white'],
      ['violet', 'coral', 'orange', 'lemon'], ['night', 'navy', 'plum', 'coral'],
    ],
    drawLayer: drawCoast,
    drift: [0, 2.5, 0],
    drawTree: drawPalm,
    movers: [drawTouristTrain, () => drawCarOf('coral', 'lemon'), () => drawCarOf('ice', 'pink'), () => drawCarOf('white', 'sky')],
    hasGulls: true,
  },
  mountain: {
    skies: [
      ['ink', 'ink', 'night', 'navy'], ['navy', 'blue', 'pink', 'peach'], ['blue', 'sky', 'ice', 'white'],
      ['navy', 'plum', 'pink', 'peach'], ['ink', 'night', 'navy', 'blue'],
    ],
    drawLayer: drawMountains,
    drift: [0, 0, 0],
    drawTree: () => drawFir(62, true),
    movers: [drawSnowPlough, () => drawCarOf('red', 'lemon'), () => drawBus('blue', 'white'), () => drawCarOf('green', 'coral')],
    hasMist: true,
  },
}
