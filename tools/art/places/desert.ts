import { random } from '../engine.ts'
import { paintErg } from './erg.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { neonGlow, neonTubes, neonWidth, type NeonText } from './neon.ts'
import { paintHeavens } from './sky.ts'
import { beam, halos, scooter, sedan, wagon } from './street.ts'
import { noise } from './terrain.ts'

type Next = () => number

/* ------------------------------ Night sky ------------------------------ */

const STAR_TILE = 512

/** A piece of a sky without any other light: small stars by hundreds, some of them warm, a few that twinkle. */
function starField(picture: NewPicture, seed: number): InkPixels {
  const p = picture(STAR_TILE, STAR_TILE)
  const next = random(seed)
  for (let star = 0; star < 330; star++) {
    const [x, y, luck] = [next() * (STAR_TILE - 2), next() * (STAR_TILE - 2), next()]
    p.dot(x, y, luck < 0.24 ? 'starTwinkle' : luck < 0.4 ? 'starWarm' : 'star')
    if (luck > 0.95) p.dot(x + 1, y, 'star').dot(x, y + 1, 'star').dot(x + 1, y + 1, 'star')
  }
  return p
}

/** The Milky Way: a leaning river of faint light, with a dark bed in its middle. */
function milkyWay(picture: NewPicture): InkPixels {
  const [width, height] = [820, 560]
  const p = picture(width, height)
  const [clouds, dust, grain] = [noise(91, width, 74, 60), noise(92, width, 28, 22), random(93)]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const along = x / width
      const across = (y - height * (0.86 - along * 0.72)) / (62 + 26 * Math.sin(along * Math.PI))
      const ends = Math.min(1, along * 5, (1 - along) * 5)
      const bed = Math.max(0, 1 - Math.abs(across + 0.12 + clouds(x * 0.7, 9) * 0.3) * 4)
      const density = 1.15 - Math.abs(across) + (ends - 1) * 1.3 + clouds(x, y) * 0.34 + dust(x, y) * 0.24 - bed * 0.62 + (grain() - 0.5) * 0.16 - 0.24
      if (density > 0.2) p.dot(x, y, density > 0.74 ? 'milky3' : density > 0.46 ? 'milky2' : 'milky1')
      if (density > 0.3 && grain() < 0.012) p.dot(x, y, grain() < 0.3 ? 'starWarm' : 'star')
    }
  }
  return p
}

/* ------------------------------ Hot air, wind ------------------------------ */

/** Loose dashes of bright air just over the hot ground: they light up in turn. */
function shimmer(picture: NewPicture, seed: number): InkPixels {
  const p = picture(260, 14)
  const next = random(seed)
  for (let dash = 0; dash < 34; dash++) {
    const y = Math.floor(next() ** 1.4 * 14)
    p.rect(next() * 240, 13 - y, 6 + next() * 26 * (1 - y / 16), 1, `shimmer${Math.floor(next() * 4)}`)
  }
  return p
}

/** Sand that the wind carries close to the ground. */
function blownSand(picture: NewPicture, seed: number): InkPixels {
  const [width, height] = [420, 22]
  const p = picture(width, height)
  const next = random(seed)
  for (let wisp = 0; wisp < 26; wisp++) {
    const y = 2 + next() * 18
    const length = 40 + next() * 130
    const x = next() * (width - length)
    p.rect(x, y, length, 1, 'wind1').rect(x + length * 0.25, y, length * 0.55, 1, 'wind2')
  }
  return p
}

/* ------------------------------ Caravan, balloons, falcon ------------------------------ */

const LEGS = [[-4, 1, 3, -1], [-1, 2, 0, 1], [3, -2, -4, 2]] as const

/** A dromedary of the distance, that walks to the right. `load`: colour of what it carries. */
function dromedary(picture: NewPicture, step: number, load: string, hasRider: boolean): InkPixels {
  const p = picture(38, 36)
  const top = 12
  LEGS[step].forEach((shift, leg) => {
    const x = leg < 2 ? 8 + leg * 3 : 20 + (leg - 2) * 3
    p.line(x, top + 9, x + shift * 0.4, top + 16, leg % 2 ? 'camelDark' : 'camel', 2).line(x + shift * 0.4, top + 16, x + shift, 35, leg % 2 ? 'camelDark' : 'camel')
  })
  p.ellipse(16, top + 7, 10, 5, 'camel').polygon([[9, top + 5], [15, top - 3], [22, top + 5]], 'camel').rect(9, top + 10, 15, 2, 'camelDark')
  p.line(24, top + 7, 29, top + 5, 'camel', 3).line(29, top + 5, 32, top - 5, 'camel', 2).rect(31, top - 7, 6, 3, 'camel').rect(35, top - 6, 2, 2, 'camelDark').rect(31, top - 8, 1, 1, 'camelDark').line(6, top + 5, 5, top + 11, 'camelDark')
  p.polygon([[9, top + 4], [13, top - 1], [19, top - 1], [22, top + 4], [21, top + 9], [10, top + 9]], load).rect(10, top + 7, 11, 1, 'boneDark').rect(12, top, 7, 1, 'boneLight')
  if (hasRider) p.rect(13, top - 9, 6, 9, 'bone').rect(17, top - 9, 2, 9, 'boneDark').rect(14, top - 12, 4, 4, 'tealDark').rect(16, top - 11, 2, 2, 'camel')
  return p
}

function guide(picture: NewPicture, step: number): InkPixels {
  const p = picture(12, 24)
  const stride = [3, 0, -3][step]
  p.line(5, 16, 5 + stride, 23, 'camelDark', 2).line(6, 16, 6 - stride, 23, 'camelDark', 2)
  return p.polygon([[3, 6], [9, 6], [10, 19], [2, 19]], 'teal').rect(7, 7, 2, 12, 'tealDark').rect(4, 1, 5, 5, 'bone').rect(7, 3, 2, 2, 'camel').line(11, 6, 11, 23, 'camelDark')
}

const caravan = (picture: NewPicture): Pictures => Object.fromEntries([0, 1, 2].flatMap((step) => [
  [`guide/${step}`, guide(picture, step)], [`dromedary/0/${step}`, dromedary(picture, step, 'carmine', true)],
  [`dromedary/1/${step}`, dromedary(picture, step, 'saffron', false)], [`dromedary/2/${step}`, dromedary(picture, step, 'teal', false)],
]))

/** Coloured strips of a balloon, wide enough at its edge not to look like stray pixels. */
const GORES = 6
const FAR_BALLOONS = [['farBalloon', 11], ['tinyBalloon', 6]] as const
const FAR_CLOTHS = [['farSaffron', 'farCarmine'], ['farBone', 'farTeal'], ['farCarmine', 'farBone']]

function balloon(picture: NewPicture, inks: readonly string[]): InkPixels {
  const p = picture(58, 84)
  paintEnvelope(p, 28, GORES, (gore, isBand) => {
    const ink = inks[(isBand ? gore + 1 : gore) % inks.length]
    return gore < 2 ? `${ink}Light` : gore < GORES - 1 ? ink : `${ink}Dark`
  })
  p.line(23, 60, 25, 74, 'camelDark').line(34, 60, 32, 74, 'camelDark')
  return p.rect(24, 74, 10, 8, 'wood').rect(24, 74, 10, 1, 'woodLight').rect(30, 75, 4, 7, 'woodDark').rect(25, 70, 3, 4, 'camelDark').rect(30, 70, 3, 4, 'camelDark')
}

/** One seen far away, through the warm air: fewer strips, no more ropes than pixels can show. */
function farBalloon(picture: NewPicture, half: number, inks: readonly string[]): InkPixels {
  const bottom = Math.round((half * 60) / 28)
  const basket = Math.max(2, Math.round(half / 3))
  const p = picture(half * 2 + 2, bottom + basket * 2 + 1)
  paintEnvelope(p, half, 4, (gore) => (gore < 3 ? inks[gore % inks.length] : `${inks[gore % inks.length]}Shade`))
  p.rect(half + 1 - basket / 2, bottom, 1, basket, 'farBasket').rect(half + basket / 2, bottom, 1, basket, 'farBasket')
  return p.rect(half + 1 - basket / 2, bottom + basket, basket, basket, 'farBasket')
}

/** The cloth, in strips cut on whole pixels, the same on both sides of the middle. */
function paintEnvelope(p: InkPixels, radius: number, gores: number, inkOf: (gore: number, isBand: boolean) => string): void {
  const scale = 28 / radius
  for (let row = 0; row < Math.round(60 / scale); row++) {
    const y = row * scale
    const half = (y < 28 ? 28 * Math.sqrt(1 - ((28 - y) / 28.5) ** 2) : 28 - ((y - 28) / 32) ** 1.7 * 21) / scale
    const edge = (gore: number) => radius + 1 + Math.sign(gore - gores / 2) * Math.round(Math.abs(Math.cos((gore / gores) * Math.PI)) * half)
    for (let gore = 0; gore < gores; gore++) p.rect(edge(gore), row, edge(gore + 1) - edge(gore), 1, inkOf(gore, y > 22 && y < 31))
  }
}

function falcon(picture: NewPicture): Pictures {
  const body = (p: InkPixels) => p.rect(10, 5, 9, 3, 'falcon').rect(19, 5, 3, 2, 'falcon').rect(6, 6, 4, 1, 'falcon').rect(5, 5, 3, 3, 'falcon')
  return {
    'falcon/0': body(picture(30, 12)).polygon([[12, 6], [7, 0], [10, 0], [18, 6]], 'falcon').polygon([[14, 6], [18, 0], [21, 0], [19, 6]], 'falcon'),
    'falcon/1': body(picture(30, 12)).polygon([[11, 6], [0, 3], [1, 2], [14, 4], [18, 6]], 'falcon').polygon([[14, 6], [16, 4], [28, 1], [29, 2], [19, 7]], 'falcon'),
  }
}

/* ------------------------------ Plants ------------------------------ */

/** A date palm: a rough trunk, a round head of arching fronds, clusters of dates under it. */
function datePalm(picture: NewPicture, height: number, lean: number, seed: number): InkPixels {
  const p = picture(108, height)
  const next = random(seed)
  const heart = { x: 54 + lean, y: 40 }
  for (let y = heart.y; y < height; y++) {
    const share = (y - heart.y) / (height - heart.y)
    const x = heart.x - lean * share * share * 1.2
    const half = 3 + share * 1.6 + (y % 5 < 2 ? 0.6 : 0)
    p.rect(x - half, y, half * 2, 1, y % 5 === 0 ? 'trunkDark' : 'trunk').rect(x - half, y, 2, 1, y % 5 === 0 ? 'trunk' : 'trunkLight').rect(x + half - 2, y, 2, 1, 'trunkDark')
  }
  const fronds = [-3.3, 0.16, -2.95, -0.2, -2.6, -0.54, -2.3, -0.86, -2.0, -1.16, -1.72, -1.42, 2.6, 0.54]
  for (const [index, angle] of fronds.entries()) {
    const length = 38 + next() * 10
    const ink = ['leafDark', 'leaf', 'leafDark', 'leaf'][index % 4]
    for (let step = 2; step < length; step++) {
      const share = step / length
      const x = heart.x + Math.cos(angle) * step
      const y = heart.y + Math.sin(angle) * step * 0.82 + share * share * 27
      const hang = Math.round(Math.sin(share * Math.PI) * 7 + 2)
      p.rect(x, y, 1, step % 2 ? hang : hang * 0.5, ink).rect(x, y - 1, 1, 1, index > 3 && index < 12 ? 'leafLight' : 'leaf')
    }
  }
  for (const [x, y] of [[-7, 6], [6, 7], [-2, 9]]) p.ellipse(heart.x + x, heart.y + y, 3, 5, 'saffronDark').ellipse(heart.x + x - 0.5, heart.y + y - 1, 2, 3, 'saffron')
  return p
}

/** Dry grass and thorns that hold a little heap of sand. */
function scrub(picture: NewPicture, width: number, height: number, seed: number): InkPixels {
  const p = picture(width, height)
  const next = random(seed)
  for (let blade = 0; blade < width * 0.9; blade++) {
    const x = width * 0.2 + next() * width * 0.6
    const lean = (x - width / 2) * 0.5 + (next() - 0.5) * 8
    const tall = height * (0.45 + next() * 0.5) * (1 - Math.abs(x - width / 2) / width)
    p.line(x, height - 2, x + lean, height - tall - 2, ['leafDark', 'leaf', 'khaki', 'khakiLight'][blade % 4])
  }
  for (let x = 0; x < width; x++) {
    const up = Math.round(Math.sin((x / width) * Math.PI) * 5)
    p.rect(x, height - up, 1, up, 'sand').rect(x, height - up, 1, 1, 'sandSun')
  }
  return p
}

/** Sand heaped up by the wind at the foot of a wall. */
function drift(picture: NewPicture): InkPixels {
  const p = picture(170, 20)
  for (let x = 0; x < 170; x++) {
    const up = Math.round(18 * Math.sin(Math.min(1, x / 110) * (Math.PI / 2)) ** 1.6 * (x > 110 ? 1 - ((x - 110) / 60) ** 1.2 : 1))
    p.rect(x, 20 - up, 1, up, x < 112 ? 'sand' : 'sandHalf').rect(x, 20 - up, 1, Math.min(up, 2), x < 112 ? 'sandSun' : 'sand')
    if (x > 116) p.rect(x, 20 - up * 0.6, 1, up * 0.6, 'sandShade')
  }
  return p
}

/* ------------------------------ Houses of raw earth ------------------------------ */

/** A window under an arch. */
function archPane(p: InkPixels, x: number, y: number, width: number, height: number, next: Next): void {
  const luck = next()
  const ink = luck < 0.14 ? 'paneEarly' : luck < 0.4 ? 'paneMiddle' : luck < 0.52 ? 'paneOwl' : 'pane'
  const half = width / 2
  p.ellipse(x + half, y + half, half + 2, half + 2, 'lime').rect(x - 2, y + half, width + 4, height - half + 1, 'lime')
  p.ellipse(x + half, y + half, half, half, ink).rect(x, y + half, width, height - half, ink)
  if (ink === 'pane') p.ellipse(x + half, y + half - 1, half - 1, half - 2, 'paneTop')
  p.rect(x + half, y + 1, 1, height - 1, 'beam').rect(x, y + half, width, 1, 'beam').rect(x - 3, y + height, width + 6, 2, 'limeShade')
}

function shutters(p: InkPixels, x: number, y: number, width: number, height: number, ink: string): void {
  for (const left of [x - 9, x + width + 3]) {
    p.rect(left, y + 4, 6, height - 4, ink).rect(left + 5, y + 4, 1, height - 4, `${ink}Dark`)
    for (let slat = y + 7; slat < y + height; slat += 4) p.rect(left, slat, 5, 1, `${ink}Dark`)
  }
}

/** The wall itself: straw and cracks in the earth, a line of beam ends under each floor, stepped teeth at the top. */
function earthWall(p: InkPixels, x: number, top: number, width: number, height: number, face: number, next: Next): void {
  p.rect(x, top, width, height, 'adobeShade').rect(x, top, face, height, 'adobe').rect(x, top, 2, height, 'adobeLight')
  for (let mark = 0; mark < (face * height) / 260; mark++) p.rect(x + 3 + next() * (face - 14), top + 6 + next() * (height - 12), 3 + next() * 8, 1, next() < 0.5 ? 'adobeLight' : 'adobeLine')
  for (let tooth = 0; tooth + 9 <= width; tooth += 13) {
    const isLit = tooth < face - 6
    p.rect(x + tooth, top - 5, 9, 5, isLit ? 'adobe' : 'adobeShade').rect(x + tooth + 2, top - 9, 5, 4, isLit ? 'adobe' : 'adobeShade').rect(x + tooth + 2, top - 9, 5, 1, isLit ? 'adobeLight' : 'adobe')
    p.rect(x + tooth, top - 5, 2, 1, isLit ? 'adobeLight' : 'adobe')
  }
  p.rect(x, top, width, 1, 'adobeLine')
}

const beams = (p: InkPixels, x: number, y: number, width: number) => {
  for (let end = x + 5; end < x + width - 4; end += 11) p.rect(end, y, 4, 3, 'beam').rect(end + 1, y + 3, 4, 1, 'adobeLine')
}

/** A frieze of lozenges cut in lime. */
const frieze = (p: InkPixels, x: number, y: number, width: number) => {
  p.rect(x, y, width, 9, 'lime').rect(x, y + 9, width, 1, 'limeShade')
  for (let mark = x + 2; mark < x + width - 7; mark += 9) p.polygon([[mark, y + 4.5], [mark + 3.5, y + 1], [mark + 7, y + 4.5], [mark + 3.5, y + 8]], 'teal').dot(mark + 3, y + 4, 'lime')
}

/** A wind tower: it catches the air above the roofs and sends it down to the rooms. */
function windTower(p: InkPixels, x: number, top: number, width: number, height: number): void {
  const face = Math.round(width * 0.68)
  p.rect(x, top, width, height, 'adobeShade').rect(x, top, face, height, 'adobe').rect(x, top, 2, height, 'adobeLight')
  p.rect(x - 3, top, width + 6, 4, 'adobeLight').rect(x + face, top, width - face + 3, 4, 'adobe').rect(x - 3, top + 4, width + 6, 1, 'adobeLine')
  for (let slot = x + 4; slot < x + face - 4; slot += 7) p.rect(slot, top + 10, 4, 28, 'beam').ellipse(slot + 2, top + 10, 2, 3, 'beam').rect(slot, top + 24, 4, 2, 'adobe')
  for (let slot = x + face + 2; slot < x + width - 2; slot += 5) p.rect(slot, top + 11, 2, 26, 'beam')
  p.rect(x, top + 42, width, 2, 'adobeLine')
  for (const y of [top + 47, top + 56]) for (let pole = x + 3; pole < x + width - 2; pole += 9) p.rect(pole, y, 5, 2, 'beam')
}

function doorway(p: InkPixels, x: number, foot: number, width: number, height: number, ink: string): void {
  p.ellipse(x + width / 2, foot - height + width / 2, width / 2 + 4, width / 2 + 4, 'lime').rect(x - 4, foot - height + width / 2, width + 8, height - width / 2, 'lime')
  p.ellipse(x + width / 2, foot - height + width / 2, width / 2, width / 2, 'shopLight').rect(x, foot - height + width / 2, width, height - width / 2, ink)
  p.rect(x + width / 2, foot - height + width / 2, 1, height - width / 2, `${ink}Dark`).rect(x, foot - height + width / 2, width, 2, `${ink}Dark`)
  for (let nail = foot - height + width / 2 + 6; nail < foot - 4; nail += 7) for (const side of [3, width - 5]) p.rect(x + side, nail, 2, 1, 'chrome')
}

function house(picture: NewPicture, width: number, storeys: number, seed: number, ink: string, towerX: number): InkPixels {
  const next = random(seed)
  const storey = 50
  const roof = 66
  const height = roof + storeys * storey + 8
  const p = picture(width, height)
  const face = Math.round(width * 0.74)
  windTower(p, towerX, 4, 46, roof)
  earthWall(p, 6, roof, width - 12, height - roof, face, next)
  frieze(p, 8, roof + 5, face - 4)
  for (let row = 0; row < storeys; row++) {
    const y = roof + 20 + row * storey
    const isGround = row === storeys - 1
    for (let x = 24; x < face - 16; x += 44) {
      if (isGround && x > face * 0.36 && x < face * 0.36 + 44) doorway(p, x - 4, height, 26, 46, ink)
      else {
        archPane(p, x, y, 16, 26, next)
        if (!isGround) shutters(p, x, y, 16, 26, ink)
      }
    }
    archPane(p, face + 14, y + 2, 12, 22, next)
    if (!isGround) beams(p, 8, y + 34, width - 18)
  }
  /* A canvas over the door, two jars. */
  const door = 24 + Math.ceil((face * 0.36 - 24) / 44) * 44 - 12
  p.polygon([[door, height - 58], [door + 42, height - 58], [door + 48, height - 48], [door - 6, height - 48]], 'saffron').polygon([[door + 30, height - 58], [door + 42, height - 58], [door + 48, height - 48], [door + 34, height - 48]], 'saffronDark').rect(door - 6, height - 48, 54, 2, 'bone')
  for (const x of [door - 14, door - 26]) p.ellipse(x, height - 8, 6, 8, 'clay').ellipse(x - 2, height - 9, 2, 5, 'clayLight').rect(x - 3, height - 18, 6, 3, 'clayDark')
  return p
}

/** The old inn of the caravans, now a hotel: two round towers, a great gate, an arcade of lit shops. */
function caravanserai(picture: NewPicture): Pictures {
  const [width, height, face] = [384, 300, 286]
  const p = picture(width, height)
  const next = random(118)
  const roof = 74
  p.ellipse(150, roof - 2, 40, 38, 'lime').ellipse(162, roof - 2, 27, 36, 'limeShade').ellipse(144, roof - 4, 30, 32, 'lime').rect(149, 22, 2, 14, 'iron').ellipse(150, 24, 3, 3, 'saffron')
  p.rect(104, roof - 12, 92, 14, 'adobe').rect(164, roof - 12, 32, 14, 'adobeShade').rect(104, roof - 12, 92, 2, 'adobeLight')
  earthWall(p, 26, roof, width - 52, height - roof, face - 26, next)
  frieze(p, 30, roof + 6, face - 34)
  for (let storey = 0; storey < 3; storey++) {
    const y = roof + 26 + storey * 46
    for (let x = 60; x < face - 24; x += 38) {
      archPane(p, x, y, 16, 26, next)
      if (storey === 1) p.rect(x - 7, y + 17, 30, 2, 'beam').rect(x - 7, y + 27, 30, 2, 'beam').rect(x - 7, y + 19, 30, 8, 'wood').rect(x - 4, y + 19, 2, 8, 'woodDark').rect(x + 4, y + 19, 2, 8, 'woodDark').rect(x + 12, y + 19, 2, 8, 'woodDark')
      else shutters(p, x, y, 16, 26, 'teal')
    }
    for (let x = face + 12; x < width - 60; x += 26) archPane(p, x, y + 2, 12, 22, next)
    beams(p, 28, y + 34, width - 60)
  }
  for (const [x, size] of [[0, 46], [width - 50, 50]]) {
    p.polygon([[x, height], [x + 5, 52], [x + size - 5, 52], [x + size, height]], 'adobe').polygon([[x + size * 0.6, height], [x + size * 0.6, 52], [x + size - 5, 52], [x + size, height]], 'adobeShade').polygon([[x, height], [x + 5, 52], [x + 8, 52], [x + 4, height]], 'adobeLight')
    for (let tooth = 5; tooth < size - 9; tooth += 10) p.rect(x + tooth, 44, 7, 8, tooth < size * 0.55 ? 'adobeLight' : 'adobe')
    frieze(p, x + 5, 60, size - 10)
    for (const y of [92, 146, 200]) archPane(p, x + size / 2 - 7, y, 10, 20, next)
  }
  const foot = height - 60
  p.rect(46, foot, face - 46, 3, 'adobeLight').rect(46, foot + 3, face - 46, 1, 'adobeLine')
  for (let x = 52; x < face - 30; x += 40) {
    if (x > 120 && x < 180) continue
    p.ellipse(x + 15, height - 34, 17, 17, 'lime').rect(x - 2, height - 34, 34, 34, 'lime').ellipse(x + 15, height - 34, 14, 14, 'shopLight').rect(x + 1, height - 34, 28, 34, 'shopWarm').rect(x + 1, height - 34, 28, 2, 'beam')
    p.rect(x + 4, height - 14, 9, 14, 'carmineDark').rect(x + 4, height - 14, 9, 2, 'saffron').rect(x + 18, height - 18, 8, 18, 'woodDark').rect(x + 18, height - 18, 8, 2, 'clay').rect(x + 14, height - 28, 2, 4, 'saffronLight')
  }
  doorway(p, 132, height, 44, 58, 'teal')
  const text: NeonText = { text: 'OASIS', x: 0, y: roof - 2, size: 0.9 }
  const signWidth = neonWidth(text.text, 0.9)
  const signX = 252 - signWidth
  p.rect(signX - 8, roof - 14, signWidth + 16, 24, 'signBox').rect(signX - 8, roof - 14, signWidth + 16, 1, 'beam').rect(signX, roof + 10, 2, 6, 'iron').rect(signX + signWidth - 4, roof + 10, 2, 6, 'iron')
  text.y = roof - 7
  neonTubes(p, { ...text, x: signX }, 'neonAmber')
  const glow = picture(width, height)
  neonGlow(glow, { ...text, x: signX }, 'neonAmber')
  return { caravanserai: p, caravanseraiGlow: glow }
}

/** A lantern of pierced metal on a wooden post. */
function lantern(picture: NewPicture): InkPixels {
  const p = picture(32, 92)
  p.rect(6, 4, 4, 88, 'wood').rect(6, 4, 1, 88, 'woodLight').rect(9, 4, 1, 88, 'woodDark').rect(4, 86, 8, 6, 'adobe').rect(4, 86, 8, 1, 'adobeLight').rect(10, 86, 2, 6, 'adobeShade')
  p.rect(9, 5, 15, 2, 'woodDark').line(10, 15, 18, 7, 'woodDark').rect(22, 7, 1, 3, 'iron')
  return p.polygon([[22.5, 9], [27, 14], [18, 14]], 'iron').rect(18, 14, 9, 9, 'lampGlass').rect(18, 14, 1, 9, 'iron').rect(26, 14, 1, 9, 'iron').rect(22, 14, 1, 9, 'lampRim').rect(19, 18, 7, 1, 'lampRim').rect(19, 23, 7, 2, 'iron')
}

/* ------------------------------ Ground ------------------------------ */

const TILE = 256

/** A track half covered by the sand, along a low wall of raw earth. */
function track(picture: NewPicture): Pictures {
  const next = random(12)
  const pavement = picture(TILE, 3).rect(0, 0, TILE, 1, 'pavementLight').rect(0, 1, TILE, 1, 'pavement').rect(0, 2, TILE, 1, 'kerbShade')
  for (let x = 0; x < TILE; x += 12) pavement.rect(x, 1, 1, 1, 'pavementJoint')
  const road = picture(TILE, 3).rect(0, 0, TILE, 2, 'road').rect(0, 2, TILE, 1, 'roadEdge')
  for (let patch = 0; patch < 9; patch++) road.rect(next() * (TILE - 50), next() * 2, 14 + next() * 36, 1, 'roadSand')
  const wall = picture(TILE, 28)
  for (let x = 0; x < TILE; x++) {
    const top = Math.round(4 + 1.5 * Math.sin((x / TILE) * Math.PI * 6) + Math.sin((x / TILE) * Math.PI * 22))
    wall.rect(x, top, 1, 28 - top, 'adobe').rect(x, top, 1, 2, 'adobeLight').rect(x, 25, 1, 3, 'adobeShade')
  }
  for (let brick = 0; brick < 46; brick++) wall.rect(next() * (TILE - 12), 8 + Math.floor(next() * 4) * 4, 5 + next() * 6, 1, next() < 0.6 ? 'adobeLine' : 'adobeLight')
  for (let x = 20; x < TILE; x += 64) {
    wall.rect(x, 1, 12, 27, 'adobe').rect(x, 1, 1, 27, 'adobeLight').rect(x + 9, 1, 3, 27, 'adobeShade').rect(x - 1, 0, 14, 2, 'adobeLight')
    for (let hole = x + 24; hole < x + 46; hole += 8) wall.polygon([[hole, 17], [hole + 3, 11], [hole + 6, 17]], 'adobeShade')
  }
  for (let x = 0; x < TILE; x++) {
    const heap = Math.round(4 + 4 * Math.sin((x / TILE) * Math.PI * 4 + 1) + 2 * Math.sin((x / TILE) * Math.PI * 10))
    if (heap > 0) wall.rect(x, 28 - heap, 1, heap, 'sand').rect(x, 28 - heap, 1, 1, 'sandSun')
  }
  return { pavement, road, backWall: wall }
}

const EARTH_TILE = 512

/** Sand laid down by the wind in leaning sheets, old hard dunes under it, red sandstone below: what the foundations look for. */
function ground(picture: NewPicture): Pictures {
  const top = picture(EARTH_TILE, 320).rect(0, 0, EARTH_TILE, 320, 'earth')
  const next = random(29)
  const turn = (2 * Math.PI) / EARTH_TILE
  const swell = (x: number, turns: number, size: number, shift = 0) => size * Math.sin(x * turn * turns + shift)
  const beds = [
    { up: () => 14, down: (x: number) => 66 + swell(x, 2, 7) + swell(x, 5, 3), slant: 0.42, every: 17 },
    { up: (x: number) => 72 + swell(x, 2, 7) + swell(x, 5, 3), down: (x: number) => 134 + swell(x, 3, 8, 2) + swell(x, 7, 2), slant: -0.36, every: 21 },
    { up: (x: number) => 140 + swell(x, 3, 8, 2) + swell(x, 7, 2), down: (x: number) => 204 + swell(x, 2, 6, 4) + swell(x, 9, 2), slant: 0.5, every: 24 },
  ]
  /* The sheets lean, and each bed cuts the one below it. */
  for (const [index, { up, down, slant, every }] of beds.entries()) {
    for (let x = 0; x < EARTH_TILE; x++) {
      const [from, to] = [Math.round(up(x)), Math.round(down(x))]
      for (let y = from; y < to; y++) {
        const lean = (y - from) / slant
        const sheet = ((((x + lean) % EARTH_TILE) + EARTH_TILE) % EARTH_TILE) / (EARTH_TILE / Math.round(EARTH_TILE / every))
        const part = sheet - Math.floor(sheet)
        if (part < 0.1) top.dot(x, y, index === 1 ? 'earthLight' : 'earthDark')
        else if (index === 1 && part < 0.55) top.dot(x, y, 'earthLight')
      }
      top.rect(x, to, 1, 3, 'earthStone').rect(x, to + 3, 1, 3, 'earthDark')
    }
  }
  /* Sandstone, in blocks. */
  const rockTop = (x: number) => Math.round(210 + swell(x, 2, 6, 4) + swell(x, 9, 2))
  for (let x = 0; x < EARTH_TILE; x++) top.rect(x, rockTop(x), 1, 320, 'rock').rect(x, rockTop(x), 1, 3, 'rockLight')
  for (let row = 0; row < 6; row++) {
    const y = 226 + row * 16
    for (let x = (row % 2) * 30; x < EARTH_TILE - 40; ) {
      const length = 34 + next() * 46
      top.rect(x, y, length - 3, 1, 'rockLight').rect(x, y + 13, length, 2, 'rockDark').rect(x + length - 2, y, 2, 14, 'rockDark')
      if (next() < 0.5) top.rect(x + 8, y + 5 + next() * 4, length * 0.4, 1, next() < 0.5 ? 'rockDark' : 'rockLight')
      x += length
    }
  }
  for (let grain = 0; grain < 190; grain++) top.rect(next() * (EARTH_TILE - 10), 18 + next() * 184, 2 + next() * 6, 1, ['earthLight', 'earthDark', 'earthStone'][Math.floor(next() * 3)])
  /* What the desert keeps: a jar, a shell of the old sea, a few bones. */
  top.ellipse(118, 112, 8, 11, 'relic').ellipse(121, 113, 5, 10, 'relicDark').ellipse(115, 110, 4, 7, 'relic').rect(114, 97, 8, 4, 'relic').rect(119, 97, 3, 4, 'relicDark').line(109, 104, 112, 99, 'relicDark')
  top.ellipse(356, 172, 9, 9, 'relic').ellipse(357, 173, 6, 6, 'relicDark').ellipse(357, 173, 4, 4, 'relic').ellipse(358, 174, 2, 2, 'relicDark')
  for (let rib = 0; rib < 7; rib++) top.line(424 + rib * 6, 46, 421 + rib * 6, 55 - Math.abs(rib - 3), 'relic')
  top.rect(420, 45, 48, 2, 'relic').ellipse(474, 46, 5, 4, 'relic').dot(475, 45, 'relicDark')
  top.rect(0, 0, EARTH_TILE, 13, 'earthDark')
  for (let x = 0; x < EARTH_TILE; x += 7) top.rect(x, 13 + next() * 4, 5, 1, 'earthLight')
  const deep = picture(EARTH_TILE, 192).rect(0, 0, EARTH_TILE, 192, 'earthDeep')
  for (let crack = 0; crack < 44; crack++) deep.rect(next() * (EARTH_TILE - 60), next() * 188, 14 + next() * 44, 2, 'rockDark')
  for (let x = 0; x < EARTH_TILE; x++) top.rect(x, 306 + swell(x, 3, 4) + swell(x, 11, 2), 1, 20, 'earthDeep')
  return { 'earth/top': top, 'earth/deep': deep }
}

export function paintDesert(picture: NewPicture): Pictures {
  return {
    ...paintHeavens(picture), 'starField/0': starField(picture, 61), 'starField/1': starField(picture, 62), milkyWay: milkyWay(picture),
    ...paintErg(picture),
    'shimmer/0': shimmer(picture, 5), 'shimmer/1': shimmer(picture, 6), 'blownSand/0': blownSand(picture, 7), 'blownSand/1': blownSand(picture, 8),
    ...caravan(picture), ...falcon(picture),
    'balloon/0': balloon(picture, ['carmine', 'saffron']), 'balloon/1': balloon(picture, ['teal', 'bone']), 'balloon/2': balloon(picture, ['saffron', 'bone', 'clay']),
    ...Object.fromEntries(FAR_BALLOONS.flatMap(([name, half]) => FAR_CLOTHS.map((inks, index) => [`${name}/${index}`, farBalloon(picture, half, inks)]))),
    'house/0': house(picture, 226, 2, 15, 'teal', 24), 'house/1': house(picture, 182, 3, 27, 'clay', 92), ...caravanserai(picture),
    'palm/0': datePalm(picture, 152, 7, 2), 'palm/1': datePalm(picture, 126, -9, 9),
    'scrub/0': scrub(picture, 44, 22, 3), 'scrub/1': scrub(picture, 30, 16, 4), drift: drift(picture),
    ...track(picture), ...ground(picture),
    lamp: lantern(picture), lampPool: picture(96, 6).ellipse(48, 3, 48, 3, 'halo2').ellipse(48, 2.5, 30, 2, 'pool'), ...halos(picture), beam: beam(picture),
    'vehicle/0': wagon(picture, 'bone', 'clay'), 'vehicle/1': wagon(picture, 'khaki', 'saffron'), 'vehicle/2': sedan(picture, 'teal'), 'vehicle/3': scooter(picture, 'clay', 'bone'), 'vehicle/4': sedan(picture, 'bone'),
  }
}
