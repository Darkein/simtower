import { Container, Graphics, Particle, ParticleContainer, Sprite, Text, TilingSprite } from 'pixi.js'
import { PUBLICS, ROOMS, SHAFTS, STAIRS, roomSpec, type RoomType } from '../data/catalog.ts'
import { heightOf } from '../sim/building.ts'
import type { Target } from '../sim/commands.ts'
import { PersonState, UNITS_PER_CELL } from '../sim/people.ts'
import { at, timeOfDay } from '../sim/time.ts'
import {
  MAX_CARS_PER_SHAFT, RoomFlag, Y_UNITS_PER_LEVEL, lookKind, lookPatience, lookState, type BuildingView, type GameStatus,
  type Snapshot,
} from '../worker/protocol.ts'
import { IDLE_FRAME, PERSON_HEIGHT_PX, PERSON_VARIANTS, PERSON_WIDTH_PX } from './art/people.ts'
import { CELL_PX, LEVEL_PX, ROOM_VARIANTS, type RoomLook } from './art/rooms.ts'
import { drawEdge, drawRoof, drawSlab, drawStairs } from './art/structure.ts'
import type { Camera } from './camera.ts'
import { darkness, nightTint } from './placeView.ts'
import { PersonTextures, cachedTexture, carTexture, dirtTexture, roomTexture, shaftTexture, siteTexture } from './textures.ts'

const UNIT_PX = CELL_PX / UNITS_PER_CELL
const FLOOR_THICKNESS_PX = 2
const WALK_FRAME_PX = 6
const ANIMATION_MS = 600
const EDGE_PX = 6
const ROOF_BASE_PX = 34
const OVERLAY_STYLES = [undefined, { color: 0x6aa35a, sign: '+' }, { color: 0xf2b542, sign: '~' }, { color: 0xd9604f, sign: '!' }]

interface RoomSprite {
  id: number
  type: RoomType
  variant: number
  sprite: Sprite
  dirt: Sprite
}

/** Where the mouse would build, in cells and floors. */
export interface Ghost {
  x: number
  width: number
  bottomFloor: number
  topFloor: number
  isAllowed: boolean
  room?: RoomType
}

export class TowerView {
  readonly world = new Container()
  visiblePeople = 0
  hasMotion = true
  private readonly structure = new Container()
  private readonly rooms = new Container()
  private readonly cars = new Container()
  private readonly people: ParticleContainer
  private readonly overlay = new Container()
  private readonly marks = new Graphics()
  private readonly ghostRoom = new Sprite()
  private readonly particles: Particle[] = []
  private readonly personTextures = new PersonTextures()
  private view: BuildingView | undefined
  private roomSprites: RoomSprite[] = []
  private carSprites: { sprite: Sprite; index: number; kind: keyof typeof SHAFTS; car: number; carCount: number; shaft: number }[] = []
  private levels = 0

  constructor() {
    this.people = new ParticleContainer({
      texture: this.personTextures.get(0, 0, 0, 0, false),
      dynamicProperties: { position: true, uvs: true, vertex: false, rotation: false, color: false },
    })
    this.ghostRoom.alpha = 0.7
    this.world.addChild(this.structure, this.rooms, this.cars, this.people, this.overlay, this.ghostRoom, this.marks)
  }

  showBuilding(view: BuildingView): void {
    this.view = view
    this.levels = view.size.floors + view.size.basements
    this.showStructure(view)
    this.rooms.removeChildren().forEach((child) => child.destroy())
    this.roomSprites = view.rooms.map(({ id, type, x, level }) => {
      const variant = id % ROOM_VARIANTS
      const sprite = new Sprite(roomTexture(type, 'calm', variant))
      const dirt = new Sprite(dirtTexture(type))
      sprite.position.set(x * CELL_PX, this.topOf(level + heightOf(type) - 1))
      dirt.position.copyFrom(sprite.position)
      dirt.visible = false
      this.rooms.addChild(sprite, dirt)
      return { id, type, variant, sprite, dirt }
    })
    this.cars.removeChildren().forEach((child) => child.destroy())
    this.carSprites = view.shafts.flatMap(({ id, kind, x, carCount }) =>
      Array.from({ length: carCount }, (_, car) => {
        const sprite = new Sprite(carTexture(kind, false))
        sprite.x = x * CELL_PX
        this.cars.addChild(sprite)
        return { sprite, index: id * MAX_CARS_PER_SHAFT + car, kind, car, carCount, shaft: id }
      }),
    )
  }

  private showStructure(view: BuildingView): void {
    this.structure.removeChildren().forEach((child) => child.destroy())
    const add = (sprite: Sprite | TilingSprite, x: number, y: number) => {
      sprite.position.set(x, y)
      this.structure.addChild(sprite)
    }
    const groundLevel = view.size.basements
    view.slabs.forEach(({ start, end }, level) => {
      if (end <= start) return
      const isUnderground = level < groundLevel
      const texture = cachedTexture(`slab/${isUnderground}`, () => drawSlab(isUnderground))
      add(new TilingSprite({ texture, width: (end - start) * CELL_PX, height: LEVEL_PX }), start * CELL_PX, this.topOf(level))
      if (isUnderground) return
      const edge = cachedTexture('edge', drawEdge)
      add(new Sprite(edge), start * CELL_PX - EDGE_PX, this.topOf(level))
      const right = new Sprite(edge)
      right.scale.x = -1
      add(right, end * CELL_PX + EDGE_PX, this.topOf(level))
      this.addRoof(view, level, start, end, add)
    })
    for (const { kind, x, bottom, top, served } of view.shafts) {
      for (let level = bottom; level <= top; level++) add(new Sprite(shaftTexture(kind, served[level])), x * CELL_PX, this.topOf(level))
    }
    for (const { x, bottom } of view.stairs) add(new Sprite(cachedTexture('stairs', drawStairs)), x * CELL_PX, this.topOf(bottom + 1))
  }

  /** Covers the parts of a floor that have nothing above them. */
  private addRoof(view: BuildingView, level: number, start: number, end: number, add: (sprite: Sprite, x: number, y: number) => void): void {
    const above = view.slabs[level + 1]
    const hasAbove = above && above.end > above.start
    const open: [number, number][] = hasAbove ? [[start, above.start], [above.end, end]] : [[start, end]]
    for (const [from, to] of open) {
      if (to <= from) continue
      add(new Sprite(cachedTexture(`roof/${to - from}`, () => drawRoof(to - from))), from * CELL_PX - EDGE_PX, this.topOf(level) - ROOF_BASE_PX)
    }
  }

  private topOf(level: number): number {
    return (this.levels - 1 - level) * LEVEL_PX
  }

  /** Room states change a few times per second at most, people move at every frame. */
  showStatus({ roomLooks, overlayLevels, brokenCars, tick, project, isFinished }: GameStatus, now: number): void {
    const time = timeOfDay(tick)
    const isNight = time >= at(21) || time < at(6, 30)
    const isAnimated = this.hasMotion && Math.floor(now / ANIMATION_MS) % 2 === 1
    for (const { id, type, variant, sprite, dirt } of this.roomSprites) {
      const flags = roomLooks[id]
      const isSite = type === project?.room && !isFinished
      sprite.texture = isSite ? siteTexture(type, project.days) : roomTexture(type, lookOf(type, flags, isNight, isSleepTime(tick), isAnimated), variant)
      dirt.visible = (flags & RoomFlag.Dirty) !== 0
    }
    for (const car of this.carSprites) {
      car.sprite.texture = carTexture(car.kind, car.car >= car.carCount - brokenCars[car.shaft])
    }
    this.showOverlay(overlayLevels)
  }

  private showOverlay(levels: Uint8Array): void {
    this.overlay.removeChildren().forEach((child) => child.destroy())
    if (levels.length === 0) return
    const veil = new Graphics()
    this.overlay.addChild(veil)
    for (const { id, type, sprite } of this.roomSprites) {
      const style = OVERLAY_STYLES[levels[id]]
      const width = ROOMS[type].width * CELL_PX
      const height = heightOf(type) * LEVEL_PX
      veil.rect(sprite.x, sprite.y, width, height).fill({ color: style?.color ?? 0x443f5e, alpha: style ? 0.55 : 0.75 })
      if (!style) continue
      const sign = new Text({ text: style.sign, style: { fontFamily: 'system-ui', fontSize: 40, fontWeight: '800', fill: '#fffaf0' } })
      sign.scale.set(0.5)
      sign.anchor.set(0.5)
      sign.position.set(sprite.x + width / 2, sprite.y + height / 2)
      this.overlay.addChild(sign)
    }
  }

  showMarks(selected: Target | undefined, ghost: Ghost | undefined): void {
    this.marks.clear()
    this.ghostRoom.visible = false
    if (!this.view) return
    const area = selected && this.areaOf(selected)
    if (area) this.marks.rect(area.x - 1, area.y - 1, area.width + 2, area.height + 2).stroke({ color: '#ffe95c', width: 2 })
    if (!ghost) return
    const y = (this.view.size.floors - 1 - ghost.topFloor) * LEVEL_PX
    const height = (ghost.topFloor - ghost.bottomFloor + 1) * LEVEL_PX
    const color = ghost.isAllowed ? '#a9cc6e' : '#d9604f'
    if (ghost.room) {
      this.ghostRoom.texture = roomTexture(ghost.room, 'calm', 0)
      this.ghostRoom.position.set(ghost.x * CELL_PX, y)
      this.ghostRoom.visible = true
    }
    this.marks.rect(ghost.x * CELL_PX, y, ghost.width * CELL_PX, height).fill({ color, alpha: 0.3 }).stroke({ color, width: 2 })
    if (ghost.isAllowed) return
    const right = (ghost.x + ghost.width) * CELL_PX
    this.marks.moveTo(ghost.x * CELL_PX, y).lineTo(right, y + height).moveTo(right, y).lineTo(ghost.x * CELL_PX, y + height).stroke({ color, width: 2 })
  }

  private areaOf({ kind, id }: Target): { x: number; y: number; width: number; height: number } | undefined {
    const { rooms, shafts, stairs } = this.view!
    if (kind === 'room') {
      const room = rooms.find((other) => other.id === id)
      return room && { x: room.x * CELL_PX, y: this.topOf(room.level + heightOf(room.type) - 1), width: ROOMS[room.type].width * CELL_PX, height: heightOf(room.type) * LEVEL_PX }
    }
    if (kind === 'shaft') {
      const shaft = shafts.find((other) => other.id === id)
      return shaft && {
        x: shaft.x * CELL_PX, y: this.topOf(shaft.top), width: SHAFTS[shaft.kind].width * CELL_PX, height: (shaft.top - shaft.bottom + 1) * LEVEL_PX,
      }
    }
    const flight = stairs.find((other) => other.id === id)
    return flight && { x: flight.x * CELL_PX, y: this.topOf(flight.bottom + 1), width: STAIRS.width * CELL_PX, height: LEVEL_PX * 2 }
  }

  /** Draws the state between two ticks; progress goes from 0 (previous) to 1 (current). */
  update(previous: Snapshot, current: Snapshot, peopleCount: number, progress: number, camera: Camera, tick: number): void {
    if (!this.view) return
    camera.applyTo(this.world)
    this.cullRooms(camera)
    this.structure.tint = nightTint(darkness(tick))
    const topLevel = this.levels - 1

    for (const { sprite, index } of this.carSprites) {
      const level = mix(previous.carLevel[index], current.carLevel[index], progress)
      sprite.y = (topLevel - level) * LEVEL_PX
    }

    const isAsleep = isSleepTime(tick)
    const left = camera.x - PERSON_WIDTH_PX
    const right = camera.x + camera.viewWidth
    const highest = camera.y - PERSON_HEIGHT_PX
    const lowest = camera.y + camera.viewHeight
    const shown = this.people.particleChildren as Particle[]
    let count = 0
    for (let person = 0; person < peopleCount; person++) {
      const look = current.look[person]
      const state = lookState(look)
      if (state === PersonState.Outside || state === PersonState.Free) continue
      if (isAsleep && state === PersonState.InRoom && lookKind(look) < PUBLICS.length) continue
      const previousState = lookState(previous.look[person])
      const wasOutside = previousState === PersonState.Outside || previousState === PersonState.Free
      const personProgress = wasOutside ? 1 : progress
      const x = mix(previous.x[person], current.x[person], personProgress) * UNIT_PX
      if (x < left || x > right) continue
      const level = mix(previous.y[person], current.y[person], personProgress) / Y_UNITS_PER_LEVEL
      const y = (topLevel - level + 1) * LEVEL_PX - PERSON_HEIGHT_PX - FLOOR_THICKNESS_PX
      if (y < highest || y > lowest) continue

      const isMoving = state === PersonState.Walking || state === PersonState.Climbing
      const frame = isMoving ? Math.floor((x + y) / WALK_FRAME_PX) & 3 : IDLE_FRAME
      const direction = current.x[person] - previous.x[person]
      const isFacingLeft = direction < 0 || (direction === 0 && person % 2 === 1)
      const texture = this.personTextures.get(lookKind(look), person % PERSON_VARIANTS, lookPatience(look), frame, isFacingLeft)
      const particle = (this.particles[count] ??= new Particle({ texture }))
      particle.x = Math.round(x)
      particle.y = Math.round(y)
      particle.texture = texture
      shown[count++] = particle
    }
    shown.length = count
    this.people.update()
    this.visiblePeople = count
  }

  private cullRooms(camera: Camera): void {
    for (const { sprite, type } of this.roomSprites) {
      sprite.visible =
        sprite.x < camera.x + camera.viewWidth &&
        sprite.x + ROOMS[type].width * CELL_PX > camera.x &&
        sprite.y < camera.y + camera.viewHeight &&
        sprite.y + heightOf(type) * LEVEL_PX > camera.y
    }
  }
}

function isSleepTime(tick: number): boolean {
  const time = timeOfDay(tick)
  return time >= at(23) || time < at(6)
}

function lookOf(type: RoomType, flags: number, isNight: boolean, isAsleep: boolean, isAnimated: boolean): RoomLook {
  const { use } = roomSpec(type)
  const isActive = (flags & RoomFlag.Present) !== 0 && !isAsleep
  if (flags & (RoomFlag.Closed | RoomFlag.Unreachable)) return use === 'rental' ? 'vacant' : 'night'
  if (!(flags & RoomFlag.Occupied)) return use === 'hotel' && isNight ? 'night' : 'vacant'
  if (isActive || type === 'hall' || type === 'security' || type === 'technical') return isAnimated ? 'busy2' : 'busy1'
  return isNight ? 'night' : 'calm'
}

const mix = (from: number, to: number, progress: number) => from + (to - from) * progress
