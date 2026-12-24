import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import type { RoomType } from '../../../src/data/catalog.ts'
import { IVORY, OAK, RED, STEEL, TERRACOTTA, YELLOW, mix, tones } from '../colors.ts'
import { Pixels, Surface, atNight, random } from '../engine.ts'
import { paintRoom } from '../rooms/index.ts'

/* The great project while it is built: bare floors first, then the finished room appears from the ground up, behind the scaffolding. */

export const SITE_STAGES = 3
const WIDTH = 10 * CELL_PX
const HEIGHT = ROOM_PX + 2 * LEVEL_PX
/** Bottom of each of the three levels, from the top. */
const FLOORS = [ROOM_PX, ROOM_PX + LEVEL_PX, HEIGHT]
const CONCRETE = tones('#a39c8f')

/** Columns, slabs and reinforcing bars over the first `levels` levels; the city shows through everything else. */
function concreteFrame(pixels: Pixels, levels: readonly number[]): void {
  for (const level of levels) {
    const bottom = FLOORS[level]
    const top = bottom - (level === 0 ? ROOM_PX : LEVEL_PX)
    for (const x of [0, 104, 208, 310]) {
      pixels.rect(x, top, 10, bottom - top, CONCRETE.base).rect(x, top, 2, bottom - top, CONCRETE.light).rect(x + 8, top, 2, bottom - top, CONCRETE.dark)
    }
    for (let x = 30; x < WIDTH - 20; x += 52) pixels.rect(x, top, 1, bottom - top, '#8a5a34').rect(x + 24, top, 1, bottom - top, '#8a5a34')
    pixels.rect(0, bottom - 7, WIDTH, 7, CONCRETE.base).rect(0, bottom - 7, WIDTH, 1, CONCRETE.rim).rect(0, bottom - 1, WIDTH, 1, CONCRETE.deep)
  }
}

function scaffolding(pixels: Pixels, top: number): void {
  pixels.as(Surface.Furniture, () => {
    for (let x = 6; x < WIDTH; x += 44) pixels.rect(x, top, 2, HEIGHT - top - 3, YELLOW.base).rect(x, top, 1, HEIGHT - top - 3, YELLOW.light).rect(x - 1, HEIGHT - 4, 4, 2, STEEL.dark)
    for (let y = top + 24; y < HEIGHT - 12; y += 32) {
      pixels.rect(0, y, WIDTH, 2, OAK.light).rect(0, y, WIDTH, 1, OAK.rim).rect(0, y + 2, WIDTH, 1, OAK.deep).rect(0, y - 12, WIDTH, 1, YELLOW.dark)
      for (let x = 6; x < WIDTH - 44; x += 88) pixels.line(x, y, x + 44, y - 24, YELLOW.dark)
    }
  })
}

/** A dust sheet tied to the scaffolding, half open. */
function dustSheet(pixels: Pixels, x: number, y: number, width: number, height: number): void {
  for (let i = 0; i < width; i++) {
    const fold = i % 7
    pixels.rect(x + i, y, 1, height - Math.round(Math.sin((i / width) * Math.PI * 2) * 3), fold === 0 ? '#c9d0bfd8' : fold < 3 ? '#e6e8d6b8' : '#d6dac8a8')
  }
  for (let i = 4; i < width; i += 14) pixels.rect(x + i, y, 2, 2, STEEL.base)
}

/** Crane hook, tool boxes, bricks, cones and a fence: enough for people to work around. */
function groundWorks(pixels: Pixels, seed: number): void {
  const next = random(seed)
  const ground = HEIGHT - 3
  pixels.as(Surface.Furniture, () => {
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - (row % 2); i++) pixels.rect(24 + i * 8 + (row % 2) * 4, ground - 5 - row * 5, 7, 4, mix(TERRACOTTA.base, TERRACOTTA.dark, next() * 0.5)).rect(24 + i * 8 + (row % 2) * 4, ground - 5 - row * 5, 7, 1, TERRACOTTA.light)
    pixels.rect(22, ground, 54, 2, OAK.dark)
    for (const x of [96, 236]) pixels.polygon([[x, ground], [x + 5, ground - 15], [x + 10, ground]], RED.light).rect(x + 2, ground - 8, 6, 3, IVORY.light).rect(x - 2, ground - 1, 14, 2, RED.dark)
    pixels.rect(266, ground - 18, 30, 18, YELLOW.base).rect(266, ground - 18, 30, 1, YELLOW.rim).rect(294, ground - 17, 2, 17, YELLOW.dark).ellipse(272, ground - 1, 3, 3, STEEL.base).ellipse(290, ground - 1, 3, 3, STEEL.base).polygon([[262, ground - 18], [270, ground - 30], [286, ground - 30], [292, ground - 18]], CONCRETE.base).ellipse(278, ground - 25, 5, 4, CONCRETE.dark)
    for (let x = 120; x < 220; x += 34) pixels.rect(x, ground - 20, 32, 3, x % 68 ? RED.base : IVORY.light).rect(x, ground - 12, 32, 3, x % 68 ? IVORY.light : RED.base).rect(x + 2, ground - 22, 2, 22, STEEL.base).rect(x + 28, ground - 22, 2, 22, STEEL.base)
  })
}

function workLamps(pixels: Pixels, isNight: boolean, positions: readonly (readonly [number, number])[]): void {
  for (const [x, y] of positions) {
    pixels.rect(x - 1, y - 4, 1, 4, STEEL.base).rect(x - 3, y, 7, 3, STEEL.dark)
    pixels.as(isNight ? Surface.Lit : Surface.Wall, () => pixels.rect(x - 2, y + 3, 5, 1, isNight ? '#fff3cf' : IVORY.light))
    if (!isNight) continue
    for (let j = 0; j < 44; j++) pixels.as(Surface.Lit, () => pixels.rect(x - 2 - j * 0.45, y + 4 + j, 5 + j * 0.9, 1, `#ffdf9a${Math.max(4, 44 - j).toString(16).padStart(2, '0')}`))
  }
}

export function paintSite(type: RoomType, stage: number, isNight: boolean): Pixels {
  const pixels = new Pixels(WIDTH, HEIGHT)
  const finishedLevels = stage
  const scene = paintRoom({ type, plan: 0, scheme: 0, isBasement: false }, isNight ? 'nightOff' : 'dayOff')
  const bare = [0, 1, 2].slice(0, 3 - finishedLevels)
  if (stage === 0) concreteFrame(pixels, [2])
  else concreteFrame(pixels, bare)
  const revealTop = finishedLevels === 0 ? HEIGHT : FLOORS[2 - finishedLevels]
  const structure = isNight ? atNight(pixels, [0.26, 0.25, 0.25]) : pixels
  for (const layer of [scene.back, scene.front]) structure.draw(cropAbove(layer, revealTop), 0, 0)
  const works = new Pixels(WIDTH, HEIGHT)
  scaffolding(works, stage === 0 ? FLOORS[1] - 26 : stage === 1 ? 24 : 0)
  if (stage === 1) dustSheet(works, 140, FLOORS[0] + 6, 88, 54)
  if (stage === 2) dustSheet(works, 52, 6, 88, 50)
  if (stage < 2) groundWorks(works, 7 + stage)
  structure.draw(isNight ? atNight(works, [0.34, 0.31, 0.29]) : works, 0, 0)
  workLamps(structure, isNight, stage === 0 ? [[60, 110], [180, 110], [280, 110]] : [[96, FLOORS[1] - 52], [228, FLOORS[1] - 52], [60, FLOORS[2] - 50], [270, FLOORS[2] - 50]])
  return structure
}

/** Only what lies under a given height. */
function cropAbove(layer: Pixels, top: number): Pixels {
  const result = new Pixels(layer.width, layer.height).draw(layer, 0, 0)
  result.data.fill(0, 0, top * layer.width * 4)
  return result
}
