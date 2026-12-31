import { drawHeavens } from '../../../../src/render/places/scenery.ts'
import { at } from '../../../../src/sim/time.ts'
import type { Tones } from '../../colors.ts'
import { random, type Pixels } from '../../engine.ts'
import type { InkPixels, NewPicture } from '../inkPixels.ts'
import { FLOOR, GROUND, HEIGHT, WIDTH, adult, archedWindow, at1, awning, block, bulbs, eachWindow, glassOf, topOf, under, wall, type Building, type TitlePicture } from './kit.ts'

/** After sunset, everything takes the red of the sand. */
const lit = under('#e0a090')
const PANES = { bright: '#ffdc90', warm: '#f8ac54', dark: '#54304c' }
const [CHALK, WOOD, TEAL, CLARET, SAFFRON] = [lit('#ffe8c8'), lit('#8c5434'), lit('#3c9c90'), lit('#b83848'), lit('#f0a838')]

const slant = (height: number, cut: number) => Array.from({ length: height }, (_, row) => Math.round(cut * (1 - row / height)))
const TOWER: Building = { x: 104, width: 70, floors: 21, paint: lit('#d8905c'), shade: 9, corners: slant(168, 5) }
const RIAD: Building = { x: -18, width: 104, floors: 10, paint: lit('#e8b478') }
const HOUSE: Building = { x: 190, width: 66, floors: 13, paint: lit('#c86c50'), shade: 7 }

/** Small steps along the top of a wall. */
function crenels(pixels: Pixels, x: number, top: number, width: number, paint: Tones, step = 7): void {
  for (let left = x; left + 4 < x + width; left += step) pixels.rect(left, top - 3, 5, 3, paint.base).rect(left + 1, top - 5, 3, 2, paint.base).rect(left, top - 3, 1, 3, paint.rim).rect(left + 1, top - 5, 1, 2, paint.rim)
}

/** A band of lozenges, in lime on the earth. */
function frieze(pixels: Pixels, x: number, y: number, width: number, color: string): void {
  pixels.rect(x, y, width, 1, color).rect(x, y + 6, width, 1, color)
  for (let left = x + 1; left + 5 <= x + width; left += 6) pixels.map(left, y + 1, ['..a..', '.aaa.', 'aa.aa', '.aaa.', '..a..'], { a: color })
}

/** A window that sticks out behind its wooden lattice. */
function lattice(pixels: Pixels, x: number, y: number, glass: string, wall: string): void {
  pixels.rect(x - 2, y - 1, 11, 17, wall).rect(x - 1, y, 9, 1, WOOD.light).rect(x, y + 1, 7, 9, glass).rect(x - 1, y + 10, 9, 2, WOOD.dark).rect(x, y + 12, 7, 1, WOOD.deep)
  for (let row = 0; row < 9; row++) for (let column = 0; column < 7; column++) if ((row + column) % 2 === 0 || column === 0 || column === 6 || row === 4) pixels.dot(x + column, y + 1 + row, column < 4 ? WOOD.base : WOOD.dark)
}

function drawTower(pixels: Pixels, next: () => number): void {
  const { x, width, paint } = TOWER
  const top = topOf(TOWER)
  wall(pixels, TOWER, false)
  eachWindow({ ...TOWER, width: width - 4 }, (left, y, floor, column) => {
    if (floor < 2 || floor === 20 || floor === 13 || floor === 7) return
    /* Place of the lattice in the middle. */
    if ((floor === 9 || floor === 10) && (column === 2 || column === 3)) return
    const glass = glassOf(next, PANES, 0.6)
    if (floor > 13) {
      pixels.rect(left - 1, y + 1, 6, 7, CHALK.base)
      archedWindow(pixels, left, y + 2, glass, 4, 5)
    } else {
      archedWindow(pixels, left, y + 2, glass, 4, 5)
      pixels.rect(left - 1, y + 7, 6, 1, column % 2 ? paint.dark : paint.light)
    }
  }, { step: 8, size: 4, margin: 10 })
  frieze(pixels, x + 7, GROUND - 14 * FLOOR + 1, width - 18, CHALK.base)
  frieze(pixels, x + 5, GROUND - 8 * FLOOR + 1, width - 15, CHALK.base)
  for (const [left, floor] of [[16, 12], [40, 12], [28, 10], [16, 6], [40, 6]]) lattice(pixels, x + left, GROUND - floor * FLOOR - 7, PANES.bright, paint.base)
  /* Ends of the beams, as on the towers of earth. */
  for (const floor of [20.6, 2]) for (let beam = x + 10; beam < x + width - 10; beam += 6) pixels.rect(beam, GROUND - floor * FLOOR, 2, 2, WOOD.dark)
  pixels.rect(x + 4, top - 1, width - 8, 2, paint.light)
  crenels(pixels, x + 5, top - 1, width - 9, paint)
  /* The tower that catches the wind. */
  const [left, foot] = [x + 22, top - 1]
  block(pixels, left, foot - 24, 26, 24, paint, { shade: 6 })
  for (const slot of [4, 9, 14]) pixels.rect(left + slot, foot - 20, 3, 14, '#54304c').rect(left + slot, foot - 12, 3, 1, paint.dark)
  pixels.rect(left - 1, foot - 26, 28, 2, CHALK.base)
  crenels(pixels, left, foot - 26, 28, paint)
  /* The gate. */
  archedWindow(pixels, x + 22, GROUND - 19, CHALK.base, 24, 19)
  archedWindow(pixels, x + 24, GROUND - 17, TEAL.dark, 20, 17)
  pixels.rect(x + 26, GROUND - 11, 7, 11, TEAL.base).rect(x + 35, GROUND - 11, 7, 11, TEAL.base).rect(x + 26, GROUND - 15, 16, 3, PANES.bright)
}

function drawRiad(pixels: Pixels, next: () => number): void {
  const { x, width, paint } = RIAD
  const top = topOf(RIAD)
  wall(pixels, RIAD)
  eachWindow(RIAD, (left, y, floor) => {
    if (floor < 2 || floor === 9) return
    pixels.rect(left - 1, y + 2, 1, 5, TEAL.base).rect(left + 4, y + 2, 1, 5, TEAL.dark)
    archedWindow(pixels, left, y + 1, glassOf(next, PANES, 0.58), 4, 6)
  }, { step: 9, size: 4, margin: 6 })
  frieze(pixels, x + 2, top + 1, width - 8, TEAL.base)
  /* An arcade on the street. */
  for (let arch = x + 4; arch + 12 < x + width - 4; arch += 14) {
    archedWindow(pixels, arch, GROUND - 14, CHALK.base, 12, 14)
    archedWindow(pixels, arch + 1, GROUND - 13, '#7c3c44', 10, 13)
    pixels.rect(arch + 2, GROUND - 9, 8, 9, next() < 0.7 ? PANES.warm : '#54304c')
  }
  crenels(pixels, x, top, width, paint)
  /* The garden of the roof. */
  for (const [left, seed] of [[4, 0], [66, 1]]) {
    pixels.rect(left, top - 19, 2, 17, WOOD.dark)
    for (const [dx, dy] of [[-9, -14], [-7, -20], [0, -23], [8, -20], [10, -13]]) pixels.line(left, top - 19, left + dx, top + dy + seed, seed ? '#5c7444' : '#4c6440', 2)
    pixels.rect(left - 3, top - 5, 8, 5, CLARET.base)
  }
  pixels.rect(22, top - 16, 1, 16, WOOD.dark).rect(54, top - 16, 1, 16, WOOD.dark)
  awning(pixels, 19, top - 19, 39, [SAFFRON, CHALK], 5)
  bulbs(pixels, [22, top - 12], [54, top - 12], WOOD.dark, ['#ffe4a0', '#f08c5c', '#8cd8bc'], 3)
}

function drawHouse(pixels: Pixels, next: () => number): void {
  const { x, width, paint } = HOUSE
  const top = topOf(HOUSE)
  wall(pixels, HOUSE, false)
  eachWindow(HOUSE, (left, y, floor) => {
    if (floor < 2 || floor === 12 || floor === 6) return
    pixels.rect(left - 1, y + 1, 6, 7, paint.rim)
    archedWindow(pixels, left, y + 2, glassOf(next, PANES, 0.62), 4, 5)
  }, { step: 9, size: 4, margin: 6 })
  frieze(pixels, x + 3, top + 1, width - 11, CHALK.base)
  pixels.rect(x + 2, GROUND - 6 * FLOOR - 3, width - 9, 1, paint.dark).rect(x + 2, GROUND - 6 * FLOOR - 4, width - 9, 1, paint.light)
  for (const left of [12, 39]) lattice(pixels, x + left, GROUND - 8 * FLOOR - 6, PANES.bright, paint.base)
  for (const [left, cloth] of [[8, CLARET], [34, TEAL]] as const) {
    archedWindow(pixels, x + left, GROUND - 13, '#ffdc90', 18, 13)
    pixels.rect(x + left + 2, GROUND - 5, 6, 5, CLARET.dark).rect(x + left + 10, GROUND - 7, 5, 7, TEAL.dark)
    awning(pixels, x + left - 2, GROUND - 17, 22, [cloth, CHALK], 6)
  }
  crenels(pixels, x, top, width, paint)
  /* A summer room, open to the wind, under a roof of green tiles. */
  const [left, foot] = [x + 10, top - 1]
  pixels.rect(left, foot - 16, 34, 16, '#54304c')
  for (const arch of [2, 13, 24]) archedWindow(pixels, left + arch, foot - 14, PANES.warm, 8, 14)
  for (const post of [0, 10, 11, 21, 22, 32]) pixels.rect(left + post, foot - 16, 2, 16, post < 30 ? CHALK.base : CHALK.dark)
  pixels.rect(left, foot - 17, 34, 3, CHALK.base).polygon([[left - 4, foot - 17], [left + 4, foot - 26], [left + 30, foot - 26], [left + 38, foot - 17]], TEAL.base).polygon([[left + 28, foot - 17], [left + 26, foot - 26], [left + 30, foot - 26], [left + 38, foot - 17]], TEAL.dark).rect(left + 4, foot - 26, 26, 1, TEAL.rim)
  for (let tile = left; tile < left + 28; tile += 4) pixels.line(tile, foot - 18, tile + 3, foot - 25, TEAL.light)
}

/** Hip, knee and hoof of each leg, from the far ones to the near ones: two moments of the same walk. */
const STRIDES = [
  [[18, 21, 24, 'camelDark'], [44, 42, 38, 'camelDark'], [14, 13, 9, 'camel'], [40, 44, 47, 'camel']],
  [[18, 14, 8, 'camelDark'], [44, 48, 51, 'camelDark'], [15, 19, 19, 'camel'], [41, 41, 37, 'camel']],
] as const

/** A dromedary of the foreground, under its rug and its bags. It walks to the right. */
function dromedary(picture: NewPicture, rug: string, trim: string, stride: 0 | 1): InkPixels {
  const p = picture(72, 60)
  for (const [hip, knee, hoof, ink] of STRIDES[stride]) p.line(hip, 30, knee, 44, ink, 4).line(knee, 44, hoof, 57, ink, 3).rect(hoof - 1, 58, 6, 2, 'camelDark')
  p.ellipse(29, 26, 19, 9, 'camel').ellipse(28, 17, 10, 10, 'camel').rect(16, 32, 26, 2, 'camelDark').line(10, 24, 7, 38, 'camelDark').rect(6, 37, 3, 4, 'camelDark')
  p.polygon([[42, 18], [44, 31], [53, 32], [62, 14], [57, 9], [50, 22]], 'camel').polygon([[44, 31], [53, 32], [62, 14], [60, 14], [51, 29]], 'camelDark')
  p.polygon([[55, 5], [63, 4], [71, 9], [71, 13], [63, 15], [56, 13]], 'camel').rect(56, 2, 2, 4, 'camelDark').rect(68, 12, 3, 2, 'camelDark').rect(62, 7, 2, 1, 'tealDark').rect(64, 5, 1, 9, rug).rect(56, 12, 8, 1, rug)
  p.polygon([[17, 20], [21, 8], [35, 8], [39, 20], [40, 33], [16, 33]], rug).rect(17, 29, 23, 1, trim).rect(17, 24, 23, 2, trim).rect(21, 8, 14, 2, trim)
  for (let tassel = 16; tassel < 41; tassel += 3) p.rect(tassel, 33, 1, 3, trim)
  for (let lozenge = 19; lozenge < 38; lozenge += 5) p.rect(lozenge, 15, 1, 5, trim).rect(lozenge - 1, 16, 3, 3, trim).dot(lozenge, 17, `${rug}Dark`)
  return p.rect(22, 4, 12, 5, trim).rect(22, 4, 12, 1, `${trim}Light`).rect(22, 8, 12, 1, `${trim}Dark`)
}

/** Jars for sale, side by side on a rug. */
function drawJars(pixels: Pixels, x: number, foot: number): void {
  pixels.polygon([[x - 3, foot + 3], [x + 1, foot - 2], [x + 38, foot - 2], [x + 35, foot + 3]], CLARET.base).rect(x - 3, foot + 2, 38, 1, SAFFRON.base)
  for (const [shift, half, height, clay] of [[5, 5, 14, lit('#c87848')], [16, 4, 10, TEAL], [26, 6, 18, lit('#e0a060')]] as const) {
    pixels.ellipse(x + shift, foot - height * 0.45, half, height * 0.46, clay.base).ellipse(x + shift - half * 0.35, foot - height * 0.5, half * 0.4, height * 0.3, clay.light).rect(x + shift + half - 2, foot - height * 0.65, 1, height * 0.4, clay.dark)
    pixels.rect(x + shift - 2, foot - height, 4, 3, clay.dark).rect(x + shift - 3, foot - height - 1, 6, 1, clay.light)
  }
}

function drawSand(brush: Parameters<TitlePicture['drawBehind']>[0]): void {
  brush.fill('sandSun', 0, GROUND, WIDTH, 1)
  brush.fill('sand', 0, GROUND + 1, WIDTH, 9)
  brush.fill('sandHalf', 0, GROUND + 10, WIDTH, HEIGHT)
  const next = random(5)
  for (let dash = 0; dash < 90; dash++) brush.fill(next() < 0.5 ? 'sandRipple' : 'sandShade', next() * WIDTH, GROUND + 3 + next() * 24, 8 + next() * 26, 1)
  for (let dash = 0; dash < 70; dash++) brush.fill('pool', next() * WIDTH, GROUND + 2 + next() * 20, 6 + next() * 16, 1)
}

export const DESERT: TitlePicture = {
  tick: at(20, 14),
  frontTick: at(18, 20),
  extras: (picture) => ({ 'mount/0': dromedary(picture, 'carmine', 'saffron', 0), 'mount/1': dromedary(picture, 'teal', 'bone', 1) }),
  drawBehind(brush, moment) {
    const HORIZON = GROUND - 92
    drawHeavens(brush, moment, { up: 92, band: 8 }, () => brush.picture('starField/0', -90, HORIZON - 640, 1))
    const strips = (name: string, count: number, x: number, foot: number) => {
      for (let strip = 0; strip < count; strip++) brush.picture(`${name}/${strip}`, x, foot - (count - strip) * 3, 1)
    }
    strips('mesas', 42, -146, HORIZON + 4)
    strips('mesas', 42, -848, HORIZON + 4)
    strips('farDunes', 39, -560, GROUND - 40)
    brush.picture('dunes', -1180, GROUND - 200, 1)
    at1(brush, 'balloon/0', 10, 152)
    at1(brush, 'balloon/1', 206, 166)
    brush.picture('nearDunes', -330, GROUND - 158, 1)
  },
  drawBuildings(brush) {
    const { pixels } = brush
    const next = random(61)
    drawRiad(pixels, next)
    drawHouse(pixels, next)
    drawTower(pixels, next)
    bulbs(pixels, [86, 306], [104, 296], WOOD.dark, ['#ffe4a0', '#f08c5c', '#8cd8bc'], 5)
    bulbs(pixels, [174, 300], [190, 292], WOOD.dark, ['#8cd8bc', '#ffe4a0', '#f08c5c'], 5)
    drawSand(brush)
  },
  drawFront(brush) {
    const { pixels } = brush
    at1(brush, 'palm/0', 238, GROUND + 12, true)
    at1(brush, 'palm/1', -68, GROUND + 6)
    at1(brush, 'mount/1', 22, GROUND + 22)
    pixels.line(84, GROUND - 25, 100, GROUND - 13, WOOD.dark).line(100, GROUND - 13, 118, GROUND - 17, WOOD.dark)
    at1(brush, 'mount/0', 104, GROUND + 24)
    pixels.line(172, GROUND - 24, 192, GROUND - 7, WOOD.dark)
    adult(pixels, { id: 'retiree1', x: 200, foot: GROUND + 24, isFlipped: true }, '#ecc0ac', '#8c4c4c')
    drawJars(pixels, 222, GROUND + 14)
  },
}
