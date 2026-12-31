import { Rectangle, Texture } from 'pixi.js'
import { HALL_LEVEL_STEP, SHAFTS } from '../data/catalog.ts'
import { countOutlines, outlineAt, wallsOf } from '../sim/outlines.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import type { Camera } from './camera.ts'
import { FACE_PX, facadeAt } from './facades.ts'
import { Layer, colorFrom } from './layer.ts'

/** The numbers of the interface, engraved in the grain of the tower: from 0 to 9, side by side. */
const DIGIT_ROWS = [
  '...####... .....##... ...#####.. ...####... ......##.. ..#######. .....##... .########. ..#####... ...#####..',
  '..######.. ...####... ..######.. ..######.. ......##.. ..######.. ....###... .########. .#######.. ..#######.',
  '.###..##.. ..#####... .###.####. .##..###.. .....###.. ..######.. ...###.... .########. ###...##.. .###..###.',
  '.##...###. ..#####... .#....###. .#...###.. ....####.. ..##...... ..###..... ##....##.. ###...##.. .###..####',
  '###...###. ....###... ......###. .....###.. ....####.. ..#....... ..##...... #.....##.. ###...##.. ####..####',
  '###...###. ....###... ......###. .....###.. ...#####.. ..#....... .###...... ......##.. ####.###.. ####...###',
  '###...###. ....###... ......###. ....###... ...#####.. ..#####... ###.#..... .....##... .######... .###...###',
  '###...###. ....###... ......###. ...#####.. ..##.###.. ..######.. ########.. .....##... .######... .###..####',
  '###...#### ....###... .....###.. ...######. ..#..###.. .########. ########.. ....###... ..######.. .#########',
  '###...###. ....###... .....###.. .....####. .##..###.. ..#..####. ###..####. ....##.... .#######.. ..#######.',
  '###...###. ....###... ....###... ......###. #########. ......###. ###...###. ...###.... ###..####. ......###.',
  '###...###. ....###... ....##.... ......###. ########## ......###. ###...###. ...###.... ###...###. ......###.',
  '###...###. ....###... ...##...## .#....###. ########## ......###. ###...###. ...###.... ##....###. .....###..',
  '.##...###. ....###... ..##....#. .##...###. .....###.. ###...###. ###...###. ..###..... ###...###. .....##...',
  '.###..##.. ....###... .########. ###...##.. .....###.. ###...##.. ###...###. ..###..... ###...###. ....###...',
  '..##.###.. ...####... #########. .#######.. .....###.. .######... .###.###.. ..###..... .###.###.. ...##.....',
  '..#####... .########. #########. ..#####... ...####### .#####.... ..#####... ..##...... ..#####... ..##......',
]
const DIGIT = { width: 10, height: 17, advance: 11 }
const MINUS = { width: 6, height: 2, advance: 8 }
const PLATE_PADDING = { x: 5, y: 4 }
const PLATE_HEIGHT = DIGIT.height + PLATE_PADDING.y * 2
/** From the plate to the wall of the tower, or to the edge of the screen. */
const EDGE_GAP_PX = 8

/** Discreet, part of the wall: the plan says the floors too. */
const IN_SHAFT = colorFrom(0xf3e7cd, 0.3)
/** A view darkens the tower, and is there to find a floor. */
const IN_SHAFT_UNDER_VIEW = colorFrom(0xf3e7cd, 0.6)
const HALL_IN_SHAFT = colorFrom(0xf3e7cd, 0.5)
const IVORY = colorFrom(0xf3e7cd)
const SOFT = colorFrom(0xd3bf9c)
const DARK_PLATE = colorFrom(0x150c07, 0.55)
const BRASS = colorFrom(0xf2c67c)
const INK = colorFrom(0x2b2118)

/** Numbers are written every floor, every 5 or every 15, depending on this room in CSS pixels. */
const EVERY_FLOOR_FROM_PX = 30
const EVERY_FIFTH_FROM_PX = 6
export function floorStep(zoom: number): number {
  const height = LEVEL_PX * zoom
  return height >= EVERY_FLOOR_FROM_PX ? 1 : height >= EVERY_FIFTH_FROM_PX ? 5 : HALL_LEVEL_STEP
}

let digits: Texture[] | undefined
function digitTextures(): Texture[] {
  const canvas = document.createElement('canvas')
  canvas.width = DIGIT_ROWS[0].length
  canvas.height = DIGIT.height
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  DIGIT_ROWS.forEach((row, y) => [...row].forEach((dot, x) => dot === '#' && context.fillRect(x, y, 1, 1)))
  const { source } = Texture.from(canvas)
  source.scaleMode = 'nearest'
  return Array.from({ length: 10 }, (_, digit) => new Texture({ source, frame: new Rectangle(digit * DIGIT.advance, 0, DIGIT.width, DIGIT.height) }))
}

const widthOf = (floor: number) => String(Math.abs(floor)).length * DIGIT.advance - 1 + (floor < 0 ? MINUS.advance : 0)

export interface FloorNumbersFrame {
  view: BuildingView
  camera: Camera
  /** Both ends of what is chosen or about to be built. */
  chosenFloors: number[]
  /** What is about to be built hides the numbers behind it. */
  ghost?: { x: number; width: number; bottomFloor: number; topFloor: number }
  /** The frame around what is chosen would cut a number at the edge. */
  selectedArea?: { x: number; width: number }
  /** While the player builds, the sky and the ground have numbers too. */
  isBuilding: boolean
  isUnderView: boolean
}

/** The number of each floor at the back of its shafts, or at the edge of its building where no shaft on screen stops. */
export class FloorNumbers {
  /** Under the cars. */
  readonly inShafts = new Layer(true)
  /** Over the buildings. */
  readonly atEdge = new Layer(true)
  private shown: unknown[] = []

  constructor() {
    // Pictures of the same sheet are drawn together, in the order in which the sheets came: the plates stay under the digits.
    for (const layer of [this.inShafts, this.atEdge]) layer.addRectangle(0, 0, 0, 0, 0)
  }

  clear(): void {
    if (this.shown.length === 0) return
    this.shown = []
    for (const layer of [this.inShafts, this.atEdge]) {
      layer.clear()
      layer.flush()
    }
  }

  draw({ view, camera, chosenFloors, ghost, selectedArea, isBuilding, isUnderView }: FloorNumbersFrame): void {
    const { zoom, version } = camera
    const state = [view, version, chosenFloors.join(), selectedArea?.x, ghost?.x, ghost?.bottomFloor, ghost?.topFloor, isBuilding, isUnderView]
    if (state.every((value, index) => value === this.shown[index])) return
    this.shown = state
    this.inShafts.clear()
    this.atEdge.clear()

    const { size, spans, shafts } = view
    const topLevel = size.floors + size.basements - 1
    const free = camera.freeArea
    const [left, right] = [camera.x + free.x / zoom, camera.x + (free.x + free.width) / zoom]
    const levelAt = (y: number) => topLevel - Math.floor((camera.y + y / zoom) / LEVEL_PX)
    const step = floorStep(zoom)
    /** With only one floor in 5, a car would too often hide the only number around. */
    const seenShafts = step > 1 ? [] : shafts.filter(({ kind, x }) => {
      const middleX = (x + SHAFTS[kind].width / 2) * CELL_PX
      return middleX > left && middleX < right
    })
    const aimedCell = ghost ? ghost.x : selectedArea ? selectedArea.x / CELL_PX : undefined
    const buildings = Array.from({ length: countOutlines(view) }, (_, index) => {
      const isInside = (x: number) => outlineAt(view, x) === index
      const own = spans.map((onLevel) => onLevel.find(({ start }) => isInside(start)))
      const starts = own.flatMap((span) => (span ? [span.start] : []))
      const walls = wallsOf(view, index)
      return {
        walls, spans: own, shafts: seenShafts.filter(({ x }) => isInside(x)), outerWall: starts.length > 0 ? Math.min(...starts) : walls.x,
        chosen: aimedCell === undefined || isInside(aimedCell) ? chosenFloors : [],
      }
    })
    /** Never smaller on screen than in the grain of the tower. */
    const shaftScale = Math.max(1, 1 / zoom)
    const edgeScale = 1 / zoom

    for (let level = Math.max(0, levelAt(free.y + free.height)); level <= Math.min(topLevel, levelAt(free.y)); level++) {
      const floor = level - size.basements
      const isHall = floor >= 0 && floor % HALL_LEVEL_STEP === 0
      const middleY = (topLevel - level + 0.5) * LEVEL_PX
      const halfWidth = (widthOf(floor) / 2 + PLATE_PADDING.x) * edgeScale
      /** End of the building before, on this level. */
      let endBefore = -Infinity
      /** From far, buildings side by side share the numbers of the first one: the streets are too narrow for them. */
      let isWritten = false
      for (const { walls, spans: own, shafts: ownShafts, outerWall, chosen } of buildings) {
        const span = own[level]
        const streetFrom = endBefore
        if (span) endBefore = span.end * CELL_PX
        const isChosen = chosen.includes(floor)
        const isHiddenByChosen = chosen.some((other) => Math.abs(other - floor) * LEVEL_PX * zoom < PLATE_HEIGHT)
        if (!isChosen && (floor % step !== 0 || isHiddenByChosen)) continue
        const here = ownShafts.filter(({ served }) => served[level])
        const taken = ghost && floor >= ghost.bottomFloor && floor <= ghost.topFloor ? [{ from: ghost.x * CELL_PX, to: (ghost.x + ghost.width) * CELL_PX }] : []
        const isTaken = (middleX: number, half: number) => taken.some(({ from, to }) => middleX + half > from && middleX - half < to)
        for (const { kind, x } of here) {
          const middleX = (x + SHAFTS[kind].width / 2) * CELL_PX
          const half = (widthOf(floor) / 2 + PLATE_PADDING.x) * shaftScale
          if (isTaken(middleX, half)) continue
          if (isChosen) this.write(this.inShafts, floor, middleX, middleY, shaftScale, zoom, INK, BRASS)
          else this.write(this.inShafts, floor, middleX, middleY, shaftScale, zoom, isUnderView ? IN_SHAFT_UNDER_VIEW : isHall ? HALL_IN_SHAFT : IN_SHAFT)
          taken.push({ from: middleX - half, to: middleX + half })
        }
        if (isChosen && selectedArea) taken.push({ from: selectedArea.x, to: selectedArea.x + selectedArea.width })
        const canBeBuilt = isBuilding && level >= walls.bottom && level <= walls.top
        // A car may hide the chosen floor in its shaft: it is always written at the edge too.
        if (!isChosen && (here.length > 0 || !(span || canBeBuilt))) continue
        const wall = (span?.start ?? outerWall) * CELL_PX - EDGE_GAP_PX / zoom - halfWidth
        // An old front has windows beside the rooms: the numbers leave them free where the street is wide enough.
        const face = facadeAt(view, walls.x) ? FACE_PX : 0
        const outside = wall - face
        const middleX = Math.max(outside - halfWidth < streetFrom + face ? wall : outside, camera.x + EDGE_GAP_PX / zoom + halfWidth)
        // Of several buildings, one that is out of sight has no number, and neither has one behind a street too narrow for it.
        const isOutOfSight = view.outlines !== undefined && middleX > (walls.x + walls.width) * CELL_PX
        if (isOutOfSight || (!isChosen && isWritten && step > 1) || (!isChosen && middleX - halfWidth < streetFrom) || isTaken(middleX, halfWidth + EDGE_GAP_PX / 2 / zoom)) continue
        isWritten = true
        if (isChosen) this.write(this.atEdge, floor, middleX, middleY, edgeScale, zoom, INK, BRASS)
        else this.write(this.atEdge, floor, middleX, middleY, edgeScale, zoom, isHall ? IVORY : SOFT, DARK_PLATE)
      }
    }
    this.inShafts.flush()
    this.atEdge.flush()
  }

  private write(layer: Layer, floor: number, middleX: number, middleY: number, scale: number, zoom: number, color: number, plate?: number): void {
    digits ??= digitTextures()
    const [width, height] = [widthOf(floor) * scale, DIGIT.height * scale]
    // On whole pixels of the screen, or the drawing loses some of its rows.
    let x = Math.round((middleX - width / 2) * zoom) / zoom
    const y = Math.round((middleY - height / 2) * zoom) / zoom
    if (plate !== undefined) layer.addRectangle(x - PLATE_PADDING.x * scale, y - PLATE_PADDING.y * scale, width + PLATE_PADDING.x * 2 * scale, height + PLATE_PADDING.y * 2 * scale, plate)
    if (floor < 0) {
      layer.addRectangle(x, y + 9 * scale, MINUS.width * scale, MINUS.height * scale, color)
      x += MINUS.advance * scale
    }
    for (const digit of String(Math.abs(floor))) {
      layer.add(digits[Number(digit)], x, y, color, scale, scale)
      x += DIGIT.advance * scale
    }
  }
}
