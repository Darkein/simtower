import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { neonWidth } from './neon.ts'
import { paintHeavens } from './sky.ts'
import { beam, bus, halos, sedan, van, wagon } from './street.ts'

type Next = () => number

/* ------------------------------ Peaks ------------------------------ */

interface Peak {
  x: number
  height: number
  /** Pixels sideways for one pixel down, on each side. */
  left: number
  right: number
}

const PEAKS_WIDTH = 1640
const PEAKS: Peak[] = [
  { x: 210, height: 372, left: 0.86, right: 1.02 }, { x: 830, height: 402, left: 0.92, right: 0.8 }, { x: 1300, height: 350, left: 1.0, right: 0.95 },
  { x: 480, height: 312, left: 0.8, right: 0.9 }, { x: 1070, height: 290, left: 0.76, right: 0.84 }, { x: 1560, height: 300, left: 0.9, right: 0.8 },
  { x: 20, height: 268, left: 0.9, right: 0.8 }, { x: 660, height: 236, left: 0.9, right: 0.9 }, { x: 1440, height: 224, left: 0.8, right: 0.9 },
]

/** One peak: the ridge falls towards us in zigzag and parts the sunny side from the shade; rock shows through on the steep parts. */
function peak(p: InkPixels, { x, height, left, right }: Peak, seed: number): void {
  const next = random(seed)
  const base = p.height
  const top = base - height
  let ridge = x
  let drift = 0
  let [edgeLeft, edgeRight] = [x, x]
  let [steepLeft, steepRight] = [1, 1]
  const ridgeAt: number[] = []
  const outline: [left: number, right: number][] = []
  for (let y = top; y < base; y++) {
    const down = y - top
    if (down % 9 === 0) drift = (next() - 0.42) * 1.9
    ridge += drift
    if (next() < 0.07) steepLeft = 0.35 + next() * 1.35
    if (next() < 0.07) steepRight = 0.35 + next() * 1.35
    edgeLeft -= left * steepLeft * (0.5 + next())
    edgeRight += right * steepRight * (0.5 + next())
    outline.push([edgeLeft, edgeRight])
    ridge = Math.max(edgeLeft + 1, Math.min(edgeRight - 1, ridge))
    ridgeAt.push(ridge)
    const isLow = down > height * 0.62
    p.rect(edgeLeft, y, ridge - edgeLeft, 1, isLow ? 'peakSnowLow' : 'peakSnow').rect(ridge, y, edgeRight - ridge, 1, isLow ? 'peakShadeLow' : 'peakShade')
  }
  const inside = (px: number, py: number) => {
    const down = Math.floor(py - top)
    return down > 0 && down < outline.length && px > outline[down][0] && px < outline[down][1]
  }
  const gully = (startX: number, startY: number, length: number, slope: number, ink: string, thickness: number) => {
    let px = startX
    for (let step = 0; step < length; step++) {
      px += slope * (0.4 + next() * 1.2)
      const wide = Math.max(1, thickness * Math.sin(((step + 1) / (length + 1)) * Math.PI))
      if (inside(px, startY + step) && inside(px + wide, startY + step)) p.rect(px, startY + step, wide, 1, ink)
    }
  }
  /* Spurs: shade on the sunny side, sun on the shaded side. */
  for (let spur = 0; spur < height / 17; spur++) {
    const down = 16 + next() * (height - 60)
    const start = ridgeAt[Math.floor(down)]
    const length = 26 + next() * 70
    if (next() < 0.56) gully(start - next() * down * left * 0.75, top + down, length, -left * 0.62, down > height * 0.62 ? 'peakShadeLow' : 'peakShade', 5 + down * 0.035)
    else gully(start + next() * down * right * 0.7, top + down, length, right * 0.62, down > height * 0.62 ? 'peakSnowLow' : 'peakSnow', 4 + down * 0.03)
  }
  for (let rock = 0; rock < height / 3.2; rock++) {
    const down = 10 + next() ** 0.7 * (height - 20)
    const isSunny = next() < 0.5
    const start = ridgeAt[Math.floor(down)]
    const px = isSunny ? start - next() * down * left * 0.85 : start + next() * down * right * 0.85
    gully(px, top + down, 5 + next() * 20, (isSunny ? -left : right) * 0.7, isSunny ? 'peakRock' : 'peakRockShade', 2 + down * 0.012)
  }
}

function range(picture: NewPicture): InkPixels {
  const p = picture(PEAKS_WIDTH, 410)
  const wide = picture(PEAKS_WIDTH * 3, 410)
  for (const [index, shape] of PEAKS.toReversed().entries()) for (const turn of [0, 1, 2]) peak(wide, { ...shape, x: shape.x + turn * PEAKS_WIDTH }, 100 + index)
  return p.stamp(wide, -PEAKS_WIDTH, 0)
}

/* ------------------------------ Forests ------------------------------ */

/** A small fir of the distance: two tones and a cap of snow. */
function farFir(p: InkPixels, x: number, foot: number, height: number, ink: string, snow: string): void {
  for (let row = 0; row < height; row++) {
    const half = Math.round((row / height) * height * 0.24 + (row % 4 === 3 ? 1 : 0))
    p.rect(x - half, foot - height + row, half + 1, 1, row % 4 === 0 && row > 2 ? `${ink}Light` : ink).rect(x + 1, foot - height + row, half, 1, `${ink}Dark`)
  }
  p.rect(x, foot - height - 1, 1, 3, snow)
}

const wave = (x: number, width: number, parts: readonly (readonly [turns: number, size: number, shift: number])[]) =>
  parts.reduce((sum, [turns, size, shift]) => sum + Math.sin((x / width) * Math.PI * 2 * turns + shift) * size, 0)

function ridge(picture: NewPicture): InkPixels {
  const [width, height] = [1500, 236]
  const p = picture(width, height)
  const next = random(61)
  const crest = (x: number) => 128 + wave(x, width, [[2, 44, 0.6], [5, 16, 1.9], [11, 6, 0.3]])
  for (let x = 0; x < width; x++) {
    const up = Math.round(crest(x))
    for (let y = height - up; y < height; y++) {
      const slope = x - (y - height + up) * 0.7
      p.rect(x, y, 1, 1, crest(slope + 7) < crest(slope) ? 'ridgeSnowShade' : 'ridgeSnow')
    }
  }
  for (let row = 0; row < 13; row++) {
    for (let x = 3; x < width - 3; x += 4 + next() * 5) {
      const up = crest(x) - 6 - row * 11 + next() * 8
      const clearing = wave(x + row * 26, width, [[7, 1, 0], [13, 0.8, 1]])
      if (up > 4 && clearing < 0.75) farFir(p, Math.round(x), Math.round(height - up + 10), 12 + Math.round(next() * 9), 'ridgeForest', 'ridgeSnow')
    }
  }
  return p
}

function chaletFar(p: InkPixels, x: number, foot: number, width: number, next: Next): void {
  const height = Math.round(width * 0.62)
  p.rect(x, foot - height, width, height, 'valeWood').rect(x + width * 0.7, foot - height, width * 0.3, height, 'valeWoodDark').rect(x, foot - 5, width, 5, 'valeWoodDark')
  p.polygon([[x - 4, foot - height + 2], [x + width / 2, foot - height - width * 0.36], [x + width + 4, foot - height + 2]], 'valeSnowShade')
  p.polygon([[x - 4, foot - height], [x + width / 2, foot - height - width * 0.4], [x + width / 2, foot - height - width * 0.28], [x + 3, foot - height + 1]], 'valeSnow')
  for (let window = x + 3; window < x + width - 4; window += 7) {
    for (const up of [height - 5, height - 13]) if (up > 6) p.rect(window, foot - up, 3, 4, ['valeLitEarly', 'valeLitMiddle', 'valeLitMiddle', 'valeLitOwl', 'valeWoodDark'][Math.floor(next() * 5)])
  }
}

/** The valley: snow fields, a village around its church, firs. */
function vale(picture: NewPicture): Pictures {
  const [width, height] = [1700, 150]
  const p = picture(width, height)
  const next = random(83)
  const field = (x: number) => 72 + wave(x, width, [[2, 14, 2.4], [5, 7, 0.4], [9, 3, 1.1]])
  for (let x = 0; x < width; x++) {
    const up = Math.round(field(x))
    p.rect(x, height - up, 1, up, 'valeSnow')
    const shade = 10 + wave(x, width, [[4, 12, 0], [9, 7, 2]])
    if (shade > 6) p.rect(x, height - up + 16, 1, shade, 'valeSnowShade')
    p.rect(x, height - 20 - wave(x, width, [[6, 7, 1]]), 1, 40, 'valeSnowShade')
  }
  for (let x = 4; x < width - 4; x += 5 + next() * 9) {
    const density = wave(x, width, [[3, 1, 0.8], [7, 0.7, 2.2]])
    if (density > 0.1) farFir(p, Math.round(x), Math.round(height - field(x) + 12 + next() * 34), 24 + Math.round(next() * 20), 'valeForest', 'valeSnow')
  }
  const lights = picture(width, height)
  for (const [center, count] of [[330, 9], [930, 6], [1420, 8]]) {
    const houses = Array.from({ length: count }, (_, index) => ({ x: center - count * 15 + index * 31 + next() * 10, foot: height - field(center) + 26 + next() * 32 })).sort((a, b) => a.foot - b.foot)
    for (const house of houses) {
      const size = 20 + Math.round(next() * 10)
      chaletFar(p, Math.round(house.x), Math.round(house.foot), size, next)
      lights.rect(house.x - 2, house.foot, size + 5, 2, 'valeGlow')
    }
  }
  const church = { x: 352, foot: Math.round(height - field(352) + 18) }
  p.rect(church.x, church.foot - 34, 11, 36, 'valeSnowShade').rect(church.x, church.foot - 34, 7, 36, 'valeSnow').polygon([[church.x - 2, church.foot - 33], [church.x + 5, church.foot - 58], [church.x + 13, church.foot - 33]], 'valeWoodDark').rect(church.x + 3, church.foot - 28, 3, 5, 'valeLitMiddle')
  return { vale: p, valeLights: lights }
}

/** Snow, needles and shade of a fir of the foreground, tier after tier. */
function fir(picture: NewPicture, height: number, seed: number): InkPixels {
  const width = Math.round(height * 0.56)
  const p = picture(width, height)
  const next = random(seed)
  const center = Math.floor(width / 2)
  p.rect(center - 3, height - 12, 6, 12, 'trunk').rect(center + 1, height - 12, 2, 12, 'trunkDark')
  const tiers = Math.round(height / 17)
  for (let tier = 0; tier < tiers; tier++) {
    const top = 5 + (tier / tiers) * (height - 26)
    const tierHeight = ((height - 26) / tiers) * 1.75
    const reach = 5 + ((tier + 1) / tiers) * (width / 2 - 6)
    for (let row = 0; row < tierHeight; row++) {
      const share = row / tierHeight
      const jag = (row % 3) * 1.3 + next() * 2
      const half = Math.max(1, reach * share ** 0.85 - jag * share)
      const y = top + row
      p.rect(center - half, y, half, 1, share > 0.82 ? 'firDark' : 'fir').rect(center, y, half * 0.95, 1, 'firDark')
      if (share > 0.2 && share < 0.86 && row % 3 === 0) p.rect(center - half * 0.8, y, half * 0.5, 1, 'firLight')
    }
    for (let row = 0; row < tierHeight * 0.52; row++) {
      const half = reach * ((row + 2) / tierHeight) ** 0.85
      const y = top + row
      const cover = 0.94 - (row / tierHeight) * 0.7 - next() * 0.16
      p.rect(center - half, y, half * cover, 1, 'snow').rect(center + half * (1 - cover * 0.7), y, half * cover * 0.55, 1, 'snowShade')
    }
    for (let clump = 0; clump < 3; clump++) p.rect(center - reach * (0.35 + next() * 0.5), top + tierHeight * (0.62 + next() * 0.24), 4 + next() * 5, 2, 'snowMiddle')
  }
  return p.rect(center - 1, 0, 2, 7, 'snow').rect(center - 9, height - 3, 20, 3, 'snowMiddle').rect(center - 12, height - 2, 26, 2, 'snow')
}

/* ------------------------------ Lift, mist ------------------------------ */

function cableCar(picture: NewPicture): Pictures {
  const cabin = picture(20, 26)
  cabin.rect(9, 0, 2, 9, 'cable').rect(5, 0, 10, 2, 'cable').rect(1, 9, 18, 15, 'rust').rect(1, 9, 18, 2, 'rustLight').rect(14, 9, 5, 15, 'rustDark').rect(3, 12, 6, 6, 'valeLitMiddle').rect(11, 12, 5, 6, 'valeLitMiddle').rect(1, 24, 18, 2, 'cable')
  const pylon = picture(24, 90)
  pylon.line(9, 4, 5, 89, 'cable', 2).line(13, 4, 18, 89, 'cable', 2).rect(1, 2, 22, 3, 'cable')
  for (let y = 18; y < 86; y += 14) pylon.line(8, y, 15 + y * 0.03, y + 8, 'cable')
  return { cabin, pylon }
}

function mist(picture: NewPicture, seed: number): InkPixels {
  const [width, height] = [900, 86]
  const p = picture(width, height)
  const next = random(seed)
  for (let row = 0; row < height; row++) {
    const share = Math.sin(((row + 0.5) / height) * Math.PI)
    for (const [ink, reach] of [['mist1', 1], ['mist2', 0.72], ['mist3', 0.4]] as const) {
      const shape = (x: number) => share * reach * 1.25 + wave(x, width, [[2, 0.24, seed], [5, 0.16, row * 0.05], [9, 0.1, seed + row * 0.09]]) - 0.42
      const step = 6
      for (let x = 0; x < width; x += step) if (shape(x) > next() * 0.03) p.rect(x, row, step, 1, ink)
    }
  }
  return p
}

/* ------------------------------ Chalets ------------------------------ */

function chaletPane(p: InkPixels, x: number, y: number, width: number, height: number, next: Next): void {
  const luck = next()
  const ink = luck < 0.16 ? 'paneEarly' : luck < 0.5 ? 'paneMiddle' : luck < 0.62 ? 'paneOwl' : 'pane'
  p.rect(x - 2, y - 2, width + 4, height + 4, 'paneFrame').rect(x, y, width, height, ink)
  if (ink === 'pane') p.rect(x, y, width, 4, 'paneTop')
  p.rect(x + width / 2, y, 1, height, 'paneFrame').rect(x, y + height / 2, width, 1, 'paneFrame')
}

/** Snow that hangs over an edge. */
function snowEdge(p: InkPixels, x: number, y: number, width: number, thickness: number, seed: number): void {
  const next = random(seed)
  p.rect(x, y, width, thickness, 'snow').rect(x, y + thickness - 1, width, 1, 'snowMiddle')
  for (let drop = x; drop < x + width - 6; drop += 7 + next() * 12) p.rect(drop, y + thickness, 3 + next() * 7, 1 + next() * 2, next() < 0.5 ? 'snow' : 'snowMiddle')
}

function balcony(p: InkPixels, x: number, y: number, width: number): void {
  p.rect(x, y, width, 3, 'timberLight').rect(x, y + 15, width, 4, 'timberDark')
  for (let bar = x + 1; bar < x + width; bar += 6) p.rect(bar, y + 3, 4, 12, 'timber').rect(bar + 3, y + 3, 1, 12, 'timberLine')
  p.rect(x, y - 2, width, 2, 'snow')
}

function chalet(picture: NewPicture, width: number, storeys: number, seed: number): InkPixels {
  const next = random(seed)
  const rise = Math.round(width * 0.24)
  const storey = 50
  const height = 26 + rise + 22 + storeys * storey
  const p = picture(width, height)
  const eaves = 26 + rise
  const [left, right] = [20, width - 20]
  const foot = height - 40
  p.polygon([[left, eaves + 14], [width / 2, 34], [right, eaves + 14], [right, height], [left, height]], 'timber')
  for (let y = 40; y < foot; y += 5) {
    const half = Math.min((right - left) / 2, ((y - 34) / (eaves + 14 - 34)) * ((right - left) / 2))
    p.rect(width / 2 - half, y, half * 2, 1, 'timberLine')
  }
  p.rect(left, foot, right - left, 40, 'masonry').rect(left, foot, right - left, 2, 'timberDark')
  for (let stone = 0; stone < width * 0.42; stone++) p.rect(left + next() * (right - left - 12), foot + 4 + next() * 33, 5 + next() * 8, 3, next() < 0.55 ? 'masonryDark' : 'plasterShade')
  p.rect(right - 16, eaves, 16, height - eaves, 'timberDark').rect(right - 16, foot, 16, 40, 'masonryDark').rect(left, eaves, 2, height - eaves, 'timberLight')
  for (let row = 0; row < storeys; row++) {
    const y = eaves + 18 + row * storey
    const isGround = row === storeys - 1
    for (let x = left + 14; x < right - 38; x += 42) {
      if (isGround && x > width * 0.4 && x < width * 0.4 + 42) {
        p.rect(x - 2, y - 2, 26, height - y + 2, 'timberDark').rect(x + 1, y + 1, 20, height - y - 1, 'shopWarm').rect(x + 1, y + 1, 20, 9, 'shopLight').rect(x + 10, y + 1, 1, height - y, 'timberDark')
        continue
      }
      chaletPane(p, x, y, 18, 22, next)
      p.rect(x - 10, y - 2, 7, 26, 'shutter').rect(x + 21, y - 2, 7, 26, 'shutter')
      if (isGround) snowEdge(p, x - 3, y + 24, 24, 2, seed + x)
    }
    if (!isGround) balcony(p, left - 8, y + 26, right - left + 10)
  }
  chaletPane(p, Math.round(width / 2 - 8), eaves - Math.round(rise * 0.42), 16, 16, next)
  /* Roof: a thick coat of snow over dark beams. */
  for (const [x, side] of [[width / 2, -1], [width / 2, 1]]) {
    for (let step = 0; step < width / 2; step++) {
      const px = x + side * step
      const y = 18 + step * (rise / (width / 2 - 14))
      p.rect(px, y + 13, 1, 4, 'timberDark').rect(px, y, 1, 13, side < 0 ? 'snow' : 'snowMiddle').rect(px, y + 9, 1, 4, side < 0 ? 'snowMiddle' : 'snowShade')
    }
  }
  p.rect(width * 0.68, 12, 16, 34, 'masonry').rect(width * 0.68 + 10, 12, 6, 34, 'masonryDark').rect(width * 0.68 - 2, 8, 20, 6, 'snow').rect(width * 0.68 - 2, 13, 20, 1, 'snowShade')
  return p
}

/** Large hotel of the resort: masonry below, timber above, a lit bar at the foot. */
function lodge(picture: NewPicture): InkPixels {
  const [width, height] = [372, 330]
  const p = picture(width, height)
  const next = random(118)
  const face = 272
  p.rect(12, 86, width - 24, height - 86, 'plasterShade').rect(12, 86, face - 12, height - 86, 'plaster').rect(12, 86, width - 24, 46, 'timberDark').rect(12, 86, face - 12, 46, 'timber')
  for (let y = 90; y < 132; y += 5) p.rect(12, y, width - 24, 1, 'timberLine')
  p.polygon([[0, 90], [44, 26], [width - 44, 26], [width, 90]], 'snowMiddle').polygon([[0, 88], [44, 26], [face - 10, 26], [face + 22, 88]], 'snow').rect(0, 88, width, 4, 'timberDark').rect(0, 84, width, 4, 'snowShade')
  for (let dent = 0; dent < 30; dent++) p.rect(40 + next() * 190, 34 + next() * 44, 10 + next() * 22, 1, 'snowMiddle')
  for (const x of [70, 142, 214]) {
    p.polygon([[x - 20, 76], [x, 48], [x + 20, 76]], 'snow').polygon([[x - 13, 78], [x, 57], [x + 13, 78]], 'timber')
    chaletPane(p, x - 6, 64, 12, 13, next)
  }
  p.rect(44, 8, 16, 28, 'masonry').rect(54, 8, 6, 28, 'masonryDark').rect(42, 4, 20, 6, 'snow').rect(300, 10, 16, 26, 'masonry').rect(310, 10, 6, 26, 'masonryDark').rect(298, 6, 20, 6, 'snow')
  for (let storey = 0; storey < 4; storey++) {
    const y = 98 + storey * 46
    for (let x = 28; x < face - 20; x += 40) {
      chaletPane(p, x, y, 18, 24, next)
      p.rect(x - 9, y - 2, 6, 28, 'shutter').rect(x + 21, y - 2, 6, 28, 'shutter')
    }
    for (let x = face + 14; x < width - 34; x += 34) chaletPane(p, x, y, 16, 24, next)
    if (storey === 0 || storey === 2) balcony(p, 16, y + 27, face - 10)
    else p.rect(12, y + 33, face - 12, 2, 'timberLight')
  }
  const foot = height - 54
  p.rect(12, foot, width - 24, 54, 'masonryDark').rect(12, foot, face - 12, 54, 'masonry')
  for (let x = 24; x < face - 40; x += 58) p.rect(x, foot + 12, 46, 34, 'timberDark').rect(x + 2, foot + 14, 42, 30, 'shopWarm').rect(x + 2, foot + 14, 42, 8, 'shopLight').rect(x + 22, foot + 14, 1, 30, 'timberDark').rect(x + 8, foot + 32, 9, 12, 'masonryDark').rect(x + 30, foot + 34, 10, 10, 'masonryDark')
  p.rect(230, foot + 8, 32, 46, 'timberDark').rect(233, foot + 12, 26, 42, 'shopLight').rect(245, foot + 12, 2, 42, 'timberDark')
  p.rect(12, foot - 4, width - 24, 5, 'timberDark')
  snowEdge(p, 8, foot - 9, width - 16, 6, 6)
  const label = neonWidth('HÔTEL', 0.7)
  return p.rect(118 - label / 2, foot + 1, label + 10, 10, 'timberLight')
}

/* ------------------------------ Road and ground ------------------------------ */

const TILE = 256

function snowRoad(picture: NewPicture): Pictures {
  const next = random(44)
  const pavement = picture(TILE, 7)
  pavement.rect(0, 0, TILE, 7, 'kerbShade').rect(0, 0, TILE, 5, 'snowMiddle').rect(0, 0, TILE, 2, 'snow')
  for (let print = 6; print < TILE; print += 9 + next() * 12) pavement.rect(print, 2 + (print % 2), 3, 1, 'snowShade')
  const road = picture(TILE, 13).rect(0, 0, TILE, 13, 'road').rect(0, 11, TILE, 2, 'roadEdge')
  for (let trace = 0; trace < 34; trace++) road.rect(next() * TILE, [1, 2, 6, 7, 10][Math.floor(next() * 5)], 14 + next() * 40, 1, next() < 0.5 ? 'roadLine' : 'roadLight')
  const fence = picture(TILE, 34)
  for (let x = 0; x < TILE; x++) {
    const drift = Math.round(11 + 4 * Math.sin((x / TILE) * Math.PI * 4) + 2 * Math.sin((x / TILE) * Math.PI * 10))
    fence.rect(x, 34 - drift, 1, drift, 'snowMiddle').rect(x, 34 - drift, 1, 3, 'snow')
    if ((x * 5) % 13 < 5) fence.rect(x, 34 - drift + 6, 1, 1, 'snowShade')
  }
  for (let x = 6; x < TILE; x += 32) fence.rect(x, 6, 5, 21, 'timber').rect(x + 3, 6, 2, 21, 'timberDark').rect(x - 1, 3, 7, 4, 'snow')
  for (const y of [11, 18]) fence.rect(0, y, TILE, 3, 'timber').rect(0, y + 2, TILE, 1, 'timberDark').rect(0, y - 1, TILE, 1, 'snow')
  return { pavement, road, backWall: fence }
}

const ROCK_TILE = 512

function rock(picture: NewPicture): Pictures {
  const next = random(91)
  const top = picture(ROCK_TILE, 320).rect(0, 0, ROCK_TILE, 320, 'earth')
  const slab = (p: InkPixels, light: string, dark: string, count: number, from: number, to: number) => {
    for (let index = 0; index < count; index++) {
      const width = 18 + next() * 54
      const [x, y] = [next() * (ROCK_TILE - width), from + next() * (to - from)]
      p.rect(x, y, width, 2, light).rect(x + 4, y + 2, width - 2, 3 + next() * 7, dark).rect(x + width - 3, y + 1, 2, 6 + next() * 8, dark)
    }
  }
  slab(top, 'earthLight', 'earthDark', 70, 22, 210)
  for (let x = 0; x < ROCK_TILE; x += 2) {
    const turn = (x / ROCK_TILE) * Math.PI * 2
    const [vein, thickness] = [Math.round(120 + 5 * Math.sin(turn * 2)), Math.round(3 * Math.sin(turn * 3) + 1.6 * Math.sin(turn * 11))]
    if (thickness > 0) top.rect(x, vein, 2, thickness, 'vein').rect(x, vein + thickness, 2, 1, 'earthDark')
    top.rect(x, 212 + 6 * Math.sin(turn * 3) + 3 * Math.sin(turn * 7), 2, 120, 'earthDeep')
  }
  slab(top, 'earthDark', 'earthDeep', 26, 220, 306)
  for (let stone = 0; stone < 70; stone++) top.rect(next() * 500, 14 + next() * 24, 5 + next() * 9, 3, next() < 0.5 ? 'earthStone' : 'earthDark')
  top.rect(0, 0, ROCK_TILE, 13, 'earthDark')
  const deep = picture(ROCK_TILE, 192).rect(0, 0, ROCK_TILE, 192, 'earthDeep')
  for (let index = 0; index < 34; index++) deep.rect(next() * 440, next() * 186, 16 + next() * 50, 2, 'earthDark')
  return { 'earth/top': top, 'earth/deep': deep }
}

function lantern(picture: NewPicture): InkPixels {
  const p = picture(32, 92)
  p.rect(6, 6, 4, 84, 'timber').rect(6, 6, 1, 84, 'timberLight').rect(9, 6, 1, 84, 'timberDark').rect(4, 3, 8, 4, 'snow').rect(9, 7, 16, 2, 'iron').line(9, 18, 18, 9, 'iron')
  p.rect(22, 9, 1, 2, 'iron').rect(18, 11, 9, 2, 'ironDark').rect(17, 9, 11, 2, 'snow').rect(19, 13, 7, 8, 'lampGlass').rect(22, 13, 1, 8, 'lampRim').rect(18, 21, 9, 1, 'ironDark')
  return p.rect(1, 87, 14, 5, 'snowMiddle').rect(1, 86, 13, 2, 'snow')
}

function plough(picture: NewPicture): InkPixels {
  const p = van(picture, 'plough')
  const result = picture(146, 56).stamp(p, 0, 4)
  result.rect(84, 0, 8, 4, 'taillight').rect(118, 40, 8, 4, 'iron').polygon([[126, 24], [131, 24], [138, 54], [128, 54]], 'zinc').polygon([[131, 24], [134, 26], [142, 54], [138, 54]], 'zincLight').rect(126, 24, 8, 2, 'plough')
  return result.ellipse(142, 53, 4, 3, 'snow').rect(8, 3, 64, 3, 'snowMiddle')
}

function drift(picture: NewPicture): InkPixels {
  const p = picture(150, 20)
  for (let x = 0; x < 150; x++) {
    const up = Math.round(17 * Math.sin((x / 150) * Math.PI) ** 0.8 + 2 * Math.sin(x / 7))
    p.rect(x, 20 - up, 1, up, 'snowMiddle').rect(x, 20 - up, 1, Math.min(up, 4), 'snow').rect(x, 20 - up * 0.35, 1, up * 0.35, 'snowShade')
  }
  return p
}

function skiRack(p: InkPixels): InkPixels {
  return p.rect(20, 0, 60, 1, 'rustLight').rect(20, 2, 60, 1, 'boneLight')
}

export function paintMountain(picture: NewPicture): Pictures {
  return {
    ...paintHeavens(picture),
    range: range(picture), ridge: ridge(picture), ...vale(picture), ...cableCar(picture), 'mist/0': mist(picture, 3), 'mist/1': mist(picture, 8),
    'chalet/0': chalet(picture, 236, 2, 5), 'chalet/1': chalet(picture, 196, 3, 12), lodge: lodge(picture),
    'fir/0': fir(picture, 168, 4), 'fir/1': fir(picture, 128, 7), 'fir/2': fir(picture, 98, 9), drift: drift(picture),
    ...snowRoad(picture), ...rock(picture),
    lamp: lantern(picture), lampPool: picture(96, 7).ellipse(48, 3.5, 48, 3.5, 'halo2').ellipse(48, 3, 30, 2.5, 'pool'), ...halos(picture), beam: beam(picture),
    'vehicle/0': skiRack(wagon(picture, 'rust', 'bone')), 'vehicle/1': plough(picture), 'vehicle/2': bus(picture, 'bone', 'spruce'),
    'vehicle/3': wagon(picture, 'spruce'), 'vehicle/4': sedan(picture, 'cobalt'), 'vehicle/5': van(picture, 'bone'),
  }
}
