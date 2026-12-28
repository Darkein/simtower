import { ROOMS } from '../../../src/data/catalog.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { LEAF, OLIVE, TERRACOTTA, YELLOW, tones, type Tones } from '../colors.ts'
import { Pixels, Surface, atNight, random } from '../engine.ts'

const WIDTH = ROOMS.garden.width * CELL_PX
const HEIGHT = LEVEL_PX * 2
/** The lower garden stands on this row. */
const GROUND_Y = LEVEL_PX + ROOM_PX
const SLAB = { y: ROOM_PX, height: LEVEL_PX - ROOM_PX }
/** The white iron of the windows of a garden. */
const IRON = tones('#ece8d8')
/** In line with the bars of the windows, away from the benches and from the fountain. */
const POSTS = [0, 34, 126, WIDTH - 2]
/** A pane as high as the two floors. */
const PANE = '#eef8ea14'
const GLINT = { day: '#ffffff2e', night: '#ffffff16' }
const GLINT_SLOPE = 0.42
const INSIDE_NIGHT = [0.62, 0.58, 0.55] as const
const LAMP_STEP = 17

interface Plant {
  leaf: Tones
  flower: Tones
  /** Half the width of its leaves on the ground: it gets thinner under the roof. */
  size: number
}

const stemX = (post: number, y: number) => post + Math.round(Math.sin(y / 7) * 2.4)

const CLIMBERS: { post: number; top: number; plant: Plant }[] = [
  { post: POSTS[1], top: 8, plant: { leaf: LEAF, flower: TERRACOTTA, size: 6 } },
  { post: POSTS[2], top: 5, plant: { leaf: OLIVE, flower: YELLOW, size: 5 } },
  { post: POSTS[3] - 1, top: 20, plant: { leaf: LEAF, flower: YELLOW, size: 3 } },
]

/** Winds around a post, from the lower garden to the glass above. */
function climber(pixels: Pixels, post: number, top: number, { leaf, flower, size }: Plant, dice: () => number): void {
  for (let y = GROUND_Y - 1; y >= top; y--) pixels.dot(stemX(post, y), y, leaf.deep)
  for (let y = GROUND_Y - 3; y >= top; y -= 2) {
    const reach = size * (0.5 + (0.5 * (y - top)) / HEIGHT)
    const x = stemX(post, y) + Math.round((dice() * 2 - 1) * reach) - 1
    const tone = [leaf.dark, leaf.base, leaf.base, leaf.light][Math.floor(dice() * 4)]
    pixels.rect(x, y, 4, 2, tone).rect(x + 1, y - 1, 2, 1, tone).dot(x, y, leaf.rim)
    if (dice() < 0.14) pixels.rect(x + 1, y - 1, 2, 2, flower.light).dot(x + 1, y - 1, flower.rim)
  }
}

const fairyLight = (pixels: Pixels, x: number, y: number) =>
  pixels.as(Surface.Lit, () => pixels.rect(x - 1, y - 1, 4, 4, '#ffcf7038').rect(x, y, 2, 2, '#ffe3a6'))

/** Strands of ivy that fall from the slab, over the lower garden. */
function ivy(pixels: Pixels, from: number, to: number, dice: () => number): void {
  for (let x = from; x < to; x += 3) {
    const leaf = dice() < 0.6 ? LEAF : OLIVE
    const end = SLAB.y + SLAB.height + Math.round(dice() * 11)
    for (let y = SLAB.y - 2, side = 0; y < end; y += 2, side = 1 - side) pixels.rect(x + side, y, 2, 2, side ? leaf.dark : leaf.base).dot(x + side, y, leaf.light)
  }
}

/** Makes one greenhouse of two gardens, one above the other. It is laid over them and over the slab between, behind the people. */
export function paintGreenhouse(isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, HEIGHT)
  const dice = random(41)
  POSTS.slice(1).forEach((right, index) => {
    const left = POSTS[index] + 2
    if (!isNight) pixels.rect(left, 5, right - left, GROUND_Y - 15, PANE)
    for (let y = 5; y < GROUND_Y - 10; y++) {
      for (const start of [0.5, 0.5 + 9 / (right - left)]) {
        const x = left + Math.round((right - left) * start - (y - LEVEL_PX) * GLINT_SLOPE)
        if (x >= left) pixels.rect(x, y, Math.min(4, right - x), 1, isNight ? GLINT.night : GLINT.day)
      }
    }
  })
  // The slab is dressed as an iron beam, and the posts go through it.
  pixels.rect(0, SLAB.y, WIDTH, SLAB.height, IRON.base).rect(0, SLAB.y, WIDTH, 1, IRON.rim).rect(0, SLAB.y + SLAB.height - 1, WIDTH, 1, IRON.dark)
  for (let x = 4; x < WIDTH - 4; x += 8) pixels.line(x, SLAB.y + 4, x + 3, SLAB.y + 1, IRON.dark).line(x + 4, SLAB.y + 1, x + 7, SLAB.y + 4, IRON.dark)
  for (const x of POSTS) pixels.rect(x, 3, 2, GROUND_Y - 3, IRON.base).rect(x, 3, 1, GROUND_Y - 3, IRON.rim)
  for (const [from, to] of [[6, 30], [42, 60], [84, 120], [136, 150], [164, 184]]) ivy(pixels, from, to, dice)
  for (const { post, top, plant } of CLIMBERS) climber(pixels, post, top, plant, dice)
  return isNight ? atNight(pixels, INSIDE_NIGHT) : pixels
}

/** Around the climbing plants and under the slab. Laid over the greenhouse at night, when its gardens are open. */
export function paintGreenhouseLamps(): Pixels {
  const pixels = new Pixels(WIDTH, HEIGHT)
  for (const { post, top } of CLIMBERS) for (let y = GROUND_Y - 12; y > top; y -= LAMP_STEP) fairyLight(pixels, stemX(post, y) + 2, y)
  for (let x = 12; x < WIDTH; x += LAMP_STEP) fairyLight(pixels, x, SLAB.y + SLAB.height)
  return atNight(pixels, INSIDE_NIGHT)
}
