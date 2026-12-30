import { HALL_LEVEL_STEP, SHAFTS, type RoomType, type ShaftKind } from '../../../src/data/catalog.ts'
import { FIND_KINDS, PLACES, PLACE_IDS } from '../../../src/data/places.ts'
import { COOLING_FAN_TURNS, INNER_STAIRS_STYLES, RUBBLE_MIDDLES } from '../../../src/render/atlas/parts.ts'
import { atNight, type Pixels } from '../engine.ts'
import type { Picture } from '../painted.ts'
import { paintFan, paintMist } from '../rooms/plans/machines.ts'
import { paintGreenhouse, paintGreenhouseLamps } from './greenhouse.ts'
import { paintInnerRail, paintInnerStairs } from './innerStairs.ts'
import { paintClosedSign, paintDirt, paintGrille, paintHallNumber } from './overlays.ts'
import { ROOF_ORNAMENTS, paintRoof, paintRoofEnd, paintShaftTop } from './roofs.ts'
import { paintFind, paintFindGlow, paintRubble, paintStairwell } from './rubble.ts'
import { paintCar, paintShaft } from './shafts.ts'
import { SITE_STAGES, paintSite } from './sites.ts'
import { paintStairRail, paintStairs } from './stairs.ts'
import { paintFloor, paintPartition, paintWall } from './structure.ts'

const PROJECTS = ['worldSeat', 'palace', 'opera'] satisfies RoomType[]
const SHAFT_KINDS = Object.keys(SHAFTS) as ShaftKind[]
const DIRT_VARIANTS = 3
const HIGHEST_FLOOR = Math.max(...PLACE_IDS.map((place) => PLACES[place].floors))
/** Dirt and grilles are laid over rooms, which are never as dark as the outside. */
const INSIDE_NIGHT = [0.62, 0.58, 0.55] as const

/** Every part by name, in its day and night versions. The names are listed in tools/art/parts/README.md. */
export function paintParts(): Record<string, Picture> {
  const parts: Record<string, Picture> = {}
  const add = (name: string, paint: (isNight: boolean) => Picture) => {
    parts[`${name}.day`] = paint(false)
    parts[`${name}.night`] = paint(true)
  }
  const darkenedBy = (paint: (isNight: boolean) => Pixels) => (isNight: boolean) => (isNight ? atNight(paint(true)) : paint(false))

  for (const place of PLACE_IDS) {
    const prefix = place === 'city' ? '' : `${place}.`
    add(`${prefix}floor`, (isNight) => paintFloor(place, 'plain', isNight))
    add(`${prefix}floor.hall`, (isNight) => paintFloor(place, 'hall', isNight))
    add(`${prefix}floor.basement`, (isNight) => paintFloor(place, 'basement', isNight))
    add(`${prefix}wall`, (isNight) => paintWall(place, false, isNight))
    add(`${prefix}wall.basement`, (isNight) => paintWall(place, true, isNight))
    add(`${prefix}roof`, darkenedBy(() => paintRoof(place)))
    add(`${prefix}roof.end`, darkenedBy(() => paintRoofEnd(place)))
    for (const [ornament, paint] of Object.entries(ROOF_ORNAMENTS[place])) add(`${prefix}roof.${ornament}`, darkenedBy(paint))
    for (const kind of SHAFT_KINDS) {
      add(`${prefix}shaft.${kind}`, (isNight) => paintShaft(kind, place, true, isNight))
      add(`${prefix}shaft.${kind}.closed`, (isNight) => paintShaft(kind, place, false, isNight))
      add(`${prefix}shaft.${kind}.top`, darkenedBy((isNight) => paintShaftTop(kind, place, isNight)))
    }
    add(`${prefix}stairs`, (isNight) => paintStairs(place, isNight))
    add(`${prefix}partition`, (isNight) => paintPartition(place, isNight))
  }
  add('stairs.rail', paintStairRail)
  for (const style of INNER_STAIRS_STYLES) {
    add(`stairs.inner.${style}`, (isNight) => paintInnerStairs(style, isNight))
    add(`stairs.inner.${style}.rail`, (isNight) => paintInnerRail(style, isNight))
  }
  add('greenhouse', paintGreenhouse)
  parts['greenhouse.lamps.night'] = paintGreenhouseLamps()
  for (const kind of SHAFT_KINDS) {
    add(`car.${kind}`, (isNight) => paintCar(kind, 'busy', isNight))
    add(`car.${kind}.empty`, (isNight) => paintCar(kind, 'empty', isNight))
    add(`car.${kind}.broken`, (isNight) => paintCar(kind, 'broken', isNight))
  }
  for (let floor = 0; floor < HIGHEST_FLOOR; floor += HALL_LEVEL_STEP) add(`hall.number.${floor}`, () => paintHallNumber(floor))
  for (let variant = 0; variant < DIRT_VARIANTS; variant++) {
    add(`dirt.${variant}`, (isNight) => (isNight ? atNight(paintDirt(variant), INSIDE_NIGHT) : paintDirt(variant)))
  }
  // Below ground, day and night are the same.
  for (let turn = 0; turn < COOLING_FAN_TURNS; turn++) add(`cooling.fan.${turn}`, () => paintFan(turn, true))
  add('cooling.mist', paintMist)
  add('closed', (isNight) => (isNight ? atNight(paintGrille(), INSIDE_NIGHT) : paintGrille()))
  add('closed.sign', paintClosedSign)
  add('rubble.end', (isNight) => paintRubble(undefined, isNight))
  for (let middle = 0; middle < RUBBLE_MIDDLES; middle++) add(`rubble.${middle}`, (isNight) => paintRubble(middle, isNight))
  for (const kind of FIND_KINDS) add(`find.${kind}`, () => paintFind(kind))
  add('find.glow', paintFindGlow)
  add('stairwell', paintStairwell)
  for (const type of PROJECTS) {
    for (let stage = 0; stage < SITE_STAGES; stage++) add(`site.${type}.${stage}`, (isNight) => paintSite(type, stage, isNight))
  }
  return parts
}
