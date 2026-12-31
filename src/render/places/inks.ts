import type { PlaceId } from '../../data/places.ts'
import type { LampGroup } from './light.ts'

/** '#rrggbb', or '#rrggbbaa' for a see-through colour. */
type Color = string
/** The same thing at night, at dawn, at midday and at dusk. */
export type Hours = readonly [night: Color, dawn: Color, day: Color, dusk: Color]

/** One number in a sheet, and what it looks like through the day. */
export interface Ink {
  colors: Hours
  /** Something that lights up in the evening. */
  lamp?: { group: LampGroup; color: Color }
  /** Something that sparkles: place in the wave, from 0 to 1, and colour at the top of the wave by hour. */
  glint?: { phase: number; colors: Hours }
  /** How much of it bad weather hides, from 0 (near) to 1 (behind the clouds: it disappears). */
  veil: number
}

export type Inks = Record<string, Ink>

/** Number of colour bands of the sky, from the top to the horizon. */
export const SKY_BANDS = 40
/** Ink 0 is empty, and a sheet has one byte per pixel. */
export const MAX_INKS = 255

export function channelsOf(color: Color): [number, number, number, number] {
  const channel = (start: number) => Number.parseInt(color.slice(start, start + 2), 16)
  return [channel(1), channel(3), channel(5), color.length > 7 ? channel(7) : 255]
}

const toHex = (channels: number[]) => `#${channels.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`

function mix(from: Color, to: Color, share: number): Color {
  const [a, b] = [channelsOf(from), channelsOf(to)]
  return toHex(a.map((value, index) => value + (b[index] - value) * share))
}

function lightBy(color: Color, light: Color): Color {
  const [a, b] = [channelsOf(color), channelsOf(light)]
  return toHex([(a[0] * b[0]) / 255, (a[1] * b[1]) / 255, (a[2] * b[2]) / 255])
}

const each = (hours: Hours, change: (color: Color, hour: number) => Color) => hours.map(change) as unknown as Hours

function skyInks(ramps: readonly [Color[], Color[], Color[], Color[]]): Inks {
  const inks: Inks = {}
  for (let band = 0; band < SKY_BANDS; band++) {
    const colors = ramps.map((ramp) => {
      const position = (band / (SKY_BANDS - 1)) * (ramp.length - 1)
      const index = Math.min(ramp.length - 2, Math.floor(position))
      return mix(ramp[index], ramp[index + 1], position - index)
    }) as unknown as Hours
    inks[`sky${band}`] = { colors, veil: 0.9 }
  }
  return inks
}

/** Direct light and open shade of a place, by hour. */
interface Daylight {
  sun: Hours
  shade: Hours
}

/** Three tones of one material: `name`Light in the sun, `name`, and `name`Dark in the shade. */
function material(name: string, base: Color, { sun, shade }: Daylight, veil = 0.12): Inks {
  const middle = each(sun, (color, hour) => mix(color, shade[hour], 0.4))
  return {
    [`${name}Light`]: { colors: each(sun, (light) => lightBy(mix(base, '#fff4dc', 0.3), light)), veil },
    [name]: { colors: each(middle, (light) => lightBy(base, light)), veil },
    [`${name}Dark`]: { colors: each(shade, (light) => lightBy(mix(base, '#0b1820', 0.38), light)), veil },
  }
}

const materials = (bases: Record<string, Color>, daylight: Daylight, veil?: number): Inks =>
  Object.assign({}, ...Object.entries(bases).map(([name, base]) => material(name, base, daylight, veil)))

const plain = (veil: number, entries: Record<string, Hours>): Inks =>
  Object.fromEntries(Object.entries(entries).map(([name, colors]) => [name, { colors, veil }]))

/** Inks of something that fades in the distance: `name`0 as it is, then one more ink for each share of the colour of the air. */
const distant = (veil: number, air: string, airColors: Hours, shares: readonly number[], entries: Record<string, Hours>): Inks =>
  plain(veil, {
    ...Object.fromEntries(Object.entries(entries).flatMap(([name, colors]) =>
      shares.map((share, level) => [`${name}${level}`, each(colors, (color, hour) => mix(color, airColors[hour], share))]))),
    [air]: airColors,
  })

/** Dark glass by day, a lit window in the evening. */
const lit = (off: Hours, group: LampGroup, color: Color, veil: number): Ink => ({ colors: off, lamp: { group, color }, veil })

/** Only visible while its lamps are on. */
const glow = (group: LampGroup, color: Color): Ink => {
  const off = `${color.slice(0, 7)}00`
  return { colors: [off, off, off, off], lamp: { group, color }, veil: 0 }
}

/** Windows of a landscape layer: four habits, so that a city lights up little by little. */
function windowInks(prefix: string, off: Hours, warm: Color, cool: Color, veil: number): Inks {
  return {
    [`${prefix}Early`]: lit(off, 'early', warm, veil),
    [`${prefix}Middle`]: lit(off, 'middle', mix(warm, '#ffe2a8', 0.25), veil),
    [`${prefix}Late`]: lit(off, 'late', mix(warm, '#8a5a34', 0.35), veil),
    [`${prefix}Owl`]: lit(off, 'owl', warm, veil),
    [`${prefix}Office`]: lit(off, 'office', cool, veil),
  }
}

const heavens = (moonGlow: Color, sunGlow: Color): Inks => ({
  ...plain(1, {
    star: ['#a8c4bee0', '#ffffff18', '#ffffff00', '#ffffff10'],
    sun: ['#ffd9a000', '#ffe9c0', '#fffdf0', '#ffdf9a'],
    sunGlow: ['#ffd9a000', `${sunGlow}2c`, '#fff8d828', `${sunGlow}34`],
    moon: ['#efe3c4', '#f4ead200', '#ffffff00', '#efe3c440'],
    moonDark: ['#d3c7a9', '#f4ead200', '#ffffff00', '#d9cdb038'],
    moonGlow: [`${moonGlow}0c`, `${moonGlow}00`, `${moonGlow}00`, `${moonGlow}08`],
  }),
  starTwinkle: {
    colors: ['#a8c4be70', '#ffffff10', '#ffffff00', '#ffffff08'], veil: 1,
    glint: { phase: 0.3, colors: ['#e8f4e8ff', '#ffffff20', '#ffffff00', '#ffffff18'] },
  },
})

/** Street lamps, headlights and what they throw around. */
const lampInks = (color: Color): Inks => ({
  lampGlass: lit(['#59605c', '#8d8f88', '#e4e6da', '#8f8678'], 'lamps', '#fff0c4', 0),
  lampRim: lit(['#59605c', '#8d8f88', '#c9ccbe', '#8f8678'], 'lamps', color, 0),
  halo1: glow('lamps', `${color}14`),
  halo2: glow('lamps', `${color}22`),
  halo3: glow('lamps', `${color}3c`),
  pool: glow('lamps', `${color}4a`),
  headlight: lit(['#c8c4b4', '#cfcab8', '#f0ecdc', '#d8ccb0'], 'lamps', '#fff6d8', 0),
  taillight: lit(['#5a2320', '#84332c', '#a83c32', '#8a3328'], 'lamps', '#ff5a3a', 0),
  beam: glow('lamps', '#ffe9b026'),
  beamFar: glow('lamps', '#ffe9b012'),
})

const vehicleInks = (daylight: Daylight, bodies: Record<string, Color>): Inks => ({
  ...materials(bodies, daylight),
  ...materials({ tyre: '#2a2b2c', chrome: '#aeb2ac' }, daylight),
  ...plain(0.1, {
    carGlass: ['#16262e', '#5f7480', '#5b8392', '#4a4650'],
    carGlassLight: ['#25404a', '#b9a99a', '#b4d2d6', '#c08a62'],
    shadow: ['#00000050', '#10182040', '#10202850', '#180c1450'],
  }),
})

/* ------------------------------ City ------------------------------ */

const CITY_LIGHT: Daylight = {
  sun: ['#33505c', '#e2bea6', '#fffaee', '#c98a62'],
  shade: ['#20363f', '#8a96a6', '#b2c8d2', '#5f5c6a'],
}

const CITY: Inks = {
  ...skyInks([
    ['#050f16', '#07151d', '#0a1c26', '#0e2731', '#14343d', '#1c4349', '#2a5353', '#435f55'],
    ['#2b5a76', '#3d6c86', '#5b8598', '#839da2', '#b0b2a0', '#d8c19c', '#efc992', '#f6d6a2'],
    ['#3f9ccb', '#54aad3', '#6bb8da', '#86c6df', '#a2d3e2', '#bedee4', '#d8e8e2', '#f0eeda'],
    ['#143247', '#1f4256', '#365463', '#5c6468', '#8f705f', '#c17c52', '#e2954f', '#f2b465'],
  ]),
  ...heavens('#9ec9c0', '#ffb46a'),
  ...plain(0.9, {
    cloudTop: ['#1d3f47', '#f6d9b4', '#fdfdf6', '#f0a566'],
    cloud: ['#163239', '#d8b49c', '#eef4ee', '#a86a56'],
    cloudShade: ['#10272e', '#9a97a0', '#cfe4e8', '#5c5560'],
    cloudDeep: ['#0c1f27', '#7c8796', '#b4d4de', '#434955'],
  }),
  ...plain(0.72, {
    farFace: ['#143640', '#d3b09a', '#c3dde0', '#6f6970'],
    farShade: ['#102d37', '#98a0a6', '#9cc3d0', '#c98e63'],
    farEdge: ['#1f4c54', '#f3d8b4', '#ddecec', '#8a7c7c'],
    farGlass: ['#123139', '#bba49a', '#b0cfd9', '#66646e'],
    farGlassShade: ['#0f2a34', '#84919c', '#8ab3c3', '#b98360'],
    haze0: ['#2b5a5b', '#e6c9a6', '#d6e8e4', '#d18c5c'],
  }),
  ...windowInks('far', ['#123139', '#b3a09a', '#aaccd6', '#66646e'], '#c08a4a', '#5f9089', 0.72),
  ...plain(0.5, {
    midFace: ['#0f2a34', '#c79f86', '#e3e2d0', '#4e505c'],
    midShade: ['#0b212a', '#6d8090', '#7fabbd', '#b87650'],
    midEdge: ['#1c464d', '#f0cfa8', '#f4f1e2', '#6f6a70'],
    midGlass: ['#133641', '#a08e88', '#a6c3cc', '#454955'],
    midGlassShade: ['#0c2530', '#566a7c', '#5f8ba0', '#965f47'],
    haze1: ['#1f4a4e', '#cfae96', '#c2dcdf', '#9c6a56'],
  }),
  ...windowInks('mid', ['#133641', '#9a8a86', '#92b9c6', '#454955'], '#d99a50', '#6fa79c', 0.5),
  ...plain(0.3, {
    nearFace: ['#0b1f28', '#b38a70', '#f2e6c8', '#313c49'],
    nearShade: ['#07161e', '#48606f', '#4f7f97', '#a0603f'],
    nearEdge: ['#17393f', '#eec79c', '#fbf4e0', '#565a62'],
    nearGlass: ['#12303a', '#7f7f86', '#7ba6b8', '#2c3642'],
    nearGlassShade: ['#0a1e27', '#36505f', '#3a6a82', '#7a4a37'],
    nearRoof: ['#0a1a22', '#6f6f72', '#a9b5ac', '#3a3f48'],
    haze2: ['#21403f', '#ab8d80', '#9cc4cf', '#6a5450'],
  }),
  ...windowInks('near', ['#12303a', '#7f7f86', '#6a9bb0', '#2c3642'], '#f0b05c', '#7fb0a8', 0.3),
  beacon: { colors: ['#6a2a22', '#a04a3c', '#a8584a', '#8a3a2c'], lamp: { group: 'beacon', color: '#ff5a3c' }, veil: 0.3 },

  /* Neighbours beside the ground. */
  ...plain(0.12, {
    stone: ['#10242d', '#c09c80', '#e6d7b2', '#4c4a50'],
    stoneShade: ['#091820', '#5b6f7c', '#5f8a9e', '#a3694a'],
    stoneTrim: ['#21414a', '#ecd0a8', '#f8efd6', '#6c6464'],
    stoneGroove: ['#0b1b23', '#9a7f6c', '#c4b48c', '#3b3b43'],
    brick: ['#1a2227', '#9c6656', '#b4674a', '#4a3a40'],
    brickShade: ['#10171c', '#5a4a55', '#6b4a4a', '#8a4a34'],
    brickLine: ['#141b20', '#865649', '#9a553e', '#3d3138'],
    brickTrim: ['#2a3a40', '#d3ae90', '#dcc4a0', '#6c5a58'],
    curtainWall: ['#0e2a33', '#90a0a2', '#8fc0cc', '#4b5863'],
    curtainShade: ['#0a1f28', '#5b7484', '#4d8297', '#b07a55'],
    curtainGrid: ['#1c3f49', '#c4b8a6', '#d9e6e0', '#6f6c70'],
    pane: ['#12303a', '#6d8490', '#6f9fb4', '#38434e'],
    paneTop: ['#0a1c24', '#4a606e', '#4f7f96', '#262f3a'],
    paneShade: ['#0d2630', '#3c5566', '#3c6478', '#7d513c'],
    paneFrame: ['#0c1d25', '#c4a688', '#ece0c0', '#45454d'],
    roofWet0: ['#2b5a60', '#d8b898', '#e3ebe2', '#a8745a'],
    roofWet1: ['#214a51', '#b7a196', '#cddcd8', '#7f5f58'],
    roofWet2: ['#183941', '#948f92', '#b8cfd0', '#5b5056'],
    roofWet3: ['#11272f', '#767f8a', '#a3bfc6', '#434650'],
    signBox: ['#0b171d', '#2f3a40', '#2b3a3e', '#1c2128'],
    signRim: ['#2a4a52', '#6d6f70', '#5f7276', '#4c4a50'],
  }),
  paneEarly: lit(['#12303a', '#6d8490', '#6f9fb4', '#38434e'], 'early', '#e2a257', 0),
  paneMiddle: lit(['#12303a', '#6d8490', '#6f9fb4', '#38434e'], 'middle', '#f3bd72', 0),
  paneLate: lit(['#12303a', '#6d8490', '#6f9fb4', '#38434e'], 'late', '#c98a4a', 0),
  paneOwl: lit(['#12303a', '#6d8490', '#6f9fb4', '#38434e'], 'owl', '#8fc0b8', 0),
  paneFigure: lit(['#12303a', '#6d8490', '#6f9fb4', '#38434e'], 'middle', '#2a1c16', 0),
  paneBlind: lit(['#0a1c24', '#4a606e', '#4f7f96', '#262f3a'], 'middle', '#c88a4c', 0),
  shopLight: lit(['#14262c', '#7d8078', '#8fa39a', '#5c4f48'], 'shops', '#ffd48a', 0),
  shopWarm: lit(['#101f25', '#5f6664', '#6b827e', '#453e3e'], 'shops', '#d8934c', 0),
  shopDark: lit(['#0a151a', '#3b4448', '#3d5054', '#2b282c'], 'shops', '#5a3222', 0),
  neonRed: lit(['#5a3a34', '#a8816e', '#c98a6a', '#8a5a4a'], 'neon', '#ffd2b4', 0),
  neonRedGlow: glow('neon', '#ee5a34a8'),
  neonRedHalo: glow('neon', '#e2603c22'),
  neonRedWet: glow('neon', '#e8683e90'),
  neonRedDeep: lit(['#0b171d', '#2f3a40', '#2b3a3e', '#1c2128'], 'neon', '#2f120d', 0),
  neonGreen: lit(['#33504a', '#7c9a8a', '#86ab98', '#5f6e64'], 'neon', '#d8fff0', 0),
  neonGreenGlow: glow('neon', '#34c8a4a0'),
  neonGreenHalo: glow('neon', '#2fb89a20'),
  neonAmber: lit(['#5c4c30', '#a8946a', '#c0a878', '#8a7048'], 'neon', '#fff0c0', 0),
  neonAmberGlow: glow('neon', '#f0a030a0'),
  neonAmberHalo: glow('neon', '#e8983020'),

  /* Street. */
  ...plain(0.06, {
    pavement: ['#24353b', '#a8968a', '#d2ccba', '#64595a'],
    pavementLight: ['#3f565a', '#d8bfa4', '#f3ecd8', '#9a7a68'],
    pavementJoint: ['#1a282e', '#87796f', '#aea892', '#4a4448'],
    kerb: ['#4a5f60', '#c2ab96', '#e8dfc8', '#8a6f64'],
    kerbShade: ['#141f25', '#6d655f', '#8a8574', '#3a363b'],
    road: ['#10191e', '#4d5258', '#5b6468', '#2f2e36'],
    roadLight: ['#1a2a30', '#6a6a6c', '#6f787a', '#4a4146'],
    roadLine: ['#5a6a66', '#b9aa98', '#e2dcc8', '#93796a'],
    roadEdge: ['#0a1014', '#33373c', '#3c4246', '#1f1e25'],
    earth: ['#1c1613', '#4a3a30', '#5b4634', '#33271f'],
    earthLight: ['#241c18', '#5a4838', '#6b543f', '#3e3026'],
    earthDark: ['#15100e', '#3b2e27', '#4c3a2b', '#281e19'],
    earthStone: ['#2a2521', '#6a5d52', '#7f7160', '#4b4038'],
    earthDeep: ['#110d0b', '#2c221d', '#3a2c21', '#1e1713'],
    vault: ['#2b1c17', '#6a4436', '#7f4d39', '#4a2f26'],
    vaultDark: ['#1d1310', '#4a3028', '#5a382b', '#33211b'],
    pipe: ['#2c3230', '#6c6c62', '#7f8474', '#4c4a44'],
    pipeLight: ['#414a46', '#94907f', '#a9ac96', '#6c6457'],
    sewer: ['#0c1214', '#1c2426', '#212c2e', '#14191b'],
  }),
  wet0: { colors: ['#25424880', '#d8b89800', '#e8efe600', '#a0705880'], glint: { phase: 0, colors: ['#e8a45ab0', '#f6d6a240', '#ffffff30', '#f0a868b0'] }, veil: 0 },
  wet1: { colors: ['#1d383e80', '#d8b89800', '#e8efe600', '#80605880'], glint: { phase: 0.35, colors: ['#c87a44a0', '#f6d6a230', '#ffffff24', '#d08a58a0'] }, veil: 0 },
  wet2: { colors: ['#1d383e80', '#d8b89800', '#e8efe600', '#80605880'], glint: { phase: 0.7, colors: ['#5fa09890', '#f6d6a220', '#ffffff18', '#b0786090'] }, veil: 0 },
  ...lampInks('#f2b45e'),
  ...vehicleInks(CITY_LIGHT, { burgundy: '#8a3038', bottle: '#35604f', ivory: '#ddd2b6', graphite: '#4c545a', ochre: '#c08a34' }),
  ...materials({ iron: '#3f4a4c', leaf: '#6d8a4c', trunk: '#6a5442', wood: '#8a6c4c', zinc: '#9ba79f', awning: '#7c2f34' }, CITY_LIGHT),
}

/* ------------------------------ Sea ------------------------------ */

const SEA_LIGHT: Daylight = {
  sun: ['#36485c', '#f2c6b2', '#fff9ea', '#eea06c'],
  shade: ['#223044', '#9c98b0', '#bcd4da', '#86687a'],
}

const WATER: Hours[] = [
  ['#1d3a49', '#b9a5a8', '#7cc0d2', '#c98a66'],
  ['#173342', '#93959f', '#5bafc8', '#a4726a'],
  ['#132c3b', '#75899a', '#43a0bf', '#7f6270'],
  ['#102634', '#5f8094', '#3594b6', '#615870'],
  ['#0e212f', '#517a8f', '#3090b0', '#4b5068'],
  ['#0d1f2c', '#4d7c8c', '#3b9db0', '#40495f'],
  ['#112631', '#6a948f', '#5cb5b6', '#4c5262'],
  ['#1b343a', '#98aa9c', '#92cfc0', '#756a68'],
]

const SEA: Inks = {
  ...skyInks([
    ['#060f18', '#091825', '#0d2231', '#132d3d', '#1b3745', '#29454d', '#454f4b', '#6b5b49'],
    ['#3c5a86', '#5a6c94', '#85809e', '#b2939f', '#d8a998', '#efc095', '#f8d29c', '#fbe0b2'],
    ['#2a86be', '#3892c7', '#4b9fcf', '#62add6', '#7fbddd', '#9fcee4', '#c0dfe8', '#e0ebe4'],
    ['#27385c', '#41456b', '#6d5570', '#a1656a', '#cf7a5a', '#ea974f', '#f7b55f', '#fcd486'],
  ]),
  ...heavens('#f0d8a0', '#ffa860'),
  ...plain(0.9, {
    cloudTop: ['#2a4350', '#fbdcc0', '#ffffff', '#ffc27c'],
    cloud: ['#1f3542', '#e2b0a4', '#f3f6f0', '#d27c5c'],
    cloudShade: ['#172936', '#a08fa6', '#cfe6ea', '#7d5668'],
    cloudDeep: ['#11212d', '#7d809e', '#aed4e0', '#55486a'],
  }),
  ...Object.fromEntries(WATER.map((colors, index) => [`water${index}`, { colors, veil: 0.75 - index * 0.07 }])),
  ...Object.fromEntries([0, 0.25, 0.5, 0.75].map((phase, index) => [`sparkle${index}`, {
    colors: ['#ffffff00', '#ffffff00', '#ffffff00', '#ffffff00'], veil: 0.8,
    glint: { phase, colors: ['#8fb4b838', '#ffe6cc70', '#ffffffa0', '#ffd09070'] },
  } as Ink])),
  ...Object.fromEntries([0, 0.33, 0.66].map((phase, index) => [`path${index}`, {
    colors: ['#e8d8a828', '#ffdca860', '#fffbe020', '#ffd08a70'], veil: 1,
    glint: { phase, colors: ['#f4e6bce0', '#fff0ccf0', '#fffbe070', '#fff0b8f8'] },
  } as Ink])),
  ...Object.fromEntries([0, 0.3, 0.6].map((phase, index) => [`foam${index}`, {
    colors: ['#5f8088a0', '#e8d8ccb0', '#f4fbf4c0', '#e8b898b0'], veil: 0.35,
    glint: { phase, colors: ['#9ab4b4f0', '#fff4e8f8', '#fffffff8', '#ffe0bcf8'] },
  } as Ink])),
  ...plain(0.66, {
    capeFar: ['#1a323f', '#a494a4', '#8dbccb', '#7d5a6a'],
    capeFarShade: ['#152a37', '#8a86a0', '#78adc1', '#9b6c70'],
    cape: ['#142a31', '#8f8a80', '#8aa87c', '#6f5552'],
    capeLight: ['#1c363b', '#c9ac8c', '#b2c08a', '#c07c56'],
    capeRock: ['#1f343c', '#c4a498', '#d6cbb0', '#584858'],
    capeRockShade: ['#13232c', '#7f7c8c', '#8ba0a2', '#a86a54'],
    houses: ['#22363f', '#e6c8b0', '#f4ead4', '#785a64'],
    housesShade: ['#16262f', '#a08f98', '#b4c0bc', '#b8846a'],
    haze0: ['#37505a', '#f0cbac', '#d4e8e6', '#eaa06a'],
  }),
  capeLit: lit(['#172c36', '#a89aa0', '#9ab0ae', '#785a64'], 'middle', '#f0b464', 0.6),
  capeLitLate: lit(['#172c36', '#a89aa0', '#9ab0ae', '#785a64'], 'owl', '#d89a54', 0.6),
  beaconLight: lit(['#c8b890', '#e8dcc0', '#f4eeda', '#f0d8a0'], 'lamps', '#fff2c0', 0.3),
  beaconBeam: glow('lamps', '#ffedb820'),
  ...plain(0.2, {
    sand: ['#343a38', '#d0ae92', '#e6cf9e', '#a87a5e'],
    sandLight: ['#42463f', '#ecccaa', '#f6e6bc', '#d09a6c'],
    sandDark: ['#282f31', '#a88f82', '#c9ac7c', '#7c5c54'],
    sandWet: ['#26343a', '#9f9290', '#b49e80', '#7a5c5a'],
    sandShadow: ['#1f2628', '#8d7c7c', '#a08a68', '#5e4850'],
    dune: ['#26322c', '#90906a', '#a3ab6a', '#6a5a48'],
    duneLight: ['#34403a', '#c4b48a', '#c8c484', '#a07c54'],
  }),
  ...materials({ coral: '#c65a48', navy: '#2f4f78', ivory: '#efe6d0', ochre: '#d39a3c', teal: '#2f7f7c', skin: '#b9805c', skinPale: '#e2b48c' }, SEA_LIGHT, 0.2),
  cabinLit: lit(['#1c2a32', '#6f747c', '#5f8088', '#55444c'], 'shops', '#ffc878', 0),

  /* Neighbours and promenade. */
  ...plain(0.1, {
    villa: ['#2a3a44', '#e6c4ac', '#f7efdc', '#64505e'],
    villaShade: ['#1a2832', '#94909e', '#a9c0c4', '#b07c66'],
    villaTrim: ['#3c4e56', '#f8dcc0', '#fffaec', '#d89a74'],
    villaGroove: ['#1f2e38', '#bfa598', '#d4cbb4', '#8a6460'],
    tile: ['#3a2a2a', '#b87a64', '#c4704c', '#5c3438'],
    tileShade: ['#271d20', '#74555c', '#8a5040', '#98503e'],
    pane: ['#1a303a', '#7d92a0', '#74aabc', '#5c4c58'],
    paneTop: ['#12222b', '#5f7686', '#4f8a9e', '#443a48'],
    paneFrame: ['#34464e', '#f0d4bc', '#fbf6e6', '#c08a70'],
    signBox: ['#101e28', '#3f4c58', '#27485a', '#33283a'],
    promenade: ['#38454a', '#cdb09c', '#e6dcc4', '#a07864'],
    promenadeLight: ['#53605f', '#f0d2b4', '#fbf4e0', '#d8a078'],
    promenadeJoint: ['#2a363c', '#a89084', '#c4b89e', '#7a5a54'],
    kerb: ['#525f5e', '#dcc0a8', '#f3ead4', '#b48468'],
    kerbShade: ['#1d282e', '#80746f', '#a2977f', '#54424a'],
    road: ['#1b252b', '#6e6b70', '#80807a', '#4c4048'],
    roadLight: ['#26343a', '#8a8284', '#93928a', '#6a5252'],
    roadLine: ['#6a736c', '#d8c0a8', '#f0e8d0', '#b88e70'],
    roadEdge: ['#10181d', '#4a484e', '#56564f', '#322a33'],
    earth: ['#2b2620', '#8c7258', '#b08f62', '#6c5040'],
    earthLight: ['#363027', '#a88c6a', '#c9a876', '#84624a'],
    earthDark: ['#211d19', '#6f5a48', '#8f724e', '#523d34'],
    earthStone: ['#3a362e', '#b4a084', '#d8c498', '#8e7058'],
    earthDeep: ['#191612', '#4a3c30', '#604c34', '#372923'],
    seep: ['#1a2a2e', '#4f6058', '#5f7a68', '#40403c'],
  }),
  paneEarly: lit(['#1a303a', '#7d92a0', '#74aabc', '#5c4c58'], 'early', '#eeb468', 0),
  paneMiddle: lit(['#1a303a', '#7d92a0', '#74aabc', '#5c4c58'], 'middle', '#fbcb80', 0),
  paneOwl: lit(['#1a303a', '#7d92a0', '#74aabc', '#5c4c58'], 'owl', '#d09654', 0),
  shopLight: lit(['#1c2a32', '#98948c', '#a4b8ac', '#80604e'], 'shops', '#ffd896', 0),
  shopWarm: lit(['#16222a', '#747676', '#7c948c', '#5c484a'], 'shops', '#e09c54', 0),
  neonAmber: lit(['#6c5c40', '#c4a884', '#d0b88c', '#a88258'], 'neon', '#fff2cc', 0),
  neonAmberGlow: glow('neon', '#f0a840a0'),
  neonAmberHalo: glow('neon', '#e8a03820'),
  ...lampInks('#ffc878'),
  ...vehicleInks(SEA_LIGHT, { cream: '#eadfc4', olive: '#6d7a4e', brick: '#a84c3c', petrol: '#2f6a78' }),
  ...materials({ iron: '#4a5658', leaf: '#6f9450', trunk: '#8a6c50', wood: '#a8845c', white: '#f4eede' }, SEA_LIGHT),
}

/* ------------------------------ Mountain ------------------------------ */

const MOUNTAIN_LIGHT: Daylight = {
  sun: ['#3e4c6c', '#f8ccc0', '#fffefa', '#f2a78c'],
  shade: ['#26324e', '#8c9ac0', '#aac4e2', '#7a74a0'],
}

const MOUNTAIN: Inks = {
  ...skyInks([
    ['#060913', '#090f1d', '#0d1728', '#132136', '#1b2e47', '#263e56', '#355064', '#486272'],
    ['#33548a', '#4f6c9c', '#7688ac', '#a39cb2', '#cfacb0', '#ebbfa8', '#f7d0a4', '#fbdfb4'],
    ['#2878b8', '#3c88c4', '#559ad0', '#74afda', '#96c4e2', '#b6d6e8', '#d0e4ec', '#e4ede8'],
    ['#232f58', '#3a4270', '#5f5682', '#8c6a88', '#bb7e80', '#df9670', '#f2b06c', '#f9cb86'],
  ]),
  ...heavens('#c4d8f0', '#ffb08a'),
  ...plain(0.9, {
    cloudTop: ['#2c3c58', '#fcdccc', '#ffffff', '#ffba94'],
    cloud: ['#212f48', '#dcb4b4', '#f2f7f8', '#c87f82'],
    cloudShade: ['#19253b', '#9c94b4', '#d0e2ec', '#7c6286'],
    cloudDeep: ['#131d30', '#7484ac', '#b0cee2', '#564e78'],
  }),
  ...distant(0.93, 'haze0', ['#33486a', '#dcb8b8', '#cfe2ee', '#c88a8c'], [0, 0.17, 0.34, 0.51, 0.68, 0.85], {
    peakSun: ['#7d93b2', '#ffe0cc', '#ffffff', '#ffc2a0'],
    peakSnow: ['#6a80a2', '#f6c8bc', '#f1f6f8', '#f0a48e'],
    peakHalf: ['#516789', '#c8aebc', '#cadeec', '#b98292'],
    peakShade: ['#3a4e70', '#8c98be', '#a0c0dc', '#7f6e98'],
    peakDeep: ['#2b3c5b', '#6a7aa6', '#7fa4c6', '#5f5682'],
    peakRockSun: ['#56688a', '#d0a89c', '#a9a6a6', '#cc8c7c'],
    peakRock: ['#42526e', '#a98a8e', '#8b8d97', '#a06c70'],
    peakRockShade: ['#263650', '#64709a', '#5f7b98', '#524a72'],
    peakRockDeep: ['#1c2940', '#4d5880', '#4c6784', '#3f3a5e'],
  }),
  ...distant(0.62, 'haze1', ['#293c5a', '#c0a8b4', '#bcd6e4', '#94708a'], [0, 0.2, 0.4, 0.62], {
    ridgeSnow: ['#566b8e', '#f0c8c0', '#eef5f8', '#dc9a90'],
    ridgeSnowHalf: ['#425578', '#bca8bc', '#c8dcea', '#a8788c'],
    ridgeSnowShade: ['#2f4060', '#8c96b8', '#a4c2dc', '#74648e'],
    ridgeRock: ['#33425c', '#94828e', '#8a929c', '#8a6270'],
    ridgeRockShade: ['#202d46', '#5c6688', '#5f7890', '#4e4568'],
    ridgeFir: ['#1a2a40', '#6c7488', '#5a7f84', '#6a5068'],
    ridgeFirShade: ['#132036', '#4c5c7c', '#446a76', '#423e5e'],
    ridgeFirDeep: ['#0d182a', '#3a4a6c', '#345868', '#302f50'],
  }),
  ...plain(0.36, {
    valeSnow: ['#5a6e90', '#e8c4c0', '#f4f9f8', '#cc9490'],
    valeSnowShade: ['#384a6a', '#94a0c0', '#b8d2e6', '#7c6e94'],
    valeForest: ['#0f1a2c', '#3f5470', '#345c60', '#2e3150'],
    valeForestDark: ['#0a1322', '#2f4260', '#274a52', '#212644'],
    valeForestLight: ['#1b2b42', '#7c7c90', '#547c74', '#6f5268'],
    valeWood: ['#1d1f2a', '#6c5a60', '#7c5a44', '#4c3a48'],
    valeWoodDark: ['#141722', '#4a4654', '#583f34', '#352b3c'],
    haze2: ['#24344f', '#a898ac', '#a8c8da', '#705c80'],
    cable: ['#1a2436', '#6a6c84', '#5c6c7c', '#40385a'],
  }),
  valeLitEarly: lit(['#141d2c', '#5c5c70', '#4a4a4c', '#40364a'], 'early', '#f0ae5c', 0.3),
  valeLitMiddle: lit(['#141d2c', '#5c5c70', '#4a4a4c', '#40364a'], 'middle', '#ffc878', 0.3),
  valeLitOwl: lit(['#141d2c', '#5c5c70', '#4a4a4c', '#40364a'], 'owl', '#d8924c', 0.3),
  valeGlow: glow('middle', '#f0a85030'),
  mist1: { colors: ['#8ca4c418', '#f4dcd838', '#ffffff1c', '#e0b0b024'], veil: 0.3 },
  mist2: { colors: ['#8ca4c428', '#f8e4dc68', '#ffffff34', '#e8b8b43c'], veil: 0.3 },
  mist3: { colors: ['#8ca4c43c', '#fcece4a0', '#ffffff50', '#f0c4bc58'], veil: 0.3 },

  /* Neighbours and road. */
  ...plain(0.12, {
    snow: ['#6e82a2', '#f8d8d0', '#ffffff', '#e8b0a4'],
    snowMiddle: ['#566a8c', '#d4bcc4', '#e6f0f6', '#b88c98'],
    snowShade: ['#3c4e70', '#98a4c4', '#b8d2e6', '#7e7098'],
    fir: ['#142434', '#48606c', '#38645c', '#34384c'],
    firDark: ['#0c1826', '#304656', '#264a48', '#22283e'],
    firLight: ['#20364a', '#80828a', '#548070', '#74586a'],
    timber: ['#33262a', '#9c705c', '#96643f', '#7c4c40'],
    timberLight: ['#46343a', '#c89878', '#b98454', '#b06c50'],
    timberDark: ['#221a20', '#66504e', '#64422e', '#4c3034'],
    timberLine: ['#1a141a', '#54424a', '#4e3426', '#3a262e'],
    plaster: ['#3c4860', '#dcc0b4', '#efe8d8', '#6c5c78'],
    plasterShade: ['#28344c', '#8c8ca4', '#b0c4d0', '#b48884'],
    masonry: ['#2c364a', '#988890', '#a29c94', '#504458'],
    masonryDark: ['#1e2638', '#6c6878', '#75736f', '#786470'],
    pane: ['#182436', '#6c7c94', '#5f88a0', '#484058'],
    paneTop: ['#101a2a', '#4c5c78', '#3f667e', '#322e48'],
    paneFrame: ['#3a3038', '#c49c84', '#e8dcc4', '#8c6058'],
    shutter: ['#1e3230', '#5c7468', '#3f6c54', '#3c4444'],
    kerbShade: ['#33435f', '#8c98b4', '#a8c4da', '#6c608a'],
    road: ['#1c2536', '#646a7c', '#707a86', '#463f58'],
    roadLight: ['#2a364c', '#8c8a98', '#94a2ae', '#6c5a70'],
    roadLine: ['#7484a0', '#dcc8c8', '#f0f4f4', '#b08c94'],
    roadEdge: ['#111828', '#444a5c', '#4c5560', '#2c2840'],
    earth: ['#1c1f29', '#565664', '#6a6a70', '#3c3a48'],
    earthLight: ['#282c38', '#70707c', '#85858a', '#504c5c'],
    earthDark: ['#14161f', '#424250', '#53535a', '#2c2a38'],
    earthStone: ['#323846', '#8c8a92', '#a2a2a2', '#686070'],
    earthDeep: ['#0e1018', '#2e2e3a', '#3b3b42', '#1e1d29'],
    vein: ['#2c3e54', '#7c90a8', '#8cb0c4', '#5c5c7c'],
  }),
  paneEarly: lit(['#182436', '#6c7c94', '#5f88a0', '#484058'], 'early', '#f2b060', 0),
  paneMiddle: lit(['#182436', '#6c7c94', '#5f88a0', '#484058'], 'middle', '#ffcc7e', 0),
  paneOwl: lit(['#182436', '#6c7c94', '#5f88a0', '#484058'], 'owl', '#d4924c', 0),
  shopLight: lit(['#1c2636', '#8c8c94', '#90a4a8', '#645460'], 'shops', '#ffd48c', 0),
  shopWarm: lit(['#161f2e', '#6c6c78', '#6c8088', '#4c4050'], 'shops', '#dc944c', 0),
  ...lampInks('#ffc070'),
  ...vehicleInks(MOUNTAIN_LIGHT, { rust: '#b05a34', spruce: '#3c6658', cobalt: '#3f5f8c', bone: '#e2dac6' }),
  ...materials({ iron: '#454c58', trunk: '#5f4a40', zinc: '#a4acb4', plough: '#cc8430' }, MOUNTAIN_LIGHT),
}

/* ------------------------------ Desert ------------------------------ */

const DESERT_LIGHT: Daylight = {
  sun: ['#3c4a70', '#fbceaa', '#fff6e0', '#f89a62'],
  shade: ['#232d4e', '#9a88a8', '#d0c0b4', '#7c5474'],
}
const DESERT_PANE: Hours = ['#161f36', '#7c7690', '#5a8a96', '#54405c']

const DESERT: Inks = {
  ...skyInks([
    ['#030617', '#050a1e', '#080f28', '#0c1734', '#132242', '#1d3050', '#2c4260', '#44546c'],
    ['#33498a', '#56649c', '#857eac', '#b896b0', '#e2aca6', '#f5c29a', '#fbd6a0', '#fee8bc'],
    ['#1f70b0', '#2f82bd', '#4a97c9', '#6daed2', '#98c4d6', '#c2d8d2', '#e4e2c4', '#f6e8be'],
    ['#1c2050', '#392a68', '#6a3676', '#a5406e', '#dc5654', '#f6803c', '#fdae42', '#ffdc7c'],
  ]),
  ...heavens('#c8d8f4', '#ff9c50'),
  star: { colors: ['#c8d4f0e8', '#ffffff14', '#ffffff00', '#ffffff18'], veil: 1 },
  starWarm: { colors: ['#ffe2b8e0', '#ffffff10', '#ffffff00', '#ffe8c814'], veil: 1 },
  ...plain(1, {
    milky1: ['#7c8cc81c', '#ffffff00', '#ffffff00', '#ffffff00'],
    milky2: ['#94a0d830', '#ffffff00', '#ffffff00', '#ffffff00'],
    milky3: ['#c0b8e044', '#ffffff00', '#ffffff00', '#ffffff00'],
  }),
  ...plain(0.9, {
    cloudTop: ['#26345a', '#ffe0bc', '#fffdf2', '#ffc060'],
    cloud: ['#1d294a', '#f0b4a0', '#f8f2dc', '#f27850'],
    cloudShade: ['#16203c', '#b090ac', '#e2e4d4', '#b04468'],
    cloudDeep: ['#101830', '#8c80a8', '#c8dad4', '#742f68'],
  }),
  /* Air that trembles over the hot ground: nothing at night. */
  ...Object.fromEntries([0, 0.25, 0.5, 0.75].map((phase, index) => [`shimmer${index}`, {
    colors: ['#c8d0e800', '#fff0d808', '#fff8e018', '#ffd09810'], veil: 0.8,
    glint: { phase, colors: ['#c8d0e800', '#fff4e040', '#fffcec90', '#ffe0b050'] },
  } as Ink])),
  ...distant(0.9, 'haze0', ['#283858', '#f0c4b0', '#ecdcba', '#e67c5a'], [0, 0.22, 0.44, 0.68], {
    mesaSun: ['#4c5a80', '#f4b89c', '#e6a47c', '#ff9460'],
    mesa: ['#3a4870', '#cc9490', '#cc8662', '#c85e54'],
    mesaShade: ['#26325a', '#8c7494', '#a06a64', '#74405e'],
    mesaDeep: ['#1a244a', '#6a5e88', '#80545a', '#4e2f56'],
  }),
  ...distant(0.66, 'haze1', ['#2c3a5a', '#f4c8a6', '#f2d8a2', '#ea8450'], [0, 0.2, 0.42, 0.66], {
    duneSun: ['#5c6c92', '#fedcac', '#f9d692', '#ffb868'],
    dune: ['#48587e', '#f0b88e', '#efbe6e', '#f49250'],
    duneHalf: ['#36456c', '#cc9484', '#dca056', '#cc6848'],
    duneShade: ['#232f56', '#8e7090', '#b87a48', '#7e4058'],
    duneDeep: ['#182244', '#6a5882', '#965e40', '#562e50'],
  }),
  ...plain(0.3, {
    sandSun: ['#54648a', '#ffd8a4', '#fbd184', '#ffb05c'],
    sand: ['#415076', '#f0b484', '#f0b660', '#f28c48'],
    sandRipple: ['#3a496e', '#e2a47c', '#e4a654', '#dc7844'],
    sandHalf: ['#303e64', '#c88e7c', '#dc984a', '#c46044'],
    sandShade: ['#1e294c', '#886a88', '#b26e3e', '#763a50'],
    sandDeep: ['#141c3a', '#62507a', '#8c5236', '#4e2848'],
    grove: ['#16243a', '#6c7468', '#5f7a3c', '#5a4040'],
    groveLight: ['#24364c', '#a89c74', '#8a9a4c', '#a86440'],
    groveDark: ['#0c162a', '#4a5260', '#3e5a36', '#382a3c'],
    groveTrunk: ['#1c2038', '#7c6068', '#7a5638', '#54303c'],
    ksar: ['#3a4060', '#e2a688', '#d89862', '#d06c4a'],
    ksarLight: ['#4c5478', '#fcc8a0', '#f0b87c', '#f8945a'],
    ksarDark: ['#222848', '#886878', '#a0623e', '#70364a'],
    pond: ['#20385c', '#c0a4b4', '#5ca4a8', '#a05c70'],
    pondLight: ['#6c84ac', '#ffe4c4', '#c0e0d0', '#ffb478'],
    camel: ['#262a44', '#8a6868', '#a06c40', '#6c3a44'],
    camelDark: ['#181c34', '#64506a', '#744a34', '#4a2840'],
    falcon: ['#141c3a00', '#5c4c68', '#6c4834', '#4c2440'],
    farSaffron: ['#2c3450', '#f0b47c', '#e8b860', '#f09c4c'],
    farSaffronShade: ['#222a48', '#c89080', '#c8985c', '#c0704c'],
    farCarmine: ['#2a2846', '#d08078', '#c87868', '#c05048'],
    farCarmineShade: ['#20203e', '#a46878', '#a06468', '#8c3c50'],
    farTeal: ['#22344e', '#a0a0a0', '#74a8a4', '#806c78'],
    farTealShade: ['#1a2a46', '#847f94', '#5c8c94', '#5c4c6c'],
    farBone: ['#343c58', '#fcd8b4', '#f0e4c4', '#fcc084'],
    farBoneShade: ['#2a3250', '#d0a89c', '#ccc0ac', '#cc8c74'],
    farBasket: ['#1c2240', '#906c70', '#90705c', '#6c3c48'],
    wind1: ['#8c9cc408', '#ffe4c414', '#fff0cc1c', '#ffc08818'],
    wind2: ['#8c9cc410', '#ffe8cc28', '#fff4d834', '#ffcc9830'],
  }),
  ksarEarly: lit(['#1a2040', '#705a70', '#7c4c34', '#54303e'], 'early', '#f0a850', 0.3),
  ksarMiddle: lit(['#1a2040', '#705a70', '#7c4c34', '#54303e'], 'middle', '#ffc470', 0.3),
  ksarOwl: lit(['#1a2040', '#705a70', '#7c4c34', '#54303e'], 'owl', '#dc8c44', 0.3),
  ksarGlow: glow('middle', '#f8a04830'),

  /* Neighbours, street and ground. */
  ...plain(0.1, {
    adobe: ['#363c5c', '#eab694', '#e8b47c', '#a8604e'],
    adobeLight: ['#4a5074', '#ffd8b0', '#fad4a0', '#f09a64'],
    adobeShade: ['#20263f', '#94748a', '#b88462', '#b4684e'],
    adobeLine: ['#282e4a', '#c08c7c', '#c08c5a', '#7e444a'],
    beam: ['#141828', '#5c444e', '#6c4830', '#40242e'],
    lime: ['#4e5674', '#fadcc4', '#fcf0d8', '#d8906c'],
    limeShade: ['#2c3450', '#a48c9c', '#d2c0a4', '#90566a'],
    pane: DESERT_PANE,
    paneTop: ['#0f172a', '#585674', '#3e6c7c', '#3a2c48'],
    pavement: ['#424b68', '#e8b890', '#eec486', '#b06c4c'],
    pavementLight: ['#5a6482', '#ffd8ac', '#fce0a8', '#e69660'],
    pavementJoint: ['#2e3654', '#b48878', '#c89a60', '#80484a'],
    kerbShade: ['#1a2036', '#7c6068', '#94683e', '#54303c'],
    road: ['#1c2338', '#7c6c78', '#8c8074', '#54384a'],
    roadSand: ['#38415e', '#d0a48c', '#dab078', '#9a5c4c'],
    roadEdge: ['#101526', '#50465a', '#5e5248', '#36243a'],
    earth: ['#2e2a30', '#a87c60', '#cc9654', '#80503c'],
    earthLight: ['#3c3738', '#c89874', '#e4b46c', '#a06a4a'],
    earthDark: ['#242128', '#8a644e', '#ac7a44', '#643c34'],
    earthStone: ['#48423f', '#dcb48c', '#f4cf8c', '#b87e58'],
    rock: ['#2a2024', '#80503e', '#a05c36', '#582e2a'],
    rockLight: ['#382a2c', '#a06a50', '#c07a48', '#743e34'],
    rockDark: ['#1e171c', '#603c32', '#7a442c', '#402222'],
    earthDeep: ['#1a1518', '#583a2c', '#744826', '#3c2420'],
    relic: ['#544a44', '#e4c8a4', '#f8e4b8', '#c09068'],
    relicDark: ['#383032', '#a4806a', '#c0986a', '#805440'],
  }),
  paneEarly: lit(DESERT_PANE, 'early', '#f0ae5c', 0),
  paneMiddle: lit(DESERT_PANE, 'middle', '#ffca78', 0),
  paneOwl: lit(DESERT_PANE, 'owl', '#d8924c', 0),
  shopLight: lit(['#1c2238', '#98848c', '#a89c80', '#74505a'], 'shops', '#ffd68c', 0),
  shopWarm: lit(['#151a2e', '#746474', '#7c7060', '#543a4a'], 'shops', '#e29648', 0),
  neonAmber: lit(['#6c5c50', '#c8a080', '#d4b080', '#b07c58'], 'neon', '#fff2cc', 0),
  neonAmberGlow: glow('neon', '#f49c40a0'),
  neonAmberHalo: glow('neon', '#ec943820'),
  signBox: { colors: ['#121628', '#4c3c4c', '#4c3428', '#341e2c'], veil: 0.1 },
  ...lampInks('#ffb860'),
  ...vehicleInks(DESERT_LIGHT, { bone: '#ece0c4', khaki: '#8c8456', clay: '#b4543a', teal: '#2c7c80' }),
  ...materials({ iron: '#4c4a50', leaf: '#7c9444', trunk: '#8c6844', wood: '#8a5c3c', saffron: '#e8a030', carmine: '#a83440' }, DESERT_LIGHT),
}

/* ------------------------------ Old town ------------------------------ */

const OLD_TOWN_LIGHT: Daylight = {
  sun: ['#40506e', '#f8d2ba', '#fffaea', '#f6b088'],
  shade: ['#28324c', '#9e94b0', '#bcc6cc', '#84647e'],
}
const OLD_TOWN_PANE: Hours = ['#182238', '#7c7c92', '#54707c', '#5c465c']

const OLD_TOWN: Inks = {
  /* The blue of the painters of the Renaissance, that turns to milk over the hills. The evenings are pink: the walls are orange enough. */
  ...skyInks([
    ['#070b20', '#0a112a', '#0f1a36', '#152443', '#1e2f54', '#2b3b64', '#3c4873', '#515680'],
    ['#5a80b4', '#7a98c0', '#9caeca', '#bcbccc', '#dac2ca', '#eec4bc', '#facbb0', '#fddab8'],
    ['#3f97d2', '#58a8da', '#74b9e0', '#94cae4', '#b2d8e6', '#cee4e4', '#e4ecde', '#f4efd8'],
    ['#38407e', '#57508e', '#7c6098', '#a4749e', '#ca8a9c', '#e6a698', '#f6c498', '#fde2aa'],
  ]),
  ...heavens('#c4d4ee', '#ffb478'),
  ...plain(0.9, {
    cloudTop: ['#2a3a5c', '#ffe8d0', '#fffef6', '#ffd8b0'],
    cloud: ['#202e4e', '#eec4b8', '#f4f6f0', '#ee9c94'],
    cloudShade: ['#182440', '#b4a0b4', '#d8e6ea', '#b06c8c'],
    cloudDeep: ['#121b34', '#8e8aac', '#bcd6e0', '#784e7e'],
  }),
  ...distant(0.9, 'haze0', ['#2c3e5e', '#eed2c8', '#d2e4e2', '#e0a8a4'], [0, 0.3, 0.62], {
    rangeSun: ['#40557a', '#d8bcc0', '#b4d0d6', '#d89aa0'],
    range: ['#2e4268', '#a8a4bc', '#8cb6c6', '#9c7898'],
    rangeShade: ['#223456', '#8890b0', '#6c9cb4', '#6c5a88'],
  }),
  ...distant(0.7, 'haze1', ['#283a58', '#ecccba', '#cce0d2', '#d49898'], [0, 0.3, 0.62], {
    farWheat: ['#46587a', '#ecc8a4', '#d4d49c', '#e8a890'],
    farField: ['#34486a', '#b8aca4', '#9cc09c', '#b48088'],
    farWood: ['#1e2f54', '#74829a', '#5e918c', '#685276'],
  }),
  ...plain(0.6, {
    farTree: ['#1a2a48', '#667888', '#4c7c74', '#54466a'],
    townWall: ['#4a5a7c', '#f4d4bc', '#f2e4c8', '#f2b498'],
    townShade: ['#2c3c60', '#a8a0b4', '#a8b8b8', '#94708c'],
    townRoofSun: ['#4a4a6c', '#eab49c', '#e8a884', '#f0987c'],
    townRoof: ['#3a3c60', '#cc988c', '#cc8468', '#cc7470'],
    townRoofShade: ['#262c50', '#8c7488', '#946c6c', '#74506e'],
    townPane: ['#1c2c50', '#8c8ca4', '#849ca4', '#7c5c7c'],
    arcade: ['#3c4c6c', '#d8b8a8', '#d8ccac', '#cc9488'],
    arcadeLight: ['#4e5e80', '#f0d0b8', '#ece0c0', '#eeb098'],
    trainBody: ['#33405c', '#8c5c60', '#a84840', '#7c4050'],
    trainRoof: ['#485878', '#d8bcb4', '#dcdcd0', '#c89490'],
  }),
  townEarly: lit(['#1c2c50', '#8c8ca4', '#849ca4', '#7c5c7c'], 'early', '#f4b868', 0.6),
  townLate: lit(['#1c2c50', '#8c8ca4', '#849ca4', '#7c5c7c'], 'owl', '#e8a45c', 0.6),
  trainPane: lit(['#24304c', '#a4a8b4', '#a4c0c4', '#a88890'], 'lamps', '#ffd88c', 0.5),
  /* The near hills: fields, vines and olive trees. */
  ...plain(0.42, {
    haze2: ['#24344e', '#e4c8b0', '#c0d8bc', '#c08c8c'],
    mist1: ['#8ca0c410', '#fff0e430', '#ffffff00', '#ffd8c80c'],
    mist2: ['#8ca0c41c', '#fff0e458', '#ffffff00', '#ffd8c818'],
    meadowSun: ['#3e5268', '#ccc49c', '#b0c87c', '#d0a47c'],
    meadow: ['#30445c', '#a0a48c', '#8cb068', '#a07c70'],
    meadowShade: ['#22344e', '#70808a', '#64905c', '#6c5868'],
    wheatSun: ['#54607a', '#f4d0a0', '#f0d888', '#f4b880'],
    wheat: ['#424e6a', '#dcb090', '#dcc070', '#d09470'],
    wheatShade: ['#2e3a56', '#98888c', '#b09858', '#886468'],
    ploughedSun: ['#4a4e64', '#d8a88c', '#cc9c70', '#d08c6c'],
    ploughed: ['#383e54', '#b08c80', '#b08258', '#a06c60'],
    vine: ['#283c50', '#84907c', '#689048', '#887058'],
    oliveSoil: ['#424e62', '#d4b498', '#c8bc84', '#c09478'],
    oliveLight: ['#465c70', '#b8bca4', '#b0c094', '#b09484'],
    olive: ['#344a5e', '#8c9c90', '#80a078', '#84706c'],
    hedge: ['#22344a', '#748478', '#648c50', '#705c60'],
    roadPale: ['#6c7488', '#fce4c8', '#f8ecd0', '#fcd0a4'],
    cypressLight: ['#263c4c', '#688478', '#4c7c50', '#705c58'],
    cypress: ['#182c3e', '#485f68', '#305c44', '#483c4c'],
    cypressDark: ['#102032', '#36505c', '#22483c', '#342e44'],
    copseLight: ['#2c4458', '#8ca084', '#6c9c54', '#8c7060'],
    copse: ['#1e3448', '#647c74', '#4c7c48', '#605058'],
    copseDark: ['#142638', '#485f68', '#34603f', '#443a50'],
    hillTrunk: ['#242c40', '#806868', '#7c6450', '#603c48'],
    farmWall: ['#4a5270', '#f4cca8', '#f0d8ac', '#f4ae84'],
    farmShade: ['#2c3654', '#a08c98', '#b4a88c', '#8c6474'],
    farmRoof: ['#3c3850', '#c48470', '#c46c48', '#c4624c'],
    farmRoofDark: ['#282a44', '#8c6470', '#94543c', '#7c4050'],
  }),
  farmEarly: lit(['#182238', '#6c6878', '#5c6060', '#4c3448'], 'early', '#f8b860', 0.4),
  farmLate: lit(['#182238', '#6c6878', '#5c6060', '#4c3448'], 'late', '#e8a050', 0.4),
  swift: { colors: ['#141c3000', '#3c4058', '#2c3848', '#3c2c4c'], veil: 0.3 },
  starling: { colors: ['#141c3000', '#3c405800', '#2c384800', '#33284ce0'], veil: 0.5 },

  /* Neighbours, street and ground. */
  ...materials({
    marble: '#ece4d2', brick: '#ac7058', roof: '#bc6a50', ochre: '#d8ae70', rose: '#d4a090', cream: '#ecdcb8', shutter: '#4c7c60', clay: '#c4704a',
    leaf: '#6c9450', pine: '#48764c', trunk: '#8c6850', wood: '#85583c', iron: '#4a4c54', bloom: '#e4709c', lemon: '#f0cc48', azure: '#a4c4cc',
  }, OLD_TOWN_LIGHT),
  ...plain(0.1, {
    pane: OLD_TOWN_PANE,
    verdigris: ['#243c4c', '#7c8c84', '#5c8474', '#70645f'],
    gilt: ['#6c6450', '#e8c088', '#ecc468', '#e8a45c'],
    skin: ['#5c4c50', '#d8a48c', '#d8a07c', '#c88468'],
    water: ['#2c4460', '#b4bcc8', '#7cb8c0', '#a08498'],
    alleyGround: ['#4c5670', '#f0d0b8', '#f0e2c4', '#ecb490'],
    alleyLight: ['#5e6880', '#fce0c8', '#fcf2d8', '#fcc8a0'],
    alleyStep: ['#3c4660', '#ccac9c', '#d4c4a4', '#c08c7c'],
    alleyStone: ['#343e58', '#b89c98', '#c4b698', '#a47874'],
    alleyRose: ['#2e344e', '#a4888c', '#b48c80', '#8c6470'],
    alleyOchre: ['#303648', '#b09488', '#bc9c78', '#946c68'],
    alleyShutter: ['#243448', '#788c88', '#6c9480', '#64585c'],
    garden: ['#3a445c', '#ccac9c', '#d0c0a0', '#b4847c'],
    gardenLight: ['#4a546e', '#e8c8b0', '#e8dab8', '#dca48c'],
    gardenDark: ['#28324a', '#948090', '#a49880', '#7c5868'],
    paving: ['#38425a', '#c8aca4', '#c4bcac', '#a8807c'],
    pavingLight: ['#54607a', '#f0d0bc', '#ece4d0', '#ecb494'],
    pavingJoint: ['#242c44', '#948490', '#948e84', '#74545e'],
    pavingEdge: ['#1a2036', '#6c6070', '#6c645c', '#503c4a'],
    /* The rock of the hill and what lies in it: darker than any room, at any hour. */
    soil: ['#241f26', '#5c4640', '#6a5040', '#4a3634'],
    soilLight: ['#2e2830', '#6c544a', '#7c6048', '#58423c'],
    soilDark: ['#1b171d', '#483632', '#523c30', '#392a2a'],
    soilStone: ['#3a343c', '#80685c', '#94785c', '#6c5048'],
    soilBrick: ['#33262a', '#7c5046', '#8c543c', '#643c34'],
    root: ['#3a3032', '#866a54', '#987450', '#705040'],
    relic: ['#48403f', '#a88468', '#bc9468', '#8c6450'],
    relicLight: ['#5a5250', '#ccac88', '#dcbc8c', '#b0866c'],
    relicDark: ['#332c2e', '#7c5e4c', '#8a684a', '#64483c'],
    tufa: ['#201c22', '#4c3b37', '#554136', '#3e2f2e'],
    tufaLight: ['#26212a', '#57443e', '#614b3d', '#483735'],
    tufaDark: ['#1a171c', '#41322f', '#48372e', '#342827'],
    tufaDeep: ['#16141a', '#372b2a', '#3c2f29', '#2d2324'],
    hollow: ['#121016', '#2c2324', '#302622', '#241c1f'],
    abyss: ['#0c0b10', '#1f191b', '#211a19', '#191417'],
    ruin: ['#2c2830', '#5e4c46', '#665344', '#4f3f3c'],
    ruinLight: ['#38333c', '#725e54', '#7a6352', '#604d46'],
    ruinShade: ['#231f27', '#4c3d3a', '#533f37', '#403232'],
    ruinBrick: ['#281f25', '#533a34', '#5a3c30', '#46302c'],
    ruinGold: ['#403832', '#8a6c50', '#987650', '#745844'],
    pompeii: ['#2e1f25', '#643832', '#703a2e', '#562e2e'],
    jar: ['#2e2325', '#5e4236', '#664632', '#4e3530'],
    jarLight: ['#3e3032', '#785646', '#845c40', '#64463c'],
    pool0: ['#0e1822', '#233034', '#233836', '#1e272d'],
    pool1: ['#1c2c38', '#3c4a4c', '#3c5450', '#323c44'],
    lampHaze: ['#2a1e1a', '#40302a', '#443228', '#382823'],
    lampAura: ['#4a3222', '#644832', '#684a32', '#5c402c'],
  }),
  ...Object.fromEntries([0, 0.33, 0.66].flatMap((phase, index) => [
    [`spray${index}`, { colors: ['#6c84a0', '#e4dcdc', '#bce0e4', '#d8b4b4'], veil: 0.1, glint: { phase, colors: ['#a8c0d8', '#fffaf4', '#ffffff', '#ffe4d0'] } }],
    [`ripple${index}`, { colors: ['#14202c', '#2c3c40', '#2c4442', '#263238'], veil: 0.1, glint: { phase, colors: ['#30485a', '#5c6e70', '#5c7c74', '#4c5c64'] } }],
  ] as [string, Ink][])),
  flame: { colors: ['#ffc060', '#f0b060', '#f0b060', '#f8b85c'], veil: 0, glint: { phase: 0.4, colors: ['#ffe4a0', '#ffdc98', '#ffdc98', '#ffe098'] } },
  paneEarly: lit(OLD_TOWN_PANE, 'early', '#f4b464', 0),
  paneMiddle: lit(OLD_TOWN_PANE, 'middle', '#ffce80', 0),
  paneOwl: lit(OLD_TOWN_PANE, 'owl', '#dc9854', 0),
  shopLight: lit(['#20283e', '#a0909a', '#a8a898', '#7c5c68'], 'shops', '#ffd890', 0),
  shopWarm: lit(['#181e32', '#786c7c', '#7c7c70', '#5c4454'], 'shops', '#e49c50', 0),
  ...lampInks('#ffc070'),
  shadow: { colors: ['#00000050', '#10182040', '#10202850', '#180c1450'], veil: 0.1 },
  ...materials({ mint: '#8cc0a8', cherry: '#b8403c', tyre: '#2a2b2c', chrome: '#aeb2ac' }, OLD_TOWN_LIGHT),
}

/** Falling water and snow, and the plain colours used for shadows: the same everywhere. */
const FALLING: Inks = plain(0, {
  rain: ['#8fb8bc70', '#e0d0c060', '#f0f8f890', '#e0b89870'],
  splash: ['#8fb8bc90', '#f0e0d080', '#ffffffb0', '#f0c8a890'],
  flake: ['#c0d0e4c0', '#fff0ecd8', '#fffffff0', '#ffe0d4d8'],
  flakeFar: ['#90a4c088', '#f0dcdc90', '#ffffffa8', '#e8c0bc90'],
  gull: ['#7c8c9400', '#d8c8c8', '#fdfdf8', '#e8b898'],
  gullShade: ['#5c6c7400', '#8c8c9c', '#a8b8c0', '#8c6470'],
})

export const INKS: Record<PlaceId, Inks> = {
  city: { ...CITY, ...FALLING },
  sea: { ...SEA, ...FALLING },
  mountain: { ...MOUNTAIN, ...FALLING },
  desert: { ...DESERT, ...FALLING },
  oldTown: { ...OLD_TOWN, ...FALLING },
}

/** Number of each ink in the sheet of a place. */
export function inkNumbers(place: PlaceId): Map<string, number> {
  const names = Object.keys(INKS[place])
  if (names.length > MAX_INKS) throw new Error(`Too many inks for ${place}: ${names.length}`)
  return new Map(names.map((name, index) => [name, index + 1]))
}
