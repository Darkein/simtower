import { roomSpec, ROOM_TYPES, type RoomType } from '../../../src/data/catalog.ts'
import { CELL_PX, LEVEL_PX, LIGHT_STATES, ROOM_PX, type LightState, type RoomArt } from '../../../src/render/atlas/types.ts'
import { Pixels, averageColor, brightness, lampLight, light, mute, random, sunlight } from '../engine.ts'
import type { Packer } from '../pack.ts'
import { spotsOf } from '../people/spots.ts'
import type { Designs, RoomDesign } from './design.ts'
import { BAKERY } from './plans/bakery.ts'
import { CINEMA } from './plans/cinema.ts'
import { CLINIC } from './plans/clinic.ts'
import { CULTURE } from './plans/culture.ts'
import { DEPARTMENT_STORE } from './plans/departmentStore.ts'
import { DUPLEX } from './plans/duplex.ts'
import { FOOD } from './plans/food.ts'
import { OFFICES } from './plans/work.ts'
import { PALACE } from './plans/great.ts'
import { HALL } from './plans/hall.ts'
import { HOMES } from './plans/homes.ts'
import { HOTEL, HOTEL_SCHEMES } from './plans/hotel.ts'
import { HOSTEL } from './plans/hostel.ts'
import { LEISURE } from './plans/leisure.ts'
import { MACHINES } from './plans/machines.ts'
import { MUSEUM } from './plans/museum.ts'
import { opera } from './plans/opera.ts'
import { POOL } from './plans/pool.ts'
import { SERVICES } from './plans/services.ts'
import { worldSeat } from './plans/worldSeat.ts'
import type { Scene } from './scene.ts'

const PROJECTS: Designs = {
  worldSeat: { lampColor: [1, 0.9, 0.7], levels: 'above', plans: [worldSeat] },
  opera: { lampColor: [1, 0.8, 0.5], levels: 'above', plans: [opera] },
}
const DESIGNS: Designs = { ...HALL, ...HOTEL, ...HOSTEL, ...HOMES, ...DUPLEX, ...OFFICES, ...CULTURE, ...FOOD, ...BAKERY, ...LEISURE, ...CLINIC, ...SERVICES, ...MACHINES, ...PALACE, ...CINEMA, ...POOL, ...DEPARTMENT_STORE, ...MUSEUM, ...PROJECTS }

const GLASS_FLOOR_HEIGHT = 10
/** Lamp strength that gives people their full light. */
const FULL_LIGHT = 0.8

export interface Variant {
  type: RoomType
  plan: number
  scheme: number
  isBasement: boolean
}

export function variantsOf(type: RoomType): Variant[] {
  const design = DESIGNS[type]
  if (!design) return []
  const grounds = design.levels === 'both' ? [false, true] : [design.levels === 'basement']
  return grounds.flatMap((isBasement) =>
    design.plans.flatMap((_, plan) => Array.from({ length: design.schemes ?? 1 }, (_, scheme) => ({ type, plan, scheme, isBasement }))),
  ).filter(({ plan, scheme }) => !design.isUseless?.(plan, scheme))
}

export function paintRoom({ type, plan, scheme, isBasement }: Variant, state: LightState | 'show'): Scene {
  const design = DESIGNS[type] as RoomDesign
  const { width: cells, height: floors = 1 } = roomSpec(type)
  const width = cells * CELL_PX
  const height = ROOM_PX + (floors - 1) * LEVEL_PX
  const back = new Pixels(width, height)
  // The scheme alone decides of a hall and of a hotel decor, everything else also changes with the plan.
  const seed = type === 'hall' ? scheme : scheme + plan * 3 + (isBasement ? 1 : 0)
  const scene: Scene = {
    type, width, height, back, seed, isBasement,
    front: new Pixels(width, height, back),
    pixels: back,
    random: random(seed * 17 + 3),
    isShow: state === 'show',
    isNight: isBasement || design.isBlind === true || state === 'show' || state.startsWith('night'),
    isEmpty: state.endsWith('Off'),
    lampColor: design.lampColor,
    lamps: [],
    sunWindows: [],
    hotel: HOTEL_SCHEMES[scheme % HOTEL_SCHEMES.length],
  }
  design.plans[plan](scene)
  lightRoom(scene, design.isBlind)
  return scene
}

/** An empty room is dimmed and dull; a room in use is balanced so that no room is much brighter than its neighbours. */
function lightRoom(scene: Scene, isBlind = false): void {
  const { back, front, isNight, isEmpty, lamps, sunWindows, height } = scene
  let ambient: [number, number, number] = [0.62, 0.57, 0.53]
  if (isEmpty) {
    mute(scene, isNight ? 0.25 : 0.16, isNight ? 0.95 : 0.8, isNight ? [1.08, 1, 0.86] : [1.03, 1, 0.95])
    const average = brightness(scene)
    // The same picture serves by day and by night: neither a black hole at noon nor a lit room at midnight.
    const level = (isBlind ? 0.17 + average * 0.09 : isNight ? 0.105 + average * 0.05 : 0.262 + average * 0.13) / average
    ambient = isNight ? [level * 0.97, level, level * 1.05] : [level, level * 0.99, level * 0.97]
  } else if (!isNight) {
    const average = brightness(scene)
    const level = Math.max(0.82, Math.min(1.22, (0.29 + 0.35 * average) / average))
    ambient = [level, level * 0.985, level * 0.955]
  }
  light(back, ambient, lamps)
  light(front, ambient, lamps)
  if (!isNight) sunlight(scene, sunWindows, height - GLASS_FLOOR_HEIGHT, isEmpty ? 0.42 : height > LEVEL_PX ? 0.7 : 1)
}

/** Nobody stands in the dark in a lit room: the lamps only add to this share. */
const LEAST_LIGHT = 0.25

/** Lamp light at the height of people, averaged over each cell and over the levels of the room. */
function lightProfile({ width, height, lamps }: Scene): number[] {
  const heights = Array.from({ length: Math.ceil(height / LEVEL_PX) }, (_, level) => height - level * LEVEL_PX).flatMap((floor) => [floor - 20, floor - 38])
  const across = [4, 12, 20, 28]
  return Array.from({ length: width / CELL_PX }, (_, cell) => {
    const samples = across.flatMap((x) => heights.map((y) => lamps.reduce((sum, lamp) => sum + lampLight(lamp, cell * CELL_PX + x, y), 0)))
    const share = samples.reduce((sum, value) => sum + Math.min(1, value / FULL_LIGHT), 0) / samples.length
    return Math.round((LEAST_LIGHT + (1 - LEAST_LIGHT) * share) * 100) / 100
  })
}

function perState<T>(read: (state: LightState) => T): Record<LightState, T> {
  return Object.fromEntries(LIGHT_STATES.map((state) => [state, read(state)])) as Record<LightState, T>
}

function toArt(variant: Variant, packer: Packer): RoomArt {
  const scenes = perState((state) => paintRoom(variant, state))
  const { width, height } = scenes.nightOn
  const show = 'showMinutes' in roomSpec(variant.type) ? paintRoom(variant, 'show') : undefined
  const hasFront = LIGHT_STATES.some((state) => scenes[state].front.data.some((value) => value > 0))
  return {
    ...variant, width, height, spots: spotsOf(variant.type, variant.plan),
    back: perState((state) => packer.addNonEmpty(scenes[state].back)),
    ...(hasFront && { front: perState((state) => packer.addMaybeEmpty(scenes[state].front)) }),
    far: perState((state) => averageColor(scenes[state])),
    light: lightProfile(scenes.nightOn),
    ...(show && { show: { back: packer.addNonEmpty(show.back), front: packer.addNonEmpty(show.front), light: lightProfile(show) } }),
  }
}

export function paintRooms(packer: Packer): RoomArt[] {
  return ROOM_TYPES.flatMap(variantsOf).map((variant) => toArt(variant, packer))
}
