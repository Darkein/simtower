import {
  drawClouds, drawEarth, drawHeavens, drawLandscape, drawNeighbours, drawPlanting, drawRoad, drawStrip, drawTraffic, type Neighbour, type PlaceScene,
} from './scenery.ts'
import type { Brush } from './brush.ts'
import { chance, type Viewpoint } from './viewpoint.ts'

const FOOT_PX = 66
const BODY_PX = 192
const LAMP_STEP = 380
const VAULT_STEP = 1300

/** A building made of its ground floor, `bodies` times four storeys, and its roof. */
function building(kind: 'stone' | 'brick' | 'glass', width: number, bodies: number, gap: number, hasHotelSign = false): Neighbour {
  const hasGlow = kind !== 'glass'
  return {
    gap, width,
    draw(brush, view, x, down) {
      const place = (name: string, up: number) => brush.picture(name, view.worldX(x), view.worldY(up - down), view.zoom)
      place(`${kind}/foot`, FOOT_PX)
      if (hasGlow) place(`${kind}/footGlow`, FOOT_PX)
      for (let body = 0; body < bodies; body++) place(kind === 'stone' && body % 2 === 1 ? 'stone/bodyB' : `${kind}/body`, FOOT_PX + (body + 1) * BODY_PX)
      const top = FOOT_PX + bodies * BODY_PX + brush.sizeOf(`${kind}/top`).height
      place(`${kind}/top`, top)
      if (kind === 'stone') {
        haloAround(brush, view, x + 26, top - 4 - down, 34, 96, 'neonRedHalo')
        place('stone/topGlow', top)
      }
      if (!hasHotelSign) return
      const signUp = FOOT_PX + bodies * BODY_PX + 20 - down
      haloAround(brush, view, x - 14, signUp, 24, 110, 'neonAmberHalo')
      brush.picture('hotelSign', view.worldX(x - 14), view.worldY(signUp), view.zoom)
      brush.picture('hotelSignGlow', view.worldX(x - 14), view.worldY(signUp), view.zoom)
    },
  }
}

const cinema = (gap: number): Neighbour => ({
  gap, width: 212,
  draw(brush, view, x, down) {
    const up = brush.sizeOf('cinema').height - down
    haloAround(brush, view, x + 152, up - 4, 22, 110, 'neonGreenHalo')
    brush.picture('cinema', view.worldX(x), view.worldY(up), view.zoom)
    brush.picture('cinemaGlow', view.worldX(x), view.worldY(up), view.zoom)
  },
})

/** Light thrown by a sign on the air around it. */
export function haloAround(brush: Brush, view: Viewpoint, x: number, up: number, width: number, height: number, ink: string): void {
  for (const reach of [11, 7, 3]) {
    brush.fill(ink, view.worldX(x - reach), view.worldY(up + reach), (width + reach * 2) * view.zoom, (height + reach * 2) * view.zoom)
  }
}

const LEFT: Neighbour[] = [building('brick', 236, 1, 40), cinema(26), building('stone', 300, 2, 34), building('glass', 264, 3, 60), building('brick', 236, 2, 30, true)]
const RIGHT: Neighbour[] = [building('stone', 300, 3, 44), building('brick', 236, 1, 30, true), building('glass', 264, 4, 56), cinema(30)]

export const CITY_SCENE: PlaceScene = {
  drawBackdrop(brush, moment) {
    const { view } = moment
    drawHeavens(brush, moment, { up: 0, band: 26 })
    drawClouds(brush, moment, { depth: 0.06, lowest: 560, highest: 980, step: 420, speed: 2.4, shapes: [0, 1, 2, 3, 4] })
    drawLandscape(brush, moment, 'skyline/far', 0.1, { ink: 'haze0', top: 0, bottom: 0.72 })
    drawLandscape(brush, moment, 'skyline/mid', 0.22, { ink: 'haze1', top: 0, bottom: 0.5 })
    drawClouds(brush, moment, { depth: 0.26, lowest: 1080, highest: 2000, step: 560, speed: 4.5, shapes: [1, 3, 4] })
    drawLandscape(brush, moment, 'skyline/near', 0.42, { ink: 'haze2', top: 0, bottom: 0.4 })
    drawStrip(brush, view, 'backWall', 44, 0, (view.lotRight - view.lotLeft) / view.zoom)
    drawNeighbours(brush, view, LEFT, RIGHT)
    drawEarth(brush, view)
    const [first, last] = view.worldSlots(VAULT_STEP, 0, 200)
    for (let slot = first; slot <= last; slot++) brush.picture('vault', view.worldX(slot * VAULT_STEP + chance(slot) * 600), view.worldY(-118 - Math.round(chance(slot, 1) * 60)), view.zoom)
  },
  drawStreet(brush, moment) {
    const { view } = moment
    drawRoad(brush, view)
    const [first, last] = view.worldSlots(LAMP_STEP, 0, 200)
    for (let slot = first; slot <= last; slot++) brush.picture('wetRoad', view.worldX(slot * LAMP_STEP + 2), view.worldY(-1), view.zoom)
    drawPlanting(brush, moment, { step: LAMP_STEP, trees: [{ name: 'tree', x: 130 }, { name: 'tree', x: 250 }] })
    drawTraffic(brush, moment, { vehicles: [0, 1, 4, 3, 2, 5, 1, 6, 3, 5, 4], density: 1 })
  },
}
