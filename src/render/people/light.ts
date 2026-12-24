import { CELL_PX } from '../atlas/types.ts'
import { WHITE, colorOf } from '../layer.ts'
import type { PlacedRoom } from '../placedRooms.ts'

type Color = readonly [number, number, number]

/** What the light leaves of the painted colors. Never under three quarters. */
const LAMP_AT_NIGHT: Color = [1, 0.95, 0.86]
const DARK_AT_NIGHT: Color = [0.75, 0.79, 0.85]
const EMPTY_BY_DAY: Color = [0.93, 0.94, 0.96]
const CAR_AT_NIGHT: Color = [1, 0.93, 0.82]

/** Tints people with the light of the place where they are. */
export class PersonLight {
  /** Corridors, stairs and queues. */
  outside = WHITE
  inCar = WHITE
  private night = 0
  private readonly rooms = new Map<number, { key: number; colors: number[] }>()

  setNight(night: number): void {
    if (night === this.night) return
    this.night = night
    this.outside = mixed(1, night, 0.35)
    this.inCar = colorOf(...toward([1, 1, 1], CAR_AT_NIGHT, night))
  }

  /** Once per frame for each visible room; only a lamp or an hour that changes costs something. */
  setRoom({ id, cells, lamp, pictures }: PlacedRoom): void {
    const key = lamp * 1000 + this.night
    const known = this.rooms.get(id)
    if (known?.key === key) return
    const light = pictures?.art.light ?? []
    this.rooms.set(id, { key, colors: Array.from({ length: cells }, (_, cell) => mixed(lamp, this.night, light[cell] ?? 1)) })
  }

  /** `x` counts from the left side of the room. */
  inRoom({ id, cells }: PlacedRoom, x: number): number {
    return this.rooms.get(id)?.colors[Math.max(0, Math.min(cells - 1, Math.floor(x / CELL_PX)))] ?? WHITE
  }
}

/** The same color, less opaque. `share` is limited to 0 and 1. */
export const faded = (color: number, share: number): number => ((color & 0xffffff) | (Math.round(Math.max(0, Math.min(1, share)) * 255) << 24)) >>> 0

function mixed(lamp: number, night: number, light: number): number {
  const byDay = toward(EMPTY_BY_DAY, [1, 1, 1], lamp)
  const byNight = toward(DARK_AT_NIGHT, LAMP_AT_NIGHT, lamp * light)
  return colorOf(...toward(byDay, byNight, night))
}

const toward = (from: Color, to: Color, share: number): [number, number, number] => [
  from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share,
]
