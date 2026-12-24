import type { Brush } from './brush.ts'
import {
  drawClouds, drawEarth, drawHeavens, drawLandscape, drawNeighbours, drawPlanting, drawRoad, drawStrip, drawTraffic, type Moment, type Neighbour, type PlaceScene,
} from './scenery.ts'
import { chance, type Viewpoint } from './viewpoint.ts'

const VALE_DEPTH = 0.27
const CABLE = { step: 1900, from: { x: 0, up: 96 }, to: { x: 760, up: 214 }, cabins: 7, seconds: 90 }

function drawMist(brush: Brush, { view, motion }: Moment, depth: number, up: number, speed: number, salt: number): void {
  const picture = `mist/${salt % 2}`
  const step = brush.sizeOf(picture).width
  const shift = (motion / 1000) * speed + salt * 310
  const [first, last] = view.landscapeSlots(step, depth, shift, 0)
  for (let slot = first; slot < last; slot++) {
    brush.picture(picture, view.landscapeX(slot * step + shift, depth), view.landscapeY(up, depth), view.scale)
  }
}

/** The cable goes up from the village to the ridge; the cabins go round without stopping. */
function drawCableCar(brush: Brush, { view, motion }: Moment): void {
  const { step, from, to, cabins, seconds } = CABLE
  const [first, last] = view.landscapeSlots(step, VALE_DEPTH, 420, to.x + 60)
  for (let slot = first; slot <= last; slot++) {
    const point = (share: number) => ({
      x: view.landscapeX(slot * step + 420 + from.x + (to.x - from.x) * share, VALE_DEPTH),
      y: view.landscapeY(from.up + (to.up - from.up) * share, VALE_DEPTH) + Math.sin(share * Math.PI * 3) ** 2 * 5 * view.scale,
    })
    const pieces = 96
    for (let piece = 0; piece < pieces; piece++) {
      const { x, y } = point(piece / pieces)
      brush.fill('cable', x, y, 8 * view.scale, view.scale)
    }
    for (const share of [0, 1 / 3, 2 / 3, 1]) {
      const { x, y } = point(share)
      brush.picture('pylon', x - 11 * view.scale, y - 3 * view.scale, view.scale)
    }
    for (let cabin = 0; cabin < cabins; cabin++) {
      const turn = (motion / 1000 / seconds + cabin / cabins) % 1
      const { x, y } = point(turn < 0.5 ? turn * 2 : 2 - turn * 2)
      brush.picture('cabin', x - 10 * view.scale, y, view.scale)
    }
  }
}

function drawFirRow(brush: Brush, view: Viewpoint, depth: number, step: number, salt: number, up: number): void {
  const [first, last] = view.landscapeSlots(step, depth, 0, 120)
  for (let slot = first; slot <= last; slot++) {
    if (chance(Math.floor(slot / 4), salt) < 0.42) continue
    const name = `fir/${1 + Math.floor(chance(slot, salt + 1) * 2)}`
    const { height } = brush.sizeOf(name)
    brush.picture(name, view.landscapeX(slot * step + chance(slot, salt + 2) * step * 0.7, depth), view.landscapeY(up + height, depth), view.scale, { isFlipped: chance(slot, salt + 3) < 0.5 })
  }
}

const alpine = (picture: string, width: number, gap: number): Neighbour => ({
  gap, width,
  draw(brush, view, x, down) {
    for (const [name, side] of [['fir/0', -70], ['fir/1', width - 18]] as const) {
      brush.picture(name, view.worldX(x + side), view.worldY(brush.sizeOf(name).height - down), view.zoom)
    }
    brush.picture(picture, view.worldX(x), view.worldY(brush.sizeOf(picture).height - down), view.zoom)
    brush.picture('drift', view.worldX(x - 30), view.worldY(20 - down), view.zoom)
    brush.picture('drift', view.worldX(x + width - 110), view.worldY(17 - down), view.zoom, { isFlipped: true })
  },
})
const LEFT = [alpine('chalet/0', 236, 110), alpine('lodge', 372, 130), alpine('chalet/1', 196, 150)]
const RIGHT = [alpine('chalet/1', 196, 120), alpine('chalet/0', 236, 160), alpine('lodge', 372, 130)]

export const MOUNTAIN_SCENE: PlaceScene = {
  drawBackdrop(brush, moment) {
    const { view } = moment
    drawHeavens(brush, moment, { up: 90, band: 22 })
    drawClouds(brush, moment, { depth: 0.05, lowest: 520, highest: 900, step: 460, speed: 3, shapes: [0, 1, 2, 3, 4] })
    drawLandscape(brush, moment, 'range', 0.07, { ink: 'haze0', top: 0, bottom: 0.7 }, 96)
    drawClouds(brush, moment, { depth: 0.09, lowest: 330, highest: 420, step: 640, speed: 4, shapes: [3, 4, 1] })
    drawMist(brush, moment, 0.1, 230, 3, 1)
    drawLandscape(brush, moment, 'ridge', 0.15, { ink: 'haze1', top: 0, bottom: 0.55 }, 58)
    drawMist(brush, moment, 0.2, 170, -5, 2)
    drawLandscape(brush, moment, 'vale', VALE_DEPTH, { ink: 'haze2', top: 0, bottom: 0.25 })
    drawLandscapeLights(brush, view)
    drawCableCar(brush, moment)
    drawMist(brush, moment, 0.36, 112, 7, 3)
    drawFirRow(brush, view, 0.5, 58, 11, -8)
    drawMist(brush, moment, 0.6, 74, -9, 4)
    drawClouds(brush, moment, { depth: 0.3, lowest: 1050, highest: 1500, step: 700, speed: 6, shapes: [1, 3, 4] })
    drawStrip(brush, view, 'backWall', 32)
    drawNeighbours(brush, view, LEFT, RIGHT)
    drawEarth(brush, view)
  },
  drawStreet(brush, moment) {
    drawRoad(brush, moment.view)
    drawPlanting(brush, moment, { step: 460, trees: [{ name: 'fir/1', x: 120 }, { name: 'drift', x: 230 }, { name: 'fir/2', x: 330 }] })
    drawTraffic(brush, moment, { vehicles: [0, 1, 2, 3, 4, 5], density: 0.55 })
  },
}

/** Light of the windows of the village on the snow. */
function drawLandscapeLights(brush: Brush, view: Viewpoint): void {
  const { width, height } = brush.sizeOf('valeLights')
  const [first, last] = view.landscapeSlots(width, VALE_DEPTH, 0, 0)
  for (let slot = first; slot < last; slot++) brush.picture('valeLights', view.landscapeX(slot * width, VALE_DEPTH), view.landscapeY(height, VALE_DEPTH), view.scale)
}
