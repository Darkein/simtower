import { STAIRS } from '../../../src/data/catalog.ts'
import type { PlaceId } from '../../../src/data/places.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { CHROME, IVORY, OAK, RED, STEEL, tones, type Tones } from '../colors.ts'
import { Pixels, atNight } from '../engine.ts'

export const WIDTH = STAIRS.width * CELL_PX
export const HEIGHT = LEVEL_PX * 2
export const STEPS = 8
export const STEP = { width: WIDTH / STEPS, height: LEVEL_PX / STEPS }
export const FOOT_Y = LEVEL_PX + ROOM_PX
export const POST_HEIGHT = 14
/** Lighter than the walls outside: the flight stands out from a dark room, and dark from a lit one. */
const STEPS_NIGHT = [0.6, 0.56, 0.52] as const
const RAIL_NIGHT = [0.62, 0.55, 0.5] as const

const MATERIALS: Record<PlaceId, { tread: Tones; stringer: Tones }> = {
  city: { tread: CHROME, stringer: STEEL },
  sea: { tread: OAK, stringer: IVORY },
  mountain: { tread: tones('#c08a54'), stringer: tones('#5b3a22') },
  desert: { tread: tones('#e6c993'), stringer: tones('#9c6238') },
  // Borrowed from the city until the old town is drawn.
  oldTown: { tread: CHROME, stringer: STEEL },
}

/** Steps go from the lower floor, on the left, to the edge of the upper one, on the right. */
export const treadY = (step: number) => FOOT_Y - (step + 1) * STEP.height

/** An open flight over two floors, laid over the rooms. It goes up to the right: the display mirrors every other level. */
export function paintStairs(place: PlaceId, isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, HEIGHT)
  const { tread, stringer } = MATERIALS[place]
  const stringerRows = [stringer.light, stringer.base, stringer.base, stringer.deep]
  for (let x = 0; x < WIDTH; x++) {
    const top = FOOT_Y - 1 - x
    stringerRows.forEach((color, row) => top + row < FOOT_Y && pixels.dot(x, top + row, color))
  }
  for (let step = 0; step < STEPS; step++) {
    const x = step * STEP.width
    const y = treadY(step)
    pixels.rect(x, y, STEP.width + 1, 1, tread.rim).rect(x, y + 1, STEP.width + 1, 1, tread.base).rect(x, y + 2, STEP.width + 1, 1, tread.deep)
  }
  return isNight ? atNight(pixels, STEPS_NIGHT) : pixels
}

/** The rail of a flight, to lay over the people who climb. */
export function paintStairRail(isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, HEIGHT)
  for (let step = 0; step < STEPS; step += 2) pixels.rect(step * STEP.width + 4, treadY(step) - POST_HEIGHT, 1, POST_HEIGHT, STEEL.base)
  const start = treadY(0) - 10
  const end = start - LEVEL_PX + 1
  pixels.rect(WIDTH - 3, end + 2, 1, POST_HEIGHT, STEEL.base)
  pixels.line(0, start, WIDTH - 1, end, RED.rim).line(0, start + 1, WIDTH - 1, end + 1, RED.base).line(0, start + 2, WIDTH - 1, end + 2, RED.dark)
  return isNight ? atNight(pixels, RAIL_NIGHT) : pixels
}
