import type { PlaceId } from '../../data/places.ts'
import type { Season } from '../../sim/weather.ts'
import { TICKS_PER_DAY, at, dayOf, timeOfDay } from '../../sim/time.ts'
import { INKS, MAX_INKS, channelsOf, type Hours, type Ink } from './inks.ts'

/** One day in so many, between two times of the day. */
const RAINS: Partial<Record<PlaceId, { everyDays: number; day: number; from: number; to: number }>> = {
  city: { everyDays: 4, day: 1, from: at(9), to: TICKS_PER_DAY },
  oldTown: { everyDays: 5, day: 3, from: at(14, 20), to: at(17, 40) },
}
const SNOW_CYCLE_DAYS = 3

/** 0 in full day, 1 in full night. */
export function darkness(tick: number): number {
  const time = timeOfDay(tick)
  if (time < at(5) || time >= at(21, 30)) return 1
  if (time < at(7, 30)) return 1 - (time - at(5)) / at(2, 30)
  if (time < at(18, 30)) return 0
  return (time - at(18, 30)) / at(3)
}

export type Weather = 'rain' | 'snow' | 'storm' | undefined

export function weatherOf(place: PlaceId, tick: number, isStormy: boolean): Weather {
  if (isStormy) return 'storm'
  const rain = RAINS[place]
  if (rain && dayOf(tick) % rain.everyDays === rain.day && timeOfDay(tick) > rain.from && timeOfDay(tick) < rain.to) return 'rain'
  if (place === 'mountain' && dayOf(tick) % SNOW_CYCLE_DAYS === 1) return 'snow'
  return undefined
}

/** Moments when the light is exactly the one of a column of the inks: night, dawn, day, dusk. */
const LIGHT_STEPS: readonly [time: number, hour: number][] = [
  [at(4, 30), 0], [at(6, 30), 1], [at(8, 45), 2], [at(17), 2], [at(19, 45), 3], [at(21, 45), 0],
]

/** Share of the night, the dawn, the day and the dusk at this time. */
export function hourShares(tick: number): [number, number, number, number] {
  const time = timeOfDay(tick)
  const shares: [number, number, number, number] = [0, 0, 0, 0]
  const next = LIGHT_STEPS.findIndex(([step]) => time < step)
  if (next <= 0) {
    shares[0] = 1
    return shares
  }
  const [start, from] = LIGHT_STEPS[next - 1]
  const [end, to] = LIGHT_STEPS[next]
  const progress = smooth((time - start) / (end - start))
  shares[from] += 1 - progress
  shares[to] += progress
  return shares
}

const smooth = (value: number) => value * value * (3 - 2 * value)

/** When the lamps of the outside are on: a time after midnight belongs to the evening before. */
const LAMP_HOURS = {
  early: [[at(17, 20), at(22, 40)], [at(5, 40), at(7, 50)]],
  middle: [[at(18, 20), at(24, 20)], [at(6, 20), at(8)]],
  late: [[at(19, 30), at(25, 45)]],
  owl: [[at(20, 40), at(29, 50)]],
  office: [[at(16, 45), at(21, 50)], [at(6, 50), at(8, 40)]],
  shops: [[at(17), at(26, 30)]],
  neon: [[at(18), at(27)]],
  lamps: [[at(18, 30), at(30, 50)]],
  beacon: [[at(18), at(31)]],
} as const
export type LampGroup = keyof typeof LAMP_HOURS
const LAMP_GROUPS = Object.keys(LAMP_HOURS) as LampGroup[]
const LAMP_FADE_TICKS = 25

/** From 0 (off) to 1 (on). */
export function lampLevel(group: LampGroup, tick: number): number {
  const time = timeOfDay(tick)
  let level = 0
  for (const [start, end] of LAMP_HOURS[group]) {
    for (const now of [time, time + TICKS_PER_DAY]) {
      level = Math.max(level, Math.min((now - start) / LAMP_FADE_TICKS, (end - now) / LAMP_FADE_TICKS))
    }
  }
  return Math.min(1, level)
}

/** Colour of the open air on things without paint of their own, such as roofs and outer walls. */
const OUTSIDE: Record<PlaceId, Hours> = {
  city: ['#3c5a66', '#e6c4ac', '#ffffff', '#cf9068'],
  sea: ['#405468', '#f2ccb8', '#ffffff', '#eea472'],
  mountain: ['#485a7c', '#f4d0c8', '#ffffff', '#eca890'],
  desert: ['#465478', '#f8ceb0', '#fffaee', '#f49a68'],
  oldTown: ['#4a5a7c', '#f6d6c4', '#fffaf0', '#f0b090'],
}

export function outsideLight(place: PlaceId, tick: number): number {
  const shares = hourShares(tick)
  const colors = OUTSIDE[place].map(channelsOf)
  const channel = (index: number) => Math.round(shares.reduce((sum, share, hour) => sum + share * colors[hour][index], 0))
  return (channel(0) << 16) | (channel(1) << 8) | channel(2)
}

/** What bad weather puts between us and the landscape. */
const VEILS: Record<Exclude<Weather, undefined>, { colors: Hours; strength: number }> = {
  rain: { colors: ['#16282e', '#8f9698', '#9fb0b6', '#5c5a60'], strength: 0.8 },
  snow: { colors: ['#33445e', '#c8c0cc', '#d4dee6', '#8e8496'], strength: 0.7 },
  storm: { colors: ['#3a4a60', '#b4b4c0', '#c2ced8', '#7e7c8c'], strength: 1 },
}
const LOW_SEASON_VEIL: Hours = ['#1c2a34', '#a09ca6', '#b0bcc0', '#7c6e74']
const LOW_SEASON_STRENGTH = 0.42

interface ReadyInk {
  colors: number[][]
  lamp?: { group: LampGroup; color: number[] }
  glint?: { phase: number; colors: number[][] }
  veil: number
}

const ready = ({ colors, lamp, glint, veil }: Ink): ReadyInk => ({
  colors: colors.map(channelsOf),
  lamp: lamp && { group: lamp.group, color: channelsOf(lamp.color) },
  glint: glint && { phase: glint.phase, colors: glint.colors.map(channelsOf) },
  veil,
})

export interface Air {
  tick: number
  /** Turns of the sparkle of water and stars. Keep it still for reduced motion. */
  glintTurns: number
  season: Season | undefined
  /** How present each weather is, from 0 to 1. */
  weather: { kind: Exclude<Weather, undefined>; amount: number } | undefined
}

const blend = (shares: readonly number[], hours: number[][], channel: number) =>
  shares[0] * hours[0][channel] + shares[1] * hours[1][channel] + shares[2] * hours[2][channel] + shares[3] * hours[3][channel]

/** The colour of every ink of a place at one moment: 4 bytes per ink number, the first one being empty. */
export class InkColors {
  readonly bytes = new Uint8Array((MAX_INKS + 1) * 4)
  private inks: ReadyInk[]

  constructor(place: PlaceId) {
    this.inks = Object.values(INKS[place]).map(ready)
  }

  usePlace(place: PlaceId): void {
    this.inks = Object.values(INKS[place]).map(ready)
  }

  update({ tick, glintTurns, season, weather }: Air): void {
    const shares = hourShares(tick)
    const lamps = Object.fromEntries(LAMP_GROUPS.map((group) => [group, lampLevel(group, tick)])) as Record<LampGroup, number>
    const veilHours = (hours: Hours) => [0, 1, 2].map((channel) => blend(shares, hours.map(channelsOf), channel))
    const weatherVeil = weather && { color: veilHours(VEILS[weather.kind].colors), strength: VEILS[weather.kind].strength * weather.amount }
    const seasonVeil = season === 'low' ? { color: veilHours(LOW_SEASON_VEIL), strength: LOW_SEASON_STRENGTH } : undefined
    this.inks.forEach(({ colors, lamp, glint, veil }, index) => {
      const level = lamp ? lamps[lamp.group] : 0
      const wave = glint ? (0.5 + 0.5 * Math.cos((glintTurns - glint.phase) * 2 * Math.PI)) ** 3 : 0
      const at = (index + 1) * 4
      for (let channel = 0; channel < 4; channel++) {
        let value = blend(shares, colors, channel)
        if (glint) value += (blend(shares, glint.colors, channel) - value) * wave
        const isOpacity = channel === 3
        if (isOpacity && veil === 1 && weatherVeil) value *= 1 - weatherVeil.strength
        const lampShare = level * (weatherVeil ? 1 - weatherVeil.strength * veil * 0.5 : 1)
        for (const layer of [seasonVeil, weatherVeil]) {
          if (layer && !isOpacity) value += (layer.color[channel] - value) * layer.strength * veil
        }
        if (lamp) value += (lamp.color[channel] - value) * lampShare
        this.bytes[at + channel] = value
      }
    })
  }
}
