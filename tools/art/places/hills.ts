import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { Terrain, noise, tidy, type Ground } from './terrain.ts'

type Next = () => number

/* ------------------------------ Relief ------------------------------ */

interface Hill {
  x: number
  z: number
  height: number
  wide: number
  deep: number
}

/** Round hills that melt into each other, on ground that never lies quite flat. */
function rollHills(terrain: Terrain, hills: readonly Hill[], ripple: number, seed: number): void {
  const { width } = terrain
  const [wide, fine] = [noise(seed, width, 150, 70), noise(seed + 1, width, 46, 26)]
  terrain.roll((x, z) => {
    let height = 6 + wide(x, z) * ripple + fine(x, z) * ripple * 0.35
    for (const hill of hills) {
      const away = Math.abs(x - hill.x)
      const across = Math.min(away, width - away) / hill.wide
      const along = (z - hill.z) / hill.deep
      height += hill.height * Math.exp(-across * across - along * along)
    }
    return height
  })
  terrain.smooth(3)
}

/** The next tone of the same thing, brighter where the ground faces the sun. */
const byLight = ({ light }: Ground, [sun, plain, shade]: readonly string[], shift = 0) => (light + shift > 0.66 ? sun : light + shift > 0.46 ? plain : shade)

/* ------------------------------ Trees of the distance ------------------------------ */

type Tones = readonly [light: string, base: string, dark: string]

/** A candle of dark leaves, wider in its lower half. */
export function cypress(p: InkPixels, x: number, foot: number, height: number, [light, base, dark]: Tones): void {
  const most = Math.max(1, height * 0.12)
  for (let row = 0; row < height; row++) {
    const share = row / height
    const half = share < 0.62 ? most * (share / 0.62) ** 0.7 : most * (1 - (share - 0.62) * 0.7)
    const [left, right] = [Math.round(x - half), Math.max(Math.round(x + half), Math.round(x - half) + 1)]
    p.rect(left, foot - height + row, right - left, 1, base)
    if (right - left > 1) p.rect(left + Math.ceil((right - left) * 0.55), foot - height + row, Math.floor((right - left) * 0.45), 1, dark)
    if (right - left > 2 && row % 3 !== 0) p.rect(left, foot - height + row, 1, 1, light)
  }
}

/** An umbrella pine: a bare trunk that forks under a flat crown. */
function farPine(p: InkPixels, x: number, foot: number, height: number, [light, base, dark]: Tones, trunk: string): void {
  const half = height * 0.5
  p.line(x, foot - 1, x + 1, foot - height * 0.6, trunk).line(x + 1, foot - height * 0.6, x - half * 0.5, foot - height * 0.78, trunk).line(x + 1, foot - height * 0.6, x + half * 0.5, foot - height * 0.78, trunk)
  p.ellipse(x, foot - height * 0.8, half, height * 0.17, dark).ellipse(x - 1, foot - height * 0.84, half * 0.92, height * 0.13, base).ellipse(x - half * 0.25, foot - height * 0.89, half * 0.5, height * 0.06, light)
}

/* ------------------------------ Mountains ------------------------------ */

const AIR_LEVELS = 3
const inAir = (ink: string, fog: number, air: string) => (fog >= AIR_LEVELS ? air : `${ink}${Math.max(0, Math.floor(fog))}`)

/** The Apennines: two long blue crests, their feet lost in the air. */
function mountains(picture: NewPicture): InkPixels {
  const [width, height, depth] = [1500, 118, 130]
  const terrain = new Terrain(width, depth, 201)
  const flanks = { steep: 0.62, gentle: 0.42, reach: 40, couloirs: 0.18 }
  const crest = (z: number, heights: readonly number[], shift: number) => heights.concat(heights[0]).map((up, index) => ({ x: shift + (index * width) / heights.length, z, height: up }))
  terrain.crest(crest(108, [58, 74, 60, 82, 64, 50, 66, 58, 90, 72, 100, 68, 52, 70, 60, 84, 66, 48], 0), flanks, { every: 90, length: 80, fall: 0.8, branches: 1 })
  terrain.crest(crest(66, [36, 48, 30, 44, 26, 40, 56, 38, 50, 30, 42, 28, 46], 60), { ...flanks, gentle: 0.36 }, { every: 100, length: 60, fall: 0.7, branches: 1 })
  terrain.smooth(1)
  const air = noise(204, width, 80, 30)
  return tidy(terrain.paint(picture(width, height), 0.2, (ground) => {
    const fog = 0.2 + Math.max(0, 1 - (ground.height + ground.z * 0.2) / 74) * 5 - 0.3 + air(ground.x, ground.z) * 0.5
    return inAir(byLight(ground, ['rangeSun', 'range', 'rangeShade']), fog, 'haze0')
  }), 1)
}

/* ------------------------------ The town of the dome ------------------------------ */

/** One house of the distance, seen from a corner: lit on the left. */
function farHouse(p: InkPixels, x: number, foot: number, width: number, height: number, next: Next): void {
  const face = Math.round(width * 0.62)
  p.rect(x, foot - height, face, height, 'townWall').rect(x + face, foot - height, width - face, height, 'townShade')
  p.rect(x - 1, foot - height - 2, face + 1, 2, 'townRoof').rect(x + face, foot - height - 2, width - face + 1, 2, 'townRoofShade')
  for (let row = foot - height + 3; row < foot - 2; row += 4) {
    for (let column = x + 2; column < x + width - 1; column += 3) if (next() < 0.5) p.rect(column, row, 1, 2, next() < 0.3 ? 'townLate' : next() < 0.5 ? 'townEarly' : 'townPane')
  }
}

function farTower(p: InkPixels, x: number, foot: number, width: number, height: number, hasSpire = false): void {
  const face = Math.ceil(width * 0.6)
  p.rect(x, foot - height, face, height, 'townWall').rect(x + face, foot - height, width - face, height, 'townShade')
  p.rect(x - 1, foot - height, width + 2, 1, 'townWall').rect(x + 1, foot - height + 4, 1, 4, 'townPane').rect(x + width - 2, foot - height + 4, 1, 4, 'townPane')
  if (hasSpire) p.polygon([[x - 1, foot - height], [x + width / 2, foot - height - width * 1.5], [x + width + 1, foot - height]], 'townRoof').polygon([[x + width / 2, foot - height], [x + width / 2, foot - height - width * 1.5], [x + width + 1, foot - height]], 'townRoofShade')
  else for (let tooth = x - 1; tooth < x + width + 1; tooth += 2) p.dot(tooth, foot - height - 1, 'townWall')
}

/** The great dome with its eight ribs and its lantern. */
function dome(p: InkPixels, x: number, foot: number): void {
  p.rect(x - 34, foot - 22, 40, 22, 'townWall').rect(x + 6, foot - 22, 34, 22, 'townShade').polygon([[x - 36, foot - 22], [x - 28, foot - 29], [x + 34, foot - 29], [x + 42, foot - 22]], 'townRoof')
  p.rect(x - 23, foot - 40, 28, 14, 'townWall').rect(x + 5, foot - 40, 18, 14, 'townShade').rect(x - 24, foot - 41, 48, 1, 'townWall')
  for (const window of [-17, -6, 8, 17]) p.ellipse(x + window, foot - 33, 2, 2, 'townPane')
  for (let row = 0; row < 32; row++) {
    const half = 22 * Math.sqrt(1 - ((32 - row) / 33.5) ** 2) ** 0.92
    const y = foot - 73 + row
    p.rect(x - half, y, half * 2, 1, 'townRoof').rect(x + half * 0.24, y, half * 0.76, 1, 'townRoofShade').rect(x - half, y, half * 0.34, 1, 'townRoofSun')
    for (const rib of [-0.94, -0.5, 0.08, 0.6]) p.dot(x + half * rib, y, 'townWall')
  }
  p.rect(x - 3, foot - 81, 4, 9, 'townWall').rect(x + 1, foot - 81, 2, 9, 'townShade').polygon([[x - 3, foot - 81], [x, foot - 87], [x + 3, foot - 81]], 'townRoof').rect(x, foot - 90, 1, 4, 'townWall')
}

/** A town on its hill, for the skyline: the dome stands above everything. */
function domeTown(picture: NewPicture): InkPixels {
  const [width, height] = [250, 108]
  const p = picture(width, height)
  const next = random(207)
  const ground = (x: number) => height - 4 - 14 * Math.sin((x / width) * Math.PI)
  for (let house = 0; house < 26; house++) {
    const x = 6 + next() * (width - 30)
    farHouse(p, Math.round(x), Math.round(ground(x)) - 8, 9 + Math.floor(next() * 8), 8 + Math.floor(next() * 10), next)
  }
  farTower(p, 34, 84, 6, 44)
  farTower(p, 47, 84, 5, 33, true)
  farTower(p, 166, 84, 8, 62)
  farTower(p, 206, 88, 5, 36, true)
  dome(p, 118, 90)
  for (let house = 0; house < 30; house++) {
    const x = (house / 30) * (width - 16) + next() * 4
    farHouse(p, Math.round(x), Math.round(ground(x)) + 3, 10 + Math.floor(next() * 8), 7 + Math.floor(next() * 6), next)
  }
  for (const x of [16, 72, 148, 190, 232]) cypress(p, x, Math.round(ground(x)) + 3, 14 + next() * 6, FAR_LEAVES)
  return p
}

/** Towers of old families on the next hill, as in the towns where each one built higher than its neighbour. */
function towerTown(picture: NewPicture): InkPixels {
  const [width, height] = [130, 62]
  const p = picture(width, height)
  const next = random(208)
  for (const [x, tall] of [[26, 40], [38, 48], [52, 34], [70, 44], [86, 30]]) farTower(p, x, height - 10, 5, tall)
  for (let house = 0; house < 13; house++) farHouse(p, 6 + house * 9 + Math.floor(next() * 3), height - 4 - Math.round(6 * Math.sin((house / 12) * Math.PI)), 9 + Math.floor(next() * 5), 6 + Math.floor(next() * 7), next)
  return p
}

/* ------------------------------ Far hills ------------------------------ */

const FAR_LEAVES: Tones = ['farTree', 'farTree', 'farTree']
const FAR_HILLS: Hill[] = [
  { x: 210, z: 120, height: 58, wide: 210, deep: 60 }, { x: 520, z: 140, height: 40, wide: 170, deep: 50 }, { x: 860, z: 125, height: 66, wide: 190, deep: 55 }, { x: 1420, z: 135, height: 48, wide: 200, deep: 60 },
  { x: 430, z: 60, height: 34, wide: 150, deep: 40 }, { x: 1000, z: 50, height: 30, wide: 130, deep: 40 }, { x: 1230, z: 55, height: 36, wide: 160, deep: 40 }, { x: 40, z: 50, height: 28, wide: 120, deep: 36 },
]

function farHills(picture: NewPicture): InkPixels {
  const [width, height, depth] = [1600, 196, 180]
  const terrain = new Terrain(width, depth, 211)
  rollHills(terrain, FAR_HILLS, 7, 212)
  const [air, woods, fields] = [noise(214, width, 90, 40), noise(215, width, 52, 26), noise(216, width, 70, 30)]
  const next = random(217)
  const [city, towers] = [domeTown(picture), towerTown(picture)]
  const p = picture(width, height)
  return terrain.paint(p, 0.28, (ground) => {
    const { x, z } = ground
    const fog = 0.1 + (z / depth) * 1.1 + Math.max(0, 1 - (ground.height + z * 0.28) / 62) * 2.6 + air(x, z) * 0.4
    if (fog < 2.4 && woods(x, z) > 0.34) return inAir('farWood', fog, 'haze1')
    return inAir(byLight(ground, fields(x, z) > 0.1 ? ['farWheat', 'farField', 'farWood'] : ['farField', 'farField', 'farWood'], 0.03), fog, 'haze1')
  }, ({ x, z, height: up }, y) => {
    if (x === 860 && z === 118) p.stamp(city, x - 125, y - 90)
    if (x === 214 && z === 116) p.stamp(towers, x - 60, y - 50)
    if (z % 6 === 0 && up > 14 && next() < 0.006) cypress(p, x, y + 1, 8 + next() * 9, FAR_LEAVES)
  })
}

/* ------------------------------ Near hills ------------------------------ */

const LEAVES: Tones = ['cypressLight', 'cypress', 'cypressDark']
const HILLS: Hill[] = [
  { x: 180, z: 190, height: 96, wide: 210, deep: 80 }, { x: 620, z: 190, height: 98, wide: 160, deep: 80 }, { x: 1120, z: 185, height: 104, wide: 220, deep: 80 }, { x: 1610, z: 200, height: 78, wide: 190, deep: 70 },
  { x: 420, z: 90, height: 46, wide: 160, deep: 55 }, { x: 890, z: 50, height: 14, wide: 150, deep: 50 }, { x: 1370, z: 95, height: 50, wide: 170, deep: 55 }, { x: 1800, z: 85, height: 40, wide: 150, deep: 55 },
]

/** A farm of pale stone under old tiles, with its square tower for the doves. */
function farm(picture: NewPicture, hasTower: boolean): InkPixels {
  const p = picture(46, 34)
  p.rect(4, 16, 20, 18, 'farmWall').rect(24, 16, 12, 18, 'farmShade').polygon([[2, 16], [7, 10], [23, 10], [26, 16]], 'farmRoof').polygon([[23, 10], [33, 10], [38, 16], [26, 16]], 'farmRoofDark')
  if (hasTower) p.rect(15, 4, 8, 14, 'farmWall').rect(23, 4, 4, 10, 'farmShade').polygon([[13, 4], [18, 0], [21, 0], [29, 4]], 'farmRoof').rect(18, 7, 2, 3, 'pane')
  p.rect(36, 24, 9, 10, 'farmWall').rect(41, 24, 4, 10, 'farmShade').polygon([[35, 24], [38, 21], [44, 21], [46, 24]], 'farmRoof')
  for (const [x, y] of [[8, 20], [18, 20], [28, 20]]) p.rect(x, y, 2, 3, x === 18 ? 'farmLate' : 'farmEarly')
  p.rect(12, 27, 4, 7, 'pane').rect(8, 28, 2, 3, 'pane').rect(29, 27, 2, 3, 'pane').ellipse(39.5, 30, 2, 3, 'pane').rect(38, 30, 3, 4, 'pane')
  return p
}

/** What grows on a piece of land. */
type Crop = 'meadow' | 'wheat' | 'vines' | 'olives' | 'ploughed'
const CROPS: Crop[] = ['meadow', 'wheat', 'vines', 'olives', 'meadow', 'wheat', 'ploughed', 'olives', 'vines']
const TONES: Record<Crop, readonly string[]> = {
  meadow: ['meadowSun', 'meadow', 'meadowShade'], wheat: ['wheatSun', 'wheat', 'wheatShade'], vines: ['meadowSun', 'meadow', 'meadowShade'],
  olives: ['oliveSoil', 'oliveSoil', 'meadowShade'], ploughed: ['ploughedSun', 'ploughed', 'wheatShade'],
}

/** The white road that winds between the cypresses up to a farm: where it is at each depth. */
const ROADS = [
  { from: 8, to: 178, x: (z: number) => 1130 + 74 * Math.sin(z / 27 + 1) * (1 - z / 260) },
  { from: 4, to: 150, x: (z: number) => 210 - 60 * Math.sin(z / 24) * (1 - z / 240) },
]

function nearHills(picture: NewPicture): InkPixels {
  const [width, height, depth] = [1900, 236, 250]
  const terrain = new Terrain(width, depth, 221)
  rollHills(terrain, HILLS, 9, 222)
  const [bendX, bendZ, copse] = [noise(224, width, 95, 48), noise(225, width, 95, 48), noise(226, width, 64, 34)]
  const next = random(227)
  const columns = 22
  const parcelOf = (x: number, z: number) => {
    const u = Math.floor(((x + bendX(x, z) * 34) / width) * columns + 0.37 * Math.floor((z + bendZ(x, z) * 22) / 44))
    const v = Math.floor((z + bendZ(x, z) * 22) / 44)
    return ((u % columns) + columns) % columns * 7 + v * 13
  }
  const cropOf = (parcel: number) => CROPS[Math.floor(random(parcel + 5)() * CROPS.length)]
  const crops = new Map<number, Crop>()
  const roadAt = (x: number, z: number) => ROADS.some((road) => z >= road.from && z <= road.to && Math.abs(x - road.x(z)) < 2.4 + (1 - z / depth) * 1.6)
  const [bigFarm, farmhouse] = [farm(picture, true), farm(picture, false)]
  const p = picture(width, height)
  return terrain.paint(p, 0.3, (ground) => {
    const { x, z } = ground
    if (roadAt(x, z)) return 'roadPale'
    const parcel = parcelOf(x, z)
    if (!crops.has(parcel)) crops.set(parcel, cropOf(parcel))
    const crop = crops.get(parcel)!
    if (parcelOf(x + 2, z) !== parcel || parcelOf(x, z + 3) !== parcel) return 'hedge'
    if (crop === 'vines' && (((x + Math.round(z * 0.35)) % 6) + 6) % 6 < 3) return byLight(ground, ['vine', 'vine', 'hedge'])
    return byLight(ground, TONES[crop], bendX(x * 2, z * 3) * 0.05)
  }, ({ x, z, light }, y) => {
    if (x === 1122 && z === 180) p.stamp(bigFarm, x - 20, y - 31)
    if (x === 236 && z === 152) p.stamp(farmhouse, x - 20, y - 31)
    if (x === 700 && z === 170) p.stamp(farmhouse, x - 20, y - 31, true)
    if (x === 1480 && z === 110) p.stamp(bigFarm, x - 20, y - 31, true)
    const size = 1 + (1 - z / depth) * 0.7
    for (const road of ROADS) {
      if (z > road.from && z < road.to && z % 9 === 0 && Math.abs(x - Math.round(road.x(z) + (z % 18 === 0 ? 7 : -7) * size)) < 1) cypress(p, x, y + 1, (15 + next() * 6) * size, LEAVES)
    }
    if (z % 5 === 0) {
      const crop = crops.get(parcelOf(x, z))
      const luck = next()
      if (crop === 'olives' && (x + z) % 9 < 1 && luck < 0.8) p.ellipse(x, y - 2, 3 * size, 2.4 * size, light > 0.4 ? 'olive' : 'copse').ellipse(x - 1, y - 3, 1.8 * size, 1.2 * size, 'oliveLight')
      if (copse(x, z) > 0.52 && luck < 0.16) p.ellipse(x, y - 3, 5 * size, 4.4 * size, 'copseDark').ellipse(x - 1, y - 4, 4 * size, 3 * size, 'copse').ellipse(x - 2, y - 5.5, 2 * size, 1.2 * size, 'copseLight')
      else if (luck > 0.9986) cypress(p, x, y + 1, (18 + next() * 12) * size, LEAVES)
      else if (luck > 0.9982) farPine(p, x, y + 1, (26 + next() * 10) * size, ['copseLight', 'copse', 'copseDark'], 'hillTrunk')
    }
  })
}

/* ------------------------------ Viaduct and train ------------------------------ */

/** Height of the rails above the foot of the picture. */
const VIADUCT = { width: 420, height: 92, step: 28 }

/** A railway on stone arches, from one hill to the other. */
function viaduct(picture: NewPicture): InkPixels {
  const { width, height, step } = VIADUCT
  const p = picture(width, height)
  p.rect(0, 0, width, 1, 'arcade').rect(0, 1, width, 7, 'townShade').rect(0, 1, width, 4, 'arcade').rect(0, 5, width, 1, 'arcadeLight')
  for (let x = 0; x < width; x += step) {
    p.rect(x, 8, step, height - 8, 'arcade')
    p.erase(x + 6, 20, step - 6, height - 20)
    for (let row = 0; row < 11; row++) {
      const half = Math.round(((step - 6) / 2) * Math.sqrt(1 - ((11 - row) / 11.5) ** 2))
      p.erase(x + 6 + (step - 6) / 2 - half, 9 + row, half * 2, 1)
    }
    p.rect(x + 4, 18, 2, height - 18, 'townShade').rect(x - 1, 19, 8, 1, 'arcadeLight')
  }
  return p
}

/** A little train, that goes to the right. */
function train(picture: NewPicture): InkPixels {
  const p = picture(118, 11)
  for (let car = 0; car < 4; car++) {
    const x = car * 30
    const isEngine = car === 3
    p.rect(x, 1, isEngine ? 26 : 28, 7, 'trainBody').rect(x, 0, isEngine ? 24 : 28, 1, 'trainRoof').rect(x, 6, 28, 1, 'arcadeLight')
    for (let window = x + 3; window < x + 25; window += 5) p.rect(window, 2, 3, 2, 'trainPane')
    if (isEngine) p.rect(x + 26, 4, 2, 4, 'trainBody').rect(x + 26, 5, 1, 1, 'headlight')
    for (const wheel of [x + 3, x + 8, x + 18, x + 23]) p.rect(wheel, 8, 3, 2, 'farTree')
    if (!isEngine) p.rect(x + 28, 6, 2, 1, 'farTree')
  }
  return p
}

export function paintHills(picture: NewPicture): Pictures {
  return { range: mountains(picture), farHills: farHills(picture), hills: nearHills(picture), viaduct: viaduct(picture), train: train(picture) }
}
