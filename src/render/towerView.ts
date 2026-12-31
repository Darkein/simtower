import { Container, Sprite } from 'pixi.js'
import { ROOMS, SHAFTS, STAIRS, type RoomType } from '../data/catalog.ts'
import { heightOf } from '../sim/building.ts'
import type { Target } from '../sim/commands.ts'
import { isSameOutline } from '../sim/outlines.ts'
import { MAX_CARS_PER_SHAFT, RoomFlag, TINTED_OVERLAYS, type BuildingView, type GameStatus, type Snapshot } from '../worker/protocol.ts'
import type { TowerAtlas } from './atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import type { Camera } from './camera.ts'
import { FarView } from './farView.ts'
import { FloorNumbers } from './floorNumbers.ts'
import { Layer, colorOf } from './layer.ts'
import { MarksView, hasCornerSigns, type GhostMark } from './marks/marksView.ts'
import { Crowd } from './people/crowd.ts'
import { placeRooms, usualPictures, type PlacedRoom } from './placedRooms.ts'
import { findProblems, type TowerProblem } from './problems.ts'
import { RoomsView, type VisibleArea } from './roomsView.ts'
import { RuinLife } from './ruinLife.ts'
import { StructureView } from './structureView.ts'
import type { ScreenRect } from './viewApi.ts'

/** The floor of a car is drawn 2 pixels under the one of the building. */
const CAR_ABOVE_PX = 2

/** Where the player would build or demolish, in cells and floors. */
export interface Ghost {
  x: number
  width: number
  bottomFloor: number
  topFloor: number
  isAllowed: boolean
  room?: RoomType
  isDemolition?: boolean
  /** Floors that a lift would lose. */
  removed?: { bottomFloor: number; topFloor: number }
}

export interface TowerFrame {
  previous: Snapshot | undefined
  current: Snapshot | undefined
  progress: number
  peopleCount: number
  /** May have decimals: the light has no steps. */
  tick: number
  night: number
  /** Color of the open air, on walls and roofs. */
  sky: number
  /** How much of the sun the bad weather hides, from 0 to 1. */
  cloudCover: number
  now: number
  elapsed: number
  ticksPerSecond: number
  camera: Camera
}

/** The building, its rooms and its people. Everything is in the world of the camera, one unit per art pixel. */
export class TowerView {
  /** The building itself, then what is read on it: the street passes between the two. */
  readonly world = new Container()
  readonly marksWorld = new Container()
  hasMotion = true
  problems: TowerProblem[] = []
  /** Those that a technician takes care of. */
  repairs: TowerProblem[] = []
  readonly marks = new MarksView()
  rooms: PlacedRoom[] = []
  private readonly atlas: TowerAtlas
  private readonly near = new Container()
  private readonly structure: StructureView
  private readonly roomsView: RoomsView
  private readonly crowd: Crowd
  private readonly ruinLife: RuinLife
  private readonly far: FarView
  private readonly cars = new Layer()
  private readonly planes = [new Layer(), new Layer(), new Layer(), new Layer()]
  private readonly numbers = new Layer()
  private readonly floorNumbers = new FloorNumbers()
  /** The room about to be built: its back, then its front furniture. */
  private readonly ghostRoom = [new Sprite(), new Sprite()]
  private view: BuildingView | undefined
  private status: GameStatus | undefined
  private lastSnapshot: Snapshot | undefined
  private marksKey = ''
  private marksVersion = 0
  private statusVersion = 0
  /** What the marks show, to draw them again only when it changes. */
  private marked = ''

  constructor(atlas: TowerAtlas) {
    this.atlas = atlas
    this.structure = new StructureView(atlas)
    this.roomsView = new RoomsView(atlas)
    this.crowd = new Crowd(atlas)
    this.ruinLife = new RuinLife(atlas)
    this.far = new FarView(atlas)
    const containers = (layers: readonly Layer[]) => layers.map(({ container }) => container)
    this.near.addChild(
      this.structure.outsideDay.container, this.structure.outsideNight.container, this.structure.day.container, this.structure.night.container, this.structure.findLight.container, this.structure.rays.container, this.ruinLife.behind.container, this.floorNumbers.inShafts.container, this.cars.container,
      ...containers(this.roomsView.back), this.roomsView.partitions.container, this.structure.arcadesDay.container, this.structure.arcadesNight.container, this.structure.greenhousesDay.container, this.structure.greenhousesNight.container, this.structure.greenhouseLamps.container, this.planes[0].container, ...containers(this.roomsView.front), this.roomsView.cover.container,
      this.planes[1].container, this.planes[2].container,
      this.structure.stairsDay.container, this.structure.stairsNight.container, this.planes[3].container, this.structure.railDay.container, this.structure.railNight.container, this.roomsView.closedSigns.container, this.ruinLife.front.container,
    )
    this.world.addChild(this.near, this.far.container)
    this.marksWorld.addChild(this.floorNumbers.atEdge.container, this.numbers.container, ...this.ghostRoom, this.marks.container)
  }

  get visiblePeople(): number {
    return this.near.visible ? this.crowd.visiblePeople : 0
  }

  /** Another game starts: rooms with the same number are other rooms. */
  reset(): void {
    this.rooms = []
    this.problems = []
    this.repairs = []
    this.view = undefined
    this.status = undefined
    this.crowd.reset()
    this.roomsView.reset()
    this.ruinLife.reset()
  }

  showBuilding(view: BuildingView): void {
    this.view = view
    this.rooms = placeRooms(view, this.atlas, this.rooms)
    this.structure.show(view)
    this.ruinLife.show(view, performance.now())
    this.roomsView.show(this.rooms, view.place)
    this.crowd.showRooms(this.rooms, view)
    this.lastSnapshot = undefined
    this.marksVersion++
  }

  /** A few times per second. */
  showStatus(status: GameStatus, current: Snapshot | undefined): void {
    if (!this.view) return
    this.status = status
    this.roomsView.showStatus(status)
    this.structure.showLamps(this.view, (room) => this.roomsView.hasFlag(room, RoomFlag.Closed | RoomFlag.Unreachable))
    this.crowd.showStatus(status)
    const found = findProblems({ status, view: this.view, rooms: this.rooms, snapshot: current, queues: this.crowd.queues(), before: this.problems })
    this.problems = found.filter(({ isInHand }) => !isInHand)
    this.repairs = found.filter(({ isInHand }) => isInHand)
    const marked = found.map(({ key, isInHand, kind, area }) => `${key} ${isInHand ? 'repair' : kind} ${area.x} ${area.y} ${area.width}`).join() + status.overlayLevels.join('') + status.overlay
    if (marked !== this.marked) this.marksVersion++
    this.marked = marked
    this.statusVersion++
  }

  update(frame: TowerFrame): void {
    const { view } = this
    const { camera, current, night, now, elapsed, tick } = frame
    for (const world of [this.world, this.marksWorld]) {
      world.scale.set(camera.zoom)
      world.position.set(camera.worldX, camera.worldY)
    }
    if (!view) return
    const area = { left: camera.x, right: camera.x + camera.viewWidth, top: camera.y, bottom: camera.y + camera.viewHeight }
    const { farShare } = camera
    this.near.visible = farShare < 1
    this.numbers.container.visible = farShare === 0 && !camera.isReduced
    this.atlas.smooth(camera.isReduced)
    this.far.container.visible = farShare > 0
    this.far.container.alpha = farShare

    if (current && current !== this.lastSnapshot) {
      this.lastSnapshot = current
      this.crowd.readTick(current, frame.peopleCount, Math.ceil(tick))
    }
    this.roomsView.updateLamps(tick, now, elapsed)
    if (farShare > 0) this.far.draw({ view, rooms: this.rooms, area, tick, night, sky: frame.sky, snapshot: current })
    if (farShare < 1) this.drawNear(view, frame, area)
    else this.crowd.forgetPositions()
    this.showMarks(camera)
    this.marks.showGlow(now, camera.zoom, this.hasMotion)
  }

  private drawNear(view: BuildingView, frame: TowerFrame, area: VisibleArea): void {
    const { previous, current, progress, night } = frame
    this.structure.setLight(night, frame.sky, frame.cloudCover)
    this.structure.glowFinds(frame.now, night, this.hasMotion)
    this.roomsView.hasMotion = this.hasMotion
    this.roomsView.draw(area, night, frame.ticksPerSecond === 0 ? 0 : frame.elapsed)
    this.ruinLife.draw({ view, area, tick: frame.tick, now: frame.now, elapsed: frame.ticksPerSecond === 0 ? 0 : frame.elapsed, night, cloudCover: frame.cloudCover, hasMotion: this.hasMotion })
    this.numbers.clear()
    if (current) {
      this.drawCars(view, previous ?? current, current, progress, night, area)
      this.crowd.draw({
        previous: previous ?? current, current, progress, peopleCount: frame.peopleCount, area, visibleRooms: this.roomsView.visible, night,
        elapsed: frame.ticksPerSecond === 0 ? 0 : frame.elapsed, ticksPerSecond: frame.ticksPerSecond, hasMotion: this.hasMotion, isReduced: frame.camera.isReduced,
        planes: this.planes, marks: this.numbers,
      })
    }
    this.numbers.flush()
  }

  private drawCars(view: BuildingView, previous: Snapshot, current: Snapshot, progress: number, night: number, area: VisibleArea): void {
    const topLevel = view.size.floors + view.size.basements - 1
    this.cars.clear()
    for (const { id, kind, x, carCount } of view.shafts) {
      if (x * CELL_PX > area.right || (x + SHAFTS[kind].width) * CELL_PX < area.left) continue
      const first = id * MAX_CARS_PER_SHAFT
      const cars = Array.from({ length: carCount }, (_, car) => car)
      const hasRiders = (car: number) => this.crowd.hasRiders(first + car)
      // The lit cars go over the dark ones when two of them are close.
      for (const car of [...cars.filter((each) => !hasRiders(each)), ...cars.filter(hasRiders)]) {
        const index = first + car
        const level = previous.carLevel[index] + (current.carLevel[index] - previous.carLevel[index]) * progress
        const y = (topLevel - level) * LEVEL_PX
        if (y > area.bottom || y + LEVEL_PX < area.top) continue
        const isBroken = car >= carCount - (this.status?.brokenCars[id] ?? 0)
        const name = `car.${kind}${isBroken ? '.broken' : this.crowd.hasRiders(index) ? '' : '.empty'}`
        const [day, dark] = [this.atlas.part(`${name}.day`), this.atlas.part(`${name}.night`)]
        if (day && night < 1) this.cars.addPicture(day, x * CELL_PX, y - CAR_ABOVE_PX)
        if (dark && night > 0) this.cars.addPicture(dark, x * CELL_PX, y - CAR_ABOVE_PX, colorOf(1, 1, 1, night))
      }
    }
    this.cars.flush()
  }

  private showMarks({ zoom, farShare }: Camera): void {
    // Corner signs also make way for the people, who move all the time.
    const key = `${this.marksVersion}/${hasCornerSigns(zoom) ? this.statusVersion : ''}/${zoom.toFixed(4)}/${this.marks.hasOwnFarLabels}`
    if (key === this.marksKey) return
    this.marksKey = key
    this.marks.showProblems({
      problems: this.problems, repairs: this.repairs, levels: this.status?.overlayLevels ?? new Uint8Array(0), isTinted: this.status !== undefined && TINTED_OVERLAYS.includes(this.status.overlay), rooms: this.rooms, spans: this.view?.spans ?? [],
      peopleIn: (room) => this.crowd.peopleOnTop(room), zoom, farShare,
    })
  }

  showChoice(selected: Target | undefined, ghost: Ghost | undefined, zoom: number, isNight: boolean): void {
    const area = ghost && this.areaOfGhost(ghost)
    const mark: GhostMark | undefined = ghost && area && { ...area, kind: ghost.isDemolition ? 'demolish' : ghost.isAllowed ? 'build' : 'refused', removed: ghost.removed && this.areaOfGhost({ ...ghost, ...ghost.removed }) }
    const pictures = ghost?.room && usualPictures(this.atlas, ghost.room, this.view?.place)
    const state = isNight ? 'nightOn' : 'dayOn'
    for (const [index, picture] of [pictures?.back[state], pictures?.front?.[state]].entries()) {
      const sprite = this.ghostRoom[index]
      sprite.visible = Boolean(picture && area)
      if (!picture || !area) continue
      sprite.texture = picture.texture
      sprite.position.set(area.x + picture.offsetX, area.y + picture.offsetY)
    }
    this.marks.showChoice(selected && this.areaOf(selected), mark, zoom)
  }

  /** The floors of what is chosen or about to be built stand out. */
  showFloorNumbers(camera: Camera, selected: Target | undefined, ghost: Ghost | undefined, isBuilding: boolean): void {
    if (!this.view) return
    const { size } = this.view
    const area = selected && this.areaOf(selected)
    const floorAt = (y: number) => size.floors - 1 - y / LEVEL_PX
    const chosenFloors = ghost ? [ghost.bottomFloor, ghost.topFloor] : area ? [floorAt(area.y), floorAt(area.y + area.height) + 1] : []
    this.floorNumbers.draw({ view: this.view, camera, chosenFloors, ghost, selectedArea: area, isBuilding, isUnderView: Boolean(this.status?.overlayLevels.length) })
  }

  hideFloorNumbers(): void {
    this.floorNumbers.clear()
  }

  areaOfGhost({ x, width, bottomFloor, topFloor }: Ghost): ScreenRect | undefined {
    return this.view && { x: x * CELL_PX, y: (this.view.size.floors - 1 - topFloor) * LEVEL_PX, width: width * CELL_PX, height: (topFloor - bottomFloor + 1) * LEVEL_PX }
  }

  /** What is built of a floor in one building, in art pixels. */
  areaOfFloor({ level, x }: { level: number; x?: number }): ScreenRect | undefined {
    const { view } = this
    const span = view?.spans[level]?.find(({ start }) => x === undefined || isSameOutline(view, start, x))
    return view && span && { x: span.start * CELL_PX, y: (view.spans.length - 1 - level) * LEVEL_PX, width: (span.end - span.start) * CELL_PX, height: LEVEL_PX }
  }

  /** The area of an item, in art pixels. */
  areaOf({ kind, id }: Target): ScreenRect | undefined {
    if (!this.view) return undefined
    const { size, rooms, shafts, stairs, heaps } = this.view
    const areaOf = (x: number, width: number, bottom: number, top: number) => ({
      x: x * CELL_PX, y: (size.floors + size.basements - 1 - top) * LEVEL_PX, width: width * CELL_PX, height: (top - bottom + 1) * LEVEL_PX,
    })
    if (kind === 'room') {
      const room = rooms.find((other) => other.id === id)
      return room && areaOf(room.x, ROOMS[room.type].width, room.level, room.level + heightOf(room.type) - 1)
    }
    if (kind === 'shaft') {
      const shaft = shafts.find((other) => other.id === id)
      return shaft && areaOf(shaft.x, SHAFTS[shaft.kind].width, shaft.bottom, shaft.top)
    }
    if (kind === 'heap') {
      const heap = heaps?.find((other) => other.id === id)
      return heap && areaOf(heap.x, heap.width, heap.level, heap.level)
    }
    const flight = stairs.find((other) => other.id === id)
    return flight && areaOf(flight.x, STAIRS.width, flight.bottom, flight.bottom + 1)
  }
}
