import type { Brush } from './brush.ts'
import { darkness } from './light.ts'
import {
  discPosition, drawClouds, drawEarth, drawHeavens, drawNeighbours, drawPlanting, drawRoad, drawStrip, drawTraffic, moonCourse, sunCourse,
  type Moment, type Neighbour, type PlaceScene,
} from './scenery.ts'
import { chance, type Viewpoint } from './viewpoint.ts'

/** The water goes from the horizon, far and high, to the beach, near and low. */
const HORIZON = { up: 232, depth: 0.05 }
const SHORE = { up: 116, depth: 0.4 }
const WATER_BANDS = 8
const BATHING_HOURS = { from: 9 * 60, to: 20 * 60 }

/** `share`: 0 at the horizon, 1 on the beach. */
const waterY = (view: Viewpoint, share: number) =>
  view.landscapeY(HORIZON.up, HORIZON.depth) * (1 - share) + view.landscapeY(SHORE.up, SHORE.depth) * share
const waterDepth = (share: number) => HORIZON.depth + (SHORE.depth - HORIZON.depth) * share

function drawWater(brush: Brush, { view, motion, tick }: Moment): void {
  for (let band = 0; band < WATER_BANDS; band++) {
    const top = waterY(view, (band / WATER_BANDS) ** 1.7)
    const bottom = band === WATER_BANDS - 1 ? Math.max(view.height, waterY(view, 1) + 40) : waterY(view, ((band + 1) / WATER_BANDS) ** 1.7)
    brush.fill(`water${band}`, 0, top, view.width, bottom - top)
    if (band === 0) continue
    const stripe = Math.max(1, Math.round((bottom - top) / view.scale / 26)) * view.scale
    for (const [offset, thickness] of [[1, 2], [4, 1], [7, 0.5]]) brush.fill(`water${band - 1}`, 0, top + offset * stripe, view.width, Math.max(view.scale, thickness * stripe))
  }
  const horizon = view.landscapeY(HORIZON.up, HORIZON.depth)
  const shore = waterY(view, 1)
  for (let row = 0, y = horizon + 2 * view.scale; y < Math.min(view.height, shore); row++, y += (12 + Math.min(row, 6) * 2) * view.scale) {
    const share = (y - horizon) / (shore - horizon)
    const depth = waterDepth(share)
    const step = 232 + (row % 5) * 14
    const shift = (motion / 1000) * (1 + Math.min(row, 8) * 0.6) * (row % 2 ? 1 : -1) + row * 90
    const [first, last] = view.landscapeSlots(step, depth, shift)
    for (let slot = first; slot <= last; slot++) {
      brush.picture(`sparkles/${row < 5 ? slot & 1 : 2}`, view.landscapeX(slot * step + shift, depth), y, view.scale)
    }
  }
  const course = darkness(tick) > 0.6 ? moonCourse(tick) : sunCourse(tick)
  if (course <= 0 || course >= 1) return
  const { width, height } = brush.sizeOf('lightPath/0')
  const left = discPosition(course, horizon, view).x - (width / 2) * view.scale
  brush.picture('lightPath/0', left, horizon + view.scale, view.scale)
  for (let y = horizon + (1 + height) * view.scale; y < Math.min(view.height, shore); y += height * view.scale) brush.picture('lightPath/1', left, y, view.scale)
}

interface Fleet {
  picture: string
  /** Where it sails: 0 at the horizon, 1 on the beach. */
  share: number
  step: number
  speed: number
}

const FLEETS: Fleet[] = [
  { picture: 'cargo', share: 0.004, step: 2600, speed: 3 },
  { picture: 'sailSmall', share: 0.1, step: 520, speed: -3.5 },
  { picture: 'ferry', share: 0.2, step: 3400, speed: 9 },
  { picture: 'sailBig', share: 0.46, step: 900, speed: 5 },
]

function drawFleets(brush: Brush, { view, motion, calmMotion, season }: Moment): void {
  for (const { picture, share, step, speed } of FLEETS) {
    const depth = waterDepth(share)
    const shift = (motion / 1000) * speed
    const spacing = season === 'low' ? step * 2.5 : step
    const { height, width } = brush.sizeOf(picture)
    const [first, last] = view.landscapeSlots(spacing, depth, shift, 200)
    for (let slot = first; slot <= last; slot++) {
      const x = slot * spacing + shift + chance(slot, step) * (spacing - width)
      const swell = picture === 'cargo' || motion === 0 ? 0 : Math.round(Math.sin(calmMotion / 1100 + slot * 2))
      brush.picture(picture, view.landscapeX(x, depth), waterY(view, share) - (height + swell) * view.scale, view.scale, { isFlipped: speed < 0 })
    }
  }
}

function drawCoast(brush: Brush, { view, calmMotion }: Moment): void {
  const depth = 0.07
  const step = 2100
  const [first, last] = view.landscapeSlots(step, depth, 0, 700)
  const base = view.landscapeY(HORIZON.up, HORIZON.depth) + 4 * view.scale
  for (let slot = first; slot <= last; slot++) {
    const isle = brush.sizeOf('isle')
    const cape = brush.sizeOf('cape')
    brush.picture('isle', view.landscapeX(slot * step + 150, depth), base - (isle.height + 2) * view.scale, view.scale)
    const x = slot * step + 620
    brush.picture('cape', view.landscapeX(x, depth), base - cape.height * view.scale, view.scale)
    const turn = calmMotion === 0 ? 0.4 : Math.sin(calmMotion / 2600)
    const beam = brush.sizeOf('lighthouseBeam')
    const length = Math.abs(turn)
    const [lampX, lampY] = [view.landscapeX(x + 35, depth), base - (124 - 49) * view.scale]
    if (length > 0.35) brush.picture('lighthouseBeam', turn > 0 ? lampX : lampX - beam.width * view.scale, lampY - (beam.height / 2) * view.scale, view.scale, { isFlipped: turn < 0 })
  }
}

/** What stands on the sand, row after row, the nearest last. */
function drawBeach(brush: Brush, { view, season, tick }: Moment): void {
  const { width } = brush.sizeOf('beach')
  const place = (name: string, x: number, up: number) => {
    brush.picture(name, view.landscapeX(x, SHORE.depth), view.landscapeY(up, SHORE.depth) - brush.sizeOf(name).height * view.scale, view.scale)
  }
  const [firstJetty, lastJetty] = view.landscapeSlots(2300, SHORE.depth, 0, 300)
  for (let slot = firstJetty; slot <= lastJetty; slot++) place('jetty', slot * 2300 + 760, 104)
  const [first, last] = view.landscapeSlots(width, SHORE.depth, 0, 0)
  for (let slot = first; slot < last; slot++) place('beach', slot * width, 0)
  brush.fill('sandShadow', 0, view.landscapeY(0, SHORE.depth), view.width, Math.max(0, view.height - view.landscapeY(0, SHORE.depth)))

  const time = tick % 1440
  const isBusy = season !== 'low'
  const hasBathers = time > BATHING_HOURS.from && time < BATHING_HOURS.to
  for (const [row, up] of [82, 66, 48, 28].entries()) {
    const step = 92 + row * 8
    const [from, to] = view.landscapeSlots(step, SHORE.depth, row * 37, 130)
    for (let slot = from; slot <= to; slot++) {
      const luck = chance(slot, row + 20)
      const x = slot * step + row * 37 + chance(slot, row + 30) * 30
      if (row === 3 && slot % 7 === 0) place('cabins', x, up)
      else if (row === 1 && slot % 11 === 0 && isBusy) place('lifeguard', x, up)
      else if (!isBusy) {
        if (luck < 0.18) place('parasolClosed', x, up)
        else if (luck > 0.96 && hasBathers) place('bathers/4', x, up)
      } else if (luck < 0.52) {
        place(hasBathers ? `parasol/${Math.floor(luck * 100) % 4}` : 'parasolClosed', x, up)
        if (hasBathers && luck < 0.2) place('bathers/2', x + 46, up)
      } else if (hasBathers && luck < 0.84) place(`bathers/${Math.floor(luck * 100) % 5}`, x, up)
    }
  }
}

function drawGulls(brush: Brush, { view, calmMotion, season }: Moment): void {
  const step = season === 'low' ? 260 : 420
  for (const [flock, up, speed] of [[0, 330, 34], [1, 500, 26], [2, 860, 30], [3, 1300, 24]]) {
    const depth = 0.55
    const shift = (calmMotion / 1000) * speed
    const [first, last] = view.landscapeSlots(step, depth, shift)
    for (let slot = first; slot <= last; slot++) {
      const wingStep = Math.floor(calmMotion / 170 + slot * 5 + flock * 3) % 14
      const beat = wingStep < 0 ? wingStep + 14 : wingStep
      const picture = beat < 6 && calmMotion > 0 ? [0, 1, 2, 2, 1, 0][beat] : 1
      const height = up + chance(slot, flock) * 130 + (calmMotion > 0 ? Math.sin(calmMotion / 1300 + slot * 2) * 9 : 0)
      brush.picture(`gull/${picture}`, view.landscapeX(slot * step + shift + chance(slot, flock + 5) * step, depth), view.landscapeY(height, depth), view.scale)
    }
  }
}

const seafront = (picture: string, width: number, gap: number, hasGlow = false): Neighbour => ({
  gap, width,
  draw(brush, view, x, down) {
    const up = brush.sizeOf(picture).height - down
    brush.picture(picture, view.worldX(x), view.worldY(up), view.zoom)
    if (hasGlow) brush.picture(`${picture}Glow`, view.worldX(x), view.worldY(up), view.zoom)
  },
})
const LEFT = [seafront('villa/0', 214, 90), seafront('villa/1', 186, 70), seafront('grandHotel', 372, 110, true)]
const RIGHT = [seafront('grandHotel', 372, 100, true), seafront('villa/1', 186, 120), seafront('villa/0', 214, 60)]

export const SEA_SCENE: PlaceScene = {
  drawBackdrop(brush, moment) {
    const { view } = moment
    drawHeavens(brush, moment, { up: HORIZON.up, band: 17 })
    drawClouds(brush, moment, { depth: 0.06, lowest: 330, highest: 800, step: 380, speed: 3, shapes: [0, 1, 2, 3, 4, 2] })
    drawClouds(brush, moment, { depth: 0.12, lowest: 860, highest: 1200, step: 520, speed: 5, shapes: [3, 4, 0] })
    drawWater(brush, moment)
    drawCoast(brush, moment)
    drawFleets(brush, moment)
    drawBeach(brush, moment)
    drawGulls(brush, moment)
    drawStrip(brush, view, 'backWall', 30)
    drawNeighbours(brush, view, LEFT, RIGHT)
    drawEarth(brush, view)
  },
  drawStreet(brush, moment) {
    drawRoad(brush, moment.view)
    drawPlanting(brush, moment, { step: 420, trees: [{ name: 'palm/0', x: 130 }, { name: 'palm/1', x: 280 }] })
    drawTraffic(brush, moment, { vehicles: [0, 1, 2, 3, 4, 5, 6], density: 0.75 })
  },
}
