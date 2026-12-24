import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { neonGlow, neonTubes, neonWidth, type NeonText } from './neon.ts'
import { paintHeavens } from './sky.ts'
import { beam, bus, halos, scooter, sedan, van, wagon } from './street.ts'

/* ------------------------------ Water ------------------------------ */

/** Loose dashes of light on the water. They light up in turn. */
function sparkles(picture: NewPicture, seed: number, thickness: number): InkPixels {
  const p = picture(220, 26)
  const next = random(seed)
  for (let dash = 0; dash < 30; dash++) p.rect(next() * 200, next() * 24, 4 + next() * 9 * thickness, thickness, `sparkle${Math.floor(next() * 4)}`)
  return p
}

/** The road of light under the sun and the moon, wider towards us. */
function lightPath(picture: NewPicture, start: number): InkPixels {
  const p = picture(150, 170)
  const next = random(23 + start)
  for (let y = 0; y < 170; y += 2) {
    const spread = Math.min(170, start + y)
    const half = 12 + spread * 0.32
    for (let dash = 0; dash < 3; dash++) {
      const length = 4 + next() * (6 + spread * 0.12)
      p.rect(75 - half + next() * (half * 2 - length), y, length, spread < 60 ? 1 : 2, `path${Math.floor(next() * 3)}`)
    }
  }
  return p
}

function cape(picture: NewPicture): Pictures {
  const width = 620
  const p = picture(width, 124)
  const next = random(14)
  const ridge = (x: number) => 16 + 62 * Math.sin((x / width) * Math.PI) ** 0.7 + 9 * Math.sin(x / 31) + 5 * Math.sin(x / 12 + 2)
  for (let x = 0; x < width; x++) {
    const top = Math.round(Math.min(ridge(x), x * 0.7, (width - x) * 0.32))
    const rock = Math.min(top, Math.round(9 + 7 * Math.sin(x / 19) + 5 * Math.sin(x / 7)))
    p.rect(x, 124 - top, 1, top, 'cape').rect(x, 124 - rock, 1, rock, x % 9 < 4 ? 'capeRockShade' : 'capeRock')
    if (ridge(x) > ridge(x + 4)) p.rect(x, 124 - top, 1, Math.max(0, (top - rock) * (0.25 + 0.2 * Math.sin(x * 1.7) + 0.12 * Math.sin(x / 6))), 'capeLight')
  }
  for (let house = 0; house < 34; house++) {
    const x = 190 + next() * 250
    const up = 14 + next() * 36
    const size = 6 + Math.round(next() * 5)
    p.rect(x, 124 - up - 7, size, 8, 'houses').rect(x + size, 124 - up - 7, 3, 8, 'housesShade').rect(x - 1, 124 - up - 9, size + 4, 2, 'capeRockShade')
    if (next() < 0.75) p.rect(x + 2, 124 - up - 4, 2, 3, next() < 0.7 ? 'capeLit' : 'capeLitLate')
  }
  p.rect(300, 40, 7, 34, 'houses').rect(305, 40, 3, 34, 'housesShade').polygon([[299, 40], [304, 27], [309, 40]], 'capeRockShade').rect(302, 52, 2, 4, 'capeLit')
  const [tower, foot] = [34, 104]
  p.rect(tower - 3, foot - 50, 8, 52, 'houses').rect(tower + 2, foot - 50, 3, 52, 'housesShade').rect(tower - 3, foot - 36, 8, 8, 'capeRockShade').rect(tower - 3, foot - 18, 8, 8, 'capeRockShade')
  p.rect(tower - 5, foot - 52, 12, 2, 'housesShade').rect(tower - 2, foot - 58, 6, 6, 'beaconLight').rect(tower - 3, foot - 60, 8, 2, 'capeRockShade')
  const isle = picture(260, 46)
  for (let x = 0; x < 260; x++) {
    const hill = (at: number) => Math.min(24 * Math.sin((at / 260) * Math.PI) + 8 * Math.sin(at / 23) + 1.5 * Math.sin(at / 5), at * 0.5, (260 - at) * 0.6)
    const top = Math.round(hill(x))
    for (let y = 0; y < top; y++) isle.rect(x, 46 - top + y, 1, 1, hill(x - y * 1.4 + 9) < hill(x - y * 1.4) ? 'capeFarShade' : 'capeFar')
  }
  const light = picture(300, 60).polygon([[0, 28], [300, 0], [300, 60], [0, 32]], 'beaconBeam')
  return { cape: p, isle, lighthouseBeam: light }
}

function boats(picture: NewPicture): Pictures {
  const small = picture(26, 28)
  small.rect(12, 1, 1, 24, 'woodDark').polygon([[14, 2], [24, 22], [14, 22]], 'white').polygon([[11, 6], [11, 22], [3, 22]], 'whiteDark').polygon([[2, 24], [25, 24], [21, 28], [6, 28]], 'navy').rect(2, 24, 23, 1, 'whiteLight')
  const big = picture(58, 72)
  big.rect(28, 1, 2, 60, 'wood').polygon([[31, 4], [55, 55], [31, 58]], 'white').polygon([[27, 10], [27, 56], [5, 56]], 'whiteDark')
  for (const y of [18, 31, 44]) big.line(32, y, 32 + (y - 4) * 0.42, y + 1, 'whiteDark')
  big.line(31, 58, 55, 55, 'woodDark').polygon([[3, 61], [57, 60], [50, 71], [11, 71]], 'petrol').rect(4, 61, 52, 2, 'whiteLight').rect(12, 67, 37, 1, 'petrolDark').rect(38, 53, 5, 8, 'navyDark').rect(39, 49, 3, 4, 'skin')
  const ferry = picture(152, 44)
  ferry.polygon([[2, 26], [150, 24], [140, 43], [12, 43]], 'white').rect(4, 37, 136, 6, 'navy').rect(22, 13, 100, 13, 'white').rect(34, 5, 70, 9, 'whiteLight').rect(22, 24, 100, 2, 'whiteDark').rect(88, 0, 13, 9, 'coral').rect(88, 0, 13, 2, 'navyDark')
  for (let x = 26; x < 118; x += 7) ferry.rect(x, 17, 4, 4, 'cabinLit')
  for (let x = 38; x < 100; x += 6) ferry.rect(x, 8, 3, 3, 'cabinLit')
  for (let x = 14; x < 136; x += 9) ferry.rect(x, 30, 3, 3, 'cabinLit')
  const cargo = picture(96, 22)
  cargo.polygon([[0, 14], [95, 13], [90, 21], [5, 21]], 'capeRockShade').rect(6, 4, 14, 10, 'houses').rect(8, 6, 9, 2, 'cabinLit').rect(10, 0, 3, 4, 'capeRockShade')
  for (let x = 24; x < 86; x += 10) cargo.rect(x, 8 - (x % 3), 9, 6 + (x % 3), x % 4 ? 'capeRock' : 'capeFarShade')
  return { sailSmall: small, sailBig: big, ferry, cargo }
}

function gulls(picture: NewPicture): Pictures {
  const body = (p: InkPixels) => p.rect(7, 5, 8, 2, 'gull').rect(15, 5, 2, 1, 'gull').rect(5, 6, 3, 1, 'gullShade').rect(8, 7, 5, 1, 'gullShade')
  const up = body(picture(20, 12)).polygon([[8, 5], [4, 0], [6, 0], [13, 5]], 'gullShade').line(3, 0, 5, 1, 'gullShade')
  const glide = body(picture(20, 12)).rect(1, 4, 9, 1, 'gullShade').rect(0, 3, 4, 1, 'gullShade').rect(8, 4, 5, 1, 'gull')
  const down = body(picture(20, 12)).polygon([[8, 7], [13, 7], [6, 11], [4, 11]], 'gullShade')
  return { 'gull/0': up, 'gull/1': glide, 'gull/2': down }
}

/* ------------------------------ Beach ------------------------------ */

const BEACH_WIDTH = 1500
const BEACH_HEIGHT = 132

function beach(picture: NewPicture): InkPixels {
  const p = picture(BEACH_WIDTH, BEACH_HEIGHT)
  const next = random(41)
  const turn = (2 * Math.PI) / BEACH_WIDTH
  for (let x = 0; x < BEACH_WIDTH; x++) {
    const edge = Math.round(12 + 6 * Math.sin(x * turn * 3) + 3 * Math.sin(x * turn * 11 + 1) + 1.5 * Math.sin(x * turn * 29))
    p.rect(x, edge, 1, BEACH_HEIGHT - edge, 'sand')
    p.rect(x, edge, 1, 11 + 3 * Math.sin(x * turn * 7), 'sandWet').rect(x, edge - 2, 1, 2, `foam${Math.floor(x / 23) % 3}`)
    if ((x * 7) % 31 < 19) p.rect(x, edge - 7 + 2 * Math.sin(x * turn * 17), 1, 1, `foam${(Math.floor(x / 31) + 1) % 3}`)
    if ((x * 5) % 47 < 17) p.rect(x, edge - 11, 1, 1, `foam${(Math.floor(x / 47) + 2) % 3}`)
  }
  for (let mark = 0; mark < 520; mark++) {
    const y = 30 + next() * 96
    const length = 3 + next() * (6 + y * 0.12)
    p.rect(next() * (BEACH_WIDTH - 24), y, length, 1, next() < 0.5 ? 'sandLight' : 'sandDark')
  }
  for (let ripple = 0; ripple < 60; ripple++) {
    const [x, y] = [next() * (BEACH_WIDTH - 90), 40 + next() * 60]
    p.rect(x, y, 30 + next() * 56, 2, 'sandLight').rect(x + 6, y + 2, 30 + next() * 40, 1, 'sandDark')
  }
  for (let x = 0; x < BEACH_WIDTH; x++) {
    const dune = Math.round(9 + 5 * Math.sin(x * turn * 5) + 3 * Math.sin(x * turn * 13))
    p.rect(x, BEACH_HEIGHT - dune, 1, dune, 'sandShadow')
    if ((x * 11) % 17 < 8) p.rect(x, BEACH_HEIGHT - dune - ((x * 5) % 7), 1, dune, x % 3 ? 'dune' : 'duneLight')
  }
  return p
}

function parasol(picture: NewPicture, main: string, second: string): InkPixels {
  const p = picture(44, 42)
  p.rect(12, 37, 32, 3, 'sandShadow').rect(20, 6, 2, 33, 'white')
  const stripes = [main, second, main, second, main, second]
  for (let y = 0; y < 13; y++) {
    const half = Math.round(18 * Math.sqrt(1 - ((13 - y) / 14) ** 2)) + 1
    stripes.forEach((ink, index) => {
      const left = 21 - half + (index * half * 2) / 6
      p.rect(left, 3 + y, (half * 2) / 6 + 1, 1, index < 2 ? `${ink}Light` : index < 4 ? ink : `${ink}Dark`)
    })
  }
  return p.rect(20, 1, 2, 2, 'whiteLight').rect(25, 34, 18, 2, second).rect(25, 36, 18, 1, `${main}Dark`)
}

const closedParasol = (picture: NewPicture) =>
  picture(8, 30).rect(3, 0, 2, 30, 'white').polygon([[4, 2], [7, 18], [1, 18]], 'ivoryDark').rect(1, 18, 6, 1, 'navyDark')

/** People on the beach, 18 pixels high: they are at 40 % of our distance. */
function bathers(picture: NewPicture): Pictures {
  const stand = (p: InkPixels, x: number, skin: string, suit: string, hair: string, height = 18) => {
    const top = p.height - height
    p.rect(x + 1, top, 3, 3, skin).rect(x + 1, top, 3, 1, hair).rect(x, top + 4, 5, 5, skin).rect(x, top + (suit === 'navy' ? 8 : 5), 5, suit === 'navy' ? 4 : 6, suit)
    p.rect(x, top + 11, 2, height - 11, skin).rect(x + 3, top + 11, 2, height - 11, `${skin}Dark`).rect(x + 5, top + 4, 1, 6, `${skin}Dark`)
  }
  const lie = (p: InkPixels, x: number, skin: string, towel: string) => {
    p.rect(x, p.height - 2, 26, 2, towel).rect(x + 3, p.height - 5, 19, 3, skin).rect(x + 9, p.height - 5, 6, 3, `${towel}Dark`).rect(x + 21, p.height - 6, 4, 4, skin).rect(x + 22, p.height - 7, 3, 2, 'woodDark')
  }
  const pair = picture(24, 18)
  stand(pair, 2, 'skin', 'coral', 'woodDark')
  stand(pair, 14, 'skinPale', 'navy', 'wood', 17)
  const family = picture(40, 18)
  stand(family, 2, 'skinPale', 'teal', 'ochreDark', 17)
  stand(family, 14, 'skinPale', 'coral', 'woodDark', 11)
  stand(family, 30, 'skin', 'navy', 'woodDark')
  const sunbather = picture(28, 8)
  lie(sunbather, 1, 'skin', 'teal')
  const two = picture(60, 8)
  lie(two, 1, 'skinPale', 'coral')
  lie(two, 32, 'skin', 'ochre')
  const walker = picture(30, 18)
  stand(walker, 2, 'skin', 'ivory', 'navyDark')
  walker.rect(17, 11, 9, 4, 'woodDark').rect(25, 9, 4, 3, 'woodDark').rect(17, 15, 1, 3, 'woodDark').rect(24, 15, 1, 3, 'woodDark').line(7, 9, 17, 12, 'tyreDark')
  return { 'bathers/0': pair, 'bathers/1': family, 'bathers/2': sunbather, 'bathers/3': two, 'bathers/4': walker }
}

function cabins(picture: NewPicture): InkPixels {
  const p = picture(120, 48)
  for (const [index, ink] of ['navy', 'coral', 'teal', 'ochre'].entries()) {
    const x = index * 30
    p.rect(x + 1, 17, 26, 28, 'white').rect(x + 22, 17, 5, 28, 'whiteDark')
    for (let stripe = x + 4; stripe < x + 27; stripe += 6) p.rect(stripe, 17, 3, 28, stripe > x + 20 ? `${ink}Dark` : ink)
    p.polygon([[x - 1, 18], [x + 14, 5], [x + 29, 18]], ink).polygon([[x + 14, 5], [x + 29, 18], [x + 22, 18]], `${ink}Dark`).line(x - 1, 17, x + 13, 5, `${ink}Light`)
    p.rect(x + 9, 24, 10, 21, `${ink}Dark`).rect(x + 11, 27, 6, 5, 'cabinLit').rect(x, 45, 28, 3, 'woodDark').rect(x, 45, 28, 1, 'wood')
  }
  return p
}

function lifeguard(picture: NewPicture): InkPixels {
  const p = picture(30, 58)
  p.line(6, 57, 11, 24, 'white').line(24, 57, 19, 24, 'whiteDark').line(8, 46, 22, 46, 'white').line(9, 36, 21, 36, 'white').rect(8, 22, 15, 3, 'whiteLight').rect(8, 13, 2, 10, 'white')
  p.rect(12, 12, 6, 8, 'coral').rect(13, 7, 4, 5, 'skin').rect(12, 6, 6, 2, 'ivory').rect(14, 19, 8, 3, 'skin').rect(20, 21, 2, 7, 'skinDark').rect(6, 0, 1, 23, 'iron').polygon([[7, 0], [18, 3], [7, 7]], 'ochre')
  return p
}

/** Wooden jetty that goes out over the water. */
function jetty(picture: NewPicture): InkPixels {
  const p = picture(190, 46)
  p.rect(0, 14, 190, 4, 'wood').rect(0, 14, 190, 1, 'woodLight').rect(0, 18, 190, 2, 'woodDark')
  for (let x = 8; x < 190; x += 24) p.rect(x, 18, 3, 26 - (x / 190) * 6, 'woodDark').rect(x, 6, 2, 9, 'white').rect(x - 4, 42 - (x / 190) * 6, 11, 1, 'foam1')
  return p.rect(0, 6, 190, 1, 'white').rect(150, 2, 26, 13, 'white').rect(148, 0, 30, 3, 'coral').rect(154, 6, 6, 6, 'cabinLit').rect(165, 6, 6, 9, 'navyDark')
}

/* ------------------------------ Seafront ------------------------------ */

function seaPane(p: InkPixels, x: number, y: number, width: number, height: number, next: () => number): void {
  const luck = next()
  const ink = luck < 0.12 ? 'paneEarly' : luck < 0.36 ? 'paneMiddle' : luck < 0.48 ? 'paneOwl' : 'pane'
  p.rect(x - 1, y - 1, width + 2, height + 1, 'paneFrame').rect(x, y, width, height, ink)
  if (ink === 'pane') p.rect(x, y, width, 4, 'paneTop')
  p.rect(x + width / 2, y, 1, height, 'paneFrame')
}

/** Large white hotel of the thirties, with rounded balconies. */
function grandHotel(picture: NewPicture): Pictures {
  const [width, height, face] = [372, 350, 268]
  const p = picture(width, height)
  const next = random(63)
  const roof = 58
  p.rect(0, roof, width, height - roof, 'villaShade').rect(0, roof, face, height - roof, 'villa').rect(96, 26, 76, 40, 'villa').rect(150, 26, 22, 40, 'villaShade').rect(92, 22, 84, 5, 'villaTrim')
  p.rect(0, roof - 5, width, 7, 'villaTrim').rect(0, roof + 2, face, 2, 'villaGroove').rect(face, roof - 5, width - face, 7, 'villa')
  for (let storey = 0; storey < 5; storey++) {
    const y = roof + 14 + storey * 45
    for (let x = 14; x < face - 16; x += 36) {
      seaPane(p, x + 3, y, 18, 28, next)
      p.rect(x - 3, y + 21, 30, 1, 'iron')
      for (let bar = x - 3; bar <= x + 26; bar += 4) p.rect(bar, y + 21, 1, 9, 'iron')
      p.rect(x - 5, y + 30, 34, 3, 'villaTrim').rect(x - 4, y + 33, 32, 2, 'villaGroove')
      if (next() < 0.4) p.polygon([[x, y - 3], [x + 24, y - 3], [x + 28, y + 7], [x - 4, y + 7]], storey % 2 ? 'navy' : 'coral').rect(x - 4, y + 7, 32, 2, 'ivory')
    }
    for (let x = face + 14; x < width - 18; x += 30) seaPane(p, x, y + 2, 14, 24, next)
  }
  const foot = height - 58
  p.rect(0, foot, width, 4, 'villaTrim').rect(8, foot + 10, face - 16, 48, 'shopWarm').rect(8, foot + 10, face - 16, 9, 'shopLight')
  for (let x = 8; x < face - 8; x += 28) p.rect(x, foot + 6, 5, 52, 'villa').rect(x, foot + 6, 1, 52, 'villaTrim').rect(x + 10, foot + 42, 14, 16, 'woodDark').rect(x + 9, foot + 41, 16, 2, 'ivory')
  p.rect(118, foot + 4, 42, 54, 'villaTrim').rect(122, foot + 12, 34, 46, 'shopLight').rect(138, foot + 12, 2, 46, 'woodDark').polygon([[108, foot + 4], [170, foot + 4], [178, foot + 14], [100, foot + 14]], 'navy').rect(100, foot + 14, 78, 2, 'ivory')
  const text: NeonText = { text: 'GRAND HÔTEL', x: 0, y: 34, size: 0.9 }
  const signX = Math.round(134 - neonWidth(text.text, 0.9) / 2)
  p.rect(signX - 8, 24, neonWidth(text.text, 0.9) + 16, 26, 'signBox')
  neonTubes(p, { ...text, x: signX }, 'neonAmber')
  const glow = picture(width, height)
  neonGlow(glow, { ...text, x: signX }, 'neonAmber')
  return { grandHotel: p, grandHotelGlow: glow }
}

function villa(picture: NewPicture, width: number, seed: number, shutters: string): InkPixels {
  const height = 176
  const p = picture(width, height)
  const next = random(seed)
  const face = Math.round(width * 0.7)
  const roof = 46
  p.rect(8, roof, width - 16, height - roof, 'villaShade').rect(8, roof, face - 8, height - roof, 'villa').rect(8, roof, 2, height - roof, 'villaTrim')
  p.polygon([[0, roof + 4], [26, 12], [width - 30, 12], [width, roof + 4]], 'tile').polygon([[face, 12], [width - 30, 12], [width, roof + 4], [face + 8, roof + 4]], 'tileShade')
  for (let row = 17; row < roof; row += 5) p.rect(24 - (row - 12) * 0.7, row, face - 24, 1, 'tileShade')
  p.rect(0, roof + 4, width, 3, 'villaTrim').rect(width - 66, 0, 12, 22, 'villa').rect(width - 58, 0, 4, 22, 'villaShade').rect(width - 68, 0, 16, 3, 'tile')
  for (const [row, y] of [[0, roof + 20], [1, roof + 78]]) {
    for (let x = 24; x < face - 20; x += 44) {
      if (row === 1 && x > 60 && x < 110) {
        p.rect(x - 2, y - 4, 26, 56, 'villaTrim').rect(x, y - 2, 22, 54, shutters).rect(x + 3, y + 2, 16, 14, 'paneMiddle').rect(x + 10, y - 2, 1, 54, `${shutters}Dark`)
        continue
      }
      seaPane(p, x, y, 18, 30, next)
      p.rect(x - 8, y - 1, 7, 32, shutters).rect(x + 19, y - 1, 7, 32, shutters).rect(x - 3, y - 1, 2, 32, `${shutters}Dark`).rect(x + 24, y - 1, 2, 32, `${shutters}Dark`).rect(x - 3, y + 31, 24, 2, 'villaTrim')
      if (row === 0) p.rect(x - 1, y + 27, 20, 4, 'leaf').rect(x + 2, y + 26, 3, 2, 'coral').rect(x + 11, y + 26, 3, 2, 'coralLight')
    }
    seaPane(p, face + 16, Number(y), 14, 26, next)
  }
  return p
}

function palm(picture: NewPicture, height: number, lean: number, seed: number): InkPixels {
  const p = picture(92, height)
  const next = random(seed)
  const heart = { x: 46 + lean, y: 32 }
  for (let y = heart.y; y < height; y++) {
    const share = (y - heart.y) / (height - heart.y)
    const x = heart.x - lean * share * share * 1.2
    const width = 4 + share * 3
    p.rect(x - width / 2, y, width, 1, 'trunk').rect(x - width / 2, y, 1, 1, 'trunkLight').rect(x + width / 2 - 2, y, 2, 1, 'trunkDark')
    if (y % 6 === 0) p.rect(x - width / 2, y, width, 1, 'trunkDark')
  }
  const fronds = [-2.9, -0.24, -2.45, -0.7, -2.0, -1.1, -1.56, 2.85, 0.3]
  for (const [index, angle] of fronds.entries()) {
    const length = 34 + next() * 9
    const ink = index % 3 === 0 ? 'leafDark' : index % 3 === 1 ? 'leaf' : 'leafLight'
    for (let step = 0; step < length; step++) {
      const share = step / length
      const x = heart.x + Math.cos(angle) * step
      const y = heart.y + Math.sin(angle) * step * 0.72 + share * share * 26
      const hang = Math.round(Math.sin(share * Math.PI) * 8 + 2)
      p.rect(x, y, 1, step % 2 ? hang : hang * 0.55, ink === 'leafLight' && step % 2 ? 'leaf' : ink).rect(x, y - 1, 1, 1, index % 3 ? 'leafLight' : 'leaf')
    }
  }
  return p.ellipse(heart.x - 2, heart.y + 3, 3, 3, 'trunkDark').ellipse(heart.x + 3, heart.y + 4, 3, 3, 'trunk')
}

function seaLamp(picture: NewPicture): InkPixels {
  const p = picture(32, 92)
  p.rect(6, 14, 3, 76, 'white').rect(8, 14, 1, 76, 'whiteDark').rect(3, 80, 9, 12, 'white').rect(9, 80, 3, 12, 'whiteDark').rect(4, 52, 7, 2, 'whiteDark').rect(4, 24, 7, 2, 'whiteDark')
  p.line(7, 13, 11, 6, 'white', 2).line(11, 6, 17, 3, 'white', 2).line(17, 3, 22, 5, 'white', 2).rect(20, 6, 5, 2, 'whiteDark')
  return p.ellipse(22.5, 11.5, 5, 5, 'lampRim').ellipse(22, 11, 3.5, 3.5, 'lampGlass')
}

/* ------------------------------ Ground ------------------------------ */

const TILE = 256

function promenade(picture: NewPicture): Pictures {
  const pavement = picture(TILE, 7)
  pavement.rect(0, 0, TILE, 5, 'promenade').rect(0, 0, TILE, 1, 'promenadeLight').rect(0, 5, TILE, 1, 'kerb').rect(0, 6, TILE, 1, 'kerbShade')
  for (let x = 0; x < TILE; x += 16) pavement.rect(x, 1, 1, 4, 'promenadeJoint').rect(x + 8, 3, 8, 1, 'promenadeJoint')
  const road = picture(TILE, 13).rect(0, 0, TILE, 13, 'road').rect(0, 11, TILE, 2, 'roadEdge')
  const next = random(5)
  for (let patch = 0; patch < 24; patch++) road.rect(next() * TILE, 1 + next() * 9, 8 + next() * 24, 1, 'roadLight')
  for (let x = 8; x < TILE; x += 64) road.rect(x, 5, 28, 1, 'roadLine')
  const rail = picture(TILE, 30)
  rail.rect(0, 0, TILE, 4, 'villaTrim').rect(0, 4, TILE, 1, 'villaGroove').rect(0, 25, TILE, 5, 'villa').rect(0, 25, TILE, 1, 'villaTrim')
  for (let x = 4; x < TILE; x += 10) rail.rect(x, 5, 4, 20, 'villa').rect(x + 3, 5, 1, 20, 'villaGroove').rect(x - 1, 12, 6, 6, 'villa').rect(x + 4, 12, 1, 6, 'villaGroove')
  for (let x = 0; x < TILE; x += 64) rail.rect(x, 0, 9, 30, 'villa').rect(x, 0, 9, 2, 'villaTrim').rect(x + 7, 2, 2, 28, 'villaGroove')
  return { pavement, road, backWall: rail }
}

const EARTH_TILE = 512

function ground(picture: NewPicture): Pictures {
  const top = picture(EARTH_TILE, 320).rect(0, 0, EARTH_TILE, 320, 'earth')
  const next = random(19)
  const turn = (2 * Math.PI) / EARTH_TILE
  for (let x = 0; x < EARTH_TILE; x += 2) {
    const wave = Math.round(5 * Math.sin(x * turn * 2) + 3 * Math.sin(x * turn * 7))
    top.rect(x, 62 + wave, 2, 26, 'earthLight').rect(x, 88 + wave, 2, 5, 'earthStone').rect(x, 132 - wave, 2, 90, 'earthDark').rect(x, 132 - wave, 2, 3, 'seep').rect(x, 214 + wave, 2, 110 - wave, 'earthDeep')
  }
  for (let grain = 0; grain < 260; grain++) {
    const y = 16 + next() * 296
    top.rect(next() * (EARTH_TILE - 16), y, 3 + next() * 11, y < 210 ? 2 : 1, y > 210 ? 'earthDark' : ['earthLight', 'earthDark', 'earthStone'][Math.floor(next() * 3)])
  }
  for (let shell = 0; shell < 60; shell++) top.rect(next() * EARTH_TILE, 86 + next() * 10, 3, 2, 'earthStone')
  top.rect(0, 0, EARTH_TILE, 14, 'earthDark')
  for (let x = 0; x < EARTH_TILE; x += 6) top.rect(x, 14 + next() * 5, 4, 2, 'earthStone')
  const deep = picture(EARTH_TILE, 192).rect(0, 0, EARTH_TILE, 192, 'earthDeep')
  for (let grain = 0; grain < 60; grain++) deep.rect(next() * (EARTH_TILE - 20), next() * 188, 6 + next() * 14, 2, 'earthDark')
  return { 'earth/top': top, 'earth/deep': deep }
}

export function paintSea(picture: NewPicture): Pictures {
  return {
    ...paintHeavens(picture),
    'sparkles/0': sparkles(picture, 3, 1), 'sparkles/1': sparkles(picture, 4, 1), 'sparkles/2': sparkles(picture, 5, 2), 'lightPath/0': lightPath(picture, 0), 'lightPath/1': lightPath(picture, 170),
    ...cape(picture), ...boats(picture), ...gulls(picture),
    beach: beach(picture), cabins: cabins(picture), lifeguard: lifeguard(picture), jetty: jetty(picture), ...bathers(picture),
    'parasol/0': parasol(picture, 'coral', 'ivory'), 'parasol/1': parasol(picture, 'navy', 'ivory'), 'parasol/2': parasol(picture, 'ochre', 'ivory'), 'parasol/3': parasol(picture, 'teal', 'ivory'),
    parasolClosed: closedParasol(picture),
    ...grandHotel(picture), 'villa/0': villa(picture, 214, 15, 'teal'), 'villa/1': villa(picture, 186, 27, 'navy'),
    ...promenade(picture), ...ground(picture),
    lamp: seaLamp(picture), lampPool: picture(96, 7).ellipse(48, 3.5, 48, 3.5, 'halo2').ellipse(48, 3, 30, 2.5, 'pool'), ...halos(picture), beam: beam(picture),
    'palm/0': palm(picture, 138, 6, 2), 'palm/1': palm(picture, 116, -9, 9),
    'vehicle/0': wagon(picture, 'petrol', 'ivory'), 'vehicle/1': sedan(picture, 'cream'), 'vehicle/2': bus(picture, 'cream', 'petrol', true),
    'vehicle/3': scooter(picture, 'brick', 'navy'), 'vehicle/4': sedan(picture, 'olive'), 'vehicle/5': van(picture, 'cream'), 'vehicle/6': wagon(picture, 'brick', 'ochre'),
  }
}
