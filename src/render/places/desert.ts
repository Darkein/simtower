import type { Brush } from './brush.ts'
import { darkness } from './light.ts'
import {
  drawClouds, drawEarth, drawHeavens, drawLandscape, drawNeighbours, drawPlanting, drawRoad, drawStrip, drawTraffic, sunCourse,
  type Moment, type Neighbour, type PlaceScene,
} from './scenery.ts'
import { chance, type Viewpoint } from './viewpoint.ts'

const HORIZON_UP = 150
const DUNES_DEPTH = 0.16
const TWO_TURNS = Math.PI * 2

/** The Milky Way comes back every so many pixels; between two of them the sky keeps its plain stars. */
const MILKY_STEP = 1900

function drawFarStars(brush: Brush, { view, tick }: Moment, horizon: number): void {
  if (darkness(tick) === 0) return
  const { width: tile } = brush.sizeOf('starField/0')
  const size = tile * view.scale
  const lowest = horizon - 40 * view.scale
  for (let column = 0; column * size < view.width; column++) {
    for (let row = 1; lowest - (row - 1) * size > 0; row++) brush.picture(`starField/${(column + row) % 2}`, column * size, lowest - row * size, view.scale)
  }
  const { height } = brush.sizeOf('milkyWay')
  for (let x = 60; x * view.scale < view.width; x += MILKY_STEP) brush.picture('milkyWay', x * view.scale, horizon - (height + 90) * view.scale, view.scale)
}

/** How much the air trembles: the ground is hot from sunrise to sunset, and most of all at midday. */
function heatOf(tick: number): number {
  const course = sunCourse(tick)
  return course <= 0 || course >= 1 ? 0 : 0.35 + 0.65 * Math.sin(course * Math.PI)
}

/** A far landscape cut in strips `name/0`, `name/1`...: the lower they are, the more the hot air moves them. */
function drawTrembling(brush: Brush, { view, tick, calmMotion }: Moment, name: string, count: number, depth: number, up: number, reach: number, haze: string): void {
  const { width, height } = brush.sizeOf(`${name}/0`)
  const foot = view.landscapeY(up, depth)
  const heat = calmMotion === 0 ? 0 : heatOf(tick) * reach * view.scale
  const [first, last] = view.landscapeSlots(width, depth, 0, 4)
  for (let strip = 0; strip < count; strip++) {
    const seconds = calmMotion / 1000
    const wave = Math.sin(seconds * 2.9 + strip * 1.15) + 0.6 * Math.sin(seconds * 4.7 - strip * 2.1)
    const shift = wave * heat * (0.25 + 0.75 * (strip / count) ** 2)
    const y = foot - (count - strip) * height * view.scale
    for (let slot = first; slot < last; slot++) brush.picture(`${name}/${strip}`, view.landscapeX(slot * width, depth) + shift, y, view.scale)
  }
  brush.fill(haze, 0, foot, view.width, Math.max(0, view.height - foot))
}

/** Bright air that floats over the ground, in the sun only. */
function drawShimmer(brush: Brush, { view, tick, calmMotion }: Moment, depth: number, up: number, salt: number): void {
  if (calmMotion === 0 || heatOf(tick) === 0) return
  const { width } = brush.sizeOf('shimmer/0')
  const shift = (calmMotion / 1000) * (salt % 2 ? 2.4 : -1.8) + salt * 97
  const [first, last] = view.landscapeSlots(width, depth, shift)
  for (let slot = first; slot <= last; slot++) {
    const rise = 3 * Math.sin(calmMotion / 700 + slot * 1.7 + salt)
    brush.picture(`shimmer/${(slot + salt) & 1}`, view.landscapeX(slot * width + shift, depth), view.landscapeY(up + rise, depth), view.scale)
  }
}

function drawBlownSand(brush: Brush, { view, motion }: Moment, depth: number, up: number, speed: number, salt: number): void {
  const step = 620
  const shift = (motion / 1000) * speed + salt * 310
  const [first, last] = view.landscapeSlots(step, depth, shift, 440)
  for (let slot = first; slot <= last; slot++) {
    if (chance(slot, salt) < 0.35) continue
    brush.picture(`blownSand/${slot & 1}`, view.landscapeX(slot * step + shift + chance(slot, salt + 1) * 200, depth), view.landscapeY(up + chance(slot, salt + 2) * 22, depth), view.scale)
  }
}

const CARAVAN = { step: 2300, up: 94, speed: 5, camels: 6, gap: 40, stepMs: 300 }

/** A guide and his dromedaries, that go by between two rows of dunes. */
function drawCaravan(brush: Brush, { view, motion, calmMotion }: Moment): void {
  const { step, up, speed, camels, gap, stepMs } = CARAVAN
  const shift = (motion / 1000) * speed
  const length = (camels + 1) * gap
  const [first, last] = view.landscapeSlots(step, DUNES_DEPTH, shift, length)
  for (let slot = first; slot <= last; slot++) {
    for (let index = 0; index <= camels; index++) {
      const walk = [0, 1, 2, 1][Math.floor(calmMotion / stepMs + index * 1.7) % 4]
      const name = index === camels ? `guide/${walk}` : `dromedary/${index % 3}/${walk}`
      const x = slot * step - 420 + shift + index * gap + (index === camels ? 4 : 0)
      const ground = up + 4 * Math.sin(x / 90)
      brush.picture(name, view.landscapeX(x, DUNES_DEPTH), view.landscapeY(ground + brush.sizeOf(name).height, DUNES_DEPTH), view.scale)
    }
  }
}

const BALLOON_HOURS = { rise: [8.5, 10.5], sink: [20.6, 21.5], stagger: 0.7 } as const

interface Fleet {
  picture: string
  step: number
  depth: number
  /** From the lowest flight to the highest, above the ground. */
  from: number
  to: number
  /** Where they wait, hidden by the dunes. */
  hidden: number
  /** Art pixels a second: slower when far. */
  speed: number
  sway: number
  salt: number
}
const TINY_BALLOONS: Fleet = { picture: 'tinyBalloon', step: 230, depth: 0.045, from: 235, to: 470, hidden: 100, speed: 0.8, sway: 1, salt: 47 }
const FAR_BALLOONS: Fleet = { picture: 'farBalloon', step: 410, depth: 0.07, from: 270, to: 760, hidden: 110, speed: 1.4, sway: 2, salt: 44 }
const BALLOONS: Fleet = { picture: 'balloon', step: 760, depth: 0.1, from: 330, to: 1090, hidden: 120, speed: 2.5, sway: 4, salt: 41 }

/** Balloons leave the dunes one after the other, once the sun is high, and land in the dusk, once it has set: beside it, they would seem tied to it. */
function drawBalloons(brush: Brush, { view, tick, motion, calmMotion }: Moment, { picture, step, depth, from, to, hidden, speed, sway, salt }: Fleet): void {
  const hour = (tick % 1440) / 60
  const ease = ([start, end]: readonly [number, number], late: number) => {
    const share = Math.max(0, Math.min(1, (hour - start - late) / (end - start)))
    return share * share * (3 - 2 * share)
  }
  const shift = (motion / 1000) * speed
  const [first, last] = view.landscapeSlots(step, depth, shift)
  for (let slot = first; slot <= last; slot++) {
    const late = chance(slot, salt + 2) * BALLOON_HOURS.stagger
    const flight = ease(BALLOON_HOURS.rise, late) - ease(BALLOON_HOURS.sink, late)
    if (flight === 0) continue
    const high = from + chance(slot, salt) ** 1.3 * (to - from)
    const lean = calmMotion === 0 ? 0 : sway * Math.sin(calmMotion / 2900 + slot * TWO_TURNS * 0.37)
    brush.picture(`${picture}/${((slot % 3) + 3) % 3}`, view.landscapeX(slot * step + shift + chance(slot, salt + 1) * step * 0.63, depth), view.landscapeY(hidden + (high - hidden) * flight + lean, depth), view.scale)
  }
}

/** Falcons that turn slowly, very high. */
function drawFalcons(brush: Brush, { view, calmMotion }: Moment): void {
  const [step, depth] = [980, 0.4]
  const [first, last] = view.landscapeSlots(step, depth, 0, 200)
  for (const [flock, up] of [[0, 470], [1, 980], [2, 1650]]) {
    for (let slot = first; slot <= last; slot++) {
      const turn = calmMotion / 5200 + slot * 2 + flock
      const x = slot * step + chance(slot, flock) * step * 0.7 + Math.cos(turn) * 120
      const y = up + chance(slot, flock + 4) * 160 + Math.sin(turn) * 22
      const isBeating = calmMotion > 0 && Math.floor(calmMotion / 210 + slot * 7) % 23 < 4
      const picture = isBeating ? Math.floor(calmMotion / 210) & 1 : 1
      brush.picture(`falcon/${picture}`, view.landscapeX(x, depth), view.landscapeY(y, depth), view.scale, { isFlipped: Math.sin(turn) > 0 })
    }
  }
}

/** What grows at the foot of the near dunes. */
function drawScrub(brush: Brush, view: Viewpoint): void {
  const [step, depth] = [96, 0.5]
  const [first, last] = view.landscapeSlots(step, depth, 0, 120)
  for (let slot = first; slot <= last; slot++) {
    const luck = chance(slot, 51)
    if (luck < 0.45) continue
    const name = luck > 0.86 ? `farPalm/${slot & 1}` : luck > 0.66 ? 'scrub/0' : 'scrub/1'
    const up = luck > 0.86 ? 14 : 22 + chance(slot, 52) * 14
    brush.picture(name, view.landscapeX(slot * step + chance(slot, 53) * 60, depth), view.landscapeY(up + brush.sizeOf(name).height, depth), view.scale, { isFlipped: chance(slot, 54) < 0.5 })
  }
}

const earthen = (picture: string, width: number, gap: number, hasGlow = false): Neighbour => ({
  gap, width,
  draw(brush, view, x, down) {
    const up = brush.sizeOf(picture).height - down
    brush.picture(picture, view.worldX(x), view.worldY(up), view.zoom)
    if (hasGlow) brush.picture(`${picture}Glow`, view.worldX(x), view.worldY(up), view.zoom)
    brush.picture('drift', view.worldX(x - 74), view.worldY(20 - down), view.zoom)
    brush.picture('drift', view.worldX(x + width - 60), view.worldY(17 - down), view.zoom, { isFlipped: true })
  },
})
const LEFT = [earthen('house/0', 226, 120), earthen('caravanserai', 384, 150, true), earthen('house/1', 182, 170)]
const RIGHT = [earthen('house/1', 182, 120), earthen('caravanserai', 384, 150, true), earthen('house/0', 226, 170)]

const MESA_STRIPS = 42
const FAR_DUNE_STRIPS = 39

export const DESERT_SCENE: PlaceScene = {
  drawBackdrop(brush, moment) {
    const { view } = moment
    drawHeavens(brush, moment, { up: HORIZON_UP, band: 18 }, (horizon) => drawFarStars(brush, moment, horizon))
    drawClouds(brush, moment, { depth: 0.05, lowest: 420, highest: 900, step: 620, speed: 2, shapes: [3, 4] })
    drawBalloons(brush, moment, TINY_BALLOONS)
    drawTrembling(brush, moment, 'mesas', MESA_STRIPS, 0.05, 142, 1.1, 'haze0')
    drawShimmer(brush, moment, 0.06, 162, 1)
    drawBalloons(brush, moment, FAR_BALLOONS)
    drawBalloons(brush, moment, BALLOONS)
    drawTrembling(brush, moment, 'farDunes', FAR_DUNE_STRIPS, 0.09, 84, 0.8, 'haze1')
    drawShimmer(brush, moment, 0.1, 128, 2)
    drawLandscape(brush, moment, 'dunes', DUNES_DEPTH, { ink: 'haze1', top: 0, bottom: 0 }, 26)
    drawCaravan(brush, moment)
    drawShimmer(brush, moment, 0.2, 92, 3)
    drawLandscape(brush, moment, 'nearDunes', 0.28, { ink: 'sandHalf', top: 0, bottom: 0 }, -16)
    drawBlownSand(brush, moment, 0.34, 62, 26, 1)
    drawScrub(brush, view)
    drawBlownSand(brush, moment, 0.6, 36, 44, 2)
    drawFalcons(brush, moment)
    drawStrip(brush, view, 'backWall', 28)
    drawNeighbours(brush, view, LEFT, RIGHT)
    drawEarth(brush, view)
  },
  drawStreet(brush, moment) {
    drawRoad(brush, moment.view)
    drawPlanting(brush, moment, { step: 480, trees: [{ name: 'palm/0', x: 110 }, { name: 'scrub/0', x: 210 }, { name: 'palm/1', x: 270 }, { name: 'drift', x: 330 }] })
    drawTraffic(brush, moment, { vehicles: [0, 1, 2, 3, 1, 4], density: 0.6 })
  },
}
