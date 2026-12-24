import { PUBLICS, SHAFTS } from '../../data/catalog.ts'
import { FIGURES } from '../../data/figures.ts'
import { PersonState, UNITS_PER_CELL } from '../../sim/people.ts'
import {
  MAX_CARS_PER_SHAFT, Y_UNITS_PER_LEVEL, lookKind, lookPatience, lookState, type BuildingView, type ShaftView, type Snapshot,
} from '../../worker/protocol.ts'
import type { Body, Gesture, TowerAtlas } from '../atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX, type Spot } from '../atlas/types.ts'
import { hash } from '../hash.ts'
import type { Layer } from '../layer.ts'
import { addNumber } from '../marks/numbers.ts'
import type { PlacedRoom } from '../placedRooms.ts'
import { isAsleep, type VisibleArea } from '../roomsView.ts'
import { PersonLight } from './light.ts'

const UNIT_PX = CELL_PX / UNITS_PER_CELL
const NOBODY = -1
const NOWHERE = -1
/** In a room that has no free place left. */
const NO_SPOT = -2
const MARGIN_PX = 40
/** Walk to a place inside a room, and catching up with the simulation in corridors. */
const STROLL_PX_PER_SECOND = 150
const CATCH_UP_PX_PER_TICK = 200
/** Further than this, people appear at their place instead of walking there. */
const LONGEST_STROLL_PX = 420
const ACTIVITY_MS = 24_000
const QUEUE_STEP_PX = 17
const QUEUE_FIRST_PX = 14
const QUEUE_PLACES_PER_SIDE = 9
const RIDER_STEP_PX = 17
const CAR_MARGIN_PX = 12
/** What "+12" and a head beside it need. */
const NUMBER_ROOM_PX = 46

/** Beginnings of the names of the spots that are not for everybody. */
const STAFF_SPOT = 'staff'
const CHILD_SPOT = 'child'
const SEATED = ['type', 'chat', 'drink', 'eat', 'read', 'watchTv', 'doze', 'sulk']
const STANDING = ['idle', 'calm', 'talk', 'phone', 'checkWatch']
const WAITING = [['calm', 'idle', 'phone', 'talk'], ['checkWatch', 'checkWatch', 'tired'], ['openArms', 'angry', 'openArms']]

export interface Queue {
  key: string
  level: number
  /** Art pixels, from the first to the last person. */
  left: number
  right: number
  people: number
  impatient: number
  longestWait: number
}

export interface CrowdFrame {
  previous: Snapshot
  current: Snapshot
  /** From the previous snapshot (0) to the current one (1). */
  progress: number
  peopleCount: number
  area: VisibleArea
  visibleRooms: readonly PlacedRoom[]
  /** 0 in full day, 1 in full night. */
  night: number
  /** Milliseconds since the last frame, 0 while the tower is paused. */
  elapsed: number
  ticksPerSecond: number
  hasMotion: boolean
  planes: readonly Layer[]
  marks: Layer
}

interface RoomPlaces {
  room: PlacedRoom
  spots: Spot[]
  /** Indexes of the spots for visitors, in the order in which this room fills. */
  order: number[]
  staff: { spot: Spot; body: Body }[]
  /** Person on each spot. */
  taken: Int32Array
  extra: number
  isAsleep: boolean
  /** Grows when everybody must choose a place again. */
  version: number
}

/** Shafts side by side share their queues. */
interface QueuePlaces {
  key: string
  level: number
  left: number
  right: number
  /** Person at each place; even ones are on the left. */
  taken: number[]
  placesLeft: number
  placesRight: number
  extra: number
}

/** Gives everybody a place, a gesture and a light. Decided from the snapshots only. */
export class Crowd {
  visiblePeople = 0
  private readonly bodies: Body[][]
  private readonly staff: Body[]
  private readonly light = new PersonLight()
  private view: BuildingView | undefined
  private topLevel = 0
  private readonly places = new Map<number, RoomPlaces>()
  private roomAt: (RoomPlaces | undefined)[] = []
  private queueAt: (QueuePlaces | undefined)[] = []
  private shaftAt: (ShaftView | undefined)[] = []
  private readonly queuePlaces = new Map<string, QueuePlaces>()
  private riders = new Map<number, number[]>()
  private clock = 0
  private tick = 0

  /** For each person: the room, queue or car they are in, their place there, and where they are drawn. */
  private roomOf = new Int32Array(0)
  private spotOf = new Int32Array(0)
  private versionOf = new Int32Array(0)
  private queueOf: (QueuePlaces | undefined)[] = []
  private carOf = new Int32Array(0)
  private waitingSince = new Int32Array(0)
  private shownX = new Float32Array(0)

  constructor(atlas: TowerAtlas) {
    this.bodies = [...PUBLICS, ...FIGURES].map((group) => {
      const own = atlas.bodies.filter(({ art }) => art.group === group)
      return own.length > 0 ? own : atlas.bodies.filter(({ art }) => art.group === 'retiree')
    })
    this.staff = atlas.bodies.filter(({ art }) => art.group === 'staff')
  }

  reset(): void {
    this.places.clear()
    this.queuePlaces.clear()
    this.riders.clear()
    this.roomOf = new Int32Array(0)
    this.queueOf = []
  }

  showRooms(rooms: readonly PlacedRoom[], view: BuildingView): void {
    this.view = view
    this.topLevel = view.size.floors + view.size.basements - 1
    const cells = view.size.width * (this.topLevel + 1)
    this.roomAt = new Array(cells)
    this.shaftAt = new Array(cells)
    this.queueAt = new Array(cells)
    const isThere = new Set(rooms.map(({ id }) => id))
    for (const id of this.places.keys()) if (!isThere.has(id)) this.places.delete(id)
    for (const room of rooms) {
      const places = this.places.get(room.id) ?? this.furnish(room)
      places.room = room
      this.places.set(room.id, places)
      for (let level = room.level; level < room.level + room.levels; level++) this.roomAt.fill(places, this.cellIndex(room.cell, level), this.cellIndex(room.cell + room.cells, level))
    }
    this.placeQueues(view)
  }

  private cellIndex(cell: number, level: number): number {
    return level * this.view!.size.width + cell
  }

  private furnish(room: PlacedRoom): RoomPlaces {
    const spots = room.pictures?.art.spots ?? []
    const isForStaff = ({ name }: Spot) => name.startsWith(STAFF_SPOT)
    const order = spots.map((_, index) => index).filter((index) => !isForStaff(spots[index])).sort((a, b) => hash(room.id, a) - hash(room.id, b))
    const staff = this.staff.length === 0 ? [] : spots.filter(isForStaff).map((spot, index) => ({ spot, body: this.staff[(hash(room.id, 7) + index) % this.staff.length] }))
    return { room, spots, order, staff, taken: new Int32Array(spots.length).fill(NOBODY), extra: 0, isAsleep: false, version: 0 }
  }

  private placeQueues({ shafts, slabs }: BuildingView): void {
    const known = new Map(this.queuePlaces)
    this.queuePlaces.clear()
    const sorted = [...shafts].sort((a, b) => a.x - b.x)
    slabs.forEach(({ start, end }, level) => {
      const here = sorted.filter((shaft) => shaft.served[level] && level >= shaft.bottom && level <= shaft.top)
      let group: ShaftView[] = []
      here.forEach((shaft, index) => {
        this.shaftAt.fill(shaft, this.cellIndex(shaft.x, level), this.cellIndex(shaft.x + SHAFTS[shaft.kind].width, level))
        group.push(shaft)
        const right = shaft.x + SHAFTS[shaft.kind].width
        if (here[index + 1]?.x === right) return
        const [left, key] = [group[0].x, `${level}/${group[0].x}`]
        const placesFor = (freeCells: number) => Math.max(0, Math.min(QUEUE_PLACES_PER_SIDE, Math.floor((freeCells * CELL_PX - QUEUE_FIRST_PX) / QUEUE_STEP_PX)))
        const queue = known.get(key) ?? { key, level, left: 0, right: 0, taken: [], placesLeft: 0, placesRight: 0, extra: 0 }
        Object.assign(queue, { left: left * CELL_PX, right: right * CELL_PX, placesLeft: placesFor(left - start), placesRight: placesFor(end - right) })
        this.queuePlaces.set(key, queue)
        this.queueAt.fill(queue, this.cellIndex(left, level), this.cellIndex(right, level))
        group = []
      })
      for (const shaft of sorted) if (level >= shaft.bottom && level <= shaft.top) this.shaftAt.fill(shaft, this.cellIndex(shaft.x, level), this.cellIndex(shaft.x + SHAFTS[shaft.kind].width, level))
    })
  }

  readTick(snapshot: Snapshot, peopleCount: number, tick: number): void {
    if (!this.view) return
    this.tick = tick
    if (this.roomOf.length < snapshot.x.length) this.allocate(snapshot.x.length)
    for (const places of this.places.values()) {
      if (isAsleep(places.room, tick) === places.isAsleep) continue
      places.isAsleep = !places.isAsleep
      this.empty(places)
    }
    for (let person = 0; person < peopleCount; person++) {
      const state = lookState(snapshot.look[person])
      const index = this.cellIndex(Math.floor(snapshot.x[person] / UNITS_PER_CELL), Math.floor(snapshot.y[person] / Y_UNITS_PER_LEVEL))
      const places = state === PersonState.InRoom ? this.roomAt[index] : undefined
      const queue = state === PersonState.Waiting ? this.queueAt[index] : undefined
      // First, while `spotOf` still tells the seat in the car.
      if (state !== PersonState.Riding && this.carOf[person] !== NOWHERE) this.leaveCar(person)
      if (this.roomOf[person] !== (places?.room.id ?? NOWHERE) || (places && (this.versionOf[person] !== places.version || this.spotOf[person] === NO_SPOT))) this.enterRoom(person, places, lookKind(snapshot.look[person]))
      if (this.queueOf[person] !== queue || (queue && this.spotOf[person] === NO_SPOT)) this.joinQueue(person, queue)
      if (state === PersonState.Riding) this.board(person, snapshot, index)
      if (state === PersonState.Outside || state === PersonState.Free) this.shownX[person] = NaN
    }
    for (const riders of this.riders.values()) this.closeRanks(riders)
  }

  /** Somebody hidden behind the others takes a place left free in front. */
  private closeRanks(riders: number[]): void {
    for (let seat = 0; seat < riders.length; seat++) {
      if (riders[seat] !== NOBODY) continue
      const last = riders.pop()!
      if (seat === riders.length) return
      riders[seat] = last
      this.spotOf[last] = seat
      while (riders.at(-1) === NOBODY) riders.pop()
    }
  }

  private allocate(capacity: number): void {
    this.roomOf = new Int32Array(capacity).fill(NOWHERE)
    this.spotOf = new Int32Array(capacity).fill(NO_SPOT)
    this.versionOf = new Int32Array(capacity)
    this.queueOf = new Array(capacity)
    this.carOf = new Int32Array(capacity).fill(NOWHERE)
    this.waitingSince = new Int32Array(capacity)
    this.shownX = new Float32Array(capacity).fill(NaN)
  }

  private empty(places: RoomPlaces): void {
    places.taken.fill(NOBODY)
    places.extra = 0
    places.version++
  }

  private enterRoom(person: number, places: RoomPlaces | undefined, kind: number): void {
    const before = this.places.get(this.roomOf[person])
    if (before && this.versionOf[person] === before.version) {
      if (this.spotOf[person] === NO_SPOT) before.extra--
      else if (before.taken[this.spotOf[person]] === person) before.taken[this.spotOf[person]] = NOBODY
    }
    this.roomOf[person] = places?.room.id ?? NOWHERE
    if (!places) return
    this.versionOf[person] = places.version
    const spot = this.freeSpot(places, this.bodyOf(person, kind).art.isChild)
    this.spotOf[person] = spot
    if (spot === NO_SPOT) places.extra++
    else places.taken[spot] = person
  }

  /** Awake, children take the spots made for them, adults leave them free as long as there are others. */
  private freeSpot({ order, taken, spots, isAsleep }: RoomPlaces, isChild: boolean): number {
    const isFree = (index: number) => taken[index] === NOBODY
    const isBed = (index: number) => spots[index].activities.includes('sleep')
    if (isAsleep) return order.find((index) => isFree(index) && isBed(index)) ?? NO_SPOT
    const isWaking = (index: number) => spots[index].activities.some((name) => name !== 'sleep')
    const suits = (index: number) => spots[index].name.startsWith(CHILD_SPOT) === isChild
    const free = order.filter((index) => isFree(index) && isWaking(index))
    return free.find(suits) ?? free[0] ?? order.find(isFree) ?? NO_SPOT
  }

  private joinQueue(person: number, queue: QueuePlaces | undefined): void {
    const before = this.queueOf[person]
    if (before) {
      const place = before.taken.indexOf(person)
      if (place === -1) before.extra = Math.max(0, before.extra - 1)
      else before.taken[place] = NOBODY
    }
    if (queue !== before) this.waitingSince[person] = this.tick
    this.queueOf[person] = queue
    if (!queue) return
    this.spotOf[person] = NO_SPOT
    for (let place = 0; place < QUEUE_PLACES_PER_SIDE * 2; place++) {
      const isInside = Math.floor(place / 2) < (place % 2 === 0 ? queue.placesLeft : queue.placesRight)
      if (!isInside || (queue.taken[place] ?? NOBODY) !== NOBODY) continue
      queue.taken[place] = person
      this.spotOf[person] = place
      return
    }
    queue.extra++
  }

  private board(person: number, { carLevel, y }: Snapshot, index: number): void {
    const level = Math.floor(y[person] / Y_UNITS_PER_LEVEL)
    if (this.carOf[person] !== NOWHERE && carLevel[this.carOf[person]] === level) return
    if (this.carOf[person] !== NOWHERE) this.leaveCar(person)
    const shaft = this.shaftAt[index]
    if (!shaft) return
    for (let car = shaft.id * MAX_CARS_PER_SHAFT; car < shaft.id * MAX_CARS_PER_SHAFT + shaft.carCount; car++) {
      if (carLevel[car] !== level) continue
      const riders = this.riders.get(car) ?? []
      const free = riders.indexOf(NOBODY)
      const seat = free === -1 ? riders.length : free
      riders[seat] = person
      this.riders.set(car, riders)
      this.carOf[person] = car
      this.spotOf[person] = seat
      return
    }
  }

  private leaveCar(person: number): void {
    const riders = this.riders.get(this.carOf[person])
    if (riders && riders[this.spotOf[person]] === person) riders[this.spotOf[person]] = NOBODY
    this.carOf[person] = NOWHERE
  }

  draw(frame: CrowdFrame): void {
    for (const layer of frame.planes) layer.clear()
    this.visiblePeople = 0
    if (this.view && this.roomOf.length > 0) {
      this.clock += frame.elapsed
      this.light.setNight(frame.night)
      for (const room of frame.visibleRooms) this.light.setRoom(room)
      this.drawPeople(frame)
      this.drawRoomExtras(frame)
      this.drawQueueExtras(frame)
      this.drawCarExtras(frame)
    }
    for (const layer of frame.planes) layer.flush()
  }

  private drawPeople(frame: CrowdFrame): void {
    const { previous, current, progress, peopleCount, area, elapsed, ticksPerSecond } = frame
    const [left, right, top, bottom] = [area.left - MARGIN_PX, area.right + MARGIN_PX, area.top - MARGIN_PX, area.bottom + MARGIN_PX]
    const strollStep = (STROLL_PX_PER_SECOND * elapsed) / 1000
    const catchUpStep = Math.max(strollStep, (CATCH_UP_PX_PER_TICK * ticksPerSecond * elapsed) / 1000)
    for (let person = 0; person < peopleCount; person++) {
      const look = current.look[person]
      const state = lookState(look)
      if (state === PersonState.Outside || state === PersonState.Free) continue
      const previousState = lookState(previous.look[person])
      const isNew = previousState === PersonState.Outside || previousState === PersonState.Free
      const share = isNew ? 1 : progress
      const level = (previous.y[person] + (current.y[person] - previous.y[person]) * share) / Y_UNITS_PER_LEVEL
      const floorY = (this.topLevel - level) * LEVEL_PX + ROOM_PX
      if (floorY < top || floorY - LEVEL_PX > bottom) {
        this.shownX[person] = NaN
        continue
      }
      const x = (previous.x[person] + (current.x[person] - previous.x[person]) * share) * UNIT_PX
      if (x < left - LONGEST_STROLL_PX || x > right + LONGEST_STROLL_PX) {
        this.shownX[person] = NaN
        continue
      }
      const kind = lookKind(look)
      const body = this.bodyOf(person, kind)
      if (state === PersonState.InRoom) this.drawInRoom(person, body, frame, strollStep)
      else if (state === PersonState.Waiting) this.drawWaiting(person, body, lookPatience(look), floorY, frame, catchUpStep)
      else if (state === PersonState.Riding) this.drawRiding(person, body, floorY, frame)
      else if (state === PersonState.Climbing) {
        const climbed = level - Math.floor(level)
        this.shownX[person] = x + climbed * CELL_PX * 2
        this.drawBody(frame, 1, body, 'walk', person, this.shownX[person], floorY, current.y[person] >= previous.y[person] ? 1 : -1, this.light.outside)
      } else {
        const direction = this.moveTowards(person, x, catchUpStep)
        const facing = direction !== 0 ? direction : hash(person, 3) % 2 === 0 ? 1 : -1
        const isMoving = direction !== 0 || previous.x[person] !== current.x[person]
        this.drawBody(frame, 2, body, isMoving ? 'walk' : 'idle', person, this.shownX[person], floorY, facing, this.light.outside)
      }
    }
  }

  private bodyOf(person: number, kind: number): Body {
    const choices = this.bodies[kind]
    return choices[hash(person, kind) % choices.length]
  }

  /** Moves what is drawn towards where the person is. Returns the direction, or 0 once there. */
  private moveTowards(person: number, x: number, step: number): number {
    const shown = this.shownX[person]
    const distance = x - shown
    if (Number.isNaN(shown) || Math.abs(distance) <= step || Math.abs(distance) > LONGEST_STROLL_PX) {
      this.shownX[person] = x
      return Math.abs(distance) > 0.5 && Math.abs(distance) <= step ? Math.sign(distance) : 0
    }
    this.shownX[person] = shown + Math.sign(distance) * step
    return Math.sign(distance)
  }

  private drawInRoom(person: number, body: Body, frame: CrowdFrame, step: number): void {
    const places = this.places.get(this.roomOf[person])
    const index = this.spotOf[person]
    if (!places || index === NO_SPOT) return
    const { room, spots, isAsleep } = places
    const spot = spots[index]
    const target = room.x + spot.x
    const direction = this.moveTowards(person, target, step)
    const color = this.light.inRoom(room, this.shownX[person] - room.x)
    if (direction !== 0 && step > 0) {
      this.drawBody(frame, spot.plane, body, 'walk', person, this.shownX[person], room.y + room.height - LEVEL_PX + ROOM_PX, direction, color)
      return
    }
    const turn = Math.floor((this.clock + (hash(person, 5) % ACTIVITY_MS)) / ACTIVITY_MS)
    const wanted = isAsleep ? 'sleep' : awakeActivity(spot, hash(person, turn))
    this.drawBody(frame, spot.plane, body, wanted, person, target, room.y + spot.y, spot.facing, color)
  }

  private drawWaiting(person: number, body: Body, patience: number, floorY: number, frame: CrowdFrame, step: number): void {
    const queue = this.queueOf[person]
    const place = this.spotOf[person]
    if (!queue || place === NO_SPOT) return
    const side = place % 2 === 0 ? -1 : 1
    const distance = QUEUE_FIRST_PX + Math.floor(place / 2) * QUEUE_STEP_PX + (hash(place, queue.level) % 5)
    const direction = this.moveTowards(person, side < 0 ? queue.left - distance : queue.right + distance, step)
    const choices = WAITING[patience]
    const activity = direction !== 0 ? 'walk' : choices[hash(person, 11) % choices.length]
    this.drawBody(frame, 2, body, activity, person, this.shownX[person], floorY, direction !== 0 ? direction : -side, this.light.outside)
  }

  private drawRiding(person: number, body: Body, floorY: number, frame: CrowdFrame): void {
    const shaft = this.shaftAt[this.cellIndex(Math.floor(frame.current.x[person] / UNITS_PER_CELL), Math.floor(frame.current.y[person] / Y_UNITS_PER_LEVEL))]
    const seat = this.spotOf[person]
    if (!shaft || this.carOf[person] === NOWHERE || seat >= ridersShown(shaft)) return
    const x = shaft.x * CELL_PX + CAR_MARGIN_PX + 3 + seat * RIDER_STEP_PX
    this.shownX[person] = x
    this.drawBody(frame, 1, body, STANDING[hash(person, 13) % 3], person, x, floorY, hash(person, seat) % 2 === 0 ? 1 : -1, this.light.inCar)
  }

  private drawBody({ planes, area, hasMotion }: CrowdFrame, plane: number, body: Body, activity: string, person: number, x: number, y: number, facing: number, color: number): void {
    if (x < area.left - MARGIN_PX || x > area.right + MARGIN_PX) return
    const gesture = gestureOf(body, activity)
    const phase = hash(person, 17) % gesture.length
    const picture = gesture.pictures[hasMotion ? pictureAt(gesture, (this.clock + phase) % gesture.length) : 0]
    const { anchorX, anchorY } = gesture
    if (facing < 0) planes[plane].add(picture.texture, Math.round(x) - anchorX + picture.offsetX, Math.round(y) - anchorY + picture.offsetY, color)
    else planes[plane].add(picture.mirrored, Math.round(x) + anchorX - picture.offsetX - picture.width, Math.round(y) - anchorY + picture.offsetY, color)
    this.visiblePeople++
  }

  private drawRoomExtras(frame: CrowdFrame): void {
    for (const { id, x, y, width, lamp } of frame.visibleRooms) {
      const places = this.places.get(id)
      if (!places) continue
      if (places.extra > 0 && !places.isAsleep) {
        const everybody = [...this.peopleIn(id), ...places.staff.map(({ spot }) => spot.x)]
        const isLeftTaken = everybody.some((person) => person < NUMBER_ROOM_PX)
        addNumber(frame.marks, `+${places.extra}`, isLeftTaken ? x + width - 32 : x + 4, y + 4)
      }
      if (lamp < 0.5) continue
      places.staff.forEach(({ spot, body }, index) => {
        this.drawBody(frame, spot.plane, body, spot.activities[0], id * 31 + index, x + spot.x, y + spot.y, spot.facing, this.light.inRoom(places.room, spot.x))
      })
    }
  }

  private drawQueueExtras({ marks, area }: CrowdFrame): void {
    for (const { extra, level, right, placesRight } of this.queuePlaces.values()) {
      const y = (this.topLevel - level) * LEVEL_PX
      if (extra > 0 && y < area.bottom && y + LEVEL_PX > area.top) addNumber(marks, `+${extra}`, right + QUEUE_FIRST_PX + placesRight * QUEUE_STEP_PX - 8, y + 6)
    }
  }

  private drawCarExtras({ previous, current, progress, marks, area }: CrowdFrame): void {
    for (const { id, x, kind, carCount } of this.view!.shafts) {
      for (let car = id * MAX_CARS_PER_SHAFT; car < id * MAX_CARS_PER_SHAFT + carCount; car++) {
        const extra = (this.riders.get(car)?.length ?? 0) - ridersShown({ kind })
        if (extra <= 0) continue
        const level = previous.carLevel[car] + (current.carLevel[car] - previous.carLevel[car]) * progress
        const y = (this.topLevel - level) * LEVEL_PX
        if (y < area.bottom && y + LEVEL_PX > area.top) addNumber(marks, `+${extra}`, (x + SHAFTS[kind].width) * CELL_PX - 24, y + 5)
      }
    }
  }

  queues(): Queue[] {
    const queues: Queue[] = []
    for (const { key, level, taken, left, right, extra } of this.queuePlaces.values()) {
      const waiting = taken.filter((person) => person !== NOBODY && person !== undefined)
      if (waiting.length === 0) continue
      const waits = waiting.map((person) => this.tick - this.waitingSince[person])
      const furthest = (side: number) => Math.max(-1, ...taken.map((person, place) => (person !== NOBODY && person !== undefined && place % 2 === side ? Math.floor(place / 2) : -1)))
      // The longer side stands for the whole queue: a frame around both would mostly hold the shafts.
      const isOnLeft = furthest(0) >= furthest(1)
      const reach = QUEUE_FIRST_PX + (furthest(isOnLeft ? 0 : 1) + 1) * QUEUE_STEP_PX
      queues.push({
        key, level, left: isOnLeft ? left - reach : right, right: isOnLeft ? left : right + reach, people: waiting.length + extra,
        impatient: waits.filter((wait) => wait > 5).length, longestWait: Math.max(...waits),
      })
    }
    return queues
  }

  hasRiders(car: number): boolean {
    return (this.riders.get(car)?.length ?? 0) > 0
  }

  peopleIn(room: number): number[] {
    const places = this.places.get(room)
    if (!places) return []
    return places.spots.filter((_, index) => places.taken[index] !== NOBODY).map(({ x }) => x)
  }
}

const ridersShown = ({ kind }: { kind: ShaftView['kind'] }) =>
  Math.floor((SHAFTS[kind].width * CELL_PX - CAR_MARGIN_PX * 2) / RIDER_STEP_PX) + 1

function awakeActivity({ activities }: Spot, choice: number): string {
  const awake = activities.filter((name) => name !== 'sleep')
  return awake[choice % awake.length] ?? 'idle'
}

/** The gesture itself, or another one in the same posture when this body has not learnt it. */
function gestureOf({ gestures }: Body, activity: string): Gesture {
  const known = gestures.get(activity)
  if (known) return known
  const alike = (SEATED.includes(activity) ? SEATED : STANDING).find((name) => gestures.has(name))
  return gestures.get(alike ?? '') ?? gestures.values().next().value!
}

function pictureAt({ ends }: Gesture, time: number): number {
  let index = 0
  while (index < ends.length - 1 && time >= ends[index]) index++
  return index
}
