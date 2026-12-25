import { SHAFTS, type ShaftKind } from '../../../src/data/catalog.ts'
import type { PlaceId } from '../../../src/data/places.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, OAK, STEEL, WALNUT, mix } from '../colors.ts'
import { Pixels, Surface, light } from '../engine.ts'
import { mouldedPanels } from '../rooms/surfaces.ts'
import { finishOf } from './structure.ts'

const CAR_PX = 60
/** The elevator of the staff has thicker walls, and a cabin as narrow as its opening. */
const SERVICE_WALL_PX = 7

export type CarState = 'busy' | 'empty' | 'broken'

/** One level of a shaft: dark concrete, four steel rails, and a landing where the cars stop, in the material of the slabs of the place. */
export function paintShaft(kind: ShaftKind, place: PlaceId, isServed: boolean, isNight: boolean): Pixels {
  const width = SHAFTS[kind].width * CELL_PX
  const pixels = new Pixels(width, LEVEL_PX)
  const wall = isNight ? '#12100f' : '#4a4640'
  const steel = isNight ? '#1f1c1a' : '#5e5950'
  const { slab, slabTop } = finishOf(place, isNight)
  pixels.rect(0, 0, width, LEVEL_PX, wall)
  for (let y = 7; y < LEVEL_PX; y += 16) pixels.rect(2, y, width - 4, 1, mix(wall, '#000000', 0.18))
  pixels.rect(0, 0, 2, LEVEL_PX, slab).rect(width - 2, 0, 2, LEVEL_PX, slab)
  for (const x of [5, width / 2 - 5, width / 2 + 4, width - 6]) pixels.rect(x, 0, 1, LEVEL_PX, steel)
  for (const x of [4, width / 2 - 6, width / 2 + 3, width - 7]) for (const y of [14, 46]) pixels.rect(x, y, 3, 2, mix(steel, '#000000', 0.2))
  if (kind === 'service') paintSteelJambs(pixels, width, isNight)
  if (isServed) {
    pixels.rect(2, ROOM_PX, width - 4, 1, slabTop).rect(2, ROOM_PX + 1, width - 4, 2, slab)
    pixels.rect(2, ROOM_PX + 3, width - 4, 1, mix(wall, '#000000', 0.4))
    if (kind !== 'service') pixels.rect(0, 24, 2, 6, BRASS.dark).rect(0, 25, 2, 2, isNight ? '#ffc24a' : BRASS.rim)
    return pixels
  }
  for (let x = 2; x < width - 2; x++) if ((x + ROOM_PX) % 8 < 4) pixels.rect(x, ROOM_PX, 1, 2, steel)
  return pixels
}

/** Bare steel plates on both sides of a narrower opening. */
function paintSteelJambs(pixels: Pixels, width: number, isNight: boolean): void {
  const plate = isNight ? '#2a2927' : '#8b8a84'
  for (const x of [0, width - SERVICE_WALL_PX]) {
    pixels.rect(x, 0, SERVICE_WALL_PX, LEVEL_PX, plate).rect(x, 0, 1, LEVEL_PX, mix(plate, '#ffffff', 0.25)).rect(x + SERVICE_WALL_PX - 1, 0, 1, LEVEL_PX, mix(plate, '#000000', 0.35))
    pixels.rect(x, 31, SERVICE_WALL_PX, 1, mix(plate, '#000000', 0.3))
    for (const y of [4, 27, 35, 54]) pixels.dot(x + 3, y, mix(plate, '#000000', 0.4))
  }
}

/** People stand in front of the back wall. */
export function paintCar(kind: ShaftKind, state: CarState, isNight: boolean): Pixels {
  const width = SHAFTS[kind].width * CELL_PX
  const car = new Pixels(width, CAR_PX)
  const isLit = state === 'busy'
  if (kind === 'service') paintGoodsCabin(car, width)
  else paintGuestCabin(car, width, kind === 'express')
  const lampLeft = kind === 'service' ? 24 : 9
  car.as(isLit ? Surface.Lit : Surface.Wall, () => car.rect(lampLeft, 3, width - lampLeft * 2, 2, isLit ? '#fff0c8' : '#b8a987'))
  const ambient = isNight ? (isLit ? [0.6, 0.53, 0.46] : [0.2, 0.19, 0.18]) : isLit ? [0.86, 0.82, 0.76] : [0.42, 0.41, 0.4]
  const lamp = { kind: 'glow', x: width / 2, y: 2, radiusX: width * 0.78, radiusY: 66, radiusUp: 66, color: [1, 0.84, 0.58], strength: isNight ? 0.6 : 0.3 } as const
  light(car, ambient as [number, number, number], isLit ? [lamp] : [])
  if (state === 'broken') paintBreakdown(car, width, kind === 'service' ? SERVICE_WALL_PX + 1 : 4)
  const cables = new Pixels(width, CAR_PX + 4)
  cables.rect(width / 2 - 1, 0, 2, 6, '#5a554e').draw(car, 0, 4)
  return cables
}

/** Varnished walnut, a brass handrail and a red carpet. */
function paintGuestCabin(car: Pixels, width: number, isExpress: boolean): void {
  car.rect(2, 1, width - 4, 57, BRASS.dark).rect(2, 1, width - 4, 1, BRASS.light).rect(4, 3, width - 8, 53, WALNUT.base)
  const panel = isExpress ? 20 : 16
  mouldedPanels({ pixels: car }, 5, 6, width - 10, 24, '#8a5630', panel)
  mouldedPanels({ pixels: car }, 5, 33, width - 10, 17, '#744628', panel)
  car.rect(5, 31, width - 10, 1, BRASS.rim).rect(5, 50, width - 10, 6, '#7a2a34').rect(5, 50, width - 10, 1, '#3d1219')
  if (!isExpress) return
  for (const x of [width / 4, (width * 3) / 4]) car.rect(x - 11, 8, 22, 20, BRASS.base).rect(x - 10, 9, 20, 18, '#b9b39c').line(x - 6, 25, x + 4, 11, '#dcd8c4')
}

/** Steel, padded covers hung from a rail, planks against the knocks of the carts and a studded floor. */
function paintGoodsCabin(car: Pixels, width: number): void {
  const left = SERVICE_WALL_PX - 1
  const inside = { x: left + 2, width: width - (left + 2) * 2 }
  car.rect(left, 1, width - left * 2, 57, STEEL.dark).rect(left, 1, width - left * 2, 1, STEEL.light).rect(inside.x, 3, inside.width, 53, '#8f948f')
  car.rect(inside.x, 8, inside.width, 1, STEEL.dark).rect(inside.x, 9, inside.width, 26, '#6f7f86')
  for (let y = 9; y < 35; y++) for (let x = 0; x < inside.width; x++) {
    if ((x + y) % 8 === 0 || (x - y + 64) % 8 === 0) car.dot(inside.x + x, y, '#5d6c73')
  }
  car.rect(inside.x, 34, inside.width, 1, '#4d5a60')
  for (const y of [38, 44]) car.rect(inside.x, y, inside.width, 4, OAK.base).rect(inside.x, y, inside.width, 1, OAK.light).rect(inside.x, y + 3, inside.width, 1, OAK.dark)
  car.rect(inside.x, 50, inside.width, 6, '#77797a').rect(inside.x, 50, inside.width, 1, '#4b4d4e')
  for (let x = 2; x < inside.width - 1; x += 4) car.rect(inside.x + x, 52, 2, 1, '#94979a').rect(inside.x + x - 2, 54, 2, 1, '#94979a')
}

/** Doors half shut on a dark car, a red lamp and a hazard strip: readable without colour too. */
function paintBreakdown(car: Pixels, width: number, left: number): void {
  const door = Math.round((width - left * 2) * 0.31)
  for (const x of [left, width - left - door]) {
    car.rect(x, 4, door, 52, '#6b675f').rect(x, 4, door, 1, '#9a958a').rect(x, 4, 1, 52, '#8a857b').rect(x + door - 1, 4, 1, 52, '#3b3833')
    car.rect(x + 4, 9, door - 8, 42, '#5f5b54').rect(x + 4, 9, door - 8, 1, '#4a4742')
  }
  for (let y = 30; y < 36; y++) for (let x = left; x < width - left; x++) car.dot(x, y, (x + y) % 10 < 5 ? '#e0a81e' : '#1d1a16')
  car.rect(width / 2 - 5, 11, 10, 7, '#1d1a16').rect(width / 2 - 4, 12, 8, 5, '#e2342a').rect(width / 2 - 3, 12, 3, 2, '#ff9a86')
}
