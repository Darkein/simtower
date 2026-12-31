import { HALL_LEVEL_STEP, SHAFTS, type RoomType, type ShaftKind } from '../../../src/data/catalog.ts'
import { FIND_KINDS, PLACES, PLACE_IDS } from '../../../src/data/places.ts'
import { CATS, COOLING_FAN_TURNS, EDGE_BAYS, EDGE_SIDES, FAR_CROWN_STEP, FRONTS, INNER_STAIRS_STYLES, RUBBLE, RUIN } from '../../../src/render/atlas/parts.ts'
import { CROWN_NAMES, WALL_KINDS, hasFacades } from '../../../src/render/facades.ts'
import { atNight, type Pixels } from '../engine.ts'
import type { Picture } from '../painted.ts'
import { paintFan, paintMist } from '../rooms/plans/machines.ts'
import * as fronts from './facades.ts'
import * as finds from './finds.ts'
import { paintGreenhouse, paintGreenhouseLamps } from './greenhouse.ts'
import { paintInnerRail, paintInnerStairs } from './innerStairs.ts'
import { paintClosedSign, paintDirt, paintGrille, paintHallNumber } from './overlays.ts'
import * as floors from './oldFloors.ts'
import { ROOF_ORNAMENTS, paintRoof, paintRoofEnd, paintShaftTop } from './roofs.ts'
import * as ruins from './rubble.ts'
import { CAT_POSES, PIGEON_POSES, paintBat, paintCat, paintPigeon, paintPuff } from './ruinLife.ts'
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
    // Old buildings are painted once for all, in paintOldBuildings.
    if (!hasFacades(place)) {
      add(`${prefix}floor.hall`, (isNight) => paintFloor(place, 'hall', isNight))
      add(`${prefix}floor.basement`, (isNight) => paintFloor(place, 'basement', isNight))
      add(`${prefix}wall`, (isNight) => paintWall(place, false, isNight))
      add(`${prefix}wall.basement`, (isNight) => paintWall(place, true, isNight))
      add(`${prefix}roof`, darkenedBy(() => paintRoof(place)))
      add(`${prefix}roof.end`, darkenedBy(() => paintRoofEnd(place)))
      for (const [ornament, paint] of Object.entries(ROOF_ORNAMENTS[place])) add(`${prefix}roof.${ornament}`, darkenedBy(paint))
    }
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
  add('stairwell', ruins.paintStairwell)
  Object.assign(parts, paintOldBuildings())
  for (const type of PROJECTS) {
    for (let stage = 0; stage < SITE_STAGES; stage++) add(`site.${type}.${stage}`, (isNight) => paintSite(type, stage, isNight))
  }
  return parts
}

/** Fronts, ruins and what lives there. The display colors them and makes their night: one picture is enough, and only what shines has another one. */
function paintOldBuildings(): Record<string, Picture> {
  const parts: Record<string, Picture> = {}
  const several = (name: string, count: number, paint: (index: number) => Pixels) => {
    for (let index = 0; index < count; index++) parts[`${name}.${index}`] = paint(index)
  }
  for (const kind of WALL_KINDS) {
    parts[`front.${kind}`] = fronts.paintFace(kind, false)
    parts[`front.${kind}.ground`] = fronts.paintFace(kind, true)
  }
  parts['front.arcade'] = fronts.paintArcade()
  parts['front.cellar'] = fronts.paintFoundation()
  several('front.cracks', FRONTS.cracks, (index) => fronts.paintCracks(index, false))
  several('front.cracks.light', FRONTS.cracks, (index) => fronts.paintCracks(index, true))
  several('front.window', 5, fronts.paintFaceWindow)
  several('front.door', 5, (face) => fronts.paintDoor(face, false))
  several('front.ivy', FRONTS.ivies, fronts.paintWallIvy)
  parts['front.window.lit'] = fronts.paintLitPanes()
  parts['front.door.lit'] = fronts.shining(fronts.paintDoor(2, true))
  several('linen', FRONTS.linen, fronts.paintLinen)
  several('roof.tiles', FRONTS.tiles, (index) => fronts.paintTiles(index, false))
  several('roof.tiles.broken', FRONTS.tiles, (index) => fronts.paintTiles(index, true))
  parts['roof.tiles.end'] = fronts.paintTilesEnd()
  parts['roof.balustrade'] = fronts.paintBalustrade()
  parts['roof.balustrade.end'] = fronts.paintBalustradeEnd()
  several('roof.statue', FRONTS.statues, fronts.paintStatue)
  for (const name of CROWN_NAMES) {
    const { wall, detail } = fronts.paintCrown(name, false)
    for (const [part, picture] of [['wall', wall], ['detail', detail]] as const) {
      parts[`crown.${name}.${part}`] = picture
      parts[`crown.${name}.${part}.far`] = fronts.reduced(picture, FAR_CROWN_STEP)
    }
    parts[`crown.${name}.lit`] = fronts.shining(fronts.paintCrown(name, true).detail)
  }
  parts['old.floor'] = floors.paintOldFloor('window')
  parts['old.floor.ground'] = floors.paintOldFloor('arch')
  parts['old.floor.blank'] = floors.paintOldFloor('blank')
  parts['old.cellar'] = floors.paintOldCellar(false)
  parts['old.cellar.clean'] = floors.paintOldCellar(true)
  parts['old.cellar.blank'] = floors.paintOldCellar(true, true)
  parts['old.trim'] = floors.paintTrim()
  parts['old.stairwell'] = ruins.paintStairwellRepairs()
  for (const [name, bay, isShop] of [['window', 'window', false], ['door', 'arch', false], ['shop', 'arch', true]] as const) {
    const [glazing, lit] = [floors.paintGlazing(bay, isShop), floors.paintLitGlazing(bay, isShop)]
    several(`old.${name}`, 2, (cell) => floors.cellOf(glazing, cell))
    several(`old.${name}.lit`, 2, (cell) => floors.cellOf(lit, cell))
  }
  for (const bay of EDGE_BAYS) {
    if (bay !== 'blank') parts[`old.pier.${bay}`] = floors.paintPier(bay)
    for (const side of EDGE_SIDES) {
      several(`old.edge.${bay}.${side}`, 2, (cell) => floors.paintEdge(bay, cell, side).ruin)
      if (bay !== 'cellar') several(`old.edge.${bay}.${side}.own`, 2, (cell) => floors.paintEdge(bay, cell, side).own)
    }
  }
  for (const kind of FIND_KINDS) for (const [layer, picture] of Object.entries(finds.paintFind(kind))) parts[`find.${kind}.${layer}`] = picture
  parts['find.glow'] = finds.paintFindGlow()
  several('rubble.end', RUBBLE.ends, ruins.paintRubbleEnd)
  several('rubble.middle', RUBBLE.middles, ruins.paintRubbleMiddle)
  for (const cell of [0, 1]) several(`ruin.scars.${cell}`, RUIN.scars, (variant) => floors.cellOf(ruins.paintScars(variant), cell))
  several('ruin.thing', RUIN.things, ruins.paintThing)
  parts['ruin.ray'] = ruins.paintRay()
  for (const name of ruins.GROWTHS) parts[`ruin.${name}`] = ruins.paintGrowth(name)
  for (const pose of CAT_POSES) several(`cat.${pose}`, CATS, (coat) => paintCat(coat, pose))
  for (const pose of PIGEON_POSES) parts[`pigeon.${pose}`] = paintPigeon(pose)
  several('bat', 2, paintBat)
  parts.puff = paintPuff()
  return parts
}
