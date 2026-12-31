import { PLACES } from '../../../../src/data/places.ts'
import { facadeAt } from '../../../../src/render/facades.ts'
import { drawHeavens } from '../../../../src/render/places/scenery.ts'
import { at } from '../../../../src/sim/time.ts'
import { random, type Pixels } from '../../engine.ts'
import { GROUND, HEIGHT, WIDTH, at1, archedWindow, eachWindow, glassOf, shutteredWindow, tileRoof, topOf, under, wall, type TitlePicture } from './kit.ts'

const CELL = 2.7
const DUSK = '#cc9088'
const TILE = { light: '#d0704e', base: '#a44f3e', dark: '#6e3338' }
const PANES = { bright: '#ffd68c', warm: '#f0ac5c', dark: '#4a3c54' }

/** Larger than towers from far away, with a building cut by each edge. */
const WALLS = [{ x: -26, index: 1 }, { x: 52, index: 2 }, { x: 98, index: 3 }, { x: 193, index: 4 }]

/** Four of the old buildings on a summer evening, each with its own colour, roof and crown. */
function drawBuildings(pixels: Pixels): void {
  const next = random(47)
  const { outlines } = PLACES.oldTown
  for (const { x, index } of WALLS) {
    const outline = outlines![index]
    const width = Math.round(outline.width * CELL)
    const color = facadeAt({ place: 'oldTown', size: PLACES.oldTown, outlines: outlines! }, outline.x)!.color.toString(16)
    const paint = under(DUSK)(`#${color}`)
    const building = { x, width, floors: outline.floors + 1, paint }
    const top = topOf(building)
    wall(pixels, building)
    eachWindow(building, (left, y, floor) => {
      const glass = glassOf(next, PANES, 0.58)
      if (floor === 0) archedWindow(pixels, left, y + 1, glass, 5, 7)
      else {
        shutteredWindow(pixels, left, y, glass, '#3f6650', '#2c4c42')
        if (next() < 0.3) pixels.rect(left, y + 6, 5, 1, next() < 0.5 ? '#c8506c' : '#5c7c4c')
      }
    })
    if (index === 3) {
      pixels.rect(x - 2, top - 2, width + 4, 2, paint.light).rect(x - 2, top - 7, width + 4, 1, paint.light)
      for (let post = x; post < x + width; post += 3) pixels.rect(post, top - 6, 1, 4, paint.base)
      for (const statue of [x - 1, x + 11, x + width - 13, x + width - 1]) pixels.rect(statue, top - 13, 2, 6, paint.light).rect(statue, top - 15, 2, 2, paint.rim)
    } else if (index !== 2) tileRoof(pixels, x, top, width, TILE)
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
      pixels.rect(x + 8, top - 20, width - 16, 12, paint.base).polygon([[x + 5, top - 20], [x + 10, top - 26], [x + width - 10, top - 26], [x + width - 5, top - 20]], TILE.base).rect(x + 5, top - 21, width - 10, 1, TILE.light)
      for (let arch = x + 11; arch < x + width - 14; arch += 8) pixels.rect(arch, top - 17, 5, 9, '#ffcf86').rect(arch, top - 17, 1, 1, paint.base).rect(arch + 4, top - 17, 1, 1, paint.base)
    }
  }
  /* Clothes dry across the streets. */
  for (const [from, to, y] of [[39, 52, 292], [39, 52, 324], [84, 98, 300], [179, 193, 312]]) {
    pixels.line(from, y, to, y, '#4a3440')
    for (const [index, color] of ['#e8dcc4', '#b8506c', '#7ca0b0'].entries()) pixels.rect(from + 2 + index * 4, y + 1, 3, 4, color)
  }
}

export const OLD_TOWN: TitlePicture = {
  tick: at(19, 52),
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
  drawBuildings: ({ pixels }) => drawBuildings(pixels),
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
}
