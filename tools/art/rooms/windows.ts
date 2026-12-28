import {
  BRASS, GREEN, OAK, PETROL, TERRACOTTA, WALNUT, mix, tones, type Color, type Tones,
} from '../colors.ts'
import { Surface } from '../engine.ts'
import { glow, shine } from './lamps.ts'
import type { Scene } from './scene.ts'
import { foliage } from './furniture.ts'

const GLASS_SHADE = '#05141b'
/** Share of the outside that the glass hides. */
const GLASS_OPACITY = { day: { on: '08', off: '3b' }, night: { on: '00', off: '2e' } }
const LINTEL_OPACITY = { day: { on: '4d', off: '72' }, night: { on: '47', off: '69' } }

/** A hole on the outside, barely tinted. Below ground, a smoked mirror takes its place. */
export function glass({ pixels, isBasement, isEmpty, isNight }: Scene, x: number, y: number, width: number, height: number): void {
  if (isBasement) {
    const [base, top, low] = isEmpty ? ['#2c261f', '#221d18', '#342d25'] : ['#5a4838', '#463729', '#6b5642']
    pixels.as(Surface.Glass, () => {
      pixels.rect(x, y, width, height, base).rect(x, y, width, 2, top).rect(x, y + Math.round(height * 0.55), width, Math.ceil(height * 0.45), low)
    })
    return
  }
  const time = isNight ? 'night' : 'day'
  const state = isEmpty ? 'off' : 'on'
  pixels.hole(x, y, width, height)
  pixels.rect(x, y, width, 2, GLASS_SHADE + LINTEL_OPACITY[time][state])
  pixels.rect(x, y + 2, width, height - 2, GLASS_SHADE + GLASS_OPACITY[time][state])
}

/** A slanting line of light on the pane. */
export function reflection({ pixels, isNight }: Scene, x: number, y: number, width: number, height: number): void {
  pixels.as(Surface.Glass, () => {
    for (let j = 0; j < height; j++) {
      const left = x + Math.round(width * 0.8) - Math.floor(j / 2.4)
      if (left > x && left + 2 < x + width) pixels.rect(left, y + j, 2, 1, isNight ? '#ffe9c012' : '#ffffff3c')
    }
  })
}

const DAYLIGHT = { color: [1, 0.98, 0.93], strength: 0.2 } as const

/** Daylight around a window, and the noon sun through its panes. */
export function letDaylightIn(s: Scene, x: number, y: number, width: number, height: number, columns: number, rows = 1, share = 1): void {
  if (s.isBasement) return
  s.sunWindows.push({ x, y, width, height, columns, rows })
  if (s.isNight) return
  s.lamps.push({ kind: 'window', x, y, width, height, radiusX: 80, radiusY: 44, color: DAYLIGHT.color, strength: DAYLIGHT.strength * share })
}

const CURTAIN_FOLDS = ['light', 'base', 'dark', 'base', 'base', 'dark'] as const satisfies (keyof Tones)[]

export function curtain({ pixels }: Scene, x: number, y: number, width: number, height: number, color: Color): void {
  const tone = tones(color)
  for (let i = 0; i < width; i++) pixels.rect(x + i, y, 1, height - (i % 3 === 1 ? 1 : 0), tone[CURTAIN_FOLDS[i % 6]])
}

export type CurtainState = 'open' | 'half' | 'sheer' | 'shut'
/** An empty hotel room keeps its curtains as the last guest left them. */
const EMPTY_CURTAINS: readonly CurtainState[] = ['open', 'shut', 'sheer', 'half', 'open', 'shut', 'sheer']
const SHEER_OPACITY = { day: ['b8', 'd4', 'a4', '94'], night: ['66', '7a', '58', '4c'] }

/** Hotel: glazed doors with a railing, sheers and heavy curtains. */
export function frenchWindow(s: Scene, x: number, width: number): void {
  const { pixels, isNight, isEmpty, hotel } = s
  const y = 7
  const height = 40
  const panes = width > 40 ? 4 : 2
  const paneWidth = width / panes
  const state = isEmpty ? EMPTY_CURTAINS[s.seed % EMPTY_CURTAINS.length] : 'open'
  const side = isEmpty ? 9 : 6
  pixels.rect(x - 2, y - 2, width + 4, height + 3, hotel.wood.dark).rect(x - 2, y - 2, width + 4, 1, hotel.wood.light)
  glass(s, x, y, width, height)
  pixels.as(Surface.Glass, () => {
    pixels.rect(x, 31, width, 1, '#1b1714').rect(x, 33, width, 1, '#1b1714')
    for (let i = 1; i < width; i += 3) pixels.rect(x + i, 33, 1, 14, '#1b1714')
  })
  for (let i = 0; i < panes; i++) reflection(s, x + i * paneWidth, y, paneWidth, height)
  for (let i = 1; i < panes; i++) {
    const post = x + Math.round(i * paneWidth) - 1
    pixels.rect(post, y, 2, height, hotel.wood.base).rect(post, y, 1, height, hotel.wood.light)
  }
  pixels.rect(x, y + 9, width, 1, hotel.wood.base)
  if (panes === 2) pixels.rect(x + (width >> 1) + 1, 28, 1, 3, BRASS.rim)
  for (const left of [x, x + width - 7]) for (let i = 0; i < 7; i++) pixels.rect(left + i, y, 1, height, i % 2 ? '#fff3da66' : '#f3e4c43c')
  if (state === 'sheer') {
    const opacities = SHEER_OPACITY[isNight ? 'night' : 'day']
    for (let i = 0; i < width; i++) pixels.rect(x + i, y, 1, height, (isNight ? '#948a70' : '#fff8e6') + opacities[i % 4])
  }
  pixels.rect(x - side, y - 4, width + side * 2, 1, BRASS.light)
  pixels.rect(x - side - 1, y - 5, 2, 3, BRASS.rim).rect(x + width + side - 1, y - 5, 2, 3, BRASS.rim)
  curtain(s, x - side + 1, y - 3, side + 1, height + 3, hotel.curtain)
  curtain(s, x + width - 2, y - 3, side + 1, height + 3, hotel.curtain)

  const drawn = state === 'shut' ? (width >> 1) - 1 : state === 'half' ? Math.round(width * 0.42) : 0
  const sunlitFabric = isNight ? hotel.curtain : mix(hotel.curtain, '#ffd9a0', 0.34)
  if (drawn > 0) curtain(s, x, y - 3, drawn, height + 3, sunlitFabric)
  if (state === 'shut') curtain(s, x + width - drawn, y - 3, drawn, height + 3, sunlitFabric)
  if (!isEmpty) pixels.rect(x - side + 1, 31, side + 1, 1, BRASS.light).rect(x + width - 2, 31, side + 1, 1, BRASS.light)
  if (state === 'shut') letDaylightIn(s, x + drawn, y, width - 2 * drawn, height, 1, 1, 0.3)
  else letDaylightIn(s, x + drawn, y, width - drawn, height, state === 'half' ? 1 : panes, 2, state === 'sheer' ? 0.8 : 1)
}

/** Offices: glass from wall to wall, pale posts, a few lowered blinds (one length per bay). */
export function curtainWall(s: Scene, x: number, width: number, { bays = Math.round(width / 18), blinds = [0, 6, 0, 0, 9, 0] } = {}): void {
  const { pixels } = s
  const y = 5
  const height = 41
  const bayWidth = width / bays
  pixels.rect(x - 2, y - 1, width + 4, height + 2, '#8c897f')
  glass(s, x, y, width, height)
  for (let i = 0; i < bays; i++) {
    reflection(s, x + i * bayWidth, y, bayWidth, height)
    const blind = blinds[i % blinds.length]
    if (blind === 0) continue
    const left = x + Math.round(i * bayWidth)
    pixels.rect(left, y, bayWidth, blind, '#cfd4bd')
    for (let j = 1; j < blind; j += 2) pixels.rect(left, y + j, bayWidth, 1, '#b4bb9f')
  }
  for (let i = 0; i <= bays; i++) {
    const post = x + Math.round(i * bayWidth)
    pixels.rect(post - 1, y, 2, height, '#b9b6aa').rect(post, y, 1, height, '#7d7a70')
  }
  pixels.rect(x, 37, width, 1, '#a9a69a').rect(x, 38, width, 8, '#8fa67f').rect(x, 38, width, 1, '#aec09d').rect(x, 45, width, 1, '#5f7354')
  letDaylightIn(s, x, y, width, 33, bays)
}

const SHORT_CURTAINS = ['#f0e4c6', '#a63d33', '#5d7f4f', '#efe2c4', '#e8d9b4']

/** Homes: small panes, flower pots on the sill, short curtains. */
export function casementWindow(s: Scene, x: number, width: number): void {
  const { pixels, random } = s
  const y = 8
  const height = 27
  const frame = tones('#f3e8cf')
  const color = SHORT_CURTAINS[s.seed % SHORT_CURTAINS.length]
  const columns = Math.max(2, Math.round(width / 10))
  const middle = x + (width >> 1)
  pixels.rect(x - 3, y - 3, width + 6, height + 6, frame.base).rect(x - 3, y - 3, width + 6, 1, frame.rim)
  pixels.rect(x + width + 2, y - 2, 1, height + 4, frame.dark).rect(x - 1, y - 1, width + 2, height + 2, frame.dark)
  glass(s, x, y, width, height)
  reflection(s, x, y, width / 2, height)
  reflection(s, x + width / 2, y, width / 2, height)
  for (let i = 1; i < columns; i++) pixels.rect(x + (i * width) / columns, y, 1, height, frame.base)
  for (let j = 9; j < height - 3; j += 9) pixels.rect(x, y + j, width, 1, frame.base)
  pixels.rect(middle - 1, y, 3, height, frame.base).rect(middle + 1, y, 1, height, frame.dark)
  pixels.rect(x - 5, y + height + 2, width + 10, 2, frame.light).rect(x - 5, y + height + 4, width + 10, 1, frame.deep)
  pixels.rect(x - 7, y - 5, width + 14, 1, WALNUT.base)
  curtain(s, x - 6, y - 4, 7, height + 8, color)
  curtain(s, x + width - 1, y - 4, 7, height + 8, color)
  for (let i = 6; i < width - 5; i += 11) {
    const pot = random() < 0.5 ? TERRACOTTA : PETROL
    pixels.rect(x + i, y + height - 3, 5, 5, pot.base).rect(x + i, y + height - 3, 1, 5, pot.rim)
    foliage(s, x + i + 2, y + height - 6, 4, 3)
  }
  letDaylightIn(s, x, y, width, height, 2, 3)
}

/** Homes: three panes in a bay, with a cushioned seat below. */
export function bayWindow(s: Scene, x: number, width: number, seat: Tones = GREEN): void {
  const { pixels } = s
  const frame = tones('#f3e8cf')
  const y = 6
  const height = 30
  const cheek = 10
  pixels.rect(x - 3, 3, width + 6, height + 6, frame.base).rect(x - 3, 3, width + 6, 1, frame.rim)
  glass(s, x, y, width, height)
  pixels.as(Surface.Glass, () => pixels.rect(x, y, cheek, height, '#10202830').rect(x + width - cheek, y, cheek, height, '#10202830'))
  reflection(s, x + cheek, y, width - 2 * cheek, height)
  for (const i of [cheek, width - cheek]) pixels.rect(x + i - 1, y - 2, 3, height + 3, frame.base).rect(x + i + 1, y - 2, 1, height + 3, frame.dark)
  pixels.rect(x + (width >> 1), y, 1, height, frame.base)
  for (let j = 8; j < height; j += 8) {
    pixels.rect(x + cheek, y + j, width - 2 * cheek, 1, frame.base)
    for (let i = 0; i < cheek; i++) {
      const slant = y + j + Math.round((i - cheek) * 0.25)
      pixels.dot(x + i, slant, frame.dark).dot(x + width - 1 - i, slant, frame.dark)
    }
  }
  pixels.as(Surface.Furniture, () => {
    pixels.rect(x - 3, 40, width + 6, 13, frame.base).rect(x - 3, 40, width + 6, 1, frame.rim).rect(x - 3, 52, width + 6, 1, frame.deep)
    for (let i = 8; i < width; i += 14) pixels.rect(x + i, 44, 1, 7, frame.dark)
    pixels.rect(x - 2, 37, width + 4, 4, seat.base).rect(x - 2, 37, width + 4, 1, seat.rim).rect(x - 2, 40, width + 4, 1, seat.dark)
  })
  letDaylightIn(s, x + cheek, y, width - 2 * cheek, height, 2, 3)
}

/** Duplex: narrow panes over two floors, with a crossbar where the upper floor is. */
export function highWindow(s: Scene, x: number, width: number, { y, height, crossbar }: { y: number; height: number; crossbar: number }): void {
  const { pixels } = s
  const frame = tones('#f3e8cf')
  const columns = Math.round(width / 10)
  pixels.rect(x - 3, y - 3, width + 6, height + 6, frame.base).rect(x - 3, y - 3, width + 6, 1, frame.rim)
  pixels.rect(x + width + 2, y - 2, 1, height + 4, frame.dark).rect(x - 1, y - 1, width + 2, height + 2, frame.dark)
  glass(s, x, y, width, height)
  reflection(s, x, y, width, crossbar - y)
  reflection(s, x, crossbar, width, y + height - crossbar)
  for (let i = 1; i < columns; i++) pixels.rect(x + (i * width) / columns, y, 1, height, frame.base)
  for (let bar = crossbar - 16; bar > y + 4; bar -= 16) pixels.rect(x, bar, width, 1, frame.base)
  for (let bar = crossbar + 18; bar < y + height - 4; bar += 16) pixels.rect(x, bar, width, 1, frame.base)
  pixels.rect(x, crossbar, width, 3, frame.base).rect(x, crossbar, width, 1, frame.rim).rect(x, crossbar + 2, width, 1, frame.dark)
  pixels.rect(x - 5, y + height + 2, width + 10, 2, frame.light).rect(x - 5, y + height + 4, width + 10, 1, frame.deep)
  letDaylightIn(s, x, y, width, height, columns, Math.round(height / 16))
}

/** Studios: a wall of small panes in black steel. */
export function studioWindow(s: Scene, x: number, width: number): void {
  const { pixels, isNight } = s
  const y = 4
  const height = 36
  const steel = '#2a2724'
  pixels.rect(x - 2, y - 2, width + 4, height + 4, steel)
  glass(s, x, y, width, height)
  for (let i = 0; i < width; i += 27) reflection(s, x + i, y, Math.min(27, width - i), height)
  pixels.as(Surface.Glass, () => pixels.rect(x, y, width, 8, isNight ? '#1a222433' : '#ffffff22'))
  for (let i = 0; i <= width; i += 9) pixels.rect(x + i, y, 1, height, steel)
  for (const j of [8, 18, 28]) pixels.rect(x, y + j, width, 1, steel)
  pixels.rect(x, y + 8, width, 2, '#3d3833').rect(x - 2, y + height + 1, width + 4, 2, '#c9c0ae').rect(x - 2, y + height + 3, width + 4, 1, '#6d6558')
  pixels.rect(x + 18, y + 18, 9, 1, '#5a534a').rect(x + 18, y + 27, 9, 1, '#5a534a')
  letDaylightIn(s, x, y, width, height, Math.round(width / 9), 4)
}

const HALF_CURTAIN_FOLDS = ['light', 'base', 'dark', 'base'] as const

/** Shops and cafés: red frame unless told otherwise, and a half curtain on a brass rod when `halfCurtain` is not 0. */
export function shopWindow(s: Scene, x: number, width: number, { bottom = 41, halfCurtain = 9, color = '#a63128' } = {}): void {
  const { pixels } = s
  const y = 5
  const height = bottom - y
  const frame = tones(color)
  const linen = tones('#8c7a58')
  const middle = x + (width >> 1) - 1
  pixels.rect(x - 3, y - 3, width + 6, height + 6, frame.base).rect(x - 3, y - 3, width + 6, 1, frame.rim)
  pixels.rect(x + width + 2, y - 2, 1, height + 4, frame.dark).rect(x - 1, y - 1, width + 2, height + 2, frame.deep)
  glass(s, x, y, width, height)
  reflection(s, x, y, width / 2, height)
  reflection(s, x + width / 2, y, width / 2, height)
  pixels.rect(middle, y, 2, height, frame.base)
  if (halfCurtain > 0) {
    pixels.rect(x, bottom - halfCurtain - 1, width, 1, BRASS.rim)
    for (let i = 0; i < width; i++) pixels.rect(x + i, bottom - halfCurtain, 1, halfCurtain, linen[HALF_CURTAIN_FOLDS[i % 4]])
    pixels.rect(middle, bottom - halfCurtain - 1, 2, halfCurtain + 1, frame.base)
  }
  pixels.rect(x - 4, bottom + 2, width + 8, 1, frame.rim)
  letDaylightIn(s, x, y, width, height, 2)
}

/** Spa: a low window veiled with wooden slats; below ground, a wall of backlit onyx. */
export function spaWindow(s: Scene, x: number, width: number): void {
  const { pixels, isEmpty } = s
  const y = 10
  const height = 23
  pixels.rect(x - 2, 8, width + 4, 27, OAK.dark).rect(x - 2, 8, width + 4, 1, OAK.light)
  if (s.isBasement) {
    shine(s, () => {
      pixels.rect(x, y, width, height, isEmpty ? '#8f8468' : '#f0d59a')
      for (let i = 0; i < width; i += 13) {
        pixels.line(x + i, 32, x + Math.min(width - 1, i + 9), 11, isEmpty ? '#7f755b' : '#dcae68', 2)
        pixels.rect(x + i, y, 1, height, isEmpty ? '#776d55' : '#c99a58')
      }
    })
    glow(s, x + width / 2, 24, width * 0.75, 44, { strength: 0.8 })
    return
  }
  glass(s, x, y, width, height)
  reflection(s, x, y, width / 2, height)
  reflection(s, x + width / 2, y, width / 2, height)
  for (let i = 4; i < width; i += 6) {
    if (i < width * 0.28 || i > width * 0.72) pixels.rect(x + i, y, 2, height, OAK.base).rect(x + i, y, 1, height, OAK.rim)
  }
  letDaylightIn(s, x, y, width, height, 3)
}

/** Sky bar: glass from floor to ceiling between thin brass posts. */
export function panorama(s: Scene, x: number, width: number): void {
  const { pixels } = s
  const y = 5
  const height = 41
  const bays = Math.round(width / 44)
  glass(s, x, y, width, height)
  for (let i = 0; i < bays; i++) reflection(s, x + Math.round((i * width) / bays), y, Math.round(width / bays), height)
  for (let i = 0; i <= bays; i++) {
    const post = x + Math.round((i * width) / bays) - 1
    pixels.rect(post, y, 2, height, BRASS.dark).rect(post, y, 1, height, BRASS.light)
  }
  letDaylightIn(s, x, y, width, height, bays)
}

/** Garden: white iron, with an arch in the head of each bay. */
export function greenhouse(s: Scene, x: number, width: number): void {
  const { pixels } = s
  const iron = tones('#ece8d8')
  const y = 5
  const height = 34
  const bays = Math.round(width / 30)
  const bayWidth = width / bays
  pixels.rect(x - 2, y - 2, width + 4, height + 4, iron.base).rect(x - 2, y - 2, width + 4, 1, iron.rim)
  glass(s, x, y, width, height)
  for (let i = 0; i < bays; i++) {
    const left = x + Math.round(i * bayWidth)
    reflection(s, left, y, Math.round(bayWidth), height)
    for (let k = 0; k <= bayWidth; k++) pixels.rect(left + k, y, 1, ((k / bayWidth - 0.5) * 2) ** 2 * 8, iron.base)
    pixels.rect(left, y, 2, height, iron.base).rect(left, y, 1, height, iron.rim).rect(left + bayWidth / 2, y, 1, height, iron.base)
  }
  pixels.rect(x, 16, width, 1, iron.base).rect(x, 28, width, 1, iron.base)
  letDaylightIn(s, x, y, width, height, bays * 2, 3)
}

interface TallWindow {
  y: number
  height: number
  columns?: number
  /** Heights of the crossbars, from the top. */
  bars?: readonly number[]
  frame?: Tones
}

/** A plain window of any size, for the great rooms. */
export function tallWindow(s: Scene, x: number, width: number, { y, height, columns = 4, bars = [], frame = WALNUT }: TallWindow): void {
  const { pixels } = s
  pixels.rect(x - 3, y - 3, width + 6, height + 6, BRASS.dark).rect(x - 3, y - 3, width + 6, 1, BRASS.rim).rect(x - 2, y - 2, width + 4, height + 4, frame.dark)
  glass(s, x, y, width, height)
  for (let i = 0; i < columns; i++) {
    const left = x + Math.round((i * width) / columns)
    reflection(s, left, y, Math.round(width / columns), height)
    if (i > 0) pixels.rect(left - 1, y, 2, height, frame.base).rect(left - 1, y, 1, height, BRASS.base)
  }
  for (const bar of bars) pixels.rect(x, y + bar, width, 2, frame.base).rect(x, y + bar, width, 1, BRASS.base)
  letDaylightIn(s, x, y, width, height, columns, bars.length + 1)
}
