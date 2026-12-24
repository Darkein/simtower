import { BRASS, COPPER, GREY, IVORY, LINEN, STEEL, type Color, type Tones } from '../colors.ts'
import { Surface, type Pixels } from '../engine.ts'
import type { LampColor, Scene } from './scene.ts'

const LAMP_POWER = { day: 0.08, night: 0.74 }

const powerOf = (s: Scene) => (s.isEmpty ? 0 : s.isNight ? LAMP_POWER.night : LAMP_POWER.day)

interface GlowStyle {
  strength?: number
  radiusUp?: number
  color?: LampColor
}

/** Adds light without drawing anything. */
export function glow(s: Scene, x: number, y: number, radiusX: number, radiusY: number, { strength = 1, radiusUp = radiusY, color = s.lampColor }: GlowStyle = {}): void {
  s.lamps.push({ kind: 'glow', x, y, radiusX, radiusY, radiusUp, color, strength: powerOf(s) * strength })
}

export function cone(s: Scene, x: number, y: number, reach: number, { strength = 1, opening = 0.8, base = 5 } = {}): void {
  s.lamps.push({ kind: 'cone', x, y, reach, opening, base, color: s.lampColor, strength: powerOf(s) * strength })
}

/** Paints the part of a lamp that shines; off, it takes the light of the room like anything else. */
export function shine(s: Scene, paint: (pixels: Pixels) => void): void {
  s.pixels.as(s.isEmpty ? Surface.Wall : Surface.Lit, paint)
}

export const bulb = (s: Scene): Color => (s.isEmpty ? '#b9ad94' : s.isNight ? '#ffe3a6' : '#f8ebc8')
const shadeRim = (s: Scene, off: Color): Color => (s.isEmpty ? off : '#e8ab5a')

export function domeLamp(s: Scene, x: number, y: number, tone: Tones = STEEL): void {
  s.pixels.rect(x, 2, 1, y - 2, STEEL.dark)
  s.pixels.rect(x - 1, y, 3, 1, tone.base).rect(x - 3, y + 1, 7, 1, tone.light).rect(x - 4, y + 2, 9, 1, tone.base)
  s.pixels.rect(x - 5, y + 3, 11, 1, tone.dark).rect(x - 4, y + 2, 2, 1, tone.rim)
  shine(s, (pixels) => pixels.rect(x - 3, y + 4, 7, 1, bulb(s)))
  cone(s, x + 0.5, y + 3, 58, { strength: 0.95, opening: 0.72 })
  glow(s, x, y + 5, 38, 52, { strength: 0.35, radiusUp: 14 })
}

/** A small copper cylinder over a counter. */
export function spotLamp(s: Scene, x: number, y: number, tone: Tones = COPPER): void {
  s.pixels.rect(x, 2, 1, y - 2, STEEL.dark).rect(x - 1, y - 2, 3, 6, tone.base).rect(x - 1, y - 2, 1, 6, tone.rim)
  shine(s, (pixels) => pixels.rect(x - 1, y + 4, 3, 1, bulb(s)))
  cone(s, x + 0.5, y + 3, 58, { strength: 0.95, opening: 0.72 })
  glow(s, x, y + 5, 38, 52, { strength: 0.35, radiusUp: 14 })
}

export function globeLamp(s: Scene, x: number, y: number): void {
  s.pixels.rect(x, 2, 1, y - 2, STEEL.dark)
  shine(s, (pixels) => pixels.ellipse(x + 0.5, y + 3, 3.5, 3.5, bulb(s)).rect(x - 2, y + 1, 2, 2, '#fff8e2'))
  s.pixels.rect(x - 1, y - 1, 3, 1, BRASS.base)
  glow(s, x, y + 5, 44, 52, { strength: 0.75, radiusUp: 14 })
}

export function paperLantern(s: Scene, x: number, y: number): void {
  const [paper, rib] = s.isEmpty ? ['#c9bda2', '#b3a88e'] : s.isNight ? ['#ffe2a8', '#f0c37a'] : ['#f2e8cf', '#ddd0b2']
  s.pixels.rect(x, 2, 1, y - 2, STEEL.dark)
  shine(s, (pixels) => {
    pixels.ellipse(x + 0.5, y + 4, 7, 5, paper)
    for (let j = 1; j < 9; j += 2) pixels.rect(x - 5, y + j, 11, 1, rib)
  })
  glow(s, x, y + 5, 38, 52, { strength: 0.9, radiusUp: 14 })
}

export function floorLamp(s: Scene, x: number, y: number, tone: Tones = IVORY): void {
  s.pixels.rect(x - 3, y - 1, 7, 1, BRASS.dark).rect(x, y - 34, 1, 33, BRASS.base)
  shine(s, (pixels) => pixels.polygon([[x - 3, y - 42], [x + 4, y - 42], [x + 6, y - 33], [x - 5, y - 33]], bulb(s)))
  s.pixels.rect(x - 3, y - 42, 7, 1, tone.dark).rect(x - 5, y - 34, 11, 1, shadeRim(s, tone.dark))
  glow(s, x, y - 32, 42, 42, { radiusUp: 20 })
}

export function tableLamp(s: Scene, x: number, y: number, tone: Tones = BRASS): void {
  s.pixels.rect(x - 1, y - 1, 4, 1, tone.base).rect(x, y - 5, 2, 4, tone.base).rect(x, y - 5, 1, 4, tone.rim)
  shine(s, (pixels) => pixels.polygon([[x - 1, y - 12], [x + 3, y - 12], [x + 5, y - 5], [x - 3, y - 5]], bulb(s)))
  s.pixels.rect(x - 3, y - 6, 8, 1, shadeRim(s, LINEN.dark))
  glow(s, x + 1, y - 7, 34, 34)
}

export function wallLamp(s: Scene, x: number, y: number): void {
  s.pixels.rect(x, y, 2, 7, BRASS.base).rect(x, y, 1, 7, BRASS.rim)
  shine(s, (pixels) => pixels.rect(x - 1, y - 2, 4, 3, bulb(s)))
  glow(s, x + 1, y, 20, 28, { strength: 0.8, radiusUp: 14 })
}

/** Ceiling tube: the even light of offices and workshops. */
export function lightTube(s: Scene, x: number, width: number, y = 5, strength = 0.8): void {
  s.pixels.rect(x + 4, 2, 1, y - 2, GREY.dark).rect(x + width - 5, 2, 1, y - 2, GREY.dark).rect(x, y, width, 1, GREY.dark)
  shine(s, (pixels) => pixels.rect(x, y + 1, width, 1, s.isEmpty ? '#c7c1b0' : '#fffbe8'))
  for (let i = 14; i < width; i += 28) cone(s, x + i, y - 4, 66, { strength, opening: 0.9, base: 10 })
}

/** Lit at night only. */
export function candle(s: Scene, x: number, y: number): void {
  if (!s.isNight || s.isEmpty) return
  s.pixels.rect(x, y - 2, 1, 2, IVORY.light).as(Surface.Lit, (pixels) => pixels.rect(x, y - 4, 1, 2, '#ffe49a'))
  glow(s, x, y - 3, 14, 13, { strength: 0.45 })
}

/** Brass rings of candles, for the great rooms: [height, half width] of each ring. */
export function chandelier(s: Scene, x: number, top: number, rings: readonly (readonly [number, number])[], radius: number): void {
  s.pixels.rect(x, top, 1, rings[0][0] - top, BRASS.base)
  for (const [y, half] of rings) {
    s.pixels.rect(x - half, y, half * 2 + 1, 1, BRASS.rim).rect(x - half, y + 1, half * 2 + 1, 1, BRASS.base)
    shine(s, (pixels) => {
      for (let i = -half; i <= half; i += 4) {
        pixels.rect(x + i, y - 4, 1, 3, s.isEmpty ? '#cfc4a8' : s.isNight ? '#fff0c4' : '#fbf2da').rect(x + i, y - 1, 1, 1, '#e8ab5a')
        pixels.rect(x + i + 2, y + 2, 1, 3, s.isEmpty ? '#b9ad94' : s.isNight ? '#ffdf9a' : '#efe6cc')
      }
    })
  }
  glow(s, x, rings[0][0] + 14, radius, radius * 0.92, { radiusUp: radius * 0.46 })
}
