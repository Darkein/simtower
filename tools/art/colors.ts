/** '#rrggbb', or '#rrggbbaa' for a see-through colour. */
export type Color = string

type Rgba = readonly [number, number, number, number]

const parsed = new Map<Color, Rgba>()

/** Channels from 0 to 255, opacity from 0 to 1. */
export function rgba(color: Color): Rgba {
  let value = parsed.get(color)
  if (!value) {
    const channel = (start: number) => Number.parseInt(color.slice(start, start + 2), 16)
    value = [channel(1), channel(3), channel(5), color.length > 7 ? channel(7) / 255 : 1]
    parsed.set(color, value)
  }
  return value
}

export function mix(from: Color, to: Color, share: number): Color {
  const a = rgba(from)
  const b = rgba(to)
  const channel = (i: number) => Math.round(a[i] + (b[i] - a[i]) * share).toString(16).padStart(2, '0')
  return `#${channel(0)}${channel(1)}${channel(2)}`
}

/** Adds an opacity, from 0 to 1, to an opaque colour. */
export const seeThrough = (color: Color, opacity: number): Color => color + Math.round(opacity * 255).toString(16).padStart(2, '0')

/** One material in five tones, from the brown shadow to the warm rim. */
export interface Tones {
  deep: Color
  dark: Color
  base: Color
  light: Color
  rim: Color
}

const toned = new Map<Color, Tones>()

export function tones(base: Color): Tones {
  let value = toned.get(base)
  if (!value) {
    value = {
      deep: mix(mix(base, '#000000', 0.6), '#2a161a', 0.3),
      dark: mix(mix(base, '#000000', 0.32), '#3a2024', 0.18),
      base,
      light: mix(base, '#ffe8c6', 0.24),
      rim: mix(base, '#fff0d4', 0.48),
    }
    toned.set(base, value)
  }
  return value
}

/** Blue belongs to the outside, behind the glass: every use has its own material instead. */
export const OAK = tones('#c49a62')
export const WALNUT = tones('#744628')
export const STEEL = tones('#35322f')
export const BRASS = tones('#cf9f48')
export const MARBLE = tones('#e2dccb')
export const LINEN = tones('#d9ccb0')
export const GREEN = tones('#2c6049')
export const SAGE = tones('#8fa67f')
export const COGNAC = tones('#a65c30')
export const TERRACOTTA = tones('#bd5f3b')
export const IVORY = tones('#efe6d0')
export const STONE = tones('#cdbd98')
export const GREY = tones('#7d7870')
export const LEAF = tones('#5c8a45')
export const OLIVE = tones('#87924f')
export const OCHRE = tones('#d79b2f')
export const PLUM = tones('#74345a')
export const CHROME = tones('#aeaca4')
export const BURGUNDY = tones('#8a2836')
export const RED = tones('#bb2f2a')
export const COPPER = tones('#c8703a')
export const ZINC = tones('#a6aaa3')
export const CELADON = tones('#9ec9ae')
export const PETROL = tones('#1f6a66')
export const YELLOW = tones('#d8a21c')
export const JADE = tones('#5fae92')
export const VELVET = tones('#b4503c')
export const CORAL = tones('#e0694a')
export const FAIENCE = tones('#e9e4d6')
export const EBONY = tones('#2a2522')
