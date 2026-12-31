import { drawHeavens, drawLandscape } from '../../../../src/render/places/scenery.ts'
import { at } from '../../../../src/sim/time.ts'
import { tones } from '../../colors.ts'
import { random, type Pixels } from '../../engine.ts'
import { sedan } from '../street.ts'
import { FLOOR, GROUND, HEIGHT, WIDTH, adult, archedWindow, at1, awning, balustrade, block, eachWindow, glassOf, shine, topOf, umbrella, under, wall, type Building, type TitlePicture } from './kit.ts'

/** The night of the streets, between the moon on the left and the lamps below. */
const lit = under('#a89ca8')
const PANES = { bright: '#ffd68c', warm: '#f0a850', dark: '#1c2c3a' }
const GOLD = { base: '#d8a04c', light: '#ffd68c', dark: '#8a5c34' }
const IRON = '#1a1a22'
const [IVORY, CLARET, MINT] = [lit('#f4e2c0'), lit('#c03c44'), lit('#5cc0a0')]

const SAND: Building = { x: -20, width: 42, floors: 15, paint: lit('#c89058') }
const BRICK: Building = { x: 30, width: 58, floors: 19, paint: lit('#c0583c') }
const HOTEL: Building = { x: 197, width: 48, floors: 15, paint: lit('#d88c84') }
const PLUM: Building = { x: 251, width: 50, floors: 22, paint: lit('#8a5078') }

/** The one that dominates: a teal tower that narrows in three steps, then its crown and its spire. */
const DECO = { middle: 142, paint: lit('#3c9c94'), tiers: [{ half: 41, floors: 20 }, { half: 32, floors: 5 }, { half: 23, floors: 3 }] }

function drawDeco(pixels: Pixels, next: () => number): void {
  const { middle, paint, tiers } = DECO
  let foot = GROUND
  for (const { half, floors } of tiers) {
    const tier: Building = { x: middle - half, width: half * 2, floors, paint, foot }
    const top = topOf(tier)
    wall(pixels, tier, false)
    eachWindow(tier, (x, y, floor) => {
      if ((foot === GROUND && floor < 2) || floor === floors - 1) return
      pixels.rect(x, y + 1, 4, 5, glassOf(next, PANES, 0.6)).rect(x, y + 6, 4, 2, paint.dark).rect(x + 1, y + 6, 2, 1, paint.light)
    }, { step: 7, size: 4, margin: 6 })
    /* Ivory piers run from the foot to the top, and pass it a little. */
    for (let x = tier.x + 4; x < tier.x + tier.width - 5; x += 7) pixels.rect(x, top - 2, 1, foot - top + 2, IVORY.base)
    pixels.rect(tier.x - 1, top, tier.width + 2, 2, GOLD.base).rect(tier.x - 1, top, tier.width - 4, 1, GOLD.light)
    for (let x = tier.x + 5; x + 6 < tier.x + tier.width - 4; x += 7) pixels.map(x, top + 3, ['..a..', '.aba.', 'abcba'], { a: GOLD.base, b: paint.dark, c: GOLD.light })
    foot = top
  }
  /* The crown: fans of light, one above the other. */
  for (const [half, height] of [[17, 7], [12, 7], [7, 7]]) {
    block(pixels, middle - half, foot - height, half * 2, height, paint, { shade: 4, corners: [2, 1] })
    for (let ray = -half + 4; ray < half - 3; ray += 5) pixels.polygon([[ray + middle - 1, foot], [ray + middle + 1, foot - height + 1], [ray + middle + 3, foot]], '#ffd68c')
    foot -= height
  }
  pixels.polygon([[middle - 3, foot], [middle, foot - 16], [middle + 3, foot]], IVORY.base).polygon([[middle, foot - 16], [middle + 3, foot], [middle + 1, foot]], IVORY.dark).rect(middle, foot - 22, 1, 8, GOLD.light)
  shine(pixels, middle + 0.5, foot - 22, 6, '#ffb070', 0.2)
  pixels.rect(middle, foot - 23, 1, 2, '#ff6a48')
  /* The hall: two floors of gilded doors under a canopy. */
  for (const x of [-31, -20, -9, 2, 13, 24]) pixels.rect(middle + x, GROUND - 14, 8, 14, GOLD.dark).rect(middle + x + 1, GROUND - 13, 6, 13, '#ffd68c').rect(middle + x + 3, GROUND - 13, 1, 13, GOLD.base).rect(middle + x + 1, GROUND - 10, 6, 1, GOLD.base)
  pixels.rect(middle - 24, GROUND - 17, 48, 3, CLARET.base).rect(middle - 24, GROUND - 17, 48, 1, CLARET.light)
  for (let x = -22; x < 24; x += 4) pixels.dot(middle + x, GROUND - 14, '#ffe4a0')
}

function drawBrick(pixels: Pixels, next: () => number): void {
  const { x, width, paint } = BRICK
  const top = topOf(BRICK)
  wall(pixels, BRICK, false)
  for (let brick = 0; brick < 150; brick++) pixels.rect(x + 2 + next() * (width - 10), top + next() * 150, 2, 1, next() < 0.6 ? paint.dark : paint.light)
  eachWindow(BRICK, (left, y, floor) => {
    if (floor < 2) return
    if (left > x + 27 && left < x + 40) pixels.rect(left, y + 1, 5, 5, glassOf(next, PANES, 0.5))
    else pixels.rect(left, y + 1, 5, 1, IVORY.dark).rect(left, y + 2, 5, 4, glassOf(next, PANES, 0.5)).rect(left + 2, y + 2, 1, 4, paint.dark).rect(left, y + 6, 5, 1, IVORY.base)
  }, { step: 8 })
  /* Stairs for fires, down to the second floor. */
  for (let floor = 2; floor < BRICK.floors - 1; floor++) {
    const y = GROUND - floor * FLOOR
    pixels.rect(x + 28, y - 1, 15, 1, IRON)
    if (floor > 2 && floor % 2) pixels.line(x + 30, y, x + 39, y + 7, IRON)
  }
  pixels.rect(x - 2, top - 3, width + 4, 2, IVORY.base).rect(x - 2, top - 3, width - 2, 1, IVORY.light).rect(x - 1, top - 1, width + 2, 2, paint.dark)
  for (let tooth = x; tooth < x + width; tooth += 4) pixels.rect(tooth, top - 1, 2, 2, IVORY.dark)
  /* Water tank. */
  const [tank, base] = [x + 9, top - 3]
  pixels.line(tank + 1, base - 8, tank, base, IRON).line(tank + 14, base - 8, tank + 15, base, IRON).rect(tank + 7, base - 8, 1, 8, IRON).line(tank + 1, base - 1, tank + 14, base - 7, IRON)
  const wood = lit('#a87850')
  block(pixels, tank, base - 22, 16, 14, wood, { shade: 5 })
  for (const hoop of [19, 14, 10]) pixels.rect(tank, base - hoop, 16, 1, wood.deep)
  pixels.polygon([[tank - 2, base - 22], [tank + 8, base - 31], [tank + 18, base - 22]], wood.dark).polygon([[tank - 2, base - 22], [tank + 8, base - 31], [tank + 8, base - 22]], wood.base)
  pixels.rect(x + 38, base - 8, 10, 8, paint.dark).rect(x + 38, base - 8, 10, 1, paint.light).rect(x + 41, base - 5, 3, 5, '#f0a850')
}

/** A pink hotel under a copper roof, a neon cup above it. */
function drawHotel(pixels: Pixels, next: () => number): void {
  const { x, width } = HOTEL
  const top = topOf(HOTEL)
  wall(pixels, HOTEL)
  eachWindow(HOTEL, (left, y, floor) => {
    if (floor < 2) return
    archedWindow(pixels, left, y + 1, glassOf(next, PANES, 0.62), 4, 5)
    if (floor % 3 === 1) pixels.rect(left - 1, y + 5, 6, 1, IVORY.light).rect(left - 1, y + 6, 6, 1, IVORY.dark)
  }, { size: 4 })
  const copper = lit('#5cae94')
  pixels.rect(x - 2, top - 2, width + 4, 2, IVORY.base).polygon([[x, top - 2], [x + 5, top - 14], [x + width - 5, top - 14], [x + width, top - 2]], copper.base).polygon([[x + width - 7, top - 2], [x + width - 9, top - 14], [x + width - 5, top - 14], [x + width, top - 2]], copper.dark).rect(x + 5, top - 14, width - 10, 1, copper.rim)
  for (const dormer of [7, 18, 29]) pixels.rect(x + dormer, top - 11, 7, 9, IVORY.dark).rect(x + dormer + 1, top - 10, 5, 8, '#ffd68c').rect(x + dormer + 3, top - 10, 1, 8, IVORY.dark).rect(x + dormer - 1, top - 12, 9, 1, IVORY.light)
  const [cup, foot] = [x + 13, top - 14]
  for (const post of [2, 16]) pixels.rect(cup + post, foot - 5, 1, 5, IRON)
  pixels.line(cup + 2, foot - 1, cup + 16, foot - 5, IRON)
  shine(pixels, cup + 9, foot - 15, 19, '#ff6a78', 0.13)
  pixels.outline(cup + 2, foot - 15, 14, 10, '#ff8c84').rect(cup + 2, foot - 6, 1, 1, '#2c2030').rect(cup + 15, foot - 6, 1, 1, '#2c2030').rect(cup + 16, foot - 13, 4, 1, '#ff8c84').rect(cup + 19, foot - 13, 1, 5, '#ff8c84').rect(cup + 16, foot - 9, 4, 1, '#ff8c84').rect(cup, foot - 4, 19, 1, '#ffd68c')
  for (const steam of [5, 9, 13]) pixels.map(cup + steam, foot - 24, ['.a', 'a.', 'a.', '.a', '.a', 'a.'], { a: '#8cf0d4' })
}

function drawEdges(pixels: Pixels, next: () => number): void {
  const [sandTop, plumTop] = [topOf(SAND), topOf(PLUM)]
  wall(pixels, SAND)
  eachWindow(SAND, (x, y, floor) => floor > 1 && pixels.rect(x, y + 2, 4, 4, glassOf(next, PANES, 0.55)).rect(x, y + 6, 4, 1, IVORY.dark), { size: 4 })
  pixels.rect(SAND.x, sandTop - 2, SAND.width + 2, 2, SAND.paint.light)
  balustrade(pixels, SAND.x, sandTop - 7, SAND.width, SAND.paint)
  wall(pixels, PLUM, false)
  eachWindow(PLUM, (x, y, floor) => floor > 1 && pixels.rect(x, y + 2, 6, 4, glassOf(next, PANES, 0.5)).rect(x + 3, y + 2, 1, 4, PLUM.paint.dark), { step: 9, size: 6 })
  pixels.rect(PLUM.x - 1, plumTop, PLUM.width, 2, PLUM.paint.light)
  block(pixels, PLUM.x + 8, plumTop - 16, 40, 16, PLUM.paint)
  for (const x of [13, 22]) pixels.rect(PLUM.x + x, plumTop - 11, 6, 8, '#f0a850')
  pixels.rect(PLUM.x + 7, plumTop - 17, 40, 1, PLUM.paint.rim).rect(PLUM.x + 19, plumTop - 38, 1, 21, '#4a5460').rect(PLUM.x + 17, plumTop - 28, 5, 1, '#4a5460').rect(PLUM.x + 19, plumTop - 40, 1, 2, '#ff6a48')
}

/** Shops of the ground floors: a bright window under a striped cloth. */
function drawShops(pixels: Pixels): void {
  for (const [x, width, cloth] of [[SAND.x + 4, 32, MINT], [BRICK.x + 4, 22, CLARET], [BRICK.x + 29, 22, CLARET], [HOTEL.x + 4, 38, MINT], [PLUM.x + 4, 40, CLARET]] as const) {
    pixels.rect(x, GROUND - 11, width, 11, IRON).rect(x + 1, GROUND - 10, width - 2, 10, '#f0a850').rect(x + 1, GROUND - 8, width - 2, 3, '#ffd68c')
    for (let post = x + 7; post < x + width - 3; post += 7) pixels.rect(post, GROUND - 10, 1, 10, IRON)
    awning(pixels, x - 1, GROUND - 13, width + 2, [cloth, IVORY], 5)
  }
}

/** The wet street: each light above falls in it, in broken lines. */
function drawStreet(brush: Parameters<TitlePicture['drawBuildings']>[0]): void {
  const { pixels } = brush
  brush.fill('kerb', 0, GROUND, WIDTH, 1)
  pixels.rect(0, GROUND + 1, WIDTH, 6, '#2c3440').rect(0, GROUND + 7, WIDTH, 1, '#4c545c').rect(0, GROUND + 8, WIDTH, HEIGHT - GROUND, '#161e28')
  const next = random(7)
  for (let joint = 6; joint < WIDTH; joint += 18) pixels.line(joint, GROUND + 1, joint - 3, GROUND + 6, '#222a36')
  for (let dash = 0; dash < 60; dash++) pixels.rect(next() * WIDTH - 8, GROUND + 9 + next() * 19, 8 + next() * 16, 1, next() < 0.3 ? '#4c989048' : '#a8643c50')
  /* Under each lamp, shop or sign: long close to it, then shorter and further apart. */
  for (const [middle, half, color] of [[8, 14, '#e8a45a80'], [59, 22, '#e8a45a80'], [97, 9, '#ffd690a0'], [142, 30, '#f0b46488'], [221, 18, '#e8848c80'], [272, 16, '#e8a45a80']] as const) {
    for (let row = 0; row < 19; row += 1 + Math.floor(next() * 2)) {
      const reach = half * (1 - row / 26)
      for (let part = 0; part < half / 10; part++) if (next() < 0.8 - row * 0.02) pixels.rect(middle - reach + next() * reach * 1.4, GROUND + 9 + row, 3 + next() * reach * 0.6, 1, color)
    }
  }
}

/** Two globes of light on an iron post. */
function streetLamp(pixels: Pixels, x: number): void {
  const [top, foot] = [GROUND - 44, GROUND + 5]
  pixels.rect(x, top, 1, foot - top, '#48505a').rect(x + 1, top, 1, foot - top, IRON).rect(x - 1, foot - 8, 4, 8, IRON).rect(x - 2, foot - 2, 6, 2, IRON).rect(x - 6, top + 3, 14, 1, IRON)
  for (const globe of [x - 6, x + 8]) {
    shine(pixels, globe, top - 1, 13, '#ffc070', 0.14)
    pixels.ellipse(globe, top - 1, 3, 3, '#ffe4a8').ellipse(globe - 0.5, top - 1.5, 1.5, 1.5, '#fff8e0')
  }
}

export const CITY: TitlePicture = {
  tick: at(22, 10),
  frontTick: at(16, 40),
  extras: (picture) => ({ taxi: sedan(picture, 'ochre', true) }),
  drawBehind(brush, moment) {
    drawHeavens(brush, moment, { up: -40, band: 14 })
    drawLandscape(brush, moment, 'skyline/far', 0.1, { ink: 'haze0', top: 0, bottom: 0.72 }, -400)
    drawLandscape(brush, moment, 'skyline/mid', 0.2, { ink: 'haze1', top: 0, bottom: 0.5 }, -285)
    drawLandscape(brush, moment, 'skyline/near', 0.3, { ink: 'haze2', top: 0, bottom: 0.3 }, -120)
  },
  drawBuildings(brush) {
    const next = random(41)
    drawEdges(brush.pixels, next)
    drawBrick(brush.pixels, next)
    drawDeco(brush.pixels, next)
    drawHotel(brush.pixels, next)
    drawShops(brush.pixels)
    drawStreet(brush)
  },
  drawFront(brush) {
    const { pixels } = brush
    streetLamp(pixels, 92)
    at1(brush, 'taxi', 152, GROUND + 25)
    for (let check = 0; check < 46; check++) pixels.rect(181 + check, GROUND + 9 + (Math.floor(check / 2) % 2), 1, 1, check % 4 < 2 ? '#1a1a22' : '#f4e2c0')
    for (const [id, x, isFlipped] of [['trenchCoat', 36, true], ['tealCoat', 54, true], ['greenSuit', 108, false]] as const) adult(pixels, { id, x, foot: GROUND + 20, isFlipped }, '#dcc0b4', '#0c121a')
    umbrella(pixels, 45, GROUND - 28, tones('#e09a3c'), IRON)
  },
}
