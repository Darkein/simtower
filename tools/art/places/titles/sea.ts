import { drawHeavens } from '../../../../src/render/places/scenery.ts'
import { at } from '../../../../src/sim/time.ts'
import { random, type Pixels } from '../../engine.ts'
import { bicycle } from '../oldTown.ts'
import { FLOOR, GROUND, HEIGHT, WIDTH, adult, archedWindow, at1, awning, balustrade, block, bulbs, child, eachWindow, glassOf, shutteredWindow, topOf, under, wall, type Building, type TitlePicture } from './kit.ts'

/** The last sun, low over the water on the right. */
const lit = under('#f0c0a0')
const PANES = { bright: '#ffe09c', warm: '#f4b060', dark: '#6c5468' }
const [WHITE, PEACH, CORAL, TEAL, SUNNY, NAVY] = [lit('#fff2e0'), lit('#f8c8a0'), lit('#e06850'), lit('#4ca8a0'), lit('#f4c05c'), lit('#4c6490')]
const WOOD = lit('#a87850')

const PINK: Building = { x: -22, width: 66, floors: 7, paint: lit('#ec9484'), lit: 'right' }
const GRAND: Building = { x: 60, width: 92, floors: 12, paint: WHITE, lit: 'right', corners: [6, 4, 2, 2, 1, 1] }
const ROTUNDA: Building = { x: 146, width: 32, floors: 14, paint: PEACH, lit: 'right', shade: 7 }
const AQUA: Building = { x: 196, width: 60, floors: 8, paint: lit('#8cc8b8'), lit: 'right', corners: [4, 2, 1, 1] }
const CREAM: Building = { x: 262, width: 40, floors: 6, paint: lit('#f4dc9c'), lit: 'right' }

/** A long balcony: its slab, its rail, flowers along it and a bathing towel here and there. */
function balcony(pixels: Pixels, x: number, y: number, width: number, next: () => number): void {
  pixels.rect(x, y, width, 1, WHITE.rim).rect(x, y + 3, width, 1, WHITE.dark).rect(x, y + 1, width, 2, WHITE.light)
  for (let place = x + 3; place < x + width - 6; place += 11) {
    const [kind, left] = [next(), place + Math.floor(next() * 4)]
    if (kind < 0.3) pixels.rect(left, y, 6, 1, '#7c8c4c').rect(left + 1, y, 2, 1, '#e06880').rect(left + 4, y, 1, 1, '#e06880')
    else if (kind < 0.36) pixels.rect(left, y, 3, 4, [TEAL, SUNNY, CORAL][place % 3].base)
  }
}

function drawGrand(pixels: Pixels, next: () => number): void {
  const { x, width } = GRAND
  const top = topOf(GRAND)
  wall(pixels, GRAND, false)
  eachWindow(GRAND, (left, y, floor, column) => {
    if (left + 5 > ROTUNDA.x - 2 || floor < 2) return
    pixels.rect(left, y + 1, 5, 4, glassOf(next, PANES, 0.5)).rect(left, y, 5, 1, WHITE.dark)
    if (column % 3 === 1) pixels.rect(left - 1, y, 7, 1, CORAL.light).rect(left - 1, y + 1, 7, 1, CORAL.base)
  }, { step: 8, margin: 4 })
  for (let floor = 2; floor < GRAND.floors; floor++) balcony(pixels, x + 5, GROUND - floor * FLOOR - 3, width - 14, next)
  /* The terrace on the roof, under its parasols. */
  balustrade(pixels, x + 6, top - 5, width - 14, WHITE)
  for (const [place, cloth] of [[16, CORAL], [38, SUNNY], [60, TEAL]] as const) {
    pixels.rect(x + place, top - 12, 1, 9, WOOD.dark).polygon([[x + place - 8, top - 10], [x + place, top - 16], [x + place + 9, top - 10]], cloth.base).polygon([[x + place + 1, top - 15], [x + place + 9, top - 10], [x + place + 4, top - 10]], cloth.rim)
  }
}

/** The round corner of the hotel, towards the sun, under its dome. */
function drawRotunda(pixels: Pixels, next: () => number): void {
  const { x, width } = ROTUNDA
  const top = topOf(ROTUNDA)
  const middle = x + width / 2
  wall(pixels, ROTUNDA)
  eachWindow(ROTUNDA, (left, y, floor) => floor > 1 && archedWindow(pixels, left, y + 1, glassOf(next, PANES, 0.7), 4, 5), { size: 4, step: 7, margin: 1 })
  pixels.rect(x - 2, top - 2, width + 4, 3, WHITE.base).rect(x - 2, top - 2, width + 4, 1, WHITE.rim)
  block(pixels, x + 3, top - 12, width - 6, 10, WHITE, { lit: 'right', shade: 5 })
  for (let arch = x + 6; arch < x + width - 6; arch += 6) archedWindow(pixels, arch, top - 10, PANES.bright, 4, 8)
  pixels.rect(x + 1, top - 14, width - 2, 2, WHITE.light)
  for (let row = 0; row < 14; row++) {
    const half = Math.round(14 * Math.sqrt(1 - ((row + 0.5) / 14) ** 2))
    pixels.rect(middle - half, top - 15 - row, half * 2, 1, CORAL.base).rect(middle - half, top - 15 - row, Math.round(half * 0.6), 1, CORAL.dark).rect(middle + Math.round(half * 0.5), top - 15 - row, Math.round(half * 0.3), 1, CORAL.rim)
  }
  pixels.rect(middle - 2, top - 31, 4, 3, WHITE.light).rect(middle, top - 37, 1, 6, WOOD.dark).polygon([[middle + 1, top - 37], [middle + 10, top - 34.5], [middle + 1, top - 32]], CORAL.base)
}

function drawNeighbours(pixels: Pixels, next: () => number): void {
  const [pinkTop, aquaTop, creamTop] = [topOf(PINK), topOf(AQUA), topOf(CREAM)]
  wall(pixels, PINK)
  eachWindow(PINK, (left, y, floor) => {
    if (floor < 2) return
    shutteredWindow(pixels, left, y, glassOf(next, PANES, 0.5), WHITE.base, WHITE.rim)
    if (floor % 2 === 0) pixels.rect(left - 1, y + 6, 7, 1, WHITE.light)
  }, { margin: 3 })
  pixels.rect(PINK.x, pinkTop - 2, PINK.width + 2, 2, WHITE.light)
  /* A pergola where one dines. */
  for (const post of [2, 15, 28, 41]) pixels.rect(post, pinkTop - 14, 1, 12, WOOD.dark)
  pixels.rect(-2, pinkTop - 15, 46, 2, WOOD.base).rect(-2, pinkTop - 15, 46, 1, WOOD.rim)
  for (let leaf = 0; leaf < 24; leaf++) pixels.rect(-2 + next() * 44, pinkTop - 17 + next() * 4, 3, 2, leaf % 3 ? '#7c8c4c' : '#e06880')
  bulbs(pixels, [2, pinkTop - 12], [28, pinkTop - 12], WOOD.dark)
  bulbs(pixels, [28, pinkTop - 12], [41, pinkTop - 12], WOOD.dark)

  wall(pixels, AQUA, false)
  eachWindow(AQUA, (left, y, floor) => {
    if (floor < 2) return
    pixels.rect(left, y + 2, 5, 4, glassOf(next, PANES, 0.55)).rect(left, y + 6, 5, 1, WHITE.light)
    if (floor % 2) awning(pixels, left - 1, y, 7, [SUNNY, WHITE], 3)
  }, { step: 9, margin: 3 })
  for (let floor = 1; floor < AQUA.floors; floor++) pixels.rect(AQUA.x + 5, GROUND - floor * FLOOR - 1, AQUA.width - 5, 1, AQUA.paint.dark)
  pixels.rect(AQUA.x + 3, aquaTop - 1, AQUA.width - 6, 1, WHITE.light)
  /* A diving board over the pool of the roof. */
  pixels.rect(AQUA.x + 8, aquaTop - 5, 44, 4, WHITE.base).rect(AQUA.x + 9, aquaTop - 5, 42, 2, '#7cd0c4').rect(AQUA.x + 16, aquaTop - 5, 8, 1, '#d8f4dc').rect(AQUA.x + 8, aquaTop - 3, 44, 1, WHITE.light)
  pixels.rect(AQUA.x + 46, aquaTop - 16, 1, 12, WHITE.dark).rect(AQUA.x + 49, aquaTop - 16, 1, 12, WHITE.dark).rect(AQUA.x + 39, aquaTop - 17, 12, 1, WHITE.rim)
  for (let step = 14; step > 5; step -= 3) pixels.rect(AQUA.x + 46, aquaTop - step, 4, 1, WHITE.dark)

  wall(pixels, CREAM)
  eachWindow(CREAM, (left, y, floor) => floor > 1 && shutteredWindow(pixels, left, y, glassOf(next, PANES, 0.5), NAVY.base, NAVY.light), { margin: 2 })
  pixels.polygon([[CREAM.x - 4, creamTop], [CREAM.x + 6, creamTop - 12], [CREAM.x + 40, creamTop - 12], [CREAM.x + 40, creamTop]], CORAL.dark).rect(CREAM.x - 4, creamTop - 1, 44, 1, CORAL.light)
}

function drawShops(pixels: Pixels): void {
  for (const [x, width, cloth] of [[PINK.x + 8, 54, TEAL], [GRAND.x + 7, 76, CORAL], [AQUA.x + 8, 46, NAVY], [CREAM.x + 7, 40, CORAL]] as const) {
    pixels.rect(x, GROUND - 9, width, 9, '#f4b060').rect(x, GROUND - 7, width, 3, '#ffe09c')
    for (let post = x; post < x + width; post += 8) pixels.rect(post, GROUND - 9, 2, 9, WHITE.dark)
    awning(pixels, x - 2, GROUND - 13, width + 4, [cloth, WHITE], 6)
  }
  const middle = ROTUNDA.x + ROTUNDA.width / 2
  archedWindow(pixels, middle - 7, GROUND - 14, WHITE.light, 16, 14)
  archedWindow(pixels, middle - 5, GROUND - 12, '#ffe09c', 12, 12)
  pixels.rect(middle, GROUND - 12, 1, 12, WOOD.base)
}

/** The ice cream cart, its two wheels and its striped parasol. */
function drawCart(pixels: Pixels, x: number, foot: number): void {
  const mint = lit('#a8e0c8')
  pixels.ellipse(x + 20, foot, 24, 2, '#3c3038')
  pixels.rect(x + 20, foot - 48, 1, 34, WOOD.dark)
  for (let gore = 0; gore < 6; gore++) pixels.polygon([[x - 2 + gore * 7.6, foot - 42], [x + 20, foot - 53], [x + 20.6, foot - 53], [x + 5.6 + gore * 7.6, foot - 42]], (gore % 2 ? WHITE : TEAL)[gore < 2 ? 'dark' : gore < 4 ? 'base' : 'light'])
  for (let edge = 0; edge < 12; edge++) pixels.rect(x - 2 + edge * 3.8, foot - 42, 3, 2, (Math.floor(edge / 2) % 2 ? WHITE : TEAL).base)
  pixels.rect(x, foot - 23, 40, 17, mint.base).rect(x, foot - 23, 5, 17, mint.dark).rect(x + 38, foot - 23, 2, 17, mint.rim).rect(x - 1, foot - 25, 42, 2, WHITE.light).rect(x, foot - 10, 40, 2, WHITE.base)
  for (const [index, scoop] of ['#f4a0a8', '#fff0d0', '#a86848', '#c8dc8c'].entries()) pixels.ellipse(x + 8 + index * 7, foot - 26, 3, 2.4, scoop)
  pixels.polygon([[x + 16, foot - 17], [x + 24, foot - 17], [x + 20, foot - 9]], '#d89850').ellipse(x + 20, foot - 18.5, 4, 3, '#f4a0a8').rect(x + 19, foot - 21, 1, 1, '#fff0d0')
  pixels.rect(x - 8, foot - 21, 8, 1, WOOD.dark)
  for (const wheel of [x + 8, x + 32]) pixels.ellipse(wheel, foot - 5, 6, 6, '#3c2c34').ellipse(wheel, foot - 5, 4, 4, WHITE.base).rect(wheel - 4, foot - 6, 8, 1, '#3c2c34').rect(wheel - 1, foot - 9, 1, 8, '#3c2c34').ellipse(wheel, foot - 5, 1.4, 1.4, CORAL.base)
}

export const SEA: TitlePicture = {
  tick: at(20, 5),
  extras: (picture) => ({ cyclist: bicycle(picture, 'teal', 'coral', 'navyDark', 'ochre') }),
  drawBehind(brush, moment) {
    drawHeavens(brush, moment, { up: 116, band: 8 })
    const horizon = GROUND - 116
    at1(brush, 'cloud/1', 24, 120)
    at1(brush, 'cloud/3', 96, 178)
    at1(brush, 'cloud/4', -40, 214)
    for (let band = 0; band < 7; band++) brush.fill(`water${band}`, 0, horizon + band * 11, WIDTH, 80)
    for (let row = 0; row < 4; row++) for (const x of [-30, 180]) brush.picture(`sparkles/${row % 2}`, x + row * 13, horizon + 2 + row * 18, 1)
    at1(brush, 'isle', 60, horizon + 1)
    brush.picture('lightPath/0', 176, horizon + 1, 1)
    at1(brush, 'sailSmall', 32, horizon + 16)
    at1(brush, 'sailSmall', 200, horizon + 13, true)
    brush.picture('beach', -240, GROUND - 48, 1)
    for (const [x, y, step] of [[196, 196, 0], [214, 186, 1], [184, 178, 1], [48, 226, 0]]) brush.picture(`gull/${step}`, x, y, 1)
    for (const [x, y, kind] of [[36, 356, 1], [176, 354, 0], [250, 350, 3]]) at1(brush, `parasol/${kind}`, x, y)
  },
  drawBuildings({ pixels }) {
    const next = random(29)
    drawNeighbours(pixels, next)
    drawGrand(pixels, next)
    drawRotunda(pixels, next)
    drawShops(pixels)
  },
  drawFront(brush) {
    const { pixels } = brush
    brush.fill('promenadeLight', 0, GROUND, WIDTH, 1)
    brush.fill('promenade', 0, GROUND + 1, WIDTH, HEIGHT)
    const next = random(9)
    for (let row = 0; row < 4; row++) for (let slab = 0; slab < WIDTH; slab += 14) brush.fill('promenadeJoint', slab + (row % 2) * 7, GROUND + 5 + row * 7, 13, 1)
    for (let dash = 0; dash < 70; dash++) brush.fill(dash % 2 ? 'pool' : 'halo3', next() * WIDTH, GROUND + 3 + next() * 24, 6 + next() * 16, 1)
    at1(brush, 'palm/0', -48, GROUND + 5)
    at1(brush, 'palm/1', 244, GROUND + 5, true)
    at1(brush, 'cyclist', 34, GROUND + 22)
    drawCart(pixels, 104, GROUND + 22)
    const [light, shadow] = ['#f4cdb4', '#5c4650']
    adult(pixels, { id: 'carer3', x: 95, foot: GROUND + 21, gesture: 'idleSide', isFlipped: true }, light, shadow)
    child(pixels, { id: 'redDress', x: 164, foot: GROUND + 22, gesture: 'play' }, light, shadow)
    adult(pixels, { id: 'panama', x: 216, foot: GROUND + 20 }, light, shadow)
  },
}
