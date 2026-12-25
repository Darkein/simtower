import { random } from '../engine.ts'
import type { InkPixels, NewPicture } from './inkPixels.ts'
import { noise, Terrain, tidy, type CrestPoint, type Ground } from './terrain.ts'

const AIR_LEVELS = 6

const crestOf = (points: readonly (readonly [x: number, z: number, height: number])[]): CrestPoint[] => points.map(([x, z, height]) => ({ x, z, height }))

/** Snow lies on the gentle ground, rock shows on the walls; light and shade follow the arêtes. */
function peakInk({ slope, light }: Ground, rockFrom: number, grain: number): string {
  if (slope > rockFrom) {
    const lit = light + grain * 0.25
    return lit > 0.72 ? 'peakRockSun' : lit > 0.3 ? 'peakRock' : lit > -0.3 ? 'peakRockShade' : 'peakRockDeep'
  }
  if (light > 0.72) return 'peakSun'
  if (light > 0.38) return 'peakSnow'
  if (light > 0.16) return 'peakHalf'
  return light > -0.3 ? 'peakShade' : 'peakDeep'
}

/** A crest that wanders between two heights and joins its own start: long rises and falls, with teeth of all sizes on them. */
function wanderingCrest(width: number, step: number, z: number, [low, high]: readonly [number, number], seed: number): CrestPoint[] {
  const next = random(seed)
  const swell = noise(seed + 1, width, step * 5)
  const points: CrestPoint[] = []
  for (let x = 0; x < width - step; x += step * (0.4 + next() * 1.3)) {
    const share = 0.5 + swell(x, 0) * 0.4 + (next() - 0.5) * 0.5
    points.push({ x, z: z + swell(x, step * 9) * step, height: low + (high - low) * Math.max(0, Math.min(1, share)) })
  }
  return [...points, { ...points[0], x: points[0].x + width }]
}

/** The next chain behind the massif, almost the colour of the air. */
export function farRange(picture: NewPicture): InkPixels {
  const [width, height, tilt] = [1500, 190, 0.3]
  const terrain = new Terrain(width, 200, 52)
  terrain.crest(wanderingCrest(width, 42, 140, [70, 146], 53), { steep: 0.8, gentle: 0.9, reach: 16, couloirs: 0.12 }, { every: 60, length: 110, fall: 0.75, branches: 1 })
  const patches = noise(54, width, 18, 12)
  const air = noise(55, width, 60, 26)
  const p = terrain.paint(picture(width, height), tilt, (ground) => {
    const up = ground.height + ground.z * tilt
    const fog = 3.6 + Math.max(0, 1 - up / 150) * 4 + air(ground.x, ground.z) * 0.5
    return fog >= AIR_LEVELS ? 'haze0' : `${peakInk(ground, 1.3 + patches(ground.x, ground.z) * 0.4, 0)}${Math.floor(fog)}`
  })
  return tidy(p, 2)
}

/** The main massif: a serrated ridge, a sharp tooth, a broad shoulder, a cirque and its glacier, a pyramid. */
export function range(picture: NewPicture): InkPixels {
  const [width, height, depth, tilt] = [1640, 410, 440, 0.3]
  const terrain = new Terrain(width, depth, 23)
  const flanks = { steep: 0.9, gentle: 0.96, reach: 34, couloirs: 0.11 }
  const spurs = { every: 100, length: 270, fall: 0.8, branches: 1 }
  const buttress = { every: 80, length: 130, fall: 0.9, branches: 1 }
  /* Serrated ridge. */
  terrain.crest(crestOf([
    [0, 300, 196], [30, 312, 214], [52, 308, 206], [74, 312, 226], [84, 312, 218], [112, 316, 252], [124, 314, 240], [140, 318, 266], [156, 318, 246], [172, 320, 250], [184, 320, 232], [206, 322, 238], [250, 330, 208], [274, 330, 216], [340, 320, 196],
  ]), { ...flanks, reach: 26, couloirs: 0.2 }, { ...spurs, every: 80, length: 200 })
  /* Tooth. */
  terrain.crest(crestOf([[340, 320, 196], [380, 312, 216], [412, 302, 230], [436, 298, 262], [452, 296, 292], [470, 294, 318], [482, 296, 312], [490, 300, 284], [504, 308, 258], [534, 314, 250], [552, 320, 224], [590, 326, 208], [640, 330, 196]]), { ...flanks, steep: 1.4 }, { ...spurs, every: 150 })
  terrain.crest(crestOf([[436, 298, 262], [404, 236, 198], [350, 180, 136], [312, 120, 70]]), flanks, buttress)
  terrain.crest(crestOf([[534, 314, 250], [566, 250, 204], [604, 196, 146], [640, 120, 78]]), flanks, buttress)
  /* Broad shoulder. */
  terrain.crest(crestOf([[640, 330, 196], [700, 320, 232], [742, 312, 262], [790, 306, 282], [836, 306, 286], [880, 312, 278], [916, 320, 246], [960, 332, 214], [1010, 350, 200]]), { ...flanks, couloirs: 0.08 }, { ...spurs, every: 190 })
  terrain.crest(crestOf([[796, 306, 283], [752, 240, 226], [704, 170, 150], [676, 100, 84]]), flanks, buttress)
  terrain.crest(crestOf([[856, 306, 283], [884, 236, 226], [936, 180, 158], [962, 110, 86]]), flanks, buttress)
  /* Cirque. */
  terrain.crest(crestOf([[1010, 350, 200], [1060, 368, 226], [1100, 390, 246], [1150, 402, 236], [1204, 402, 250], [1250, 386, 246], [1290, 356, 262]]), { ...flanks, steep: 1.8, reach: 60 }, { ...spurs, length: 60, branches: 0 })
  terrain.crest(crestOf([[1190, 380, 150], [1176, 310, 112], [1196, 240, 74], [1184, 170, 40]]), { steep: 0, gentle: 0.24, reach: 1, couloirs: 0 }, { ...spurs, every: 10_000 })
  /* Pyramid. */
  terrain.crest(crestOf([[1290, 356, 262], [1330, 330, 286], [1362, 316, 316], [1392, 322, 282], [1440, 330, 236], [1500, 326, 204], [1560, 312, 212], [1600, 304, 190], [1640, 300, 196]]), flanks, spurs)
  const air = noise(77, width, 60, 26)
  const patches = noise(78, width, 26, 16)
  const grain = noise(79, width, 7, 9)
  const p = terrain.paint(picture(width, height), tilt, (ground) => {
    const { x, z } = ground
    const up = ground.height + z * tilt
    const fog = 0.4 + (z / depth) * 1.5 + Math.max(0, 1 - up / 250) ** 1.4 * 9 + Math.max(0, 1 - z / 50) * 4 + air(x, z) * 0.9
    if (fog >= AIR_LEVELS) return 'haze0'
    return `${peakInk(ground, 1.44 + patches(x, z) * 0.4 + grain(x, z) * 0.2 + Math.max(0, 210 - up) * 0.01, grain(z, x))}${Math.max(0, Math.floor(fog))}`
  })
  return tidy(p, 2)
}

/* ------------------------------ Foothills ------------------------------ */

const FOOTHILL_AIR_LEVELS = 4

/** A fir of the distance. `isApart`: it has a sunny side and a shaded one; in the middle of a forest one only sees a mass. */
function farFir(p: InkPixels, x: number, foot: number, height: number, [sunny, shaded]: readonly [string, string], isApart: boolean): void {
  for (let row = 0; row < height; row++) {
    const half = Math.round(row * 0.2 + (row % 4 === 3 ? 1 : 0))
    p.rect(x - half, foot - height + row, half * 2 + 1, 1, sunny)
    if (isApart && half > 0) p.rect(x + 1, foot - height + row, half, 1, shaded)
  }
}

/** The crest, then the arêtes that come down from it towards the valley and overlap. */
const SHOULDERS = [
  [[-80, 280, 84], [16, 286, 118], [70, 282, 128], [130, 284, 116], [180, 280, 104], [330, 270, 84], [470, 262, 58], [600, 270, 72], [720, 275, 98], [830, 270, 88], [980, 285, 70], [1080, 290, 108], [1190, 285, 150], [1290, 280, 108], [1420, 280, 84]],
  [[180, 280, 104], [290, 210, 90], [390, 150, 64], [480, 100, 30]],
  [[720, 275, 98], [640, 200, 78], [560, 140, 46], [500, 80, 14]],
  [[830, 270, 88], [900, 190, 80], [960, 130, 52], [1010, 70, 20]],
  [[1190, 285, 150], [1120, 215, 104], [1060, 150, 60], [1030, 90, 26]],
  [[1290, 280, 108], [1350, 200, 92], [1440, 130, 64], [1520, 70, 24]],
] as const

/** Shoulders of the massif in front of it: forests that thin out upwards, snow above them, a few outcrops. */
export function ridge(picture: NewPicture): InkPixels {
  const [width, height, depth, tilt] = [1500, 236, 300, 0.3]
  const terrain = new Terrain(width, depth, 61)
  for (const shoulder of SHOULDERS) terrain.crest(crestOf(shoulder), { steep: 0.3, gentle: 0.52, reach: 30, couloirs: 0.12 }, { every: 90, length: 130, fall: 0.5, branches: 1 })
  const groves = noise(63, width, 82, 60)
  const edges = noise(64, width, 17, 13)
  const air = noise(65, width, 110, 40)
  const next = random(66)
  const inAir = (ink: string, { x, z, height: up }: Ground) => {
    const fog = (z / depth) * 1.8 + Math.max(0, 1 - (up + z * tilt) / 100) * 5.5 + Math.max(0, 1 - z / 40) * 3 + air(x, z) * 1.5 - 0.7
    return fog >= FOOTHILL_AIR_LEVELS ? 'haze1' : `${ink}${Math.max(0, Math.floor(fog))}`
  }
  /** Above 0: forest. */
  const forest = ({ x, z, height: up, slope }: Ground) => Math.min(1.1, (100 - up) / 34) + groves(x, z) * 1.9 + edges(x, z) * 0.4 - Math.max(0, slope - 0.8) * 2 - 0.3
  const p = picture(width, height)
  return terrain.paint(p, tilt, (ground) => {
    if (forest(ground) > 0.12) return inAir(ground.light > 0.45 ? 'ridgeFir' : 'ridgeFirShade', ground)
    if (ground.slope > 1.12 + edges(ground.x, ground.z) * 0.2 + Math.max(0, 90 - ground.height) * 0.02) return inAir(ground.light > 0.3 ? 'ridgeRock' : 'ridgeRockShade', ground)
    return inAir(ground.light > 0.45 ? 'ridgeSnow' : ground.light > 0.2 ? 'ridgeSnowHalf' : 'ridgeSnowShade', ground)
  }, (ground, y) => {
    const density = forest(ground)
    if (density < -0.25 || next() > 0.004 + Math.max(0, density) * 0.02) return
    const [sunny, shaded] = ground.light > 0.45 ? ['ridgeFir', 'ridgeFirShade'] : ['ridgeFirShade', 'ridgeFirDeep']
    farFir(p, ground.x, y + 1, 8 + Math.floor(next() * 8), [inAir(sunny, ground), inAir(shaded, ground)], density < 0.3 || next() < 0.2)
  })
}
