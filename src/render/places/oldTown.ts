import { CELL_PX, LEVEL_PX } from '../atlas/types.ts'
import type { Brush } from './brush.ts'
import {
  drawClouds, drawHeavens, drawLamp, drawLandscape, drawNeighbours, drawRoad, drawStrip, drawTraffic,
  type Moment, type Neighbour, type PlaceScene,
} from './scenery.ts'
import { chance, type Viewpoint } from './viewpoint.ts'

const HORIZON_UP = 168
const HILLS_DEPTH = 0.16

/**
 * The hills are drawn for the usual zooms. Seen from far away the whole town is a strip lower than them: they sink with it, and the
 * buildings stay the tallest things of the picture. The mountains keep this share of their height; the dome of the far town disappears,
 * or it would seem to stand on a roof.
 */
const LOWEST_MOUNTAINS = 0.17
const FULL_HILLS_FROM = 0.62
const nearness = (view: Viewpoint) => Math.min(1, view.zoom / FULL_HILLS_FROM)

/** How far a landscape goes down, `top` being its usual height above the ground. */
function sunk(view: Viewpoint, top: number, depth: number, lowest = 0): number {
  /* When the ground stands high on the screen, to show the cellars or the whole town on a phone, the hills follow it up there. */
  const below = Math.max(0, view.landscapeY(0, depth) - view.ground) / view.scale
  return Math.round(top * (1 - lowest) * (1 - nearness(view)) - below)
}

const RANGE = { up: 158, top: 268 }
const FAR_HILLS = { up: 74, top: 252 }
const HILLS = { up: -14, top: 200 }

/** Mist in the valleys, thick at dawn. */
function drawMist(brush: Brush, view: Viewpoint, up: number, height: number, depth: number): void {
  for (const [share, ink] of [[1, 'mist1'], [0.72, 'mist2'], [0.4, 'mist2']] as const) {
    const top = view.landscapeY(up + height * share, depth)
    brush.fill(ink, 0, top, view.width, height * share * view.scale)
  }
}

/** From one hill to the next: where the rails are in the picture of the hills. The train only shows between them. */
const RAILWAY = { from: 545, to: 1150, viaductX: 662, up: 122, speed: 24, everySeconds: 58 }

function drawRailway(brush: Brush, { view, motion }: Moment, sink: number): void {
  const { width } = brush.sizeOf('hills')
  const { width: length, height } = brush.sizeOf('train')
  const { from, to, viaductX, up, speed, everySeconds } = RAILWAY
  const [first, last] = view.landscapeSlots(width, HILLS_DEPTH, 0, 0)
  for (let slot = first; slot < last; slot++) {
    const y = view.landscapeY(up - sink, HILLS_DEPTH)
    brush.picture('viaduct', view.landscapeX(slot * width + viaductX, HILLS_DEPTH), y, view.scale)
    const x = from + (((motion / 1000 + chance(slot, 71) * everySeconds) % everySeconds) - 1) * speed
    if (x >= from && x + length <= to) brush.picture('train', view.landscapeX(slot * width + x, HILLS_DEPTH), y - (height - 1) * view.scale, view.scale)
  }
}

/** Swifts hunt all day long over the roofs, in fast loops. */
function drawSwifts(brush: Brush, { view, calmMotion }: Moment): void {
  const [step, depth] = [880, 0.5]
  const seconds = calmMotion / 1000
  for (const [flock, up, speed, count] of [[0, 330, 46, 4], [1, 620, -38, 5], [2, 1050, 42, 3]]) {
    const shift = seconds * speed
    const [first, last] = view.landscapeSlots(step, depth, shift, 200)
    for (let slot = first; slot <= last; slot++) {
      for (let bird = 0; bird < count; bird++) {
        const turn = seconds * (0.9 + chance(bird, flock + 60) * 0.5) + bird * 1.3 + slot * 2
        const x = slot * step + shift + chance(slot, flock + 61) * 260 + Math.cos(turn) * (70 + bird * 14) + bird * 24
        const y = up + chance(slot, flock + 62) * 120 + Math.sin(turn * 1.3) * (24 + bird * 5) - bird * 9
        const isGliding = calmMotion === 0 || Math.floor(seconds * 2.2 + bird * 3.7) % 4 > 0
        brush.picture(`swift/${isGliding ? (Math.cos(turn) > 0 ? 0 : 1) : 2 - (Math.floor(calmMotion / 70) & 1) * 2}`, view.landscapeX(x, depth), view.landscapeY(y, depth), view.scale)
      }
    }
  }
}

const STARLINGS = { step: 1500, depth: 0.12, up: 400, count: 320 }

/** The great flocks of the evening: hundreds of starlings that turn together before the night. Their ink only shows at dusk. */
function drawStarlings(brush: Brush, { view, tick, calmMotion }: Moment): void {
  const hour = (tick % 1440) / 60
  if (hour < 17.2 || hour > 21.6) return
  const { step, depth, up, count } = STARLINGS
  const seconds = calmMotion / 1000
  const [first, last] = view.landscapeSlots(step, depth, 0, 420)
  for (let slot = first; slot <= last; slot++) {
    const [middle, height] = [slot * step - 330 + 170 * Math.sin(seconds * 0.11 + slot), up + 46 * Math.sin(seconds * 0.17 + slot * 2)]
    const [wide, tall] = [84 + 30 * Math.sin(seconds * 0.23), 26 + 10 * Math.cos(seconds * 0.31)]
    for (let bird = 0; bird < count; bird++) {
      /* Thicker in the middle: a cloud, not a handful of dots. */
      const reach = chance(bird, 81) ** 0.8
      const turn = bird * 2.399 + seconds * 0.35 + reach * 2
      const x = Math.cos(turn) * wide * reach
      const y = Math.sin(turn) * tall * reach + 24 * Math.sin(x / 46 + seconds * 0.8)
      const size = bird % 3 > 0 ? 2 : 1
      brush.fill('starling', view.landscapeX(middle + x, depth), view.landscapeY(height + y, depth), size * view.scale, view.scale)
    }
  }
}

const standing = (picture: string, width: number, gap: number, hasGlow = false): Neighbour => ({
  gap, width,
  draw(brush, view, x, down) {
    const up = brush.sizeOf(picture).height - down
    brush.picture(picture, view.worldX(x), view.worldY(up), view.zoom)
    if (hasGlow) brush.picture(`${picture}Glow`, view.worldX(x), view.worldY(up), view.zoom)
  },
})
const grove = (gap: number): Neighbour => ({
  gap, width: 128,
  draw(brush, view, x, down) {
    for (const [index, left] of [[1, 6], [2, 44], [0, 78]]) {
      const name = `cypress/${index}`
      brush.picture(name, view.worldX(x + left), view.worldY(brush.sizeOf(name).height - down), view.zoom)
    }
    brush.picture('oleander', view.worldX(x + 30), view.worldY(brush.sizeOf('oleander').height - down), view.zoom)
  },
})
const LEFT = [grove(36), standing('house/1', 156, 34), standing('pine/0', 176, 20), standing('church', 250, 34, true), standing('pine/1', 140, 60), standing('aqueduct', 330, 40), standing('house/0', 190, 70)]
const RIGHT = [standing('pine/1', 140, 26), standing('house/0', 190, 24), grove(30), standing('gate', 330, 40), standing('pine/0', 176, 50), standing('aqueduct', 330, 30), standing('house/1', 156, 60)]

/** The things of a street stand behind those who cross it. */
const BEHIND_PEOPLE_UP = 7
/** The end of the street that suits each thing: the water falls before dark trees, nothing high stands before the bell tower. */
const STREETS = [{ alley: 0, thing: 2 }, { alley: 2, thing: 0 }, { alley: 1, thing: 1 }, { alley: 0, thing: 3 }, { alley: 2, thing: 2 }]
/** Where the lantern of an alley shines, from its left and above its foot. */
const ALLEY_LANTERN = { x: 26, up: 96 }

/** Between two buildings, an old street climbs away. */
function drawAlleys(brush: Brush, { view, standing: built, groundLevel }: Moment): void {
  const spans = [...(built[groundLevel] ?? [])].sort((a, b) => a.start - b.start)
  for (let index = 1; index < spans.length; index++) {
    const middle = ((spans[index - 1].end + spans[index].start) / 2) * CELL_PX
    const street = STREETS[(index - 1) % STREETS.length]
    const alley = `alley/${street.alley}`
    const { width, height } = brush.sizeOf(alley)
    brush.picture(alley, view.worldX(middle - width / 2), view.worldY(height + BEHIND_PEOPLE_UP - 3), view.zoom)
    const thing = `thing/${street.thing}`
    const size = brush.sizeOf(thing)
    brush.picture(thing, view.worldX(middle - size.width / 2), view.worldY(size.height + BEHIND_PEOPLE_UP), view.zoom)
    const light = (ring: string, x: number, up: number, scale = 1) => {
      const reach = (brush.sizeOf(ring).width * scale) / 2
      brush.picture(ring, view.worldX(x - reach), view.worldY(up + reach), view.zoom * scale)
    }
    for (const ring of ['halo/0', 'halo/1', 'halo/2']) light(ring, middle - width / 2 + ALLEY_LANTERN.x, ALLEY_LANTERN.up)
    /* The doors on both sides light the ground: at night too, those who cross are seen. */
    for (const scale of [2.2, 3.4]) light('halo/0', middle, 26, scale)
  }
}

/** Rows of the picture of the depths where its rock has not begun everywhere. */
const RAGGED_PX = 20

/** On a phone the whole town is hardly higher than a temple: what is under it then gets smaller too. */
const SMALL_DEPTHS = { from: 0.18, to: 0.12 }
/** Solid ground, in screen pixels, that keeps the caves away from the cellars when both are small. */
const SOLID_PX = 22

/** What the diggers of the town left in the ground: pictures `relic/<number>`, each at its own height. */
const RELICS = { count: 4, step: 390, from: 34, to: 172, wall: 64, nearestZoom: 0.3 }

function drawRelics(brush: Brush, { view, standing: built, groundLevel }: Moment): void {
  if (view.zoom < RELICS.nearestZoom) return
  const [first, last] = view.worldSlots(RELICS.step, 0, 120)
  for (let slot = first; slot <= last; slot++) {
    const name = `relic/${Math.floor(chance(slot, 91) * RELICS.count)}`
    const { width } = brush.sizeOf(name)
    const x = slot * RELICS.step + chance(slot, 92) * (RELICS.step - width)
    const down = RELICS.from + chance(slot, 93) * (RELICS.to - RELICS.from)
    /* None is cut by the wall of a cellar. */
    const isInCellar = built.slice(0, groundLevel).some((spans, level) => (groundLevel - level) * LEVEL_PX > down - 8 && spans.some(({ start, end }) => x + width > start * CELL_PX - RELICS.wall && x < end * CELL_PX + RELICS.wall))
    if (!isInCellar) brush.picture(name, view.worldX(x), view.worldY(-down), view.zoom, { isFlipped: chance(slot, 94) < 0.5 })
  }
}

/** The ground beside the cellars, then everything that the town forgot. */
function drawDepths(brush: Brush, moment: Moment): void {
  const { view } = moment
  if (view.ground >= view.height) return
  const small = Math.min(1, Math.max(0, (SMALL_DEPTHS.from - view.zoom) / (SMALL_DEPTHS.from - SMALL_DEPTHS.to)))
  const scale = view.scale + (view.smallScale - view.scale) * small
  const top = view.worldY(-brush.sizeOf('earth/top').height) + SOLID_PX * (1 - nearness(view)) - RAGGED_PX * scale
  brush.fill('abyss', 0, view.ground, view.width, view.height - view.ground)
  brush.fill('soil', 0, view.ground, view.width, top + RAGGED_PX * scale - view.ground)
  drawStrip(brush, view, 'earth/top', 0)
  drawRelics(brush, moment)
  const { width } = brush.sizeOf('undertown')
  const [first, last] = view.landscapeSlots(width, 1, -width / 2, 0, scale)
  for (let slot = first; slot < last; slot++) brush.picture('undertown', view.landscapeX((slot - 0.5) * width, 1, scale), top, scale)
}

const LAMP_STEP = 420

export const OLD_TOWN_SCENE: PlaceScene = {
  drawBackdrop(brush, moment) {
    const { view } = moment
    drawHeavens(brush, moment, { up: HORIZON_UP - sunk(view, HORIZON_UP, 0.05, LOWEST_MOUNTAINS), band: 17 })
    drawClouds(brush, moment, { depth: 0.05, lowest: 380, highest: 900, step: 430, speed: 2.4, shapes: [0, 1, 2, 4, 3] })
    drawClouds(brush, moment, { depth: 0.03, lowest: 290, highest: 380, step: 520, speed: 1.2, shapes: [4, 1, 3] })
    drawLandscape(brush, moment, 'range', 0.05, { ink: 'haze0', top: 0, bottom: 0 }, RANGE.up - sunk(view, RANGE.top, 0.05, LOWEST_MOUNTAINS))
    drawMist(brush, view, 130 - sunk(view, FAR_HILLS.top, 0.09), 60, 0.09)
    drawLandscape(brush, moment, 'farHills', 0.09, { ink: 'haze1', top: 0, bottom: 0 }, FAR_HILLS.up - sunk(view, FAR_HILLS.top, 0.09))
    drawStarlings(brush, moment)
    const sink = sunk(view, HILLS.top, HILLS_DEPTH)
    drawMist(brush, view, 74 - sink, 74, HILLS_DEPTH)
    drawRailway(brush, moment, sink)
    drawLandscape(brush, moment, 'hills', HILLS_DEPTH, { ink: 'haze2', top: 0, bottom: 0 }, HILLS.up - sink)
    drawSwifts(brush, moment)
    drawStrip(brush, view, 'backWall', brush.sizeOf('backWall').height)
    drawNeighbours(brush, view, LEFT, RIGHT, 1600)
    drawAlleys(brush, moment)
    drawDepths(brush, moment)
  },
  drawStreet(brush, moment) {
    const { view } = moment
    drawRoad(brush, view)
    /* No lamp in front of the buildings: their doors have their own, and it would hide people. */
    const [first, last] = view.worldSlots(LAMP_STEP, 0, 100)
    for (let slot = first; slot <= last; slot++) if (slot < 0 || slot * LAMP_STEP > view.lotWidth) drawLamp(brush, view, slot * LAMP_STEP + 190)
    drawTraffic(brush, moment, { vehicles: [0, 1, 2, 3, 4, 1], density: 0.5, pace: 0.6 })
  },
}
