import { BRASS, COPPER, EBONY, IVORY, OAK, STEEL, WALNUT, mix, tones, type Color } from '../../colors.ts'
import { standInFront } from '../design.ts'
import { spotlight, theaterSeat } from '../equipment.ts'
import { asFurniture, chair } from '../furniture.ts'
import { bulb, chandelier, glow, shine } from '../lamps.ts'
import type { Scene, Side } from '../scene.ts'
import { mouldedPanels } from '../surfaces.ts'
import { curtain } from '../windows.ts'

/* Opera: the house seen from the stalls. The stage in its gilded arch, three tiers of boxes on each side, the orchestra below. */

const ARCH = { left: 92, right: 228, top: 28 }
const STAGE_Y = 122
const TIERS = [56, 98, 140]
const BOX_CENTERS = { left: [20, 59], right: [261, 300] }
const PIT_FLOOR = 182
const VELVET = tones('#a02630')

/** A painted ceiling: a ring of gold around a warm sky. */
function paintedCeiling({ pixels, width }: Scene): void {
  pixels.rect(0, 0, width, 30, '#5a1c25')
  pixels.ellipse(160, -4, 122, 28, BRASS.dark).ellipse(160, -5, 119, 27, BRASS.light).ellipse(160, -6, 114, 25, '#d8b98c').ellipse(160, -8, 92, 21, '#e8cfa4')
  for (const [x, y, size] of [[88, 6, 12], [112, 11, 9], [206, 10, 10], [232, 5, 12], [140, 5, 8], [184, 4, 8]]) {
    pixels.ellipse(x, y, size, 2.6, '#f3e2c0').ellipse(x + size * 0.3, y - 2, size * 0.6, 2, '#fbf0d8')
  }
}

/** Night in a palace garden: a moon, a loggia, cypresses, a flight of steps. */
function gardenSet({ pixels }: Scene): void {
  const { left, right, top } = ARCH
  const width = right - left
  const night = ['#17322f', '#1c3c38', '#23493f', '#2e594a', '#3d6a55']
  night.forEach((color, i) => pixels.rect(left, top + i * 18, width, 19, color))
  for (const [x, y] of [[104, 52], [118, 44], [150, 48], [171, 58], [196, 46], [210, 60], [136, 62]]) pixels.dot(x, y, '#e9dcb0')
  pixels.ellipse(182, 62, 10, 10, '#f6e9c2').ellipse(179, 59, 2.4, 2.4, '#e2d09c').ellipse(185, 65, 1.8, 1.8, '#e2d09c')
  // Hills and cypresses.
  pixels.polygon([[left, 108], [left + 40, 92], [left + 86, 102], [right, 88], [right, STAGE_Y], [left, STAGE_Y]], '#2b5243')
  for (const [x, height] of [[168, 34], [177, 26], [206, 40]]) pixels.polygon([[x - 4, 110], [x, 110 - height], [x + 4, 110]], '#16332b').polygon([[x - 3, 110], [x - 0.5, 112 - height], [x, 110]], '#24493c')
  // Loggia on the left.
  const stone = tones('#cdb98f')
  pixels.rect(100, 62, 52, 5, stone.light).rect(100, 62, 52, 1, stone.rim).rect(100, 66, 52, 1, stone.dark).rect(98, 58, 56, 4, stone.base).rect(98, 58, 56, 1, stone.rim)
  for (const x of [102, 117, 132, 146]) pixels.rect(x, 67, 5, 43, stone.base).rect(x, 67, 1, 43, stone.rim).rect(x + 4, 67, 1, 43, stone.dark).rect(x - 1, 67, 7, 2, stone.light)
  for (const x of [107, 122, 137]) pixels.rect(x, 67, 10, 43, '#3a2a26').rect(x + 1, 82, 8, 28, '#e8a950').rect(x + 1, 82, 8, 1, '#ffd98a').rect(x + 4, 82, 1, 28, '#8a5a2c')
  for (let i = 0; i < 4; i++) pixels.rect(96 - i, 110 + i * 3, 62 + i * 7, 3, stone.base).rect(96 - i, 110 + i * 3, 62 + i * 7, 1, stone.rim)
  pixels.rect(left, STAGE_Y - 1, width, 1, OAK.dark)
}

function gildedArch(s: Scene): void {
  const { pixels } = s
  const { left, right, top } = ARCH
  const width = right - left
  curtain(s, left, top, 15, STAGE_Y - top, '#a4262e')
  curtain(s, right - 15, top, 15, STAGE_Y - top, '#a4262e')
  for (let i = 0; i < width; i++) {
    const swag = 9 + Math.round(Math.abs(Math.sin((i / width) * Math.PI * 4)) * 9)
    pixels.rect(left + i, top, 1, swag, [VELVET.base, VELVET.light, VELVET.base, VELVET.dark][i % 4]).rect(left + i, top + swag, 1, 2, BRASS.light)
  }
  for (const x of [left - 9, right]) {
    pixels.rect(x, top - 6, 9, STAGE_Y - top + 14, BRASS.base).rect(x, top - 6, 2, STAGE_Y - top + 14, BRASS.rim).rect(x + 7, top - 6, 2, STAGE_Y - top + 14, BRASS.dark)
    for (let y = top + 6; y < STAGE_Y - 6; y += 12) pixels.rect(x + 3, y, 3, 8, BRASS.dark).rect(x + 3, y, 3, 1, BRASS.deep).rect(x + 3, y + 7, 3, 1, BRASS.rim)
  }
  pixels.rect(left - 9, top - 6, width + 18, 6, BRASS.base).rect(left - 9, top - 6, width + 18, 1, BRASS.rim).rect(left - 9, top - 1, width + 18, 1, BRASS.deep)
  for (let x = left - 4; x < right + 4; x += 8) pixels.rect(x, top - 4, 4, 2, BRASS.dark).rect(x, top - 4, 4, 1, BRASS.light)
  // A lyre in its medallion.
  pixels.ellipse(160, top - 2, 11, 9, BRASS.dark).ellipse(160, top - 2, 9.5, 7.5, VELVET.dark).outline(156, top - 6, 9, 8, BRASS.rim).rect(157, top - 7, 7, 2, VELVET.dark).rect(158, top - 5, 1, 7, BRASS.light).rect(160, top - 5, 1, 7, BRASS.light).rect(162, top - 5, 1, 7, BRASS.light)
}

function stageFront(s: Scene): void {
  const { pixels } = s
  const { left, right } = ARCH
  const width = right - left
  pixels.rect(left, STAGE_Y, width, 3, OAK.light).rect(left, STAGE_Y, width, 1, OAK.rim).rect(left - 9, STAGE_Y + 3, width + 18, 11, '#6b1f28').rect(left - 9, STAGE_Y + 3, width + 18, 1, BRASS.rim).rect(left - 9, STAGE_Y + 13, width + 18, 1, BRASS.base)
  for (let x = left; x < right; x += 17) pixels.rect(x, STAGE_Y + 6, 13, 5, '#7f2a33').outline(x, STAGE_Y + 6, 13, 5, BRASS.dark)
  shine(s, () => {
    for (let x = left + 7; x < right - 4; x += 13) pixels.rect(x, STAGE_Y - 1, 5, 3, s.isEmpty ? '#8f8468' : '#fff0c4').rect(x, STAGE_Y + 1, 5, 1, BRASS.base)
  })
  if (!s.isEmpty) glow(s, 160, STAGE_Y - 4, 92, 62, { strength: s.isNight ? 0.62 : 0.4, color: [1, 0.9, 0.68] })
}

/** The inside of the boxes: red walls, half-drawn curtains, a gilded chair and a small lamp. */
function boxes(s: Scene, side: 'left' | 'right'): void {
  const { pixels } = s
  const wing = side === 'left' ? 0 : 237
  const facing: Side = side === 'left' ? 1 : -1
  pixels.rect(wing, 14, 83, 132, '#4a161e')
  for (const [tier, floor] of TIERS.entries()) {
    const top = tier === 0 ? 16 : TIERS[tier - 1] + 5
    for (const center of BOX_CENTERS[side]) {
      const left = center - 19
      pixels.rect(left, top, 38, floor - top, '#7a2029').rect(left, top, 38, 2, '#3a1017').rect(left + 10, top + 6, 18, floor - top - 6, '#64181f').outline(left + 10, top + 6, 18, floor - top - 6, '#8f3a3a')
      curtain(s, left, top, 7, floor - top, '#a4262e')
      curtain(s, left + 31, top, 7, floor - top, '#a4262e')
      pixels.rect(left, top, 38, 3, VELVET.base).rect(left, top + 3, 38, 1, BRASS.light)
      const lamp = left + 19
      pixels.rect(lamp, top + 9, 1, 4, BRASS.light)
      shine(s, () => pixels.rect(lamp - 1, top + 6, 3, 3, bulb(s)))
      glow(s, lamp, top + 14, 26, 30, { strength: 0.75, radiusUp: 14 })
      for (const offset of [-8, 8]) chair(s, center + offset, floor + 1, facing, BRASS, VELVET)
    }
  }
}

/** Gilded fronts of the boxes and the pillars between them, in front of the audience. */
function boxFronts(s: Scene, side: 'left' | 'right'): void {
  const wing = side === 'left' ? 0 : 237
  asFurniture(s, (pixels) => {
    for (const floor of TIERS) {
      pixels.rect(wing, floor - 13, 83, 18, '#e4d2a6').rect(wing, floor - 13, 83, 2, VELVET.light).rect(wing, floor - 11, 83, 1, VELVET.dark).rect(wing, floor + 3, 83, 2, BRASS.dark).rect(wing, floor + 2, 83, 1, BRASS.rim)
      for (let x = wing + 4; x < wing + 80; x += 19) {
        pixels.rect(x, floor - 8, 15, 8, '#d3bd8a').outline(x, floor - 8, 15, 8, BRASS.base).ellipse(x + 7.5, floor - 4, 3, 2.4, BRASS.light).rect(x + 3, floor - 4, 9, 1, BRASS.rim)
      }
    }
    for (const x of side === 'left' ? [0, 40, 80] : [237, 277, 317]) {
      pixels.rect(x, 14, 4, 131, BRASS.base).rect(x, 14, 1, 131, BRASS.rim).rect(x + 3, 14, 1, 131, BRASS.dark)
      for (const floor of TIERS) pixels.rect(x - (x > 0 ? 1 : 0), floor - 15, 6, 3, BRASS.light).rect(x, floor - 1, 4, 2, BRASS.dark)
    }
  })
  for (const floor of TIERS) for (const center of BOX_CENTERS[side]) glow(s, center, floor - 2, 22, 14, { strength: 0.35 })
}

/** Stalls beside the pit: a few red seats turned to the stage. */
function sideStalls(s: Scene, side: 'left' | 'right'): void {
  const wing = side === 'left' ? 0 : 236
  const facing: Side = side === 'left' ? 1 : -1
  mouldedPanels(s, wing, 145, 84, 31, '#5a2f22', 21)
  for (const offset of [16, 42, 68]) theaterSeat(s, wing + offset, PIT_FLOOR + 1, facing, VELVET)
}

const VIOLIN: Color = '#a8562a'

/** The orchestra, lit by the lamps of its music stands. */
function orchestraBack(s: Scene): void {
  const { pixels } = s
  pixels.rect(84, 136, 152, 50, '#241a18').rect(84, 136, 152, 2, '#120c0b').rect(84, 176, 152, 10, '#4a3226').rect(84, 176, 152, 1, '#2a1b14')
  for (let x = 92; x < 236; x += 16) pixels.rect(x, 138, 1, 38, '#30231f')
  // Harp and kettledrums.
  asFurniture(s, () => {
    pixels.line(90, 181, 93, 146, BRASS.rim, 2).line(93, 146, 104, 150, BRASS.light, 2).line(104, 150, 106, 178, BRASS.base).line(90, 181, 106, 178, BRASS.base, 2)
    for (let i = 0; i < 5; i++) pixels.line(95 + i * 2, 149 + i, 93 + i * 2.6, 179, '#e9dcba70')
    for (const x of [214, 227]) pixels.ellipse(x, 171, 6.5, 6, COPPER.base).rect(x - 7, 165, 14, 2, IVORY.light).rect(x - 7, 167, 14, 1, COPPER.dark).rect(x - 5, 168, 2, 6, COPPER.rim).rect(x - 5, 176, 1, 6, STEEL.base).rect(x + 4, 176, 1, 6, STEEL.base)
  })
  const players = [[112, 1], [130, 1], [148, 1], [174, -1], [190, -1], [205, -1]] as const
  for (const [x, side] of players) chair(s, x, PIT_FLOOR + 1, side, EBONY)
  pixels.rect(154, 178, 14, 6, WALNUT.base).rect(154, 178, 14, 1, WALNUT.rim)
}

function orchestraFront(s: Scene): void {
  const { pixels } = s
  asFurniture(s, () => {
    // A violin, a cello and a double bass against the players.
    pixels.ellipse(119, 160, 3, 2, VIOLIN).ellipse(123, 159, 2.4, 1.8, VIOLIN).line(125, 158, 131, 155, EBONY.light).line(115, 154, 127, 163, '#e9dcba')
    pixels.ellipse(138, 172, 4, 5, VIOLIN).ellipse(138, 166, 3, 3.5, mix(VIOLIN, '#ffd9a0', 0.25)).line(138, 163, 136, 150, EBONY.light).rect(137, 177, 1, 6, STEEL.rim).line(131, 170, 146, 167, '#e9dcba')
    pixels.ellipse(197, 171, 5, 6.5, '#8a4522').ellipse(197, 162, 4, 4.5, '#a05a30').line(197, 158, 199, 142, EBONY.light).rect(197, 177, 1, 6, STEEL.rim)
  })
  for (const x of [122, 142, 168, 184]) {
    pixels.rect(x, 168, 1, 14, STEEL.base).rect(x - 2, 182, 5, 1, STEEL.base)
    asFurniture(s, () => pixels.rect(x - 4, 163, 9, 5, STEEL.dark).rect(x - 3, 162, 7, 5, IVORY.light).rect(x - 2, 164, 5, 1, '#8f8778'))
    shine(s, () => pixels.rect(x - 2, 160, 5, 1, bulb(s)))
    glow(s, x, 163, 17, 16, { strength: 0.6 })
  }
}

export function opera(s: Scene): void {
  const { pixels, width, height } = s
  pixels.rect(0, 0, width, height, '#5a1c25')
  paintedCeiling(s)
  gardenSet(s)
  if (!s.isEmpty) {
    glow(s, 182, 64, 40, 40, { strength: 0.5, color: [0.9, 1, 0.86] })
    for (const [x, slant] of [[122, 2], [160, 0], [198, -2]]) spotlight(s, x, 44, slant, [1, 0.9, 0.66], 0.7, 84)
  }
  gildedArch(s)
  stageFront(s)
  boxes(s, 'left')
  boxes(s, 'right')
  orchestraBack(s)
  sideStalls(s, 'left')
  sideStalls(s, 'right')
  pixels.rect(0, height - 3, width, 3, '#6b1f28').rect(0, height - 3, width, 1, BRASS.base)
  chandelier(s, 160, 0, [[7, 27], [13, 19], [18, 9]], 120)
  standInFront(s)
  boxFronts(s, 'left')
  boxFronts(s, 'right')
  orchestraFront(s)
}

