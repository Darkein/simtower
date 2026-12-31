import { drawHeavens } from '../../../../src/render/places/scenery.ts'
import { at } from '../../../../src/sim/time.ts'
import type { Tones } from '../../colors.ts'
import { random, type Pixels } from '../../engine.ts'
import { FLOOR, GROUND, HEIGHT, WIDTH, adult, archedWindow, at1, block, child, eachWindow, glassOf, shine, shutteredWindow, smoke, topOf, under, wall, type Building, type TitlePicture } from './kit.ts'

/** Nightfall on the snow, the last clear sky on the left. */
const lit = under('#b8a8b8')
const PANES = { bright: '#ffdc94', warm: '#f4ac58', dark: '#2c3450' }
const SNOW = { light: '#e4dcec', base: '#b8b0d0', dark: '#7c7cac' }
const [WOOD, PINE, STONE, PLASTER] = [lit('#a8683c'), lit('#c08850'), lit('#8c8494'), lit('#f0d8b4')]
const CARVED = lit('#7c4830')
const IRON = '#201c2c'

interface Chalet extends Building {
  /** Floors of stone under the wood. */
  stone: number
  /** Height of the gable for one pixel of half width. */
  slope: number
  shutters: Tones
  hasDoor?: boolean
}

const GRAND: Chalet = { x: 84, width: 108, floors: 12, paint: WOOD, stone: 3, slope: 0.78, shutters: lit('#4c8468'), hasDoor: true }
const LEFT: Chalet = { x: -26, width: 82, floors: 8, paint: PLASTER, stone: 2, slope: 0.7, shutters: lit('#b04840') }
const RIGHT: Chalet = { x: 226, width: 78, floors: 6, paint: PINE, stone: 1, slope: 0.72, shutters: lit('#4c6490') }
const TURRET: Building = { x: 194, width: 24, floors: 15, paint: PLASTER, shade: 7 }

/** Rounded stones, lighter on their top. */
function stones(pixels: Pixels, x: number, top: number, width: number, height: number, next: () => number): void {
  for (let stone = 0; stone < (width * height) / 26; stone++) {
    const [left, y] = [x + next() * (width - 6), top + Math.floor((next() * height) / 3) * 3]
    pixels.rect(left, y, 3 + next() * 3, 2, next() < 0.5 ? STONE.light : STONE.dark)
  }
}

/** Two slopes of snow over dark planks. The left one still sees the sky. */
function gableRoof(pixels: Pixels, x: number, eaves: number, width: number, slope: number, overhang = 8): number {
  const middle = x + width / 2
  const half = width / 2 + overhang
  const apex = eaves + 4 - half * slope
  for (let away = 0; away < half; away++) {
    const y = Math.round(apex + away * slope)
    for (const [side, column] of [['left', middle - away - 1], ['right', middle + away]] as const) {
      const isLeft = side === 'left'
      pixels.rect(column, y, 1, 4, CARVED.dark).rect(column, y + 3, 1, 1, CARVED.light)
      pixels.rect(column, y - 6, 1, 6, isLeft ? SNOW.base : SNOW.dark).rect(column, y - 6, 1, isLeft ? 3 : 1, isLeft ? SNOW.light : SNOW.base)
    }
  }
  for (const [side, edge] of [[-1, middle - half], [1, middle + half - 1]]) for (const [step, length] of [3, 5, 2].entries()) pixels.rect(edge - side * step * 3, eaves + 4, 1, length, SNOW.light)
  return apex
}

function chimney(pixels: Pixels, x: number, top: number, height: number): void {
  block(pixels, x, top, 8, height, STONE, { shade: 3 })
  pixels.rect(x - 1, top - 1, 10, 2, STONE.dark).rect(x - 1, top - 4, 10, 3, SNOW.light).rect(x + 5, top - 4, 4, 3, SNOW.base)
  smoke(pixels, x + 4, top - 5, '#d8cce0', 6)
}

/** A balcony of carved planks with snow on its rail, low enough to leave the windows whole. */
function balcony(pixels: Pixels, x: number, y: number, width: number): void {
  pixels.rect(x, y, width, 4, CARVED.base).rect(x, y + 3, width, 1, CARVED.deep)
  for (let plank = x + 1; plank < x + width - 1; plank += 3) pixels.rect(plank, y + 1, 1, 2, CARVED.light)
  pixels.rect(x, y - 1, width, 1, SNOW.light)
}

function drawChalet(pixels: Pixels, chalet: Chalet, next: () => number): void {
  const { x, width, floors, paint, stone, slope, shutters, hasDoor } = chalet
  const top = topOf(chalet)
  const middle = x + width / 2
  wall(pixels, chalet)
  pixels.polygon([[x, top], [middle, top - (width / 2) * slope], [x + width, top]], paint.base).polygon([[middle, top - (width / 2) * slope], [x + width, top], [x + width - 5, top]], paint.dark)
  for (let row = 5; row < (width / 2) * slope; row += 4) pixels.rect(middle - (width / 2 - row / slope), top - row, (width / 2 - row / slope) * 2, 1, paint.dark)
  const base: Building = { x: x - 2, width: width + 4, floors: stone, paint: STONE }
  wall(pixels, base, false)
  stones(pixels, x, topOf(base), width - 5, stone * FLOOR, next)
  pixels.rect(x - 2, topOf(base), width + 4, 1, SNOW.base)
  eachWindow(chalet, (left, y, floor) => {
    if (hasDoor && floor < 3 && Math.abs(left + 2.5 - middle) < (floor < 2 ? 12 : 16)) return
    const glass = glassOf(next, PANES, 0.66)
    if (floor < stone) archedWindow(pixels, left, y + 1, glass, 5, 6)
    else shutteredWindow(pixels, left, y, glass, shutters.base, shutters.dark)
  }, { step: 8, margin: 4 })
  for (let floor = stone + 1; floor < floors; floor += 2) balcony(pixels, x - 3, GROUND - floor * FLOOR - 1, width + 6)
  /* Windows of the attic, one row less wide than the other. */
  for (let row = 0; row * 12 + 14 < (width / 2) * slope; row++) {
    const y = top - 10 - row * 11
    const half = Math.floor((width / 2 - (row * 11 + 16) / slope) / 9)
    for (let column = -half; column <= half; column++) archedWindow(pixels, Math.round(middle + column * 9) - 2, y, glassOf(next, PANES, 0.75), 5, 7)
  }
  gableRoof(pixels, x, top, width, slope)
}

/** The stair tower, under a steep roof. */
function drawTurret(pixels: Pixels, next: () => number): void {
  const { x, width } = TURRET
  const top = topOf(TURRET)
  const middle = x + width / 2
  wall(pixels, TURRET)
  eachWindow(TURRET, (left, y) => archedWindow(pixels, left, y + 1, glassOf(next, PANES, 0.7), 4, 5), { size: 4, step: 8, margin: 3 })
  pixels.rect(x - 1, top + 1, width + 2, 12, CARVED.base).rect(x + width - 6, top + 1, 7, 12, CARVED.dark).rect(x - 1, top + 12, width + 2, 1, CARVED.light)
  for (const arch of [3, 10, 17]) archedWindow(pixels, x + arch, top + 3, PANES.bright, 5, 8)
  pixels.polygon([[x - 4, top + 2], [middle, top - 44], [x + width + 4, top + 2]], SNOW.base).polygon([[middle, top - 44], [x + width + 4, top + 2], [middle + 3, top + 2]], SNOW.dark).polygon([[x - 4, top + 2], [middle, top - 44], [x + 2, top + 2]], SNOW.light)
  for (const [left, y, length] of [[middle - 3, top - 12, 7], [middle + 3, top - 22, 4], [middle - 4, top - 25, 4], [middle + 5, top - 7, 6]]) pixels.rect(left, y, length, 2, CARVED.dark)
  pixels.rect(middle, top - 51, 1, 9, '#e8b860').rect(middle + 1, top - 51, 6, 3, '#c04c44')
}

/** A string between two valleys, with its two cabins. */
function drawCableCar(brush: Parameters<TitlePicture['drawBehind']>[0]): void {
  const heightAt = (x: number) => 232 - x * 0.27 + 10 * Math.sin((x / WIDTH) * Math.PI)
  for (let x = 0; x < WIDTH; x++) brush.fill('cable', x, heightAt(x), 1, 1)
  for (const x of [34, 238]) brush.picture('cabin', x, heightAt(x + 10) - 1, 1)
}

/** Three balls of snow, a hat and a scarf. */
function drawSnowman(pixels: Pixels, x: number, foot: number): void {
  pixels.ellipse(x + 2, foot, 15, 2, '#5c5c8c')
  for (const [y, radius] of [[foot - 9, 11], [foot - 24, 8], [foot - 36, 6]]) pixels.ellipse(x, y, radius, radius * 0.94, SNOW.dark).ellipse(x - radius * 0.16, y - 0.5, radius * 0.84, radius * 0.86, SNOW.base).ellipse(x - radius * 0.3, y - radius * 0.2, radius * 0.56, radius * 0.58, '#f4ecf4')
  pixels.rect(x - 6, foot - 42, 13, 2, IRON).rect(x - 4, foot - 50, 9, 8, IRON).rect(x - 4, foot - 44, 9, 2, '#b04840')
  pixels.rect(x - 7, foot - 31, 14, 3, '#c04c44').rect(x + 3, foot - 29, 4, 9, '#a03c3c').rect(x - 7, foot - 31, 14, 1, '#e07060')
  pixels.rect(x - 4, foot - 38, 1, 2, IRON).rect(x + 1, foot - 38, 1, 2, IRON).rect(x - 5, foot - 35, 5, 1, '#f09040').rect(x - 3, foot - 34, 3, 1, '#d07030')
  for (const button of [26, 22, 18]) pixels.rect(x - 2, foot - button, 2, 2, IRON)
  pixels.line(x + 7, foot - 26, x + 17, foot - 34, CARVED.base).line(x + 14, foot - 32, x + 18, foot - 30, CARVED.base).line(x - 8, foot - 25, x - 17, foot - 31, CARVED.base)
}

/** A pair of skis and their sticks, planted in the snow. */
function drawSkis(pixels: Pixels, x: number, foot: number): void {
  pixels.ellipse(x + 7, foot, 12, 2, '#5c5c8c')
  for (const stick of [x - 3, x + 17]) pixels.rect(stick, foot - 34, 1, 34, IRON).rect(stick - 1, foot - 34, 3, 5, '#c04c44').rect(stick - 2, foot - 6, 5, 1, IRON)
  for (const ski of [x, x + 8]) {
    pixels.rect(ski, foot - 50, 5, 50, '#d8583c').rect(ski, foot - 50, 1, 50, '#f09070').rect(ski + 4, foot - 48, 1, 48, '#903834')
    pixels.rect(ski + 1, foot - 52, 3, 2, '#d8583c').rect(ski, foot - 40, 5, 3, SNOW.light).rect(ski, foot - 35, 5, 1, SNOW.light).rect(ski, foot - 24, 5, 7, IRON).rect(ski + 1, foot - 23, 3, 2, '#8c8494')
  }
  pixels.rect(x - 4, foot - 2, 24, 3, SNOW.base).rect(x - 2, foot - 3, 19, 1, SNOW.light)
}

export const MOUNTAIN: TitlePicture = {
  tick: at(20, 50),
  drawBehind(brush, moment) {
    drawHeavens(brush, moment, { up: 60, band: 10 })
    brush.picture('farRange', -480, GROUND - 292, 1)
    brush.picture('range', -1232, GROUND - 290, 1)
    brush.picture('ridge', -640, GROUND - 176, 1)
    brush.picture('vale', -250, GROUND - 128, 1, { haze: { ink: 'haze2', top: 0, bottom: 0.2 } })
    for (const x of [-120, 60]) brush.picture('mist/1', x - 300, GROUND - 170, 1)
    drawCableCar(brush)
    at1(brush, 'fir/1', 38, GROUND)
    at1(brush, 'fir/2', 204, GROUND)
  },
  drawBuildings({ pixels }) {
    const next = random(53)
    chimney(pixels, 14, 262, 30)
    drawChalet(pixels, LEFT, next)
    chimney(pixels, 276, 280, 30)
    drawChalet(pixels, RIGHT, next)
    drawTurret(pixels, next)
    chimney(pixels, 108, 226, 40)
    drawChalet(pixels, GRAND, next)
    /* The door, its two lamps and its canopy. */
    pixels.rect(130, GROUND - 18, 16, 18, CARVED.deep).rect(131, GROUND - 17, 14, 17, PANES.warm).rect(131, GROUND - 15, 14, 6, PANES.bright).rect(137, GROUND - 17, 2, 17, CARVED.base)
    pixels.polygon([[122, GROUND - 17], [138, GROUND - 27], [154, GROUND - 17]], SNOW.light).polygon([[138, GROUND - 27], [154, GROUND - 17], [146, GROUND - 17]], SNOW.dark).rect(124, GROUND - 17, 28, 2, CARVED.base)
  },
  drawFront(brush) {
    const { pixels } = brush
    brush.fill('snow', 0, GROUND, WIDTH, 2)
    brush.fill('snowMiddle', 0, GROUND + 2, WIDTH, 12)
    brush.fill('snowShade', 0, GROUND + 14, WIDTH, HEIGHT)
    const next = random(3)
    for (let dash = 0; dash < 90; dash++) brush.fill('pool', next() * WIDTH, GROUND + 3 + next() * 22, 6 + next() * 16, 1)
    for (let dash = 0; dash < 30; dash++) brush.fill('snow', next() * WIDTH, GROUND + 4 + next() * 22, 5 + next() * 12, 1)
    for (const [x, glow, isFlipped] of [[48, 9.5, true], [214, 22.5, false]] as const) {
      at1(brush, 'lamp', x, GROUND + 6, isFlipped)
      shine(pixels, x + glow, GROUND - 69, 16, '#ffc070', 0.14)
    }
    at1(brush, 'fir/1', -44, GROUND + 14)
    at1(brush, 'fir/1', 254, GROUND + 14, true)
    const [light, shadow] = ['#c8b8c8', '#5c5c8c']
    drawSkis(pixels, 30, GROUND + 20)
    adult(pixels, { id: 'parka', x: 62, foot: GROUND + 20, isFlipped: true }, light, shadow)
    drawSnowman(pixels, 172, GROUND + 22)
    child(pixels, { id: 'raincoat', x: 150, foot: GROUND + 23, gesture: 'play', isFlipped: true }, light, shadow)
    adult(pixels, { id: 'hiker', x: 240, foot: GROUND + 21 }, light, shadow)
  },
}
