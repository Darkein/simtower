import { random } from '../engine.ts'
import { cypress, paintHills } from './hills.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { paintHeavens } from './sky.ts'
import { beam, crown, halos } from './street.ts'
import { noise } from './terrain.ts'
import { paintUndertown } from './undertown.ts'

type Next = () => number

/* ------------------------------ Birds ------------------------------ */

/** A swift is all wings: a thin sickle, that leans when it turns. */
function swift(picture: NewPicture): Pictures {
  const paint = (lean: number, lift: number) => {
    const p = picture(17, 9)
    for (let reach = 0; reach <= 8; reach++) for (const side of [-1, 1]) {
      const y = 3 + lift * (reach / 8) + (reach / 8) ** 2 * 3 + side * reach * lean
      p.rect(8 + side * reach, y, 1, reach < 4 ? 2 : 1, 'swift')
    }
    return p.rect(8, 2, 1, 5, 'swift').rect(7, 3, 3, 2, 'swift')
  }
  return { 'swift/0': paint(0.14, 0), 'swift/1': paint(-0.14, 0), 'swift/2': paint(0, -4) }
}

/* ------------------------------ Trees ------------------------------ */

const CYPRESS = ['pineLight', 'pine', 'pineDark'] as const

const tallCypress = (picture: NewPicture, height: number): InkPixels => {
  const p = picture(Math.ceil(height * 0.26), height)
  p.rect(p.width / 2 - 2, height - 8, 4, 8, 'trunkDark')
  cypress(p, p.width / 2, height - 3, height - 3, CYPRESS)
  const next = random(height)
  for (let tuft = 0; tuft < height * 0.8; tuft++) {
    const [x, y] = [next() * p.width, next() * (height - 10)]
    if (!p.isEmpty(Math.floor(x), Math.floor(y)) && !p.isEmpty(Math.floor(x), Math.floor(y + 4))) p.rect(x, y, 1, 3 + next() * 3, next() < 0.5 ? 'pineDark' : x < p.width / 2 ? 'pineLight' : 'pine')
  }
  return p
}

/** The pine of Italy: a leaning trunk that opens like an umbrella. */
function umbrellaPine(picture: NewPicture, width: number, height: number, lean: number, seed: number): InkPixels {
  const p = picture(width, height)
  const next = random(seed)
  const middle = width / 2 + lean
  const fork = height * 0.42
  for (let y = fork; y < height; y++) {
    const share = (y - fork) / (height - fork)
    const x = middle - lean * share ** 1.4
    const half = 3.4 + share * 2.6
    p.rect(x - half, y, half * 2, 1, 'trunk').rect(x - half, y, 2, 1, 'trunkLight').rect(x + half - 2, y, 2, 1, 'trunkDark')
    if (next() < 0.3) p.rect(x - half + next() * half * 1.4, y, 2 + next() * 3, 1, 'trunkDark')
  }
  for (const [reach, up] of [[-0.36, 0.2], [-0.2, 0.14], [0.02, 0.12], [0.2, 0.15], [0.37, 0.21]]) {
    p.line(middle, fork + 6, middle + reach * width * 0.55, fork - height * 0.08, 'trunkDark', 3).line(middle + reach * width * 0.55, fork - height * 0.08, middle + reach * width, height * up + 14, 'trunk', 2)
  }
  /* Flat cushions of needles, the lower ones in the shade of the others. */
  for (const [rise, spread, ink] of [[0.2, 0.96, 'pineDark'], [0.16, 0.9, 'pine'], [0.1, 0.62, 'pine']] as const) {
    for (let cushion = 0; cushion < 11; cushion++) {
      const share = cushion / 10 - 0.5
      const [x, y] = [middle + share * width * spread * 0.82, height * (rise + share * share * 0.18) + next() * 4]
      const [radiusX, radiusY] = [width * (0.09 + next() * 0.04), height * (0.032 + next() * 0.014)]
      p.ellipse(x, y + 3, radiusX, radiusY, 'pineDark').ellipse(x, y, radiusX, radiusY, ink)
      if (ink === 'pine') p.ellipse(x - radiusX * 0.2, y - radiusY * 0.45, radiusX * 0.66, radiusY * 0.45, 'pineLight')
    }
  }
  return p
}

/** A bush of oleander in flower. */
function oleander(picture: NewPicture, seed: number): InkPixels {
  const p = picture(56, 40)
  crown(p, 28, 22, 21, 'leaf', seed)
  const next = random(seed)
  for (let flower = 0; flower < 26; flower++) {
    const [x, y] = [8 + next() * 40, 4 + next() * 26]
    if (!p.isEmpty(Math.floor(x), Math.floor(y))) p.rect(x, y, 3, 2, 'bloom').dot(x, y, 'bloomLight')
  }
  return p
}

/* ------------------------------ Walls ------------------------------ */

const paneOf = (luck: number) => (luck < 0.18 ? 'paneEarly' : luck < 0.42 ? 'paneMiddle' : luck < 0.54 ? 'paneOwl' : 'pane')

/** A window with its stone frame and its green shutters, open or pulled. */
function window(p: InkPixels, x: number, y: number, width: number, height: number, next: Next, hasFlowers = false): void {
  const isClosed = next() < 0.22
  p.rect(x - 2, y - 2, width + 4, height + 4, 'marble').rect(x - 3, y + height + 1, width + 6, 2, 'marbleDark').rect(x - 3, y - 3, width + 6, 1, 'marbleLight')
  p.rect(x, y, width, height, paneOf(next()))
  if (isClosed) p.rect(x, y, width, height, 'shutter').rect(x + width / 2, y, 1, height, 'shutterDark')
  else p.rect(x + width / 2, y, 1, height, 'marble').rect(x, y + height * 0.4, width, 1, 'marble')
  const leaf = Math.max(4, Math.round(width / 2))
  for (const left of isClosed ? [] : [x - 2 - leaf, x + width + 2]) p.rect(left, y - 1, leaf, height + 2, 'shutter').rect(left, y - 1, 1, height + 2, 'shutterLight').rect(left + leaf - 1, y - 1, 1, height + 2, 'shutterDark')
  for (const left of isClosed ? [x] : [x - 1 - leaf, x + width + 3]) for (let slat = y + 2; slat < y + height; slat += 3) p.rect(left, slat, isClosed ? width : leaf - 2, 1, 'shutterDark')
  if (!hasFlowers) return
  p.rect(x - 3, y + height - 1, width + 6, 4, 'clay').rect(x - 3, y + height + 2, width + 6, 1, 'clayDark')
  for (let flower = x - 4; flower < x + width + 3; flower += 3) p.rect(flower, y + height - 4 + (flower % 2), 3, 3, flower % 4 < 2 ? 'leaf' : 'leafLight').dot(flower + 1, y + height - 4, 'bloom')
}

/** Rows of round tiles, and the shade of the eaves on the wall under them. */
function tiledRoof(p: InkPixels, x: number, top: number, width: number, height: number, face: number): void {
  for (let row = 0; row < height; row++) {
    const inset = Math.round((height - row) * 1.1)
    p.rect(x + inset, top + row, width - inset * 2, 1, row % 4 === 3 ? 'roofDark' : 'roof')
  }
  for (let ridge = x + height; ridge < x + width - height; ridge += 5) {
    const slant = (ridge - x - width / 2) / width
    p.line(ridge - slant * height * 0.8, top + 1, ridge, top + height - 2, ridge < x + face ? 'roofLight' : 'roofDark')
  }
  p.rect(x + height, top, width - height * 2, 1, 'roofLight').rect(x, top + height - 1, width, 2, 'roofDark')
  for (let end = x; end < x + width; end += 5) p.rect(end, top + height - 2, 3, 2, end < x + face ? 'roofLight' : 'roof')
}

/** A wall with its lit face and its side in the shade, spots where the plaster is gone, a stone foot. */
function stucco(p: InkPixels, x: number, top: number, width: number, foot: number, face: number, ink: string, next: Next): void {
  p.rect(x, top, face, foot - top, ink).rect(x, top, 2, foot - top, `${ink}Light`).rect(x + face, top, width - face, foot - top, `${ink}Dark`)
  for (let patch = 0; patch < (face * (foot - top)) / 900; patch++) {
    const [left, y] = [x + 4 + next() * (face - 22), top + 12 + next() * (foot - top - 40)]
    p.rect(left, y, 6 + next() * 12, 1, `${ink}Light`).rect(left + 2, y + 2, 4 + next() * 9, 1, `${ink}Light`)
  }
  p.rect(x, top, width, 5, `${ink}Dark`)
  p.rect(x, foot - 12, face, 12, 'marble').rect(x + face, foot - 12, width - face, 12, 'marbleDark').rect(x, foot - 12, face, 1, 'marbleLight')
  for (let block = x + 14; block < x + width; block += 18) p.rect(block, foot - 11, 1, 11, 'marbleDark')
}

function archedDoor(p: InkPixels, x: number, foot: number, width: number, height: number, ink: string): void {
  const half = width / 2
  p.ellipse(x + half, foot - height + half, half + 4, half + 4, 'marble').rect(x - 4, foot - height + half, width + 8, height - half, 'marble').rect(x + half - 2, foot - height - 4, 5, 6, 'marbleLight')
  p.ellipse(x + half, foot - height + half, half, half, 'shopLight').rect(x, foot - height + half, width, height - half, ink)
  p.rect(x + half, foot - height + half, 1, height - half, `${ink}Dark`).rect(x, foot - height + half, width, 2, `${ink}Dark`)
}

/** A shop under its awning, with its crates in front. */
function shop(p: InkPixels, x: number, foot: number, width: number, cloth: string, next: Next): void {
  p.rect(x - 2, foot - 44, width + 4, 44, 'marble').rect(x, foot - 42, width, 42, 'shopWarm').rect(x + 2, foot - 40, width - 4, 14, 'shopLight').rect(x + width * 0.62, foot - 40, 1, 40, 'woodDark')
  for (let jar = x + 4; jar < x + width - 6; jar += 6) p.rect(jar, foot - 32 + next() * 3, 4, 6, next() < 0.5 ? 'clay' : 'leafDark')
  for (let stripe = 0; stripe * 6 < width + 10; stripe++) p.polygon([[x - 2 + stripe * 6 * 0.94, foot - 48], [x + 4 + stripe * 6 * 0.94, foot - 48], [x + 1 + stripe * 6, foot - 36], [x - 5 + stripe * 6, foot - 36]], stripe % 2 ? 'marbleLight' : cloth)
  for (const left of [x + 2, x + 16]) p.rect(left, foot - 9, 12, 9, 'wood').rect(left, foot - 9, 12, 1, 'woodLight').rect(left, foot - 5, 12, 1, 'woodDark')
  for (let fruit = 0; fruit < 8; fruit++) p.ellipse(x + 4 + fruit * 3 + (fruit > 3 ? 2 : 0), foot - 10, 1.6, 1.6, fruit > 3 ? 'lemon' : 'bloomDark')
}

function chimney(p: InkPixels, x: number, foot: number, ink: string): void {
  p.rect(x, foot - 16, 9, 16, ink).rect(x + 6, foot - 16, 3, 16, `${ink}Dark`).rect(x - 1, foot - 18, 11, 2, 'roof').rect(x + 1, foot - 21, 3, 3, 'roofDark').rect(x + 5, foot - 21, 3, 3, 'roofDark')
}

function house(picture: NewPicture, width: number, storeys: number, seed: number, ink: string, cloth: string, hasPergola: boolean): InkPixels {
  const next = random(seed)
  const [roof, storey, ground] = [44, 50, 62]
  const height = roof + storeys * storey + ground
  const p = picture(width, height)
  const face = Math.round(width * 0.76)
  stucco(p, 6, roof, width - 12, height, face - 6, ink, next)
  chimney(p, width * 0.7, roof - 14, ink)
  tiledRoof(p, 0, roof - 20, width, 20, face)
  if (hasPergola) {
    for (const x of [22, 58, 94]) p.rect(x, 4, 3, 22, 'wood').rect(x, 4, 1, 22, 'woodLight')
    p.rect(14, 3, 92, 3, 'woodDark')
    for (let leaf = 0; leaf < 34; leaf++) p.ellipse(16 + next() * 88, 3 + next() * 7, 3 + next() * 3, 2 + next() * 2, ['leaf', 'leafDark', 'leafLight'][leaf % 3])
  }
  for (let row = 0; row < storeys; row++) {
    const y = roof + 14 + row * storey
    for (let x = 26; x < face - 18; x += 44) window(p, x, y, 13, 25, next, next() < 0.45)
    window(p, face + 10, y, 9, 25, next)
    if (row > 0) p.rect(6, y - 9, face - 6, 2, 'marble').rect(face, y - 9, width - face - 6, 2, 'marbleDark')
  }
  shop(p, 22, height, 46, cloth, next)
  archedDoor(p, Math.min(face - 40, 94), height, 22, 46, 'wood')
  /* Clothes that dry between two windows. */
  const line = roof + storey + 2
  for (const [index, cloth] of ['marbleLight', 'azure', 'bloom', 'marbleLight'].entries()) p.rect(46 + index * 12, line, 8, 9 + (index % 2) * 3, cloth)
  p.rect(38, line, 58, 1, 'iron')
  return p
}

/** A church front of white and green marble, its rose window, and its bell tower behind. */
function church(picture: NewPicture): Pictures {
  const [width, height] = [250, 372]
  const p = picture(width, height)
  const glowing = picture(width, height)
  const next = random(241)
  /* The bell tower, on the right, a little behind. */
  const [towerX, towerTop] = [178, 62]
  p.rect(towerX, towerTop, 34, height - towerTop, 'brick').rect(towerX + 34, towerTop, 18, height - towerTop, 'brickDark').rect(towerX, towerTop, 2, height - towerTop, 'brickLight')
  p.polygon([[towerX - 4, towerTop], [towerX + 25, 8], [towerX + 56, towerTop]], 'roof').polygon([[towerX + 25, 8], [towerX + 56, towerTop], [towerX + 33, towerTop]], 'roofDark').rect(towerX + 24, 0, 2, 12, 'iron').rect(towerX + 21, 4, 8, 1, 'iron')
  for (const [index, y] of [towerTop + 10, towerTop + 64, towerTop + 118].entries()) {
    p.rect(towerX - 2, y - 8, 38, 3, 'marble').rect(towerX + 34, y - 8, 20, 3, 'marbleDark')
    for (let arch = 0; arch < 3 - index; arch++) {
      const x = towerX + 17 - (3 - index) * 5 + arch * 10
      p.ellipse(x + 5, y + 6, 4, 5, 'pane').rect(x + 1, y + 6, 8, 20, 'pane')
    }
    p.ellipse(towerX + 43, y + 6, 4, 5, 'pane').rect(towerX + 39, y + 6, 8, 20, 'pane')
  }
  for (let course = towerTop + 40; course < height; course += 7) for (let x = towerX + 2 + (course % 2) * 6; x < towerX + 50; x += 13) if (next() < 0.5) p.rect(x, course, 7, 1, x < towerX + 34 ? 'brickLight' : 'brick')
  /* The front: a high middle under its pediment, two lower sides joined by scrolls. */
  const [low, high] = [height - 128, height - 238]
  p.rect(6, low, 176, 128, 'marble').rect(176, low, 6, 128, 'marbleDark').rect(46, high, 96, 120, 'marble')
  for (const side of [-1, 1]) for (let row = 0; row < 46; row++) {
    const reach = 38 * (1 - Math.sqrt(1 - ((row - 46) / 46) ** 2))
    const from = 94 + side * 48
    p.rect(side < 0 ? from - (38 - reach) * (row / 46) ** 0.6 : from, low - 46 + row, (38 - reach) * (row / 46) ** 0.6, 1, row < 3 ? 'verdigris' : 'marble')
  }
  for (const x of [26, 162]) p.ellipse(x, low - 13, 9, 9, 'verdigris').ellipse(x, low - 13, 6, 6, 'marbleLight').ellipse(x, low - 13, 3, 3, 'verdigris')
  p.polygon([[38, high], [94, high - 34], [150, high]], 'verdigris').polygon([[48, high - 2], [94, high - 29], [140, high - 2]], 'marble').ellipse(94, high - 11, 7, 7, 'gilt').ellipse(94, high - 11, 4, 4, 'marbleLight').rect(93, high - 46, 2, 13, 'iron').rect(90, high - 43, 8, 1, 'iron')
  p.rect(40, high, 108, 5, 'marbleLight').rect(40, high + 5, 108, 1, 'marbleDark').rect(0, low - 1, 188, 6, 'marbleLight').rect(0, low + 5, 188, 2, 'marbleDark')
  /* Green lines in the marble. */
  for (const x of [50, 66, 120, 136]) p.outline(x, high + 14, 8, 88, 'verdigris')
  for (let x = 12; x < 176; x += 27) p.outline(x, low + 14, 20, 26, 'verdigris').outline(x + 5, low + 19, 10, 16, 'verdigris')
  for (const y of [high + 9, low - 6]) p.rect(48, y, 92, 1, 'verdigris')
  p.ellipse(94, high + 52, 25, 25, 'verdigris').ellipse(94, high + 52, 22, 22, 'marbleLight').ellipse(94, high + 52, 18, 18, 'paneMiddle')
  for (let ray = 0; ray < 12; ray++) p.line(94, high + 52, 93.5 + 17 * Math.cos((ray * Math.PI) / 6), high + 51.5 + 17 * Math.sin((ray * Math.PI) / 6), 'marble')
  p.ellipse(94, high + 52, 5, 5, 'marble').ellipse(94, high + 52, 3, 3, 'gilt')
  glowing.ellipse(94, high + 52, 32, 32, 'halo1').ellipse(94, high + 52, 18, 18, 'halo2')
  /* Doors under striped arches. */
  for (const [x, size] of [[34, 22], [80, 28], [132, 22]]) {
    const tall = size * 2.5
    for (let ring = 8; ring > 0; ring -= 2) p.ellipse(x + size / 2, height - tall + size / 2, size / 2 + ring, size / 2 + ring, ring % 4 ? 'marble' : 'verdigris')
    archedDoor(p, x, height, size, tall, 'wood')
  }
  for (const x of [8, 66, 118, 172]) p.rect(x, low + 46, 6, 82, 'verdigris').rect(x, low + 46, 2, 82, 'marbleDark').rect(x - 2, low + 42, 10, 4, 'marbleLight')
  p.rect(20, height - 6, 148, 3, 'marbleLight').rect(12, height - 3, 164, 3, 'marble')
  return { church: p, churchGlow: glowing }
}

/** The old gate of the town between its two towers, with swallow tails on its walls. */
function gate(picture: NewPicture): InkPixels {
  const [width, height] = [330, 236]
  const p = picture(width, height)
  const next = random(243)
  const merlons = (x: number, top: number, count: number, isShade = false) => {
    for (let tooth = 0; tooth < count; tooth++) p.polygon([[x + tooth * 15, top], [x + tooth * 15, top - 13], [x + tooth * 15 + 5, top - 7], [x + tooth * 15 + 10, top - 13], [x + tooth * 15 + 10, top]], isShade ? 'brickDark' : 'brick').rect(x + tooth * 15, top - 11, 1, 11, isShade ? 'brick' : 'brickLight')
  }
  const wall = (x: number, top: number, wide: number, shade: number) => {
    p.rect(x, top, wide, height - top, 'brick').rect(x, top, 2, height - top, 'brickLight').rect(x + wide - shade, top, shade, height - top, 'brickDark')
    for (let y = top + 16; y < height; y += 6) for (let left = x + 4 + (y % 4) * 3; left < x + wide - 10; left += 15) if (next() < 0.34) p.rect(left, y, 8, 1, left > x + wide - shade ? 'brick' : next() < 0.5 ? 'brickLight' : 'brickDark')
    p.rect(x - 2, top, wide + 4, 3, 'marble').rect(x - 1, top + 3, wide + 2, 7, 'brickDark')
    for (let corbel = x; corbel < x + wide; corbel += 7) p.rect(corbel, top + 3, 4, 6, 'brick')
  }
  merlons(18, 92, 20)
  wall(8, 92, 314, 0)
  for (const x of [84, 204]) {
    merlons(x, 32, 3)
    wall(x, 32, 44, 12)
    for (const y of [56, 104, 152]) p.rect(x + 16, y, 5, 14, 'pane').rect(x + 15, y - 2, 7, 2, 'marble')
  }
  merlons(130, 66, 5)
  wall(128, 66, 76, 0)
  p.rect(158, 82, 17, 20, 'marble').polygon([[160, 84], [173, 84], [173, 93], [166.5, 100], [160, 93]], 'bloomDark').rect(166, 84, 2, 16, 'gilt').rect(160, 89, 13, 2, 'gilt')
  /* The passage: the road and a cypress on the other side of the wall. */
  p.ellipse(166, height - 74, 28, 28, 'marble').rect(138, height - 74, 56, 74, 'marble').ellipse(166, height - 74, 23, 24, 'brickDark').rect(143, height - 74, 46, 74, 'brickDark')
  p.ellipse(169, height - 72, 19, 20, 'azureLight').rect(150, height - 72, 38, 72, 'azureLight').rect(150, height - 40, 38, 40, 'leaf').rect(150, height - 40, 38, 3, 'leafLight').polygon([[162, height - 38], [168, height - 38], [186, height], [152, height]], 'marbleLight')
  cypress(p, 178, height - 26, 40, CYPRESS)
  cypress(p, 157, height - 30, 28, CYPRESS)
  /* Ivy that climbs on both ends. */
  for (const [x, reach] of [[22, 50], [292, 74]]) for (let leaf = 0; leaf < reach * 2; leaf++) {
    const up = next() ** 1.5 * reach * 1.5
    p.ellipse(x + (next() - 0.5) * (reach - up * 0.4), height - up, 3, 2, ['leaf', 'leafDark', 'leafLight'][leaf % 3])
  }
  return p
}

/** Two rows of arches of an aqueduct, broken at both ends: the sky and the hills show through. */
function aqueduct(picture: NewPicture): InkPixels {
  const [width, height, step] = [330, 226, 66]
  const p = picture(width, height)
  const [edge, next] = [noise(245, 512, 9), random(246)]
  const top = (x: number) => (x < 46 ? 128 - (x < 20 ? 0 : -8) : x > 286 ? 96 + (x - 286) * 1.6 : 8) + Math.round(edge(x, 1) * 4)
  for (let x = 0; x < width; x++) {
    const shade = x % step > step - 10 || x % step < 6
    p.rect(x, top(x), 1, height - top(x), shade ? 'brick' : 'brick').rect(x, top(x), 1, 3, 'brickLight')
  }
  for (const y of [10, 98]) for (let x = 0; x < width; x++) if (y > top(x)) p.rect(x, y, 1, 4, 'marble').rect(x, y + 4, 1, 2, 'brickDark')
  for (const [arcTop, foot] of [[26, 92], [116, height]]) for (let arch = 0; arch < 5; arch++) {
    const [x, half] = [arch * step + 12, step / 2 - 12]
    p.ellipse(x + half, arcTop + half, half + 4, half + 4, 'brickLight')
    for (let row = 0; row < foot - arcTop; row++) {
      const reach = row < half ? Math.round(half * Math.sqrt(1 - ((half - row) / half) ** 2)) : half
      p.erase(x + half - reach, arcTop + row, reach * 2, 1)
      p.rect(x + half - reach - 6, arcTop + row, 6, 1, 'brickDark')
    }
  }
  for (let x = 0; x < width; x++) if (top(x) > 90) p.erase(x, 0, 1, top(x))
  for (let brick = 0; brick < 260; brick++) {
    const [x, y] = [Math.floor(next() * (width - 8)), Math.floor(top(0) * 0 + 14 + next() * (height - 20))]
    if (!p.isEmpty(x, y) && !p.isEmpty(x + 6, y)) p.rect(x, y, 6, 1, next() < 0.5 ? 'brickLight' : 'brickDark')
  }
  for (const [x, y] of [[30, 134], [60, 6], [140, 8], [262, 7], [200, 96]]) for (let leaf = 0; leaf < 16; leaf++) p.ellipse(x + (next() - 0.5) * 26, y + next() * 9 - 2, 3, 2, ['leaf', 'leafDark', 'leafLight'][leaf % 3])
  return p
}

/* ------------------------------ Alleys ------------------------------ */

const ALLEY = { width: 104, height: 212, foot: 212 }
const ALLEY_LANTERN = { x: 26, up: 96 }
interface House {
  /** Far and near corner, height of the roof and of the foot at each. */
  x: [near: number, far: number]
  top: [near: number, far: number]
  foot: [near: number, far: number]
  ink: string
}

/** The side of a house along an alley that goes away: it gets lower, and higher at its foot. */
function alleySide(p: InkPixels, { x, top, foot, ink }: House, next: Next): void {
  const [left, right] = [Math.min(...x), Math.max(...x)]
  const share = (column: number) => (column - x[0]) / (x[1] - x[0])
  const at = ([near, far]: [number, number], column: number) => Math.round(near + (far - near) * share(column))
  for (let column = left; column < right; column++) {
    p.rect(column, at(top, column), 1, at(foot, column) - at(top, column), ink)
    p.rect(column, at(top, column) - 4, 1, 4, column % 3 ? 'roof' : 'roofDark').rect(column, at(top, column), 1, 2, 'roofDark')
    p.rect(column, at(foot, column) - 5, 1, 5, 'alleyStone')
  }
  const tall = foot[0] - top[0]
  const count = Math.max(1, Math.round((right - left) / 15))
  const floors = Math.max(1, Math.round(tall / 50))
  for (let index = 0; index < count; index++) {
    const column = Math.round(left + ((index + 0.5) * (right - left)) / count) - 3
    const [roof, ground] = [at(top, column), at(foot, column)]
    const unit = (ground - roof) / tall
    for (let floor = 0; floor < floors; floor++) {
      const y = roof + (14 + floor * 46) * unit
      const size = 21 * unit
      if (y + size > ground - 44 * unit) continue
      const wide = Math.max(2, Math.round(5 * unit))
      p.rect(column, y, wide, size, paneOf(next())).rect(column - wide, y, wide - 1, size, 'alleyShutter').rect(column + wide + 1, y, wide - 1, size, 'alleyShutter')
      if (next() < 0.5) p.rect(column - 2, y + size, wide + 4, 2, 'clayDark').rect(column - 2, y + size - 2, wide + 4, 2, 'leaf').dot(column, y + size - 3, 'bloom').dot(column + 3, y + size - 2, 'bloom')
    }
  }
}

/** A street that climbs between old houses, for the gap between two buildings. Pale and plain where people cross. */
function alley(picture: NewPicture, houses: readonly House[], seed: number, end: (p: InkPixels, next: Next) => void): InkPixels {
  const p = picture(ALLEY.width, ALLEY.height)
  const next = random(seed)
  const [far, near] = [170, ALLEY.foot]
  p.rect(0, far, ALLEY.width, near - far, 'alleyGround')
  end(p, next)
  for (const side of houses) alleySide(p, side, next)
  for (let step = 0, y = far + 1; y < near - 2; step++, y += 3 + step * 0.9) {
    const share = (y - far) / (near - far)
    p.rect(45 - share * 44, y, 14 + share * 88, 1, 'alleyLight').rect(45 - share * 44, y + 1, 14 + share * 88, 1, 'alleyStep')
  }
  return p
}

function alleyLantern(p: InkPixels): InkPixels {
  const y = ALLEY.foot - ALLEY_LANTERN.up
  const { x } = ALLEY_LANTERN
  return p.rect(x - 10, y - 9, 10, 1, 'iron').line(x - 10, y - 3, x - 2, y - 9, 'iron').polygon([[x - 4, y - 4], [x, y - 9], [x + 4, y - 4]], 'iron').rect(x - 3, y - 4, 7, 8, 'lampGlass').rect(x, y - 4, 1, 8, 'lampRim').rect(x - 2, y + 4, 5, 1, 'iron')
}

function alleys(picture: NewPicture): Pictures {
  const arch = (p: InkPixels) => {
    p.rect(34, 96, 36, 76, 'rose').rect(56, 96, 14, 76, 'roseDark').rect(32, 92, 40, 4, 'roof').rect(38, 104, 5, 9, 'paneMiddle').rect(49, 104, 5, 9, 'pane').rect(60, 104, 4, 9, 'paneEarly')
    p.ellipse(52, 146, 9, 10, 'alleyStone').rect(43, 146, 18, 26, 'alleyStone').ellipse(52, 146, 7, 8, 'azureLight').rect(45, 146, 14, 26, 'azureLight').rect(45, 160, 14, 12, 'leafLight')
    cypress(p, 54, 166, 15, CYPRESS)
  }
  const belfry = (p: InkPixels) => {
    p.rect(44, 60, 12, 112, 'brick').rect(52, 60, 5, 112, 'brickDark').polygon([[42, 60], [50, 42], [59, 60]], 'roof').rect(50, 36, 1, 8, 'iron').rect(47, 66, 3, 9, 'pane').rect(53, 66, 2, 9, 'pane').rect(43, 80, 15, 2, 'marble')
    p.rect(34, 124, 38, 48, 'cream').rect(58, 124, 14, 48, 'creamDark').polygon([[32, 124], [52, 110], [74, 124]], 'roof').ellipse(51, 138, 4, 4, 'paneMiddle').ellipse(52, 158, 4, 5, 'woodDark').rect(48, 158, 8, 14, 'woodDark')
  }
  const garden = (p: InkPixels) => {
    p.rect(34, 138, 38, 34, 'alleyStone').rect(34, 136, 38, 2, 'marbleLight').rect(48, 146, 9, 26, 'leafDark').ellipse(52.5, 147, 4.5, 5, 'leafDark')
    for (const [x, tall] of [[40, 56], [50, 72], [62, 50]]) cypress(p, x, 138, tall, CYPRESS)
    for (let leaf = 0; leaf < 24; leaf++) p.ellipse(35 + (leaf * 37) % 36, 137 + ((leaf * 7) % 10), 3, 2, ['leaf', 'leafLight', 'leafDark'][leaf % 3])
  }
  const first = alley(picture, [
    { x: [31, 44], top: [70, 100], foot: [184, 172], ink: 'alleyOchre' }, { x: [74, 60], top: [58, 92], foot: [186, 172], ink: 'cream' },
    { x: [0, 31], top: [14, 48], foot: [206, 186], ink: 'alleyRose' }, { x: [104, 74], top: [34, 62], foot: [206, 187], ink: 'ochre' },
  ], 251, arch)
  /* An arch that holds two old walls apart. */
  for (let x = 28; x < 78; x++) {
    const under = 98 - 15 * Math.sqrt(Math.max(0, 1 - ((x - 53) / 25) ** 2))
    first.rect(x, 74, 1, under - 74, 'alleyRose').rect(x, 72, 1, 2, 'roof').rect(x, under - 2, 1, 2, 'alleyStone')
  }
  const second = alley(picture, [
    { x: [30, 43], top: [86, 112], foot: [184, 172], ink: 'alleyOchre' }, { x: [76, 61], top: [80, 108], foot: [186, 172], ink: 'rose' },
    { x: [0, 30], top: [40, 70], foot: [206, 185], ink: 'alleyOchre' }, { x: [104, 76], top: [20, 56], foot: [206, 188], ink: 'cream' },
  ], 252, belfry)
  const third = alley(picture, [
    { x: [28, 42], top: [92, 118], foot: [184, 172], ink: 'alleyRose' }, { x: [77, 62], top: [84, 112], foot: [187, 172], ink: 'ochre' },
    { x: [0, 28], top: [30, 60], foot: [206, 185], ink: 'alleyOchre' }, { x: [104, 77], top: [48, 78], foot: [206, 188], ink: 'rose' },
  ], 253, garden)
  /* Bougainvillea over a whole corner. */
  const next = random(254)
  for (let leaf = 0; leaf < 90; leaf++) {
    const [x, y] = [104 - next() ** 1.4 * 34, 70 + next() * 66]
    third.ellipse(x, y, 3, 2, leaf % 3 === 0 ? 'leafDark' : leaf % 3 === 1 ? 'bloom' : 'bloomDark')
  }
  return { 'alley/0': alleyLantern(first), 'alley/1': alleyLantern(second), 'alley/2': alleyLantern(third) }
}

/* ------------------------------ Things of the street ------------------------------ */

const ALIVE = ['spray0', 'spray1', 'spray2'] as const

/** A fountain of two basins. The water falls in sparkles. */
function fountain(picture: NewPicture): InkPixels {
  const p = picture(74, 58)
  p.rect(4, 54, 66, 4, 'marbleDark').rect(4, 54, 66, 1, 'marbleLight').polygon([[6, 42], [68, 42], [64, 54], [10, 54]], 'marble').polygon([[46, 42], [68, 42], [64, 54], [46, 54]], 'marbleDark').rect(4, 39, 66, 3, 'marbleLight').rect(8, 40, 58, 2, 'water')
  for (const x of [20, 33]) p.rect(x, 44, 9, 7, 'marbleLight').rect(x + 1, 45, 7, 5, 'marble')
  p.rect(34, 24, 7, 16, 'marble').rect(38, 24, 3, 16, 'marbleDark').polygon([[22, 22], [53, 22], [44, 28], [31, 28]], 'marble').polygon([[40, 22], [53, 22], [44, 28], [40, 28]], 'marbleDark').rect(21, 20, 33, 2, 'marbleLight').rect(24, 21, 27, 1, 'water')
  p.rect(35, 11, 5, 10, 'marble').ellipse(37.5, 9, 4, 4, 'marbleLight').rect(39, 8, 2, 12, 'marbleDark')
  for (const [side, reach, top, foot] of [[-1, 7, 3, 20], [1, 7, 3, 20], [-1, 15, 22, 40], [1, 15, 22, 40]]) {
    for (let drop = 0; drop < 14; drop++) {
      const share = drop / 13
      const from = foot === 20 ? 0 : 13
      p.rect(37 + side * (from + (reach + (foot === 20 ? 5 : 0)) * share), top + (foot - top) * share * share, 1, foot === 20 ? 2 : 3, ALIVE[drop % 3])
    }
  }
  p.rect(37, 0, 1, 6, 'spray0').dot(36, 2, 'spray1').dot(38, 3, 'spray2')
  for (let ripple = 0; ripple < 9; ripple++) p.rect(10 + ripple * 6, 40 + (ripple % 2), 4, 1, ALIVE[ripple % 3])
  return p
}

/** Two small tables under a parasol. */
function terrace(picture: NewPicture): InkPixels {
  const p = picture(76, 66)
  p.rect(37, 8, 2, 58, 'wood').rect(31, 63, 14, 3, 'iron')
  p.polygon([[4, 17], [38, 2], [72, 17]], 'marbleLight').polygon([[21, 17], [38, 2], [38, 17]], 'clay').polygon([[55, 17], [38, 2], [72, 17]], 'clay').polygon([[55, 17], [38, 2], [66, 17]], 'clayDark')
  for (let edge = 4; edge < 72; edge += 6) p.rect(edge, 17, 6, 3, edge % 12 === 4 ? 'clay' : 'marbleLight')
  for (const x of [6, 48]) {
    p.rect(x, 45, 22, 2, 'marbleLight').rect(x + 2, 47, 18, 4, 'bloomDark').rect(x + 10, 47, 2, 18, 'iron').rect(x + 5, 64, 12, 2, 'iron').rect(x + 6, 42, 3, 3, 'marbleLight').rect(x + 14, 39, 2, 6, 'leafDark')
  }
  for (const [x, back] of [[0, 1], [27, -1], [43, 1], [70, -1]]) p.rect(x, 52, 7, 2, 'wood').rect(back > 0 ? x : x + 6, 40, 1, 26, 'wood').rect(back > 0 ? x + 6 : x, 54, 1, 12, 'woodDark')
  return p
}

/** Lemon trees in their terracotta pots, and a bench between them. */
function lemons(picture: NewPicture): InkPixels {
  const p = picture(76, 58)
  for (const [x, seed] of [[13, 3], [63, 8]]) {
    p.rect(x - 1, 26, 3, 18, 'trunk').rect(x + 1, 26, 1, 18, 'trunkDark')
    crown(p, x, 14, 13, 'leaf', seed)
    const next = random(seed + 60)
    for (let fruit = 0; fruit < 8; fruit++) p.ellipse(x - 9 + next() * 18, 7 + next() * 16, 1.6, 2, 'lemon')
    p.polygon([[x - 9, 42], [x + 9, 42], [x + 6, 58], [x - 6, 58]], 'clay').polygon([[x + 2, 42], [x + 9, 42], [x + 6, 58], [x + 2, 58]], 'clayDark').rect(x - 10, 40, 20, 3, 'clayLight')
  }
  p.rect(24, 46, 28, 3, 'marbleLight').rect(24, 49, 28, 1, 'marbleDark').rect(27, 50, 4, 8, 'marble').rect(45, 50, 4, 8, 'marble')
  return p
}

/** A well under its iron arch, a bicycle against it. */
function well(picture: NewPicture): InkPixels {
  const p = picture(76, 60)
  p.rect(12, 38, 32, 22, 'marble').rect(32, 38, 12, 22, 'marbleDark').rect(10, 35, 36, 4, 'marbleLight').rect(12, 48, 32, 1, 'marbleDark').rect(12, 57, 34, 3, 'marbleLight')
  for (let block = 18; block < 44; block += 9) p.rect(block, 39, 1, 9, 'marbleDark').rect(block + 4, 49, 1, 8, 'marbleDark')
  for (const x of [13, 41]) p.rect(x, 8, 2, 28, 'iron')
  for (let turn = 0; turn <= 28; turn++) p.dot(14 + turn, 8 - 6 * Math.sin((turn / 28) * Math.PI), 'iron').dot(14 + turn, 9 - 6 * Math.sin((turn / 28) * Math.PI), 'iron')
  p.ellipse(28, 7, 3, 3, 'iron').rect(28, 10, 1, 16, 'woodLight').polygon([[24, 26], [33, 26], [32, 33], [25, 33]], 'wood').rect(24, 26, 9, 1, 'chrome')
  bicycleFrame(p, 48, 60, 'verdigris')
  return p
}

/* ------------------------------ What rolls ------------------------------ */

function spokes(p: InkPixels, x: number, y: number, radius: number): void {
  for (let turn = 0; turn < 40; turn++) p.dot(x + radius * Math.cos((turn / 20) * Math.PI), y + radius * Math.sin((turn / 20) * Math.PI), 'tyre')
  p.line(x - radius + 2, y, x + radius - 2, y, 'chromeDark').line(x, y - radius + 2, x, y + radius - 2, 'chromeDark').dot(x, y, 'chromeLight')
}

/** Its left end at `x`, its wheels on `foot`. */
function bicycleFrame(p: InkPixels, x: number, foot: number, ink: string): void {
  const y = foot - 7
  spokes(p, x + 6, y, 6.4)
  spokes(p, x + 27, y, 6.4)
  p.line(x + 6, y, x + 11, y - 9, ink).line(x + 11, y - 9, x + 22, y - 10, ink).line(x + 11, y - 8, x + 15, y, ink).line(x + 15, y, x + 22, y - 10, ink).line(x + 6, y, x + 15, y, ink).line(x + 27, y, x + 22, y - 13, ink)
  p.rect(x + 8, y - 12, 7, 2, 'tyre').rect(x + 20, y - 14, 5, 1, 'chrome').rect(x + 24, y - 15, 1, 2, 'tyre').rect(x + 24, y - 11, 6, 4, 'wood')
}

/** Somebody on a bicycle, bread in the basket. */
export function bicycle(picture: NewPicture, ink: string, coat: string, hair: string, bread = 'gilt'): InkPixels {
  const p = picture(36, 44)
  bicycleFrame(p, 0, 44, ink)
  p.rect(27, 22, 2, 5, bread).rect(25, 23, 1, 4, bread)
  p.line(12, 25, 18, 29, 'tyreLight', 3).line(18, 29, 15, 37, 'tyreLight', 3).rect(14, 38, 5, 2, 'woodDark')
  p.polygon([[9, 26], [11, 13], [17, 12], [18, 26]], coat).polygon([[15, 14], [24, 20], [23, 23], [14, 19]], `${coat}Dark`).rect(23, 20, 3, 2, 'skin')
  return p.rect(13, 4, 6, 8, 'skin').rect(12, 3, 7, 3, hair).rect(11, 4, 3, 6, hair).rect(18, 7, 1, 1, 'tyreDark')
}

/** A round scooter of the fifties; two people on it when `rear` gives the coat of the second one. */
function vespa(picture: NewPicture, body: string, coat: string, rear?: string): InkPixels {
  const p = picture(50, 44)
  for (const x of [12, 40]) p.ellipse(x, 38, 6, 6, 'tyre').ellipse(x, 38, 3, 3, 'chrome')
  if (rear) p.polygon([[6, 27], [8, 13], [15, 12], [16, 27]], rear).polygon([[13, 15], [22, 19], [21, 22], [12, 19]], `${rear}Dark`).rect(8, 4, 6, 8, 'skin').rect(6, 3, 8, 4, 'woodDark').rect(4, 5, 4, 7, 'woodDark').line(15, 27, 24, 34, 'tyreLight', 3)
  p.polygon([[18, 27], [19, 13], [27, 12], [28, 27]], coat).polygon([[25, 14], [36, 19], [35, 22], [24, 19]], `${coat}Dark`).rect(35, 19, 3, 2, 'skin').rect(20, 4, 7, 8, 'skin').rect(19, 1, 8, 5, 'chrome').rect(19, 1, 8, 1, 'chromeLight').rect(26, 6, 2, 1, 'tyreDark')
  p.line(26, 27, 32, 30, 'tyreLight', 3).line(32, 29, 31, 36, 'tyreLight', 3)
  p.ellipse(13, 32, 12, 6, body).rect(3, 31, 20, 5, body).ellipse(11, 30, 7, 2, `${body}Light`).rect(3, 35, 20, 2, `${body}Dark`).rect(12, 25, 17, 3, 'wood').rect(20, 36, 18, 2, `${body}Dark`)
  p.polygon([[34, 17], [38, 17], [41, 34], [36, 37], [33, 37]], body).rect(34, 18, 1, 18, `${body}Light`).ellipse(41, 33, 6, 3, body).ellipse(40, 32, 4, 1, `${body}Light`).rect(32, 16, 7, 2, 'chrome').ellipse(38.5, 18, 2, 2, 'headlight').rect(1, 30, 2, 3, 'taillight')
  return p
}

/* ------------------------------ Ground ------------------------------ */

const TILE = 256

/** Slabs of lava stone as in the old streets, and the low garden wall behind. */
function street(picture: NewPicture): Pictures {
  const next = random(261)
  const pavement = picture(TILE, 3).rect(0, 0, TILE, 1, 'pavingLight').rect(0, 1, TILE, 2, 'paving')
  const road = picture(TILE, 3).rect(0, 0, TILE, 2, 'paving').rect(0, 2, TILE, 1, 'pavingEdge')
  for (let x = 0; x < TILE; ) {
    const length = 7 + Math.floor(next() * 9)
    pavement.rect(x, 1, 1, 2, 'pavingJoint')
    road.rect(x + 3, 0, 1, 2, 'pavingJoint').rect(x + 5, 0, length - 5, 1, next() < 0.5 ? 'pavingLight' : 'paving')
    x += length
  }
  const wall = picture(TILE, 34).rect(0, 4, TILE, 30, 'garden').rect(0, 0, TILE, 4, 'gardenLight').rect(0, 4, TILE, 2, 'gardenDark')
  for (let row = 0; row < 4; row++) for (let x = (row % 2) * 9; x < TILE; x += 18) if (next() < 0.8) wall.rect(x, 7 + row * 7, 15, 1, 'gardenLight').rect(x + 16, 7 + row * 7, 1, 6, 'gardenDark')
  for (const x of [40, 168]) for (let leaf = 0; leaf < 60; leaf++) {
    const down = next() ** 1.6 * 26
    wall.ellipse(x + (next() - 0.5) * (50 - down), down, 3, 2, ['leaf', 'leafDark', 'leafLight'][leaf % 3])
  }
  return { pavement, road, backWall: wall }
}

const EARTH = { tile: 768, height: 224 }

/** What is found here and there in it: a jar, a piece of column, the foot of a wall that nobody remembers, a coin. */
function relics(picture: NewPicture): Pictures {
  const jar = picture(34, 20).ellipse(13, 10, 11, 8, 'relic').ellipse(15, 12, 8, 6, 'relicDark').rect(23, 7, 8, 5, 'relic').rect(31, 5, 2, 9, 'relic').ellipse(10, 7, 5, 3, 'relicLight')
  const shaft = picture(52, 18).rect(0, 1, 46, 15, 'relic').rect(0, 1, 46, 3, 'relicLight').rect(0, 11, 46, 5, 'relicDark').ellipse(46, 8.5, 4, 8, 'relicLight').ellipse(46, 8.5, 2, 5, 'relic').rect(0, 6, 42, 1, 'relicDark')
  const wall = picture(100, 56)
  for (let row = 0; row < 7; row++) for (let brick = row === 0 ? 2 : 0; brick < 5; brick++) {
    const [left, y] = [14 + brick * 15 + (row % 2) * 7 - row * 2, row * 8]
    wall.rect(left, y, 14, 7, 'soilBrick').rect(left, y, 14, 1, 'soilStone').rect(left, y + 6, 14, 1, 'soilDark')
  }
  return { 'relic/0': jar, 'relic/1': shaft, 'relic/2': wall, 'relic/3': picture(7, 7).ellipse(3, 3, 3, 3, 'relicLight').dot(2, 2, 'relic') }
}

/** Roots, stones and ashes: the ground beside the cellars. */
function ground(picture: NewPicture): InkPixels {
  const { tile, height } = EARTH
  const p = picture(tile, height).rect(0, 0, tile, height, 'soil')
  const next = random(263)
  const [bed, grain] = [noise(264, tile, 96, 26), noise(265, tile, 22, 5)]
  for (let y = 12; y < height; y++) for (let x = 0; x < tile; x++) {
    const layer = bed(x, y) + grain(x, y) * 0.6
    if (layer > 0.5) p.dot(x, y, 'soilLight')
    else if (layer < -0.48) p.dot(x, y, 'soilDark')
  }
  /* The bed of the street, then a line of ashes: an old fire. */
  p.rect(0, 0, tile, 12, 'soilDark')
  for (let x = 0; x < tile; x += 8) p.ellipse(x + 3, 8 + next() * 4, 3 + next() * 2, 2, next() < 0.5 ? 'soilStone' : 'soilLight')
  for (let x = 0; x < tile; x++) p.rect(x, 74 + bed(x, 5) * 7, 1, 3, 'soilDark')
  for (let stone = 0; stone < 90; stone++) p.ellipse(next() * tile, 20 + next() * (height - 40), 2 + next() * 3, 1 + next() * 2, next() < 0.6 ? 'soilStone' : 'soilLight')
  /* Roots that look for water. */
  for (const [x, reach] of [[30, 90], [232, 120], [470, 80], [650, 130]]) for (const lean of [-0.5, 0.05, 0.6]) {
    let [px, py, width] = [x + lean * 8, 8, 3]
    for (let step = 0; step < reach * (1 - Math.abs(lean) * 0.4); step++) {
      p.rect(px, py, Math.max(1, Math.round(width)), 1, 'root')
      px += lean * 0.7 + (next() - 0.5) * 1.5
      py += 1
      width *= 0.985
    }
  }
  return p
}

/** A lantern on an iron post, for the edge of the town. */
function lantern(picture: NewPicture): InkPixels {
  const p = picture(32, 92)
  p.rect(6, 6, 3, 86, 'iron').rect(6, 6, 1, 86, 'ironLight').rect(4, 84, 7, 8, 'iron').rect(3, 90, 9, 2, 'ironDark').rect(4, 60, 7, 2, 'iron').rect(9, 7, 14, 1, 'iron').line(9, 14, 16, 7, 'iron').rect(22, 7, 1, 2, 'iron')
  return p.polygon([[18, 12], [22.5, 7], [27, 12]], 'iron').rect(18, 12, 9, 10, 'lampGlass').rect(22, 12, 1, 10, 'lampRim').rect(18, 12, 1, 10, 'iron').rect(26, 12, 1, 10, 'iron').rect(19, 22, 7, 2, 'iron')
}

export function paintOldTown(picture: NewPicture): Pictures {
  return {
    ...paintHeavens(picture), ...paintHills(picture), ...paintUndertown(picture), ...swift(picture),
    'pine/0': umbrellaPine(picture, 176, 232, 10, 21), 'pine/1': umbrellaPine(picture, 140, 190, -8, 25),
    'cypress/0': tallCypress(picture, 172), 'cypress/1': tallCypress(picture, 134), 'cypress/2': tallCypress(picture, 104), oleander: oleander(picture, 5),
    'house/0': house(picture, 190, 2, 27, 'ochre', 'bloomDark', true), 'house/1': house(picture, 156, 3, 38, 'rose', 'shutter', false), ...church(picture), gate: gate(picture), aqueduct: aqueduct(picture),
    ...alleys(picture), 'thing/0': fountain(picture), 'thing/1': lemons(picture), 'thing/2': terrace(picture), 'thing/3': well(picture),
    ...street(picture), 'earth/top': ground(picture), ...relics(picture),
    lamp: lantern(picture), lampPool: picture(96, 6).ellipse(48, 3, 48, 3, 'halo2').ellipse(48, 2.5, 30, 2, 'pool'), ...halos(picture), beam: beam(picture),
    'vehicle/0': vespa(picture, 'mint', 'marble'), 'vehicle/1': bicycle(picture, 'bloomDark', 'azure', 'woodDark'), 'vehicle/2': vespa(picture, 'cream', 'azure', 'bloom'), 'vehicle/3': bicycle(picture, 'verdigris', 'lemon', 'trunk'), 'vehicle/4': vespa(picture, 'cherry', 'cream'),
  }
}
