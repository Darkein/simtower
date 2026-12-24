import { STAIRS } from '../../../src/data/catalog.ts'
import type { PlaceId } from '../../../src/data/places.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, OAK, RED, STEEL, mix, seeThrough, tones, type Tones } from '../colors.ts'
import { Pixels, atNight } from '../engine.ts'
import { paintSlab } from './structure.ts'

const WIDTH = STAIRS.width * CELL_PX
const STEPS = 8
const STEP = { width: WIDTH / STEPS, height: LEVEL_PX / STEPS }
/** The part of the upper slab that is cut away for the heads of those who climb. */
const OPENING = { left: 8, right: 52 }

const WALLS: Record<PlaceId, Tones> = { city: tones('#a49c8b'), sea: tones('#d8cdb4'), mountain: tones('#9c7a56') }
const TREADS: Record<PlaceId, Tones> = { city: tones('#cdc7b9'), sea: OAK, mountain: tones('#a67b50') }

/** The line of the steps, from the bottom left to the top right. */
const treadY = (step: number) => LEVEL_PX + ROOM_PX - (step + 1) * STEP.height

/** Two floors of stairwell and the flight between them. Two narrow windows, as in the bare floors. */
export function paintStairs(place: PlaceId, isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, LEVEL_PX * 2)
  const wall = WALLS[place]
  const tread = TREADS[place]
  pixels.rect(0, 0, WIDTH, LEVEL_PX * 2, wall.base)
  for (const top of [0, LEVEL_PX]) {
    pixels.rect(0, top, WIDTH, 5, wall.dark).rect(0, top, WIDTH, 2, wall.deep).rect(0, top + 36, WIDTH, 12, mix(wall.base, wall.dark, 0.35)).rect(0, top + 35, WIDTH, 1, BRASS.base)
    pixels.rect(0, top + 48, WIDTH, 10, mix(wall.dark, wall.base, 0.3)).rect(0, top + 48, WIDTH, 1, wall.deep)
  }
  // The well behind the flight is darker.
  pixels.rect(OPENING.left, LEVEL_PX - 6, OPENING.right - OPENING.left, 11, wall.dark)
  for (const [x, y] of [[8, 11], [44, 11]]) {
    pixels.rect(x - 1, y - 1, 14, 22, STEEL.base).rect(x - 1, y + 21, 14, 1, wall.rim)
    pixels.hole(x, y, 12, 20)
    pixels.rect(x, y, 12, 20, isNight ? seeThrough('#050302', 0.3) : seeThrough('#0b1d26', 0.08)).rect(x, y + 9, 12, 1, STEEL.base)
  }
  const slab = new Pixels(WIDTH, LEVEL_PX)
  paintSlab(slab, 0, WIDTH, place, false, false)
  pixels.draw(slab, 0, LEVEL_PX)
  for (let y = ROOM_PX; y < LEVEL_PX; y++) {
    for (let x = 0; x < WIDTH; x++) {
      if (x >= OPENING.left && x < OPENING.right) continue
      const i = (y * WIDTH + x) * 4
      pixels.data.set(slab.data.subarray(i, i + 4), i)
    }
  }
  pixels.rect(OPENING.left - 1, ROOM_PX, 1, 6, wall.deep).rect(OPENING.right, ROOM_PX, 1, 6, wall.deep)
  for (let step = 0; step < STEPS; step++) {
    const x = step * STEP.width
    const y = treadY(step)
    pixels.shade(x + 2, y + 10, STEP.width, 5, 0.7)
    pixels.rect(x, y + 2, STEP.width + 1, STEP.height + 2, tread.dark).rect(x, y, STEP.width + 1, 3, tread.base).rect(x, y, STEP.width + 1, 1, tread.rim).rect(x, y + 3, 1, STEP.height, tread.deep)
  }
  // Rails of the opening, on the upper floor.
  for (let x = OPENING.left; x < OPENING.right; x += 6) pixels.rect(x, ROOM_PX - 14, 1, 14, STEEL.base)
  pixels.rect(OPENING.left, ROOM_PX - 15, OPENING.right - OPENING.left, 2, RED.base).rect(OPENING.left, ROOM_PX - 15, OPENING.right - OPENING.left, 1, RED.rim)
  if (!isNight) return pixels
  const dark = atNight(pixels, [0.3, 0.28, 0.27])
  const nightSlab = new Pixels(WIDTH, LEVEL_PX)
  paintSlab(nightSlab, 0, WIDTH, place, true, false)
  return dark.draw(nightSlab, 0, LEVEL_PX)
}

/** The rail of the flight, to lay over the people who climb. */
export function paintStairRail(isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, LEVEL_PX * 2)
  for (let step = 0; step < STEPS; step++) pixels.rect(step * STEP.width + 4, treadY(step) - 14, 1, 14, STEEL.base)
  const start = treadY(0) - 10
  pixels.line(0, start, WIDTH - 1, start - LEVEL_PX + 1, RED.rim).line(0, start + 1, WIDTH - 1, start - LEVEL_PX + 2, RED.base).line(0, start + 2, WIDTH - 1, start - LEVEL_PX + 3, RED.dark)
  return isNight ? atNight(pixels, [0.36, 0.32, 0.3]) : pixels
}
