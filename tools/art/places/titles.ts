/**
 * Paints the pictures of the title screen, one per place, 284 × 400, in plain colours.
 * Usage: node tools/art/places/titles.ts <folder>, which receives place-city.png, place-sea.png, place-mountain.png, place-desert.png and place-oldTown.png.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PLACES, PLACE_IDS, type PlaceId } from '../../../src/data/places.ts'
import type { Brush } from '../../../src/render/places/brush.ts'
import { facadeAt } from '../../../src/render/facades.ts'
import { InkColors } from '../../../src/render/places/light.ts'
import { drawHeavens, drawLandscape, type Moment } from '../../../src/render/places/scenery.ts'
import { Viewpoint } from '../../../src/render/places/viewpoint.ts'
import { at } from '../../../src/sim/time.ts'
import { tones } from '../colors.ts'
import { random, type Pixels } from '../engine.ts'
import { encodePng } from '../png.ts'
import { PAINTERS } from './painters.ts'
import { PictureBrush } from './pictureBrush.ts'
import { packSheet } from './sheet.ts'

const [WIDTH, HEIGHT] = [284, 400]
const GROUND = 372
const FLOOR_PX = 3
const HALL_EVERY = 15

interface Tower {
  /** Its width in pixels. */
  tower: number
  /** Darkest and lightest tones of its walls at this hour. */
  walls: { dark: string; face: string; rim: string }
}

interface TitlePicture {
  tick: number
  /** The finished tower, or what paints the buildings of a place that is not made for one. */
  buildings: Tower | ((pixels: Pixels) => void)
  drawBehind(brush: Brush, moment: Moment): void
  drawFront(brush: Brush): void
}

const at1 = (brush: Brush, name: string, x: number, bottom: number, isFlipped = false) =>
  brush.picture(name, x, bottom - brush.sizeOf(name).height, 1, { isFlipped })

const PICTURES: Record<PlaceId, TitlePicture> = {
  city: {
    tick: at(22, 10), buildings: { tower: 92, walls: { dark: '#060f14', face: '#0b1a21', rim: '#2f6068' } },
    drawBehind(brush, moment) {
      drawHeavens(brush, moment, { up: -40, band: 14 })
      drawLandscape(brush, moment, 'skyline/far', 0.1, { ink: 'haze0', top: 0, bottom: 0.72 }, -400)
      drawLandscape(brush, moment, 'skyline/mid', 0.2, { ink: 'haze1', top: 0, bottom: 0.5 }, -285)
      drawLandscape(brush, moment, 'skyline/near', 0.3, { ink: 'haze2', top: 0, bottom: 0.3 }, -120)
    },
    drawFront(brush) {
      brush.fill('kerb', 0, GROUND, WIDTH, 1)
      brush.fill('road', 0, GROUND + 1, WIDTH, HEIGHT - GROUND)
      const next = random(7)
      for (let dash = 0; dash < 90; dash++) {
        const y = GROUND + 3 + Math.floor(next() * 24)
        const isUnderTower = next() < 0.6
        brush.fill(`wet${Math.floor(next() * 3)}`, isUnderTower ? 92 + next() * 88 : next() * WIDTH, y, 5 + next() * 14, 1)
      }
      for (const [x, y, direction] of [[24, 382, 1], [70, 390, -1], [128, 383, 1], [168, 391, -1], [226, 382, 1], [262, 390, -1]]) {
        brush.fill('graphite', x, y - 3, 12, 3)
        brush.fill('graphiteDark', x + 2, y - 5, 7, 2)
        brush.fill('headlight', direction > 0 ? x + 12 : x - 1, y - 2, 1, 1)
        brush.fill('taillight', direction > 0 ? x - 1 : x + 12, y - 2, 1, 1)
        brush.fill('beam', direction > 0 ? x + 13 : x - 13, y - 2, 12, 2)
      }
    },
  },
  sea: {
    tick: at(20, 5), buildings: { tower: 214, walls: { dark: '#1a1a26', face: '#262433', rim: '#c98a62' } },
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
      at1(brush, 'sailSmall', 26, horizon + 16)
      at1(brush, 'sailSmall', 236, horizon + 11, true)
      brush.picture('beach', -240, GROUND - 48, 1)
      for (const [x, y, kind] of [[8, 352, 1], [250, 350, 0], [238, 366, 3], [-10, 372, 2]]) at1(brush, `parasol/${kind}`, x, y)
    },
    drawFront(brush) {
      brush.fill('promenadeLight', 0, GROUND, WIDTH, 1)
      brush.fill('promenade', 0, GROUND + 1, WIDTH, 4)
      brush.fill('road', 0, GROUND + 5, WIDTH, HEIGHT - GROUND)
      const next = random(9)
      for (let dash = 0; dash < 70; dash++) brush.fill(dash % 2 ? 'pool' : 'halo3', 40 + next() * 200, GROUND + 6 + next() * 21, 6 + next() * 16, 1)
      at1(brush, 'palm/1', -34, GROUND + 8)
      at1(brush, 'palm/1', 226, GROUND + 9, true)
    },
  },
  mountain: {
    tick: at(20, 50), buildings: { tower: 152, walls: { dark: '#10141f', face: '#1a2030', rim: '#7d6f8c' } },
    drawBehind(brush, moment) {
      drawHeavens(brush, moment, { up: 60, band: 10 })
      brush.picture('farRange', -480, GROUND - 292, 1)
      brush.picture('range', -1232, GROUND - 290, 1)
      brush.picture('ridge', -640, GROUND - 176, 1)
      brush.picture('vale', -250, GROUND - 128, 1, { haze: { ink: 'haze2', top: 0, bottom: 0.2 } })
      for (const x of [-120, 60]) brush.picture('mist/1', x - 300, GROUND - 170, 1)
    },
    drawFront(brush) {
      brush.fill('snow', 0, GROUND, WIDTH, 2)
      brush.fill('snowMiddle', 0, GROUND + 2, WIDTH, 12)
      brush.fill('snowShade', 0, GROUND + 14, WIDTH, HEIGHT)
      const next = random(3)
      for (let dash = 0; dash < 60; dash++) brush.fill('pool', 70 + next() * 130, GROUND + 3 + next() * 20, 6 + next() * 16, 1)
      at1(brush, 'fir/1', -26, GROUND + 14)
      at1(brush, 'fir/2', 30, GROUND + 6)
      at1(brush, 'fir/1', 222, GROUND + 12, true)
      at1(brush, 'fir/2', 206, GROUND + 5)
    },
  },
  desert: {
    tick: at(20, 14), buildings: { tower: 137, walls: { dark: '#1c1220', face: '#2c1c30', rim: '#e88a5c' } },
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
    drawFront(brush) {
      brush.fill('sandSun', 0, GROUND, WIDTH, 1)
      brush.fill('sand', 0, GROUND + 1, WIDTH, 9)
      brush.fill('sandHalf', 0, GROUND + 10, WIDTH, HEIGHT)
      const next = random(5)
      for (let dash = 0; dash < 90; dash++) brush.fill(next() < 0.5 ? 'sandRipple' : 'sandShade', next() * WIDTH, GROUND + 3 + next() * 24, 8 + next() * 26, 1)
      for (let dash = 0; dash < 60; dash++) brush.fill('pool', 76 + next() * 120, GROUND + 2 + next() * 20, 6 + next() * 16, 1)
      for (const [index, x] of [66, 104, 142].entries()) at1(brush, `dromedary/${index}/${index}`, x, GROUND + 25)
      at1(brush, 'guide/0', 184, GROUND + 25)
      at1(brush, 'palm/1', -44, GROUND + 6)
      at1(brush, 'palm/0', 206, GROUND + 12, true)
    },
  },
  oldTown: {
    tick: at(19, 52), buildings: drawOldTown,
    drawBehind(brush, moment) {
      drawHeavens(brush, moment, { up: 128, band: 7 })
      at1(brush, 'cloud/2', -96, 92)
      at1(brush, 'cloud/4', 150, 150)
      at1(brush, 'cloud/3', -40, 196)
      brush.picture('range', -700, GROUND - 236, 1)
      brush.picture('farHills', -662, GROUND - 262, 1)
      brush.picture('hills', -330, GROUND - 188, 1)
      const next = random(83)
      for (let bird = 0; bird < 190; bird++) {
        const [reach, turn] = [Math.sqrt(next()), bird * 2.4]
        const x = Math.cos(turn) * 62 * reach
        brush.fill('starling', 212 + x, 70 + Math.sin(turn) * 20 * reach + 13 * Math.sin(x / 27), bird % 3 ? 2 : 1, 1)
      }
    },
    drawFront(brush) {
      brush.fill('pavingLight', 0, GROUND, WIDTH, 1)
      brush.fill('paving', 0, GROUND + 1, WIDTH, 6)
      brush.fill('pavingJoint', 0, GROUND + 7, WIDTH, HEIGHT)
      const next = random(5)
      for (let slab = 0; slab < 46; slab++) brush.fill('pavingEdge', next() * WIDTH, GROUND + 9 + Math.floor(next() * 6) * 3, 10 + next() * 20, 1)
      for (let dash = 0; dash < 90; dash++) brush.fill(dash % 2 ? 'pool' : 'halo3', next() * WIDTH, GROUND + 2 + next() * 20, 6 + next() * 14, 1)
      at1(brush, 'vehicle/2', 24, GROUND + 22)
      at1(brush, 'vehicle/1', 206, GROUND + 17, true)
      at1(brush, 'thing/0', 107, GROUND + 26)
    },
  },
}

/** Sizes of the old town in the picture: larger than those of a tower, with a building cut by each edge. */
const OLD = { cell: 2.7, floor: 8 }
const DUSK = '#cc9088'

/** Four of the old buildings on a summer evening, each with its own colour, roof and crown. */
function drawOldTown(pixels: Pixels): void {
  const next = random(47)
  const walls = [
    { x: -26, index: 1 }, { x: 52, index: 2 }, { x: 98, index: 3 }, { x: 193, index: 4 },
  ]
  const tile = { light: '#d0704e', base: '#a44f3e', dark: '#6e3338' }
  for (const { x, index } of walls) {
    const { width: cells, floors } = PLACES.oldTown.outlines![index]
    const [width, height] = [Math.round(cells * OLD.cell), (floors + 1) * OLD.floor]
    const paint = tones(multiply(`#${facadeAt({ place: 'oldTown', size: PLACES.oldTown, outlines: PLACES.oldTown.outlines! }, PLACES.oldTown.outlines![index].x)!.color.toString(16)}`, DUSK))
    const top = GROUND - height
    pixels.rect(x, top, width, height, paint.base).rect(x, top, 2, height, paint.rim).rect(x + width - 5, top, 5, height, paint.dark)
    for (let floor = 0; floor <= floors; floor++) {
      const y = GROUND - (floor + 1) * OLD.floor
      pixels.rect(x, y + OLD.floor - 1, width - 5, 1, paint.dark)
      for (let left = x + 5; left + 5 < x + width - 5; left += 7) {
        const isLit = next() < 0.58
        const glass = isLit ? (next() < 0.5 ? '#ffd68c' : '#f0ac5c') : '#4a3c54'
        if (floor === 0) pixels.rect(left, y + 2, 5, 6, glass).rect(left + 1, y + 1, 3, 1, glass)
        else {
          pixels.rect(left, y + 2, 1, 4, '#3f6650').rect(left + 1, y + 2, 3, 4, glass).rect(left + 4, y + 2, 1, 4, '#2c4c42')
          if (next() < 0.3) pixels.rect(left, y + 6, 5, 1, next() < 0.5 ? '#c8506c' : '#5c7c4c')
        }
      }
    }
    if (index === 3) {
      pixels.rect(x - 2, top - 2, width + 4, 2, paint.light).rect(x - 2, top - 7, width + 4, 1, paint.light)
      for (let post = x; post < x + width; post += 3) pixels.rect(post, top - 6, 1, 4, paint.base)
      for (const statue of [x - 1, x + 11, x + width - 13, x + width - 1]) pixels.rect(statue, top - 13, 2, 6, paint.light).rect(statue, top - 15, 2, 2, paint.rim)
    } else if (index !== 2) {
      pixels.polygon([[x - 3, top], [x + 4, top - 8], [x + width - 4, top - 8], [x + width + 3, top]], tile.base).rect(x + 4, top - 8, width - 8, 1, tile.light).rect(x - 3, top - 1, width + 6, 1, tile.dark)
      for (let line = x; line < x + width; line += 4) pixels.line(line, top - 2, line + 1, top - 7, tile.light)
    }
    const middle = Math.round(x + width / 2)
    if (index === 1) {
      pixels.rect(middle - 6, top - 24, 40, 2, '#5c4038')
      for (let post = middle - 5; post < middle + 34; post += 9) pixels.rect(post, top - 24, 1, 16, '#5c4038')
      for (let leaf = 0; leaf < 26; leaf++) pixels.rect(middle - 7 + next() * 40, top - 26 + next() * 4, 3, 2, leaf % 2 ? '#5c7c4c' : '#3c5c44')
      for (let bulb = middle - 4; bulb < middle + 33; bulb += 4) pixels.rect(bulb, top - 20 + (bulb % 3), 1, 1, '#ffe4a0')
    } else if (index === 2) {
      pixels.rect(x - 2, top - 3, width + 4, 3, paint.light).rect(x, top - 20, width, 17, paint.base).rect(x + width - 5, top - 20, 5, 17, paint.dark).rect(x - 2, top - 23, width + 4, 3, paint.light)
      for (const arch of [4, 13, 22]) pixels.rect(x + arch, top - 15, 6, 12, '#3c2c44').rect(x + arch + 1, top - 17, 4, 2, '#3c2c44').rect(x + arch + 2, top - 13, 2, 4, '#e8a850')
      pixels.polygon([[x - 1, top - 23], [middle, top - 54], [x + width + 1, top - 23]], '#5c8874').polygon([[middle, top - 54], [x + width + 1, top - 23], [middle + 3, top - 23]], '#38584f').rect(middle, top - 60, 1, 7, '#e8b860')
    } else if (index === 3) {
      pixels.rect(middle - 17, top - 22, 34, 14, paint.base).rect(middle + 12, top - 22, 5, 14, paint.dark).polygon([[middle - 20, top - 22], [middle, top - 31], [middle + 20, top - 22]], paint.light).ellipse(middle, top - 15, 5, 5, '#fff0c8').line(middle, top - 15, middle, top - 18, '#4a2c34').line(middle, top - 15, middle + 2, top - 14, '#4a2c34')
      pixels.rect(middle, top - 42, 1, 12, '#5c4038').rect(middle + 1, top - 42, 8, 5, '#c8506c')
    } else {
      pixels.rect(x + 8, top - 20, width - 16, 12, paint.base).polygon([[x + 5, top - 20], [x + 10, top - 26], [x + width - 10, top - 26], [x + width - 5, top - 20]], tile.base).rect(x + 5, top - 21, width - 10, 1, tile.light)
      for (let arch = x + 11; arch < x + width - 14; arch += 8) pixels.rect(arch, top - 17, 5, 9, '#ffcf86').rect(arch, top - 17, 1, 1, paint.base).rect(arch + 4, top - 17, 1, 1, paint.base)
    }
  }
  /* Clothes dry across the streets. */
  for (const [from, to, y] of [[39, 52, 292], [39, 52, 324], [84, 98, 300], [179, 193, 312]]) {
    pixels.line(from, y, to, y, '#4a3440')
    for (const [index, color] of ['#e8dcc4', '#b8506c', '#7ca0b0'].entries()) pixels.rect(from + 2 + index * 4, y + 1, 3, 4, color)
  }
}

/** A colour under this light. */
const multiply = (color: string, light: string) =>
  `#${[1, 3, 5].map((start) => Math.round((Number.parseInt(color.slice(start, start + 2), 16) * Number.parseInt(light.slice(start, start + 2), 16)) / 255).toString(16).padStart(2, '0')).join('')}`

/** The finished tower from far away: one row of windows per floor, a bright line at each hall. */
function drawTower(pixels: Pixels, place: PlaceId, { tower: width, walls }: Tower): void {
  const { floors } = PLACES[place]
  const height = floors * FLOOR_PX
  const left = Math.round((WIDTH - width) / 2)
  const top = GROUND - height
  const next = random(41)
  pixels.rect(left + width * 0.36, top - 9, 26, 9, walls.dark).rect(left + width * 0.36, top - 9, 26, 1, walls.rim)
  pixels.rect(left + width * 0.36 + 9, top - 27, 1, 18, walls.face).rect(left + width * 0.36 + 9, top - 28, 1, 2, '#ff5a3c')
  pixels.rect(left, top, width, height, walls.dark).rect(left, top, width - 5, height, walls.face).rect(left, top, width, 1, walls.rim).rect(left, top, 1, height, walls.rim)
  for (let floor = 0; floor < floors; floor++) {
    const y = GROUND - (floor + 1) * FLOOR_PX
    if (floor % HALL_EVERY === 0) {
      pixels.rect(left + 4, y, width - 12, 2, '#ffd68c').rect(left + 4, y + 2, width - 12, 1, '#c48a44')
      continue
    }
    for (let x = left + 4; x < left + width - 9; ) {
      const cells = 2 + Math.floor(next() * 3)
      const luck = next()
      if (luck < 0.62) pixels.rect(x, y, Math.min(cells, left + width - 8 - x), 2, luck < 0.2 ? '#ffcf86' : luck < 0.42 ? '#e2a055' : '#a8693a')
      else if (luck < 0.67) pixels.rect(x, y, cells, 2, '#7fb0a8')
      x += cells + 1
    }
  }
}

const folder = process.argv[2]
if (!folder) throw new Error('Usage: node tools/art/places/titles.ts <folder>')
mkdirSync(folder, { recursive: true })
for (const place of PLACE_IDS) {
  const title = PICTURES[place]
  const { sheet, frames } = packSheet(place, PAINTERS[place])
  const colors = new InkColors(place)
  colors.update({ tick: title.tick, glintTurns: 0.1, season: undefined, weather: undefined })
  const brush = new PictureBrush(WIDTH, HEIGHT, sheet, frames, colors.bytes)
  const size = PLACES[place]
  const view = new Viewpoint({ x: size.width * 16 - WIDTH / 2, y: size.floors * 64 - GROUND, zoom: 1 }, size, WIDTH, HEIGHT, HEIGHT - GROUND)
  title.drawBehind(brush, { view, tick: title.tick, motion: 0, calmMotion: 0, season: undefined, standing: [], groundLevel: size.basements })
  const { buildings } = title
  if (typeof buildings === 'function') buildings(brush.pixels)
  else drawTower(brush.pixels, place, buildings)
  title.drawFront(brush)
  writeFileSync(join(folder, `place-${place}.png`), encodePng(brush.pixels))
}
