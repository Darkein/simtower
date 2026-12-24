import { mix, rgba, type Color } from '../colors.ts'
import type { Child, HairColor, LetterColors, Look, SkinTone } from './look.ts'

/** Colour of each letter while painting. */
export type Palette = Record<string, Color>

export const SKINS: Record<SkinTone, readonly [light: Color, shadow: Color]> = {
  1: ['#f6c3a0', '#b9745a'],
  2: ['#f0b78e', '#b26b52'],
  3: ['#e0a274', '#985a40'],
  4: ['#c98a5e', '#83503a'],
  5: ['#a8683f', '#6a3a28'],
  6: ['#86502f', '#4f2a1f'],
}

const HAIR_COLORS: Record<HairColor, readonly [rim: Color, base: Color, shadow: Color]> = {
  black: ['#4f4038', '#241b1c', '#130e11'],
  brown: ['#6b4530', '#38241f', '#1f1417'],
  chestnut: ['#9a6a40', '#66412a', '#3c241b'],
  blond: ['#ffe08a', '#d9a03c', '#9a6424'],
  honey: ['#d8a468', '#a06c38', '#643f22'],
  red: ['#e08a48', '#a8431e', '#6a2716'],
  grey: ['#d8d4d0', '#9a9496', '#625c64'],
  white: ['#fffaf0', '#dcd6ce', '#a39a9a'],
  silver: ['#ffffff', '#c4c6cc', '#80828e'],
  plum: ['#9a5a7a', '#5e2a48', '#381830'],
}

const LEATHER = '#2a2224'
const SHADE = '#1c0a2a'

/** What most objects are made of. */
const OBJECT_COLORS: Palette = {
  C: '#fff6e6', c: '#c9b99e', M: '#c9c2b4', m: '#8d877c', K: LEATHER, B: '#fff8ea', b: '#d0c2a4', R: '#a81c34', X: '#23877a', x: '#14574f',
  O: '#3a241c', W: '#fff8ea', w: '#cbbd9e', A: '#c8402c', a: '#7a2018', 7: '#d9a860', 8: '#9a6c34', 9: '#f0cc94',
}

/** A cloth in three tones: the edge on the side of the lamp, the flat colour, the shadow. */
export function cloth(base: Color): readonly [rim: Color, base: Color, shadow: Color] {
  const [r, g, b] = rgba(base)
  const brightness = (0.3 * r + 0.59 * g + 0.11 * b) / 255
  const isPale = brightness > 0.7
  const rimShare = isPale ? 0.65 : brightness < 0.25 ? 0.24 : 0.36
  return [mix(base, isPale ? '#fffdf2' : '#ffd9a8', rimShare), base, mix(base, SHADE, isPale ? 0.3 : 0.4)]
}

function setCloth(palette: Palette, letters: string, base: Color): void {
  cloth(base).forEach((tone, i) => { palette[letters[i]] = tone })
}

function bodyColors(skin: SkinTone, hairColor: HairColor): Palette {
  const [S, s] = SKINS[skin]
  const [G, H, h] = HAIR_COLORS[hairColor]
  return { S, s, G, H, h, e: mix(s, '#1a0a10', 0.55), n: mix(S, s, 0.35) }
}

/** The four columns down the front, and the collar. */
function frontColors(look: Look, top: Color, shadow: Color): Palette {
  if (look.bib) return { p: look.bib, W: look.bib, T: look.bib, q: look.bib, V: look.collar ?? top }
  if (look.open) {
    const { shirt, tie = shirt } = look.open
    return { p: top, W: shirt, T: tie, q: shadow, V: look.collar ?? shirt }
  }
  return { p: top, W: top, T: top, q: top, V: look.collar ?? top }
}

export function paletteOf(look: Look): Palette {
  const palette = bodyColors(look.skin, look.hairColor)
  setCloth(palette, '123', look.top)
  setCloth(palette, 'ijk', look.sleeves ?? look.top)
  setCloth(palette, '456', look.bottom)
  Object.assign(palette, frontColors(look, palette[2], palette[3]))

  palette.u = look.hasShortSleeves ? palette.S : palette.j
  palette.U = look.hasShortSleeves ? palette.s : palette.k
  palette.w = look.cuffs ?? palette.u
  palette.Z = look.belt ?? palette[3]

  const [, legs, legsShadow] = cloth(look.legs === undefined || look.legs === 'bare' ? look.bottom : look.legs)
  palette.L = look.legs === 'bare' ? palette.S : legs
  palette.l = look.legs === 'bare' ? palette.s : legsShadow
  palette.f = palette[6]
  palette.F = mix(palette[6], '#0d0614', 0.35)
  palette.O = look.shoes
  palette.N = look.soles ?? mix(look.shoes, '#000000', 0.35)
  palette.o = mix(look.shoes, '#000000', 0.3)

  palette.A = look.jewel ?? palette.H
  palette.K = LEATHER
  palette.M = '#d5d8de'
  return palette
}

export function objectColors(own: LetterColors = {}): Palette {
  const palette = { ...OBJECT_COLORS }
  for (const [letter, color] of Object.entries(own)) {
    if (letter === '7') setCloth(palette, '978', color)
    else palette[letter] = color
    if (letter === 'A') palette.a = cloth(color)[2]
  }
  return palette
}

/** In the water and in the sauna: a swimsuit for some, skin for the others. */
export function bareColors(look: Look, palette: Palette): Palette {
  const [S, s] = SKINS[look.skin]
  const arms = { i: S, j: S, k: s, u: S, U: s, w: S, V: S }
  if (!look.isSlim) return { ...palette, ...arms, 1: S, 2: S, 3: s, p: S, W: S, T: S, q: S, Z: s }
  const [rim, base, shadow] = cloth(look.top)
  return { ...palette, ...arms, p: base, W: base, T: base, q: base, 1: rim, 2: base, 3: shadow, Z: shadow }
}

/** The whole top, arms included, in the colour of a shawl. */
export function shawlColors(palette: Palette, color: Color): Palette {
  const [rim, base, shadow] = cloth(color)
  return { ...palette, 1: rim, 2: base, 3: shadow, p: base, W: base, T: base, q: base, V: base, i: rim, j: base, k: shadow, u: base, U: shadow }
}

/** The last row of a shawl. */
export function shawlHemColors(palette: Palette, color: Color): Palette {
  const [, base, shadow] = cloth(color)
  return { ...shawlColors(palette, color), 1: base, 2: shadow, p: shadow, W: shadow, T: shadow, q: shadow, i: base, j: shadow, u: shadow }
}

export function childPalettes(child: Child): { head: Palette; body: Palette } {
  const look: Look = { group: child.group, hair: '', hairColor: child.hairColor, skin: child.skin, top: child.top, collar: child.collar, cut: 'trousers', bottom: child.bottom, shoes: child.shoes }
  const head = paletteOf(look)
  const body = { ...head }
  const extraCloth = { shorts: child.backpack, raincoat: child.hat, dress: child.collar, romper: child.collar }[child.body]
  setCloth(body, '978', extraCloth ?? child.top)
  body.A = child.accent ?? body.A
  body.a = cloth(body.A)[2]
  head.A = child.accent ?? '#f2c53a'
  if (child.hat) setCloth(head, '978', child.hat)
  return { head, body }
}
