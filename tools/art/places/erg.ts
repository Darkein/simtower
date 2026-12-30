import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { Terrain, noise, tidy, type CrestPoint, type Ground } from './terrain.ts'

const AIR_LEVELS = 4
/** Rows of a strip: what trembles in the hot air is cut in strips, that the scene moves one by one. */
const STRIP_PX = 3

/** Cuts a picture in strips `name/0`, `name/1`... from its top to its foot. */
function strips(picture: NewPicture, name: string, source: InkPixels): Pictures {
  return Object.fromEntries(Array.from({ length: source.height / STRIP_PX }, (_, index) => [
    `${name}/${index}`, picture(source.width, STRIP_PX).stamp(source, 0, -index * STRIP_PX),
  ]))
}

/* ------------------------------ Rocks ------------------------------ */

/** Middle, width of the flat top, and height of each table of rock. */
const MESAS = [[96, 74, 92], [176, 20, 112], [226, 10, 88], [468, 170, 74], [560, 40, 104], [880, 24, 66], [1010, 110, 98], [1096, 16, 118], [1330, 60, 60]] as const

/** Tables and needles of red rock at the horizon, their feet lost in the hot air. */
function mesas(picture: NewPicture): InkPixels {
  const [width, height] = [1500, 126]
  const p = picture(width, height)
  const [flutes, blocks, air] = [noise(31, width, 9), noise(32, width, 34), noise(33, width, 60, 20)]
  const inAir = (ink: string, x: number, up: number) => {
    const fog = 0.5 + Math.max(0, 1 - up / 86) ** 1.3 * 4.4 + air(x, up) * 0.4
    return fog >= AIR_LEVELS ? 'haze0' : `${ink}${Math.max(0, Math.floor(fog))}`
  }
  for (const [middle, top, tall] of MESAS) {
    const cliff = tall * 0.52
    for (let x = middle - top / 2 - tall; x < middle + top / 2 + tall; x++) {
      const step = Math.round(blocks(x * 1.3, middle) * 5)
      const away = Math.abs(x - middle) - top / 2 + flutes(x, 3) * 2
      const roof = away < 0 ? tall + Math.min(0, step) : away < 5 ? tall - 6 - away * 3 : tall - cliff - (away - 5) * 0.62
      const side = (x - middle) / (top / 2 + 6)
      for (let up = Math.round(roof); up > 0; up--) {
        const isCliff = away < 5 && up > tall - cliff
        const relief = isCliff ? flutes(x, up * 0.05) * 0.8 - side * 0.75 : -side * 0.5 + flutes(x * 0.5, up * 0.4) * 0.35
        const layer = isCliff && (tall - up) % 13 > 10
        const ink = relief > 0.42 ? 'mesaSun' : relief > -0.12 ? 'mesa' : relief > -0.62 ? 'mesaShade' : 'mesaDeep'
        const x1 = (x + width) % width
        p.dot(x1, height - up, inAir(layer && ink === 'mesa' ? 'mesaShade' : layer && ink === 'mesaSun' ? 'mesa' : ink, x1, up))
      }
    }
  }
  return p.rect(0, height - 8, width, 8, 'haze0')
}

/* ------------------------------ Dunes ------------------------------ */

interface Dune {
  /** Its summit. */
  x: number
  z: number
  height: number
  /** How far its crest runs on the left of the summit, on the right, and towards us. */
  left: number
  right: number
  arm: number
  /** Where the end of the arm is, from the summit. */
  lean: number
  bend: number
}

const SLOPES = { windward: 0.32, lee: 0.64 }

/** The crest rises from the left to the summit, then comes down towards us in an S; another one goes away on the right, in the shade. */
function raiseDune(terrain: Terrain, { x, z, height, left, right, arm, lean, bend }: Dune): void {
  const line = (length: number, pointAt: (share: number) => CrestPoint) => {
    const count = Math.max(3, Math.ceil(length / 13))
    return Array.from({ length: count + 1 }, (_, index) => pointAt(index / count))
  }
  const rise = line(left, (share) => ({ x: x - left * (1 - share), z: z - 0.1 * left * Math.sin((1 - share) * 3), height: height * (0.06 + 0.94 * share ** 1.5) }))
  const fall = line(arm, (share) => ({ x: x + lean * share + bend * Math.sin(share * Math.PI * 1.9), z: Math.max(0, z - arm * share), height: height * (1 - share) ** 0.85 + 1 }))
  const crest = soften([...rise, ...fall.slice(1)])
  terrain.dune(crest, SLOPES)
  const summit = crest[rise.length - 1]
  terrain.dune(line(right, (share) => ({
    x: summit.x + right * share, z: summit.z + right * 0.16 * Math.sin(share * 2.6), height: summit.height * (1 - share) ** 1.25 + 2,
  })), { windward: 0.5, lee: SLOPES.lee })
}

/** Rounds the bends of a crest: the wind leaves no corner. */
function soften(points: readonly CrestPoint[]): CrestPoint[] {
  let line = [...points]
  for (let round = 0; round < 5; round++) {
    line = line.map((point, index) => {
      const [before, after] = [line[index - 1], line[index + 1]]
      if (!before || !after) return point
      return { x: (before.x + point.x * 2 + after.x) / 4, z: (before.z + point.z * 2 + after.z) / 4, height: (before.height + point.height * 2 + after.height) / 4 }
    })
  }
  return line
}

const toneOf = ({ light }: Ground, [sun, bright, half, shade, deep]: readonly string[]) =>
  light > 0.79 ? sun : light > 0.6 ? bright : light > 0.44 ? half : light > 0.1 ? shade : deep

const FAR_TONES = ['duneSun', 'dune', 'duneHalf', 'duneShade', 'duneDeep']
const NEAR_TONES = ['sandSun', 'sand', 'sandHalf', 'sandShade', 'sandDeep']

/** `thickness` of the air, from 0, in front of the nearest crests, to 1. */
function sandSea(picture: NewPicture, [width, height, depth]: readonly [number, number, number], seed: number, dunes: readonly Dune[], thickness: number): InkPixels {
  const terrain = new Terrain(width, depth, seed)
  const turn = (Math.PI * 2) / width
  terrain.roll((x, z) => 9 + 5 * Math.sin(x * turn * 3 + z / 40 + seed) + 4 * Math.sin(x * turn * 7 - z / 23) + 2 * Math.sin(x * turn * 13 + z / 17))
  for (const dune of dunes) raiseDune(terrain, dune)
  terrain.smooth(3)
  const air = noise(seed + 9, width, 90, 40)
  const p = terrain.paint(picture(width, height), 0.3, (ground) => {
    const up = ground.height + ground.z * 0.3
    const fog = thickness * 4 + (ground.z / depth) * 0.7 + Math.max(0, 1 - up / (height * 0.55)) * 3 + air(ground.x, ground.z) * 0.4 - 0.6
    return fog >= AIR_LEVELS ? 'haze1' : `${toneOf(ground, FAR_TONES)}${Math.max(0, Math.floor(fog))}`
  })
  return tidy(p, 1)
}

const FAR_DUNES: Dune[] = [
  { x: 150, z: 120, height: 62, left: 190, right: 120, arm: 110, lean: 40, bend: 14 },
  { x: 420, z: 140, height: 44, left: 130, right: 130, arm: 120, lean: 60, bend: -10 },
  { x: 690, z: 130, height: 74, left: 210, right: 150, arm: 120, lean: 30, bend: 18 },
  { x: 960, z: 145, height: 46, left: 140, right: 110, arm: 130, lean: 50, bend: 12 },
  { x: 1240, z: 125, height: 66, left: 200, right: 150, arm: 115, lean: 44, bend: -14 },
  { x: 300, z: 60, height: 30, left: 150, right: 110, arm: 60, lean: 50, bend: 8 },
  { x: 830, z: 55, height: 34, left: 160, right: 120, arm: 55, lean: 40, bend: 8 },
  { x: 1090, z: 60, height: 26, left: 120, right: 120, arm: 60, lean: 40, bend: 8 },
]
const MIDDLE_DUNES: Dune[] = [
  { x: 330, z: 210, height: 118, left: 320, right: 230, arm: 210, lean: 90, bend: 30 },
  { x: 860, z: 220, height: 84, left: 240, right: 200, arm: 200, lean: 70, bend: -22 },
  { x: 1320, z: 205, height: 104, left: 300, right: 240, arm: 205, lean: 100, bend: 26 },
  { x: 90, z: 90, height: 42, left: 190, right: 150, arm: 90, lean: 60, bend: 12 },
  { x: 640, z: 90, height: 50, left: 230, right: 170, arm: 90, lean: 50, bend: 14 },
  { x: 1130, z: 80, height: 40, left: 200, right: 150, arm: 80, lean: 60, bend: 12 },
]

/* ------------------------------ Oasis ------------------------------ */

type Next = () => number

function farPalm(p: InkPixels, x: number, foot: number, height: number, next: Next): void {
  const lean = (next() - 0.5) * 7
  for (let row = 0; row < height; row++) p.rect(x + lean * (row / height) ** 2, foot - row, row < 6 ? 3 : 2, 1, 'groveTrunk')
  const [headX, headY] = [x + lean + 1, foot - height]
  for (const [index, angle] of [2.9, 0.25, 3.5, -0.35, -2.3, -0.8, -1.9, -1.25, 2.4, 0.75].entries()) {
    const length = 10 + next() * 5
    for (let step = 0; step < length; step++) {
      const share = step / length
      const y = headY + Math.sin(angle) * step * 0.7 + share * share * 7
      p.rect(headX + Math.cos(angle) * step, y, 1, 2 + (step % 2), index % 3 === 0 ? 'groveDark' : 'grove')
      if (index > 3 && step > 2) p.rect(headX + Math.cos(angle) * step, y, 1, 1, 'groveLight')
    }
  }
}

function ksarHouse(p: InkPixels, x: number, foot: number, width: number, height: number, next: Next): void {
  const face = Math.round(width * 0.7)
  p.rect(x, foot - height, width, height, 'ksarDark').rect(x, foot - height, face, height, 'ksar').rect(x, foot - height, 1, height, 'ksarLight')
  for (let crenel = 0; crenel < width - 1; crenel += 4) p.rect(x + crenel, foot - height - 2, 2, 2, crenel < face ? 'ksarLight' : 'ksar')
  for (let y = foot - height + 5; y < foot - 4; y += 9) {
    for (let window = x + 3; window < x + face - 2; window += 6) if (next() < 0.7) p.rect(window, y, 2, 3, ['ksarEarly', 'ksarMiddle', 'ksarMiddle', 'ksarOwl'][Math.floor(next() * 4)])
  }
}

/** A walled village of raw earth, its towers, its palm grove and a pond not much wider than a house. */
function oasis(picture: NewPicture): InkPixels {
  const [width, height] = [430, 96]
  const p = picture(width, height)
  const next = random(207)
  const foot = 84
  for (let palm = 0; palm < 16; palm++) farPalm(p, 14 + next() * 400, foot - 6, 34 + next() * 22, next)
  for (const [x, size, tall] of [[128, 26, 34], [150, 22, 46], [168, 30, 30], [194, 24, 40], [214, 34, 28], [240, 22, 38], [258, 28, 26]]) ksarHouse(p, x, foot, size, tall, next)
  for (const x of [118, 206, 282]) {
    p.polygon([[x, foot], [x + 2, foot - 58], [x + 12, foot - 58], [x + 14, foot]], 'ksar').polygon([[x + 9, foot], [x + 9, foot - 58], [x + 12, foot - 58], [x + 14, foot]], 'ksarDark')
    p.rect(x + 1, foot - 61, 3, 4, 'ksarLight').rect(x + 6, foot - 61, 3, 4, 'ksarLight').rect(x + 10, foot - 61, 3, 4, 'ksar').rect(x + 5, foot - 50, 3, 5, 'ksarMiddle').rect(x + 5, foot - 36, 3, 4, 'ksarOwl')
    for (let y = foot - 28; y < foot - 4; y += 6) p.rect(x + 3, y, 2, 2, 'ksarDark')
  }
  p.rect(112, foot - 14, 190, 16, 'ksar').rect(112, foot - 14, 190, 1, 'ksarLight').rect(112, foot - 3, 190, 5, 'ksarDark')
  for (let x = 112; x < 300; x += 6) p.rect(x, foot - 17, 3, 3, 'ksarLight')
  p.rect(158, foot - 12, 12, 14, 'ksarDark').rect(160, foot - 9, 8, 11, 'ksarMiddle').rect(100, foot + 2, 206, 2, 'ksarGlow')
  p.ellipse(356, foot + 3, 30, 4, 'pond').rect(338, foot + 1, 20, 1, 'pondLight').rect(352, foot + 4, 24, 1, 'pondLight')
  for (const [x, tall] of [[18, 40], [40, 54], [66, 44], [92, 58], [312, 50], [330, 60], [384, 56], [402, 42]]) farPalm(p, x, foot + 4, tall, next)
  for (let bush = 0; bush < 26; bush++) p.ellipse(next() * width, foot + 3 + next() * 3, 3 + next() * 6, 2 + next() * 2, next() < 0.5 ? 'grove' : 'groveDark')
  return p
}

const NEAR_DUNES: Dune[] = [
  { x: 270, z: 205, height: 104, left: 300, right: 230, arm: 200, lean: 110, bend: 34 },
  { x: 1190, z: 210, height: 88, left: 280, right: 240, arm: 205, lean: 90, bend: -28 },
  { x: 1560, z: 160, height: 56, left: 220, right: 150, arm: 150, lean: 80, bend: 18 },
  { x: 60, z: 60, height: 34, left: 190, right: 170, arm: 60, lean: 60, bend: 10 },
  { x: 620, z: 44, height: 20, left: 190, right: 200, arm: 44, lean: 50, bend: 8 },
  { x: 980, z: 60, height: 32, left: 210, right: 170, arm: 60, lean: 50, bend: 12 },
  { x: 1400, z: 50, height: 28, left: 180, right: 160, arm: 50, lean: 60, bend: 8 },
]
const OASIS = { x: 540, z: 120 }

/** The dunes behind the street, combed by the wind, with the oasis in one of their hollows. */
function nearDunes(picture: NewPicture): InkPixels {
  const [width, height, depth] = [1700, 176, 250]
  const terrain = new Terrain(width, depth, 71)
  const turn = (Math.PI * 2) / width
  terrain.roll((x, z) => 10 + 5 * Math.sin(x * turn * 3 + z / 50) + 3 * Math.sin(x * turn * 8 - z / 30))
  for (const dune of NEAR_DUNES) raiseDune(terrain, dune)
  terrain.smooth(4)
  const [bends, gusts] = [noise(72, width, 60, 34), noise(73, width, 120, 50)]
  const village = oasis(picture)
  const p = picture(width, height)
  return terrain.paint(p, 0.3, (ground) => {
    const { x, z, light } = ground
    const isRipple = light > 0.5 && light < 0.86 && gusts(x, z) > -0.25 && Math.sin(z * 0.52 + bends(x, z) * 5 + Math.sin(x * turn * 40)) > 0.55
    if (isRipple) return light > 0.79 ? 'sand' : 'sandRipple'
    return toneOf(ground, NEAR_TONES)
  }, ({ x, z }, y) => {
    if (x === OASIS.x && z === OASIS.z) p.stamp(village, x - village.width / 2, y - village.height + 6)
  })
}

function lonePalm(picture: NewPicture, height: number, seed: number): InkPixels {
  const p = picture(40, height)
  farPalm(p, 18, height - 1, height - 14, random(seed))
  return p
}

export function paintErg(picture: NewPicture): Pictures {
  return {
    ...strips(picture, 'mesas', mesas(picture)),
    ...strips(picture, 'farDunes', sandSea(picture, [1500, 117, 170], 41, FAR_DUNES, 0.34)),
    dunes: sandSea(picture, [1600, 190, 260], 51, MIDDLE_DUNES, 0.1),
    nearDunes: nearDunes(picture), 'farPalm/0': lonePalm(picture, 72, 3), 'farPalm/1': lonePalm(picture, 58, 6),
  }
}
