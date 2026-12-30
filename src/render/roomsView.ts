import { PROJECT_DAYS } from '../data/policies.ts'
import { HOMES, roomSpec, type RoomType } from '../data/catalog.ts'
import type { PlaceId } from '../data/places.ts'
import { showEnd } from '../sim/shifts.ts'
import { at, timeOfDay } from '../sim/time.ts'
import { RoomFlag, type GameStatus } from '../worker/protocol.ts'
import type { Picture, TowerAtlas } from './atlas/loadAtlas.ts'
import { COOLING_FANS, COOLING_FAN_TURNS, partName } from './atlas/parts.ts'
import { CELL_PX, LEVEL_PX, LIGHT_STATES, type LightState } from './atlas/types.ts'
import { hash } from './hash.ts'
import { Layer, WHITE, colorFrom, colorOf } from './layer.ts'
import type { PlacedRoom } from './placedRooms.ts'

/** Time a lamp takes to light up, and time a room stays lit after the last person left. */
const LAMP_FADE_MS = 450
const LAMP_HOLD_MS = 1500
/** In a cinema the lamps go down slowly. */
const SHOW_FADE_MS = 1200
const DIRT_PICTURES = 3
const SITE_PICTURES = 3
const SIGN_TOP_PX = 8
const PARTITION_PX = 6
const SLEEP = { from: at(22, 30), to: at(6) }
/** Not everybody goes to bed and gets up at the same time. */
const SLEEP_SPREAD_TICKS = 90
const PLAIN_ROOM = 0x6d6a58
/** Time for a fan to show its next picture, and for the cold mist to drift there and back. */
const FAN_PICTURE_MS = 70
const MIST_MS = 9000
const MIST = { drift: 14, bottom: 12, xs: [6, 112] }
/** Beams of the midday sun cross the halls by day: they are gone when a sixth of the night is there, about 19:00. */
const HALL_NIGHT_SPEED = 6

/** The part of the world on screen, in art pixels. */
export interface VisibleArea {
  left: number
  right: number
  top: number
  bottom: number
}

export const isVisible = ({ x, y, width, height }: PlacedRoom, area: VisibleArea) =>
  x < area.right && x + width > area.left && y < area.bottom && y + height > area.top

/** Residents and guests are in bed: their lamps are off and they lie down. */
export function isAsleep({ id, type }: PlacedRoom, tick: number): boolean {
  if (!HOMES.includes(type) && roomSpec(type).use !== 'hotel') return false
  const time = timeOfDay(tick)
  const shift = hash(id, 1) % SLEEP_SPREAD_TICKS
  return time >= SLEEP.from + shift || time < SLEEP.to + shift / 2
}

/** From the time when the doors close to the end of the film. */
export function isShowOn({ type }: Pick<PlacedRoom, 'type'>, tick: number): boolean {
  const end = showEnd(type, tick)
  return end !== undefined && tick >= end - roomSpec(type).showMinutes!
}

/** The rooms and their furniture, each fading between its four painted states. */
export class RoomsView {
  /** One layer per light state, then one for the shows: the later ones are painted over the earlier ones. */
  readonly back = [...LIGHT_STATES, 'show'].map(() => new Layer())
  readonly front = [...LIGHT_STATES, 'show'].map(() => new Layer())
  /** Walls between two rooms, behind the people. */
  readonly partitions = new Layer()
  /** Dirt, shutters: laid over the furniture. */
  readonly cover = new Layer()
  /** Over the flights, which would cut the word. */
  readonly closedSigns = new Layer()
  visible: PlacedRoom[] = []
  /** Without it, the fans stand still. */
  hasMotion = true
  private readonly atlas: TowerAtlas
  private rooms: readonly PlacedRoom[] = []
  private flags: Uint16Array = new Uint16Array(0)
  private readonly litUntil = new Map<number, number>()
  private partition: (Picture | undefined)[] = []
  /** Of the fans, in milliseconds: they stop with the game. */
  private motion = 0
  private site: { type: RoomType; stage: number } | undefined

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
  }

  reset(): void {
    this.litUntil.clear()
    this.flags = new Uint16Array(0)
  }

  show(rooms: readonly PlacedRoom[], place: PlaceId): void {
    this.rooms = rooms
    this.partition = (['day', 'night'] as const).map((moment) => this.atlas.part(partName(this.atlas, place, 'partition', moment)))
  }

  showStatus({ roomLooks, project, isFinished }: GameStatus): void {
    this.flags = roomLooks
    this.site = project && !isFinished
      ? { type: project.room, stage: Math.min(SITE_PICTURES - 1, Math.floor((project.days / PROJECT_DAYS) * SITE_PICTURES)) }
      : undefined
  }

  hasFlag(id: number, flag: number): boolean {
    return (this.flags[id] & flag) !== 0
  }

  isSite(room: PlacedRoom): boolean {
    return room.type === this.site?.type
  }

  /** Lamps follow the people of the room, in real time: a room emptied for a moment stays lit. */
  updateLamps(tick: number, now: number, elapsed: number): void {
    for (const room of this.rooms) {
      if (this.isLit(room, tick)) this.litUntil.set(room.id, now + LAMP_HOLD_MS)
      const isOn = (this.litUntil.get(room.id) ?? 0) > now
      room.lamp = Math.max(0, Math.min(1, room.lamp + (isOn ? elapsed : -elapsed) / LAMP_FADE_MS))
      if (!room.pictures?.show) continue
      const isDark = isOn && isShowOn(room, tick) && this.hasFlag(room.id, RoomFlag.Present)
      room.show = Math.max(0, Math.min(1, room.show + (isDark ? elapsed : -elapsed) / SHOW_FADE_MS))
    }
  }

  private isLit(room: PlacedRoom, tick: number): boolean {
    // Nothing is known yet: a stopped room must not light up first.
    if (this.flags.length === 0) return false
    // A cooling that gives no cold is dark, even while somebody repairs it: its picture without lamps is the one of a breakdown.
    if (this.hasFlag(room.id, RoomFlag.Closed | RoomFlag.Unreachable | RoomFlag.Stopped) || this.isSite(room)) return false
    const { use } = roomSpec(room.type)
    if (use === 'hall' || use === 'service' || use === 'project') return true
    if (this.hasFlag(room.id, RoomFlag.Cleaning | RoomFlag.Repairing)) return true
    return this.hasFlag(room.id, RoomFlag.Present) && !isAsleep(room, tick)
  }

  /** `elapsed`: nothing while the game is paused. */
  draw(area: VisibleArea, night: number, elapsed = 0): void {
    if (this.hasMotion) this.motion += elapsed
    const layers = [...this.back, this.partitions, ...this.front, this.cover, this.closedSigns]
    for (const layer of layers) layer.clear()
    this.visible.length = 0
    for (const room of this.rooms) {
      if (!isVisible(room, area)) continue
      this.visible.push(room)
      this.drawRoom(room, night)
    }
    for (const layer of layers) layer.flush()
  }

  private drawRoom(room: PlacedRoom, night: number): void {
    const { pictures, x, y, lamp } = room
    if (this.isSite(room) && this.drawSite(room, night)) return
    if (pictures) {
      const weights = paintWeights(room.type === 'hall' ? Math.min(1, night * HALL_NIGHT_SPEED) : night, lamp)
      const show = pictures.show ? room.show * lamp : 0
      if (show < 1) LIGHT_STATES.forEach((state, index) => {
        const weight = weights[index]
        if (weight <= 0) return
        const color = weight >= 1 ? WHITE : colorOf(1, 1, 1, weight)
        this.back[index].addPicture(pictures.back[state], x, y, color)
        if (pictures.front) this.front[index].addPicture(pictures.front[state], x, y, color)
      })
      if (pictures.show && show > 0) {
        this.back[LIGHT_STATES.length].addPicture(pictures.show.back, x, y, colorOf(1, 1, 1, show))
        if (pictures.show.front) this.front[LIGHT_STATES.length].addPicture(pictures.show.front, x, y, colorOf(1, 1, 1, show))
      }
      if (room.type === 'cooling' && lamp > 0) this.drawCold(room, lamp)
    } else {
      const shade = 1 - 0.75 * night * (1 - lamp) - 0.15 * (1 - night) * (1 - lamp)
      const channel = (shift: number) => (((PLAIN_ROOM >> shift) & 255) / 255) * shade
      this.back[0].addRectangle(x + 1, y, room.width - 2, room.height - 6, colorOf(channel(16), channel(8), channel(0)))
    }
    for (const step of room.partitions) layOver(this.partitions, this.partition, x - PARTITION_PX / 2, y + room.height - (step + 1) * LEVEL_PX, night)
    if (this.hasFlag(room.id, RoomFlag.Dirty)) this.coverCells(room, night, (cell) => (hasFloor(room, cell) ? `dirt.${hash(room.id, cell) % DIRT_PICTURES}` : undefined))
    if (room.type === 'hall') this.coverWith(`hall.number.${room.floor}`, room.x, room.y, night)
    if (!this.hasFlag(room.id, RoomFlag.Closed)) return
    this.coverCells(room, night, () => 'closed')
    const sign = this.atlas.part('closed.sign.day')
    if (sign) layOver(this.closedSigns, this.dayAndNight('closed.sign'), room.x + Math.round((room.width - sign.width) / 2), room.y + room.height - LEVEL_PX + SIGN_TOP_PX, night)
  }

  /** The fans turn and the cold air crawls on the floor, over the still picture. */
  private drawCold({ id, x, y, height, cells }: PlacedRoom, lamp: number): void {
    const layer = this.back[LIGHT_STATES.length]
    const color = lamp >= 1 ? WHITE : colorOf(1, 1, 1, lamp)
    COOLING_FANS.forEach((fan, index) => {
      const picture = this.atlas.part(`cooling.fan.${(Math.floor(this.motion / FAN_PICTURE_MS) + index + id) % COOLING_FAN_TURNS}.day`)
      if (picture) layer.addPicture(picture, x + fan.x, y + fan.y, color)
    })
    const mist = this.atlas.part('cooling.mist.day')
    if (!mist) return
    MIST.xs.forEach((left, index) => {
      const wave = Math.sin((this.motion / MIST_MS + index * 0.4) * Math.PI * 2)
      const shift = Math.max(0, Math.min(cells * CELL_PX - mist.width, left + wave * MIST.drift))
      layer.addPicture(mist, x + shift - mist.offsetX, y + height - 6 - MIST.bottom - mist.offsetY, colorOf(1, 1, 1, lamp * (0.75 + 0.25 * wave)))
    })
  }

  private drawSite({ type, x, y }: PlacedRoom, night: number): boolean {
    const [day, dark] = this.dayAndNight(`site.${type}.${this.site!.stage}`)
    if (!day || !dark) return false
    if (night < 1) this.back[0].addPicture(day, x, y)
    if (night > 0) this.back[3].addPicture(dark, x, y, colorOf(1, 1, 1, night))
    return true
  }

  /** On each floor of the room: cells count from the left of the lowest one, then go on from the left of the next. */
  private coverCells({ x, y, cells, levels }: PlacedRoom, night: number, nameOf: (cell: number) => string | undefined): void {
    for (let cell = 0; cell < cells * levels; cell++) {
      const name = nameOf(cell)
      if (name) this.coverWith(name, x + (cell % cells) * CELL_PX, y + (levels - 1 - Math.floor(cell / cells)) * LEVEL_PX, night)
    }
  }

  private coverWith(name: string, x: number, y: number, night: number): void {
    layOver(this.cover, this.dayAndNight(name), x, y, night)
  }

  private dayAndNight(name: string): [Picture | undefined, Picture | undefined] {
    return [this.atlas.part(`${name}.day`), this.atlas.part(`${name}.night`)]
  }
}

/** Above the lowest floor, only where people have places: there is a void around the stairs. */
function hasFloor({ cells, height, pictures }: PlacedRoom, cell: number): boolean {
  if (cell < cells) return true
  return pictures?.art.spots.some(({ x, y }) => Math.floor(x / CELL_PX) + Math.floor((height - y) / LEVEL_PX) * cells === cell) ?? false
}

function layOver(layer: Layer, [day, dark]: readonly (Picture | undefined)[], x: number, y: number, night: number): void {
  if (day && night < 1) layer.addPicture(day, x, y, colorOf(1, 1, 1, dark ? 1 - night : 1))
  if (dark && night > 0) layer.addPicture(dark, x, y, colorOf(1, 1, 1, night))
}

/** The color of a room seen from far away. */
export function farColor({ pictures, lamp }: PlacedRoom, night: number): number {
  if (!pictures) return colorFrom(PLAIN_ROOM)
  const { far } = pictures.art
  const share: Record<LightState, number> = { dayOn: (1 - night) * lamp, dayOff: (1 - night) * (1 - lamp), nightOn: night * lamp, nightOff: night * (1 - lamp) }
  const channel = (shift: number) => LIGHT_STATES.reduce((sum, state) => sum + ((far[state] >> shift) & 255) * share[state], 0) / 255
  return colorOf(channel(16), channel(8), channel(0))
}

const wanted = new Float64Array(LIGHT_STATES.length)
const weights = new Float64Array(LIGHT_STATES.length)

/**
 * Opacity of each state when they are painted one over the other, in the order of LIGHT_STATES.
 * The mix is then exact, and a state hidden by a later one is not painted at all.
 * The array is used again at the next call.
 */
function paintWeights(night: number, lamp: number): Float64Array {
  wanted[0] = (1 - night) * lamp
  wanted[1] = (1 - night) * (1 - lamp)
  wanted[2] = night * lamp
  wanted[3] = night * (1 - lamp)
  let left = 1
  for (let index = wanted.length - 1; index >= 0; index--) {
    const weight = left <= 0.001 ? 0 : wanted[index] / left
    weights[index] = weight > 0.999 ? 1 : weight
    left -= wanted[index]
  }
  return weights
}
