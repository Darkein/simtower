import { BRASS, BURGUNDY, COPPER, GREEN, MARBLE, PETROL, TERRACOTTA, WALNUT, mix, tones, type Color, type Tones } from '../../colors.ts'
import { Surface } from '../../engine.ts'
import { standInFront, type Designs } from '../design.ts'
import { asFurniture, plant } from '../furniture.ts'
import { bulb, globeLamp, glow, shine } from '../lamps.ts'
import type { Scene } from '../scene.ts'
import { boards, mouldedPanels, skirting, slabFloor, woodFloor } from '../surfaces.ts'
import { glass, letDaylightIn, reflection } from '../windows.ts'

/** The board of the hall, empty: its number is a part of its own, laid over it. See parts/hallNumbers.ts. */
export const NUMBER_BOARD = { x: 269, y: 7, width: 32, height: 20 }

interface HallFinish {
  stone: Color
  joint: Color
  rim: Color
  pillar: Color
  floor: Color
  isWooden: boolean
  desk: Color
  panel: Color
  bench: Tones
  pot: Tones
  /** Pointed arches filled with a wooden screen between the pillars, tiles at their foot, and brass lanterns. */
  hasScreens?: boolean
  /** An old wall: landscapes painted under round arches, a painted foot, and iron lanterns. */
  hasFrescoes?: boolean
}

/** City: honey stone and walnut. Sea: whitewash, pine and terracotta. Mountain: larch, grey stone and copper. Desert: sandstone, cedar and glazed tiles. Old town: travertine, terracotta and frescoes. */
const FINISHES: readonly HallFinish[] = [
  { stone: '#d3c19a', joint: '#bba87f', rim: '#e2d3b0', pillar: '#c4b189', floor: '#b7a47e', isWooden: false, desk: '#8a5630', panel: '#744628', bench: BURGUNDY, pot: BRASS },
  { stone: '#e9e1cc', joint: '#d2c7ac', rim: '#f8f2e2', pillar: '#ddd1b6', floor: '#c98f63', isWooden: false, desk: '#b98c55', panel: '#c19a66', bench: TERRACOTTA, pot: TERRACOTTA },
  { stone: '#aca08d', joint: '#8f8371', rim: '#c4b9a6', pillar: '#8a5c36', floor: '#93643a', isWooden: true, desk: '#6f4526', panel: '#8f5e36', bench: GREEN, pot: COPPER },
  { stone: '#e3c896', joint: '#c9a970', rim: '#f3deb2', pillar: '#d3b27a', floor: '#d9bd8c', isWooden: false, desk: '#8a5a34', panel: '#7a4c2b', bench: PETROL, pot: COPPER, hasScreens: true },
  { stone: '#e8d8b8', joint: '#d2bd96', rim: '#f6ead0', pillar: '#dcc8a4', floor: '#bd7050', isWooden: false, desk: '#7a4a2e', panel: '#6c4229', bench: GREEN, pot: TERRACOTTA, hasFrescoes: true },
]
/** No building of the old town is high enough for the halls of the floors. */
const STREET_ONLY = 4

function hallWalls(s: Scene, finish: HallFinish): void {
  const { pixels, width, random } = s
  pixels.rect(0, 0, width, 48, finish.stone)
  for (let y = 3, row = 0; y < 46; y += 11, row++) {
    pixels.rect(0, y, width, 1, finish.joint)
    for (let x = row % 2 ? 20 : 0; x < width; x += 40) pixels.rect(x, y, 1, 11, finish.joint).rect(x + 1, y + 1, 1, 10, finish.rim)
    for (let i = 0; i < 9; i++) pixels.rect(random() * width, y + 2 + random() * 7, 6 + random() * 14, 1, mix(finish.stone, finish.joint, 0.4))
  }
  pixels.rect(0, 0, width, 2, '#5a4a30').rect(0, 2, width, 1, BRASS.light)
  if (finish.hasScreens) tileBand(s)
  if (finish.hasFrescoes) pixels.rect(0, 37, width, 8, '#b98a5c').rect(0, 37, width, 1, '#8c4f38').rect(0, 39, width, 5, '#c79c6c').rect(0, 45, width, 1, '#8c4f38')
  skirting(s, mix(finish.joint, '#5a3a18', 0.45))
  if (finish.isWooden) woodFloor(s, finish.floor, 15)
  else slabFloor(s, finish.floor, 26)
}

function pillars({ pixels }: Scene, finish: HallFinish, positions: readonly number[]): void {
  const tone = tones(finish.pillar)
  for (const x of positions) pixels.rect(x, 3, 3, 43, tone.base).rect(x, 3, 1, 43, tone.rim).rect(x + 3, 3, 1, 43, tone.dark).rect(x - 1, 3, 5, 3, BRASS.base)
}

const CEDAR = '#8a5a34'
const TILE_COLORS = ['#1f6a66', '#e8dcc0', '#c8703a', '#e8dcc0']

/** A moucharabieh in a pointed arch: light passes behind the wood. */
function screenArch(s: Scene, x: number, width: number): void {
  const { pixels } = s
  const [top, bottom] = [7, 36]
  const insetAt = (y: number) => Math.max(0, Math.round((width / 2) * (1 - Math.sqrt(Math.min(1, (y - top + 1) / 11)))))
  const isInside = (column: number, y: number) => column >= insetAt(y) && column < width - insetAt(y)
  for (let y = top - 2; y < bottom; y++) {
    const inset = y < top ? width / 2 - 2 : insetAt(y)
    pixels.rect(x + inset - 2, y, width - inset * 2 + 4, 1, '#c29b60')
  }
  pixels.as(s.isEmpty ? Surface.Wall : Surface.Lit, () => {
    for (let y = top; y < bottom; y++) pixels.rect(x + insetAt(y), y, width - insetAt(y) * 2, 1, s.isEmpty ? '#8d7a58' : s.isNight ? '#e9a951' : '#fbe6b4')
  })
  for (let y = top; y < bottom; y++) {
    for (let i = 0; i < width; i++) {
      if (!isInside(i, y)) continue
      const isWood = (i + y) % 6 === 0 || (i - y + 60) % 6 === 0 || i % 6 === 3 || !isInside(i - 1, y) || !isInside(i + 1, y) || !isInside(i, y - 1)
      if (isWood) pixels.dot(x + i, y, CEDAR)
    }
  }
  pixels.rect(x - 2, bottom, width + 4, 2, tones(CEDAR).light).rect(x - 2, bottom + 1, width + 4, 1, tones(CEDAR).dark)
  glow(s, x + width / 2, 24, 30, 30, { strength: 0.3 })
}

/** The hills behind the town, painted long ago in a round arch: pale, because people stand in front. */
function fresco({ pixels }: Scene, x: number, width: number, hasTower: boolean): void {
  const [top, bottom] = [6, 36]
  const half = width / 2
  const roofAt = (column: number) => top + Math.round(12 * (1 - Math.sqrt(Math.max(0, 1 - ((column + 0.5 - half) / half) ** 2))))
  for (let column = -2; column < width + 2; column++) pixels.rect(x + column, column < 0 || column >= width ? top + 12 : roofAt(column) - 2, 1, bottom - (column < 0 || column >= width ? top + 12 : roofAt(column) - 2), '#a9694a')
  for (let column = 0; column < width; column++) {
    const [far, near] = [21 + 2.5 * Math.sin(column / 7 + x), 27 + 2 * Math.sin(column / 5 + x * 2)].map(Math.round)
    pixels.rect(x + column, roofAt(column), 1, far - roofAt(column), '#bfd0c2').rect(x + column, far, 1, near - far, '#a3b596').rect(x + column, near, 1, bottom - near, '#c9b98a')
    if (column % 4 < 2) pixels.rect(x + column, near + 2, 1, bottom - near - 2, '#b7ae7e')
  }
  pixels.rect(x + 3, 19, width - 6, 1, '#d6dcc8')
  for (const [share, tall] of [[0.2, 13], [0.3, 10], [0.84, 14]]) pixels.rect(x + Math.round(width * share), 31 - tall, 2, tall, '#74896c').rect(x + Math.round(width * share), 30 - tall, 1, 1, '#74896c')
  if (hasTower) pixels.rect(x + width * 0.56, 14, 4, 12, '#d8b48c').rect(x + width * 0.56 + 3, 14, 1, 12, '#b98f70').rect(x + width * 0.56 - 1, 13, 6, 1, '#b06a4c').rect(x + width * 0.56 + 4, 21, 8, 5, '#d8b48c').rect(x + width * 0.56 + 4, 20, 9, 1, '#b06a4c')
  else pixels.ellipse(x + width * 0.6, 17, 3, 3, '#e2cf9e')
  pixels.rect(x - 2, bottom, width + 4, 1, '#f6ead0')
}

/** An iron lantern of the street, brought inside. */
function ironLantern(s: Scene, x: number): void {
  s.pixels.rect(x, 2, 1, 3, '#33302e').polygon([[x - 3, 8], [x + 0.5, 4], [x + 4, 8]], '#33302e').rect(x - 3, 14, 7, 1, '#33302e')
  shine(s, (pixels) => pixels.rect(x - 2, 8, 5, 6, bulb(s)))
  for (const i of [-3, 3]) s.pixels.rect(x + i, 8, 1, 6, '#33302e')
  glow(s, x, 11, 44, 52, { strength: 0.75, radiusUp: 14 })
}

/** Glazed tiles along the foot of the walls. */
function tileBand({ pixels, width }: Scene): void {
  pixels.rect(0, 38, width, 7, '#e8dcc0').rect(0, 37, width, 1, BRASS.base)
  for (let x = 0; x < width; x += 8) {
    const color = TILE_COLORS[(x / 8) % 4 === 0 ? 0 : (x / 8) % 4 === 2 ? 2 : 1]
    for (let i = 0; i < 4; i++) pixels.rect(x + 3 - i, 38 + i, i * 2 + 1, 1, color).rect(x + 3 - i, 44 - i, i * 2 + 1, 1, color)
    pixels.dot(x + 7, 41, '#1f6a66')
  }
  pixels.rect(0, 45, width, 1, '#8c6b43')
}

/** A pierced brass lantern. */
function lantern(s: Scene, x: number, y: number): void {
  s.pixels.rect(x, 2, 1, y, BRASS.dark).polygon([[x - 3, y + 3], [x + 0.5, y], [x + 4, y + 3]], BRASS.base).rect(x - 3, y + 9, 7, 1, BRASS.base).rect(x - 1, y + 10, 3, 2, BRASS.dark)
  shine(s, (pixels) => pixels.rect(x - 3, y + 3, 7, 6, bulb(s)))
  for (const i of [-3, 0, 3]) s.pixels.rect(x + i, y + 3, 1, 6, BRASS.base)
  glow(s, x, y + 6, 44, 52, { strength: 0.75, radiusUp: 14 })
}

const hangLamp = (s: Scene, finish: HallFinish, x: number) => (finish.hasScreens ? lantern(s, x, 5) : finish.hasFrescoes ? ironLantern(s, x) : globeLamp(s, x, 4))

/** The reception, on the right, under the number of the floor. */
function reception(s: Scene, finish: HallFinish): void {
  const { pixels } = s
  const { x, y, width, height } = NUMBER_BOARD
  boards(s, 266, 4, 54, 42, finish.panel, 6)
  pixels.rect(x, y, width, height, '#1b1613').outline(x, y, width, height, BRASS.light)
  glow(s, x + width / 2, y + height / 2, 26, 22, { strength: 0.4 })
}

function receptionDesk(s: Scene, finish: HallFinish): void {
  asFurniture(s, (pixels) => {
    mouldedPanels(s, 268, 33, 50, 23, finish.desk, 12)
    pixels.rect(266, 31, 54, 2, MARBLE.rim).rect(266, 33, 54, 1, WALNUT.deep).rect(268, 54, 50, 1, BRASS.light)
  })
}

function hallBench(s: Scene, x: number, finish: HallFinish): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, 44, 46, 3, finish.bench.base).rect(x, 44, 46, 1, finish.bench.rim).rect(x + 3, 47, 1, 9, BRASS.base).rect(x + 42, 47, 1, 9, BRASS.base)
  })
}

/** Where the queue of the reception starts, against the glazed front. */
function queueRope(s: Scene, finish: HallFinish): void {
  asFurniture(s, (pixels) => {
    for (const x of [241, 261]) pixels.rect(x, 38, 2, 15, BRASS.base).rect(x, 38, 1, 15, BRASS.rim).rect(x - 1, 37, 4, 2, BRASS.light).rect(x - 1, 53, 4, 1, BRASS.dark)
    pixels.rect(243, 40, 3, 2, finish.bench.base).rect(246, 42, 4, 2, finish.bench.base).rect(250, 43, 4, 2, finish.bench.base).rect(254, 42, 4, 2, finish.bench.base).rect(258, 40, 3, 2, finish.bench.base)
  })
}

const finishOf = (s: Scene) => FINISHES[s.seed % FINISHES.length]

/** Halls of the 15th floor and above: a window, a bench, a lot of room to wait. */
function skyLobby(s: Scene): void {
  const { pixels } = s
  const finish = finishOf(s)
  hallWalls(s, finish)
  pixels.rect(214, 6, 44, 36, BRASS.dark)
  glass(s, 215, 7, 42, 34)
  for (const x of [229, 243]) pixels.rect(x, 7, 1, 34, BRASS.base)
  reflection(s, 229, 7, 14, 34)
  letDaylightIn(s, 215, 7, 42, 34, 3, 2)
  // Sun of the glazed doors that stand outside the picture, on the elevators' side.
  if (!s.isNight) for (const x of [6, 66, 126]) s.sunWindows.push({ x, y: -4, width: 34, height: 60, columns: 2, rows: 3 })
  if (finish.hasScreens) for (const x of [16, 38, 66, 88, 116, 138, 168, 190]) screenArch(s, x, 18)
  for (const x of finish.hasScreens ? [36, 86, 136, 187, 236] : [24, 74, 124, 172, 236]) hangLamp(s, finish, x)
  pillars(s, finish, [10, 60, 110, 160])
  reception(s, finish)
  hallBench(s, 198, finish)
  plant(s, 256, 55, 38, 'palm', finish.pot)
  plant(s, 194, 54, 34, 'olive', finish.pot)
  plant(s, 296, 55, 26, 'olive', finish.pot)
}

/** Ground floor: a revolving door on the street, letter boxes, and the reception with room for its queue. */
function streetLobby(s: Scene): void {
  const { pixels } = s
  const finish = finishOf(s)
  hallWalls(s, finish)
  // Glazed front with its revolving door.
  pixels.rect(170, 4, 92, 44, BRASS.dark).rect(170, 4, 92, 1, BRASS.rim)
  glass(s, 172, 6, 88, 40)
  for (const x of [172, 238]) reflection(s, x, 6, 22, 40)
  for (const x of [194, 237]) pixels.rect(x, 5, 2, 43, BRASS.base).rect(x, 5, 1, 43, BRASS.rim)
  pixels.rect(172, 16, 88, 1, BRASS.base)
  asFurniture(s, () => pixels.rect(196, 9, 41, 6, WALNUT.base).rect(196, 9, 41, 1, BRASS.rim).rect(196, 14, 41, 1, BRASS.base))
  pixels.rect(215, 15, 2, 34, BRASS.light).rect(203, 15, 1, 33, BRASS.base).rect(229, 15, 1, 33, BRASS.base)
  pixels.as(Surface.Glass, () => pixels.rect(204, 15, 11, 33, '#dff0e81e').rect(217, 15, 12, 33, '#0b1d2626'))
  pixels.rect(214, 30, 4, 1, BRASS.rim).rect(196, 48, 41, 2, '#5c4a3a').rect(190, 50, 54, 3, tones(finish.bench.dark).base)
  letDaylightIn(s, 172, 6, 88, 40, 4, 2)
  if (finish.hasScreens) for (const x of [16, 38, 66, 88]) screenArch(s, x, 18)
  if (finish.hasFrescoes) for (const x of [17, 67]) fresco(s, x, 40, x === 17)
  for (const x of finish.hasScreens || finish.hasFrescoes ? [36, 86, 140, 184, 247] : [24, 74, 124, 184, 247]) hangLamp(s, finish, x)
  pillars(s, finish, [10, 60, 110, 160])
  // Letter boxes.
  pixels.rect(124, 12, 32, 22, BRASS.dark)
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) pixels.rect(125 + i * 5, 13 + j * 5, 4, 4, BRASS.base).rect(125 + i * 5, 13 + j * 5, 4, 1, BRASS.rim).rect(126 + i * 5, 15 + j * 5, 2, 1, BRASS.deep)
  shine(s, () => pixels.rect(127, 10, 26, 1, bulb(s)))
  glow(s, 140, 14, 26, 26, { strength: 0.4 })
  reception(s, finish)
  plant(s, 165, 55, 36, 'olive', finish.pot)
  queueRope(s, finish)
  standInFront(s)
  receptionDesk(s, finish)
}

export const HALL: Designs = {
  hall: { lampColor: [1, 0.88, 0.64], schemes: FINISHES.length, levels: 'above', plans: [skyLobby, streetLobby], isUseless: (plan, scheme) => scheme === STREET_ONLY && plan === 0 },
}
