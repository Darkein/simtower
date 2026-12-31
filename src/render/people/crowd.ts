import type { Texture } from 'pixi.js'
import { PUBLICS, SHAFTS, STAIRS, type Public, type RoomType } from '../../data/catalog.ts'
import { FIGURES } from '../../data/figures.ts'
import { JOBS, TEAMS, type Job } from '../../data/staff.ts'
import { nearestOutline } from '../../sim/outlines.ts'
import { PersonState, UNITS_PER_CELL } from '../../sim/people.ts'
import {
  CHILD_KIND, MAX_CARS_PER_SHAFT, NO_MOOD, RoomFlag, STAFF_KIND, UNHAPPY_UNDER, Y_UNITS_PER_LEVEL, lookKind, lookPatience, lookState, type BuildingView, type GameStatus, type ShaftView, type Snapshot,
} from '../../worker/protocol.ts'
import type { Body, Gesture, TowerAtlas } from '../atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX, type Spot } from '../atlas/types.ts'
import { hash } from '../hash.ts'
import { colorFrom, type Layer } from '../layer.ts'
import { addNumber } from '../marks/numbers.ts'
import type { PlacedRoom } from '../placedRooms.ts'
import { isAsleep, type VisibleArea } from '../roomsView.ts'
import { Casting } from './casting.ts'
import { PersonLight, faded } from './light.ts'
import { gesturesFor, postureOf } from './postures.ts'
import {
  ENTER_PX_PER_SECOND, MUSICIANS, SAME_FLOOR_PX, STROLL_PX_PER_SECOND, chooseBody, gestureOfStaff, hireStaff, isSameArea, isSkilled, memberAt, moveStaff, type StaffMember,
} from './staff.ts'

const UNIT_PX = CELL_PX / UNITS_PER_CELL
const NOBODY = -1
const NOWHERE = -1
/** In a room that has no free place left. */
const NO_SPOT = -2
/** At a place of the team: `RoomPlaces.staff` tells which one. */
const AT_POST = -3
const NUMBER_HEIGHT_PX = 20
const MARGIN_PX = 40
/** Catching up with the simulation in corridors. */
const CATCH_UP_PX_PER_TICK = 200
/** Further than this, people appear at their place instead of walking there. */
const LONGEST_WALK_PX = 420
/** The places kept in 32 bits are this close to the exact ones. */
const ROUNDING_PX = 0.01
/** Its people count as standing on its lowest floor, wherever they are drawn. */
const TALLEST_ROOM_LEVELS = 3
const ACTIVITY_MS = 24_000
const WAITING_ACTIVITY_MS = 9000
/** How often people in a room think of going elsewhere in it, and the share of them who do. */
const STROLL_MS = 60_000
const STROLL_PERCENT = { standing: 45, seated: 15 }
const CHILDREN_PERCENT = 70
/** Rooms further apart than this are not neighbours. */
const NEIGHBOUR_CELLS = 6
/** Closer than this, people hide each other. */
const ELBOW_ROOM_PX = 15
/** A child walks behind the parent, and stands on their other side in queues and cars. */
const CHILD_BEHIND_PX = 11
const CHILD_BESIDE_PX = 8
const QUEUE_STEP_PX = 17
const HALF_BODY_PX = 12
const QUEUE_FIRST_PX = 14
const QUEUE_PLACES_PER_SIDE = 9
/** From the left of an entrance hall: the simulation puts there everybody after the sixth, and only their number is shown. */
const LINE_END_PX = 160
const LINE_NUMBER_PX = 132
/** On the floor in front of the desk: lower, shoes would be over the slab. */
const LINE_Y_PX = 57
/** The people who wait for an elevator leave these cells of an entrance hall to the line and to the desk. */
const LINE_CELLS = { from: 4, to: 10 }
const RIDER_STEP_PX = 17
const CAR_MARGIN_PX = 12
/** At the edge of a room of several floors, people vanish over this distance: its upper levels have no floor. */
const EDGE_FADE_PX = 16
/** From the floor of a corridor to a place at the back of a room. More than that is a bed or another storey: people appear there. */
const LONGEST_STEP_UP_PX = 12
/** What "+12" and a head beside it need. */
const NUMBER_ROOM_PX = 46

/** Beginnings of the names of the spots that are not for everybody. */
const STAFF_SPOT = 'staff'
const PICKET_SPOT = 'picket'
const CHILD_SPOT = 'child'
const STAGE_SPOTS = ['actor', 'singer']
const WALK = ['walk']
const STANDING = ['idle', 'calm', 'idleFront']
const RIDING = ['idle', 'calm', 'idleFront', 'phone', 'checkWatch']
/** By patience. */
const WAITING = [['calm', 'idle', 'phone', 'talk', 'listen', 'idleFront'], ['checkWatch', 'checkWatch', 'tired'], ['openArms', 'angry', 'openArms']]
/** Away from their own room. */
const AT_WORK: Partial<Record<Job, string[]>> = { cleaner: ['sweep'], technician: ['repair', 'repairHigh'], guard: ['openArms', 'talk', 'calm'] }
const AT_SHAFT = ['repair']
/** So much of a technician stands in the opening of a broken elevator. */
const REPAIR_REACH_PX = 6
const CHILD_WALK = ['trot']
const CHILD_WAIT = ['wait']
const FAMILY = PUBLICS.indexOf('family')
/** The only one who stays in an entrance hall without waiting there. */
const ODETTE_KIND = PUBLICS.length + FIGURES.indexOf('odette')
/** At the desks and on the floors of the rooms without a team of their own. */
const DECOR_JOBS: readonly Job[] = ['guard', 'receptionist', 'server', 'clerk']

/** In a room where people are well, or not, some show it: moods go from 0 to 100. */
const HAPPY_FROM = 80
const MOOD_PERCENT = 35
const HAPPY = { standing: ['happy'], seated: ['sitHappy'] }
const UNHAPPY = { standing: ['tired', 'angry'], seated: ['sitTired', 'sulk'] }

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
  /** The people are drawn at half a device pixel per art pixel: small gestures cannot be seen, and the numbers are hidden. */
  isReduced: boolean
  planes: readonly Layer[]
  marks: Layer
}

interface RoomPlaces {
  room: PlacedRoom
  spots: Spot[]
  /** Indexes of the spots for visitors, in the order in which this room fills. */
  order: number[]
  /** Spots for children, in the same order. */
  childOrder: number[]
  /** The employees who are there, and those who exist on screen only. */
  staff: StaffMember[]
  /** Person on each spot; on those for children, the parent. */
  taken: Int32Array
  /** The nearest ones on the same floor. */
  beside: RoomPlaces[]
  /** Two rooms away, above and below. */
  around: RoomPlaces[]
  extra: number
  /** The last reading in which somebody left a place: those without one only look again then. */
  freedAt: number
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
  freedAt: number
}

/** In front of the rooms and of the steps, under the rail. */
const STAIRS_PLANE = 3
/** Copies around somebody: dark ones for those who climb, or they melt into the people of the room behind, and light ones for the audience of a film. */
const OUTLINE = [[-1, 0], [1, 0], [0, -1]] as const
const OUTLINE_COLOR = colorFrom(0x150c07)

/** Gives everybody a place, a gesture and a light. Decided from the snapshots only. */
export class Crowd {
  visiblePeople = 0
  private readonly adults: Casting
  private readonly children: Casting
  private readonly hasChildren: boolean
  private readonly bodiesOf: (group: string) => Body[]
  /** The staff of a room, in the clothes of its trade when it has some. */
  private readonly teamOf: (job: Job, room: RoomType) => Body[]
  private readonly decor: Body[]
  private readonly artists: Body[]
  private readonly musicians: Body[]
  private readonly light = new PersonLight()
  private view: BuildingView | undefined
  private topLevel = 0
  private readonly places = new Map<number, RoomPlaces>()
  private roomAt: (RoomPlaces | undefined)[] = []
  private queueAt: (QueuePlaces | undefined)[] = []
  private shaftAt: (ShaftView | undefined)[] = []
  private readonly queuePlaces = new Map<string, QueuePlaces>()
  private riders = new Map<number, number[]>()
  /** The hall where strikers stand, and how they look. */
  private entrance = NOWHERE
  private strikers: Body[] = []
  /** By entrance hall: people of the line who are not drawn. */
  private readonly lineExtras = new Map<number, number>()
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
  private shownY = new Float32Array(0)
  /** The place of the child who came with them, and where it is drawn. */
  private childSpotOf = new Int32Array(0)
  private childX = new Float32Array(0)
  private strollOf = new Int32Array(0)
  private isStrolling = new Uint8Array(0)
  /** The last frame in which they were on screen. */
  private seenIn = new Int32Array(0)
  /** At the reduced step, those settled in a room are drawn as they were, up to this time of the clock. */
  private stillUntil = new Float64Array(0)
  private stillTexture: Texture[] = []
  private stillX = new Int32Array(0)
  private stillY = new Int32Array(0)
  private stillPlane = new Uint8Array(0)
  private frame = 0
  private framesAtLastTick = 0
  /** What the last snapshot said of each person: nothing is worked out again when it says the same. */
  private lastPosition = new Int32Array(0)
  private lastLook = new Uint16Array(0)
  private mustReadAll = true
  /** Counts the snapshots read. */
  private reading = 0
  private moods: Uint8Array = new Uint8Array(0)
  private flags: Uint16Array = new Uint16Array(0)

  constructor({ bodies }: TowerAtlas) {
    const adultsOf = (group: string) => bodies.filter(({ art }) => art.group === group && !art.isChild && !art.room)
    const children = bodies.filter(({ art }) => art.isChild)
    const bodiesFor = (group: string) => {
      const own = adultsOf(group)
      return own.length > 0 ? own : adultsOf('retiree')
    }
    // In the order of the kinds in protocol.ts.
    const groups = [...[...PUBLICS, ...FIGURES].map(bodiesFor), adultsOf('family'), children, ...JOBS.map(bodiesFor)]
    this.adults = new Casting(bodies, groups, bodies.filter(({ art }) => !art.isChild && PUBLICS.includes(art.group as Public)))
    this.children = new Casting(bodies, [children], [])
    this.hasChildren = children.length > 0
    this.bodiesOf = adultsOf
    this.teamOf = (job, room) => {
      const own = bodies.filter(({ art }) => art.group === job && art.room === room)
      return own.length > 0 ? own : adultsOf(job)
    }
    this.decor = DECOR_JOBS.flatMap(adultsOf)
    this.artists = adultsOf('artist')
    this.musicians = bodies.filter(({ art }) => MUSICIANS.includes(art.id))
  }

  reset(): void {
    this.places.clear()
    this.queuePlaces.clear()
    this.riders.clear()
    this.roomOf = new Int32Array(0)
    this.queueOf = []
    this.moods = new Uint8Array(0)
    this.flags = new Uint16Array(0)
    this.strikers = []
  }

  /** The mood of a room shows in the posture of some of its people. A closed room hides them. */
  showStatus({ roomMoods, roomLooks, pickets }: GameStatus): void {
    this.moods = roomMoods
    this.flags = roomLooks
    // One of each job first: there is room for a few only.
    this.strikers = pickets.flatMap(({ job, count }) => Array.from({ length: count }, (_, rank) => ({ job, rank }))).sort((a, b) => a.rank - b.rank).flatMap(({ job, rank }) => {
      const bodies = this.bodiesOf(job)
      return bodies[rank % bodies.length] ?? []
    })
  }

  private isClosed(room: number): boolean {
    return (this.flags[room] & RoomFlag.Closed) !== 0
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
    this.entrance = rooms.find(isEntrance)?.id ?? NOWHERE
    this.introduceNeighbours()
    this.placeQueues(view)
    this.mustReadAll = true
  }

  private introduceNeighbours(): void {
    const { width } = this.view!.size
    const others = (places: RoomPlaces, indexes: number[]) => [...new Set(indexes.map((index) => this.roomAt[index]))].filter((other) => other !== undefined && other !== places) as RoomPlaces[]
    for (const places of this.places.values()) {
      const { cell, cells, level, levels, id } = places.room
      const sides: number[] = []
      for (let each = level; each < level + levels; each++) {
        const nearest = (start: number, step: 1 | -1) => Array.from({ length: NEIGHBOUR_CELLS }, (_, index) => start + index * step)
          .filter((other) => other >= 0 && other < width).map((other) => this.cellIndex(other, each)).find((index) => this.roomAt[index])
        sides.push(...[nearest(cell - 1, -1), nearest(cell + cells, 1)].filter((index) => index !== undefined))
      }
      const ends = Array.from({ length: cells }, (_, index) => [this.cellIndex(cell + index, level - 1), this.cellIndex(cell + index, level + levels)]).flat()
      places.beside = others(places, sides)
      places.around = others(places, ends.filter((index) => index >= 0 && index < this.roomAt.length))
      if (places.staff.some(({ person }) => person === undefined)) continue
      const spots = TEAMS[places.room.type] ? [] : places.spots.filter(({ name }) => name.startsWith(STAFF_SPOT))
      const stage = places.spots.filter(({ name }) => STAGE_SPOTS.some((start) => name.startsWith(start)))
      const nearby = places.beside.flatMap(({ staff }) => staff.map(({ body }) => body))
      const team = hireStaff(spots, places.room.type === 'opera' ? this.musicians : this.decor, nearby, hash(id, 7))
      places.staff.push(...team, ...hireStaff(stage, this.artists, [...nearby, ...team.map(({ body }) => body)], hash(id, 9)))
    }
    for (const places of this.places.values()) places.around.push(...places.beside.flatMap(({ beside }) => beside))
  }

  private cellIndex(cell: number, level: number): number {
    return level * this.view!.size.width + cell
  }

  private furnish(room: PlacedRoom): RoomPlaces {
    const spots = room.pictures?.art.spots ?? []
    const inOrder = spots.map((_, index) => index).sort((a, b) => hash(room.id, a) - hash(room.id, b))
    const startsWith = (index: number, start: string) => spots[index].name.startsWith(start)
    return {
      room, spots, staff: [], taken: new Int32Array(spots.length).fill(NOBODY), beside: [], around: [], extra: 0, freedAt: 0, isAsleep: false, version: 0,
      order: inOrder.filter((index) => ![STAFF_SPOT, PICKET_SPOT, CHILD_SPOT, ...STAGE_SPOTS].some((start) => startsWith(index, start))),
      childOrder: inOrder.filter((index) => startsWith(index, CHILD_SPOT)),
    }
  }

  /**
   * A queue stops at the wall of its building, at the next shaft, even one that does not serve the level, and at the upper levels of a tall room.
   * Two queues that face each other share the places between them.
   */
  private placeQueues({ shafts, spans }: BuildingView): void {
    const known = new Map(this.queuePlaces)
    this.queuePlaces.clear()
    const sorted = [...shafts].sort((a, b) => a.x - b.x)
    const rooms = [...this.places.values()].map(({ room }) => room)
    const tallRooms = rooms.filter(({ levels }) => levels > 1)
    const entrances = rooms.filter(isEntrance)
    spans.forEach((onLevel, level) => {
      const passing = sorted.filter((shaft) => level >= shaft.bottom && level <= shaft.top)
      const here = passing.filter((shaft) => shaft.served[level])
      const obstacles = [
        ...passing.map(({ x, kind }) => ({ from: x, to: x + SHAFTS[kind].width })),
        ...tallRooms.filter((room) => level > room.level && level < room.level + room.levels).map(({ cell, cells }) => ({ from: cell, to: cell + cells })),
        ...entrances.filter((room) => level === room.level).map(({ cell }) => ({ from: cell + LINE_CELLS.from, to: cell + LINE_CELLS.to })),
      ]
      let group: ShaftView[] = []
      here.forEach((shaft, index) => {
        this.shaftAt.fill(shaft, this.cellIndex(shaft.x, level), this.cellIndex(shaft.x + SHAFTS[shaft.kind].width, level))
        group.push(shaft)
        const right = shaft.x + SHAFTS[shaft.kind].width
        if (here[index + 1]?.x === right) return
        const [left, key] = [group[0].x, `${level}/${group[0].x}`]
        const { start, end } = onLevel.find((span) => left >= span.start && left < span.end)!
        const placesFor = (freeCells: number) => Math.max(0, Math.floor((freeCells * CELL_PX - QUEUE_FIRST_PX) / QUEUE_STEP_PX))
        const freeFrom = Math.max(start, ...obstacles.filter(({ to }) => to <= left).map(({ to }) => to))
        const freeTo = Math.min(end, ...obstacles.filter(({ from }) => from >= right).map(({ from }) => from))
        const [allLeft, allRight] = [placesFor(left - freeFrom), placesFor(freeTo - right)]
        const placesLeft = here.some(({ x, kind }) => x + SHAFTS[kind].width === freeFrom) ? Math.floor(allLeft / 2) : allLeft
        const placesRight = here.some(({ x }) => x === freeTo) ? Math.ceil(allRight / 2) : allRight
        const queue = known.get(key) ?? { key, level, left: 0, right: 0, taken: [], placesLeft: 0, placesRight: 0, extra: 0, freedAt: 0 }
        Object.assign(queue, { freedAt: this.reading, left: left * CELL_PX, right: right * CELL_PX, placesLeft: Math.min(QUEUE_PLACES_PER_SIDE, placesLeft), placesRight: Math.min(QUEUE_PLACES_PER_SIDE, placesRight) })
        this.queuePlaces.set(key, queue)
        this.queueAt.fill(queue, this.cellIndex(left, level), this.cellIndex(right, level))
        group = []
      })
      for (const shaft of passing) this.shaftAt.fill(shaft, this.cellIndex(shaft.x, level), this.cellIndex(shaft.x + SHAFTS[shaft.kind].width, level))
    })
  }

  readTick(snapshot: Snapshot, peopleCount: number, tick: number): void {
    if (!this.view) return
    this.tick = tick
    this.reading++
    if (this.roomOf.length < snapshot.x.length) this.allocate(snapshot.x.length)
    // Seen from far away, or not drawn at all: anybody may change.
    if (this.frame === this.framesAtLastTick) this.frame++
    this.framesAtLastTick = this.frame
    for (const places of this.places.values()) {
      if (isAsleep(places.room, tick) === places.isAsleep) continue
      places.isAsleep = !places.isAsleep
      this.empty(places)
      this.mustReadAll = true
    }
    const { x: xs, y: ys, look: looks } = snapshot
    for (let person = 0; person < peopleCount; person++) {
      const position = (xs[person] << 16) | (ys[person] & 0xffff)
      const look = looks[person]
      const isSettled = position === this.lastPosition[person] && look === this.lastLook[person] && this.spotOf[person] !== NO_SPOT
      const state = lookState(look)
      const looksForCar = state === PersonState.Riding && this.carOf[person] === NOWHERE
      if (isSettled && !this.mustReadAll && !looksForCar) continue
      this.lastPosition[person] = position
      this.lastLook[person] = look
      if (state === PersonState.Outside && this.roomOf[person] === NOWHERE && !this.queueOf[person] && this.carOf[person] === NOWHERE) {
        this.shownX[person] = NaN
        continue
      }
      const index = this.cellIndex(Math.floor(xs[person] / UNITS_PER_CELL), Math.floor(ys[person] / Y_UNITS_PER_LEVEL))
      const isSettling = state === PersonState.InRoom && !this.workplaceAt(lookKind(look), index) && !this.lineAt(lookKind(look), index)
      const places = isSettling ? this.roomAt[index] : undefined
      const queue = state === PersonState.Waiting ? this.queueAt[index] : undefined
      // First, while `spotOf` still tells the seat in the car.
      if (state !== PersonState.Riding && this.carOf[person] !== NOWHERE) this.leaveCar(person)
      if (this.roomOf[person] !== (places?.room.id ?? NOWHERE) || (places && (this.versionOf[person] !== places.version || (this.spotOf[person] === NO_SPOT && this.hasNews(places))))) this.enterRoom(person, places, lookKind(look))
      if (this.queueOf[person] !== queue || (queue && this.spotOf[person] === NO_SPOT && this.hasNews(queue))) this.joinQueue(person, queue)
      if (state === PersonState.Riding) this.board(person, snapshot, index)
      if (state === PersonState.Outside || state === PersonState.Free) this.shownX[person] = NaN
    }
    this.mustReadAll = false
    for (const riders of this.riders.values()) this.closeRanks(riders)
  }

  /** The room where somebody of the staff works: they take nobody's place there. */
  private workplaceAt(kind: number, index: number): PlacedRoom | undefined {
    const job = JOBS[kind - STAFF_KIND]
    const room = AT_WORK[job] && this.roomAt[index]?.room
    return room && room.type !== 'breakRoom' && TEAMS[room.type]?.job !== job ? room : undefined
  }

  /** The hall where somebody waits to be received: they take nobody's place there. */
  private lineAt(kind: number, index: number): PlacedRoom | undefined {
    const room = kind < STAFF_KIND && kind !== ODETTE_KIND ? this.roomAt[index]?.room : undefined
    return room && isEntrance(room) ? room : undefined
  }

  private hasNews({ freedAt }: { freedAt: number }): boolean {
    return freedAt >= this.reading - 1
  }

  private isOnScreen(person: number): boolean {
    return this.seenIn[person] === this.frame
  }

  /** Gives somebody who comes in a look that nobody has nearby. While the player is watching, only twins in the room and beside it are worth a change. */
  private dress(person: number, kind: number, places: RoomPlaces): void {
    const looksOf = (rooms: readonly RoomPlaces[]) => rooms.flatMap(({ taken, order, childOrder, staff }) => [
      ...[...order, ...childOrder].filter((index) => taken[index] !== NOBODY && taken[index] !== person).map((index) => this.adults.current(taken[index])),
      ...staff.map(({ body }) => this.adults.lookOf(body)),
    ])
    const room = new Set(looksOf([places]))
    const near = new Set([...room, ...looksOf(places.beside)])
    const around = this.isOnScreen(person) ? near : new Set([...near, ...looksOf(places.around)])
    const { spots, isAsleep } = places
    this.adults.recast(person, kind, room, near, around, (body) => canTake(body, spots[this.spotOf[person]], isAsleep))
  }

  /** Only the first riders are seen. The staff keeps the look it has at work. */
  private dressRider(person: number, kind: number, riders: readonly number[]): void {
    if (kind >= STAFF_KIND) return
    const seen = riders.slice(0, MOST_RIDERS_SHOWN)
    if (seen.includes(person)) this.adults.recast(person, kind, new Set(seen.filter((other) => other !== person && other !== NOBODY).map((other) => this.adults.current(other))))
  }

  /** Somebody hidden behind the others takes a place left free in front. */
  private closeRanks(riders: number[]): void {
    for (let seat = 0; seat < riders.length; seat++) {
      if (riders[seat] !== NOBODY) continue
      const last = riders.pop()!
      if (seat === riders.length) return
      riders[seat] = last
      this.spotOf[last] = seat
      this.dressRider(last, lookKind(this.lastLook[last]), riders)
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
    this.shownY = new Float32Array(capacity)
    this.childSpotOf = new Int32Array(capacity).fill(NO_SPOT)
    this.childX = new Float32Array(capacity).fill(NaN)
    this.strollOf = new Int32Array(capacity)
    this.lastPosition = new Int32Array(capacity)
    this.lastLook = new Uint16Array(capacity)
    this.mustReadAll = true
    this.isStrolling = new Uint8Array(capacity)
    this.seenIn = new Int32Array(capacity).fill(-1)
    this.stillUntil = new Float64Array(capacity)
    this.stillTexture = new Array(capacity)
    this.stillX = new Int32Array(capacity)
    this.stillY = new Int32Array(capacity)
    this.stillPlane = new Uint8Array(capacity)
    this.adults.allocate(capacity)
    this.children.allocate(capacity)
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
      else if (this.spotOf[person] === AT_POST) this.leavePost(person, before)
      else before.freedAt = this.reading
      for (const spot of [this.spotOf[person], this.childSpotOf[person]]) if (before.taken[spot] === person) before.taken[spot] = NOBODY
    }
    this.stillUntil[person] = 0
    this.childSpotOf[person] = NO_SPOT
    this.roomOf[person] = places?.room.id ?? NOWHERE
    if (!places) return
    this.versionOf[person] = places.version
    if (kind >= STAFF_KIND && this.takePost(person, kind, places)) return
    const spot = this.freeSpot(places, this.adults.of(person, kind), kind === CHILD_KIND)
    this.spotOf[person] = spot
    if (spot === NO_SPOT) {
      places.extra++
      return
    }
    places.taken[spot] = person
    this.strollOf[person] = strollTurn(person, this.clock)
    this.isStrolling[person] = 0
    if (kind < STAFF_KIND || TEAMS[places.room.type]) this.dress(person, kind, places)
    if (places.isAsleep || !this.hasChild(person, kind)) return
    const childSpot = places.childOrder.find((index) => places.taken[index] === NOBODY)
    if (childSpot === undefined) return
    places.taken[childSpot] = person
    this.childSpotOf[person] = childSpot
    this.childX[person] = this.shownX[person]
    this.dressChild(person, places)
  }

  /** At the first free place of the team that suits their clothes. Nobody comes to the other rooms with such places: they have no team. */
  private takePost(person: number, kind: number, { room, spots, staff, beside }: RoomPlaces): boolean {
    const free = spots.filter((spot) => spot.name.startsWith(STAFF_SPOT) && !staff.some((member) => member.spot === spot))
    if (free.length === 0) return false
    const team = staff.map(({ body }) => body)
    const own = this.adults.of(person, kind)
    const candidates = this.teamOf(JOBS[kind - STAFF_KIND], room.type)
    const suited = candidates.includes(own) ? free.find((spot) => isSkilled(own, spot)) : undefined
    const spot = suited ?? free[0]
    const nearby = beside.flatMap((other) => other.staff.map(({ body }) => body))
    const other = suited && !team.includes(own) ? undefined : chooseBody(spot, candidates, team, nearby, person)
    // A twin in the clothes of the place is better than somebody without them.
    const body = other && isSkilled(other, spot) && (!team.includes(other) || !candidates.includes(own)) ? other : own
    this.adults.wear(person, kind, body)
    const member = { ...memberAt(spot, body, person), person }
    const [x, y] = [this.shownX[person] - room.x, this.shownY[person] - room.y]
    if (Math.abs(x - spot.x) <= LONGEST_WALK_PX && Math.abs(y - spot.y) <= LONGEST_STEP_UP_PX) Object.assign(member, { x, y, isComingIn: true })
    staff.push(member)
    this.spotOf[person] = AT_POST
    return true
  }

  /** They walk out from where they are drawn. */
  private leavePost(person: number, { room, staff }: RoomPlaces): void {
    const [member] = staff.splice(staff.findIndex((other) => other.person === person), 1)
    this.shownX[person] = room.x + member.x
    this.shownY[person] = room.y + member.y
  }

  private hasChild(person: number, kind: number): boolean {
    return this.hasChildren && kind === FAMILY && hash(person, 23) % 100 < CHILDREN_PERCENT
  }

  private dressChild(person: number, places: RoomPlaces): void {
    const looksOf = (rooms: readonly RoomPlaces[]) => rooms.flatMap(({ childOrder, taken }) =>
      childOrder.filter((index) => taken[index] !== NOBODY && taken[index] !== person).map((index) => this.children.current(taken[index])))
    const room = new Set(looksOf([places]))
    this.children.recast(person, 0, room, new Set([...room, ...looksOf(places.beside)]))
  }

  /** Awake, a spot where this body has something to do. Asleep, a bed. The ones for children first, or else away from the others if possible. */
  private freeSpot(places: RoomPlaces, body: Body, isChild: boolean): number {
    const { order, childOrder, taken, spots, isAsleep } = places
    const suits = (index: number) => taken[index] === NOBODY && canTake(body, spots[index], isAsleep)
    const childSpot = isChild ? childOrder.find(suits) : undefined
    return childSpot ?? order.find((index) => suits(index) && hasElbowRoom(places, index)) ?? order.find(suits) ?? NO_SPOT
  }

  private joinQueue(person: number, queue: QueuePlaces | undefined): void {
    const before = this.queueOf[person]
    if (before) {
      const place = before.taken.indexOf(person)
      if (place === -1) before.extra = Math.max(0, before.extra - 1)
      else {
        before.taken[place] = NOBODY
        before.freedAt = this.reading
      }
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

  private board(person: number, { carLevel, y, look }: Snapshot, index: number): void {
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
      this.dressRider(person, lookKind(look[person]), riders)
      return
    }
  }

  private leaveCar(person: number): void {
    const riders = this.riders.get(this.carOf[person])
    if (riders && riders[this.spotOf[person]] === person) riders[this.spotOf[person]] = NOBODY
    this.carOf[person] = NOWHERE
  }

  /** While nobody is drawn, people go on without being followed: they must not walk from where they were seen last. */
  forgetPositions(): void {
    this.shownX.fill(NaN)
    this.childX.fill(NaN)
  }

  draw(frame: CrowdFrame): void {
    for (const layer of frame.planes) layer.clear()
    this.visiblePeople = 0
    this.lineExtras.clear()
    this.frame++
    if (this.view && this.roomOf.length > 0) {
      this.clock += frame.elapsed
      this.light.setNight(frame.night)
      for (const room of frame.visibleRooms) this.light.setRoom(room)
      this.drawPeople(frame)
      for (const { id } of frame.visibleRooms) {
        this.drawStaff(this.places.get(id), frame)
        if (id === this.entrance) this.drawPicket(this.places.get(id)!, frame)
      }
      if (!frame.isReduced) {
        this.drawRoomExtras(frame)
        this.drawQueueExtras(frame)
        this.drawCarExtras(frame)
      }
    }
    for (const layer of frame.planes) layer.flush()
  }

  private drawPeople(frame: CrowdFrame): void {
    const { previous, current, progress, peopleCount, area, elapsed, ticksPerSecond } = frame
    const [left, right, top, bottom] = [area.left - MARGIN_PX, area.right + MARGIN_PX, area.top - MARGIN_PX, area.bottom + MARGIN_PX]
    const enterStep = (ENTER_PX_PER_SECOND * elapsed) / 1000
    const catchUpStep = Math.max(enterStep, (CATCH_UP_PX_PER_TICK * ticksPerSecond * elapsed) / 1000)
    // Most people are on other floors: they are left out with whole numbers, before anything else is worked out.
    const { x: currentX, y: currentY, look: looks } = current
    const { x: previousX, y: previousY, look: previousLooks } = previous
    const lowest = (this.topLevel - TALLEST_ROOM_LEVELS - (bottom - ROOM_PX) / LEVEL_PX) * Y_UNITS_PER_LEVEL
    const highest = (this.topLevel - (top - ROOM_PX) / LEVEL_PX) * Y_UNITS_PER_LEVEL
    for (let person = 0; person < peopleCount; person++) {
      const y = currentY[person]
      const yBefore = previousY[person]
      if ((y < lowest && yBefore < lowest) || (y > highest && yBefore > highest)) {
        this.shownX[person] = NaN
        continue
      }
      const look = looks[person]
      const state = lookState(look)
      if (state === PersonState.Outside || state === PersonState.Free) continue
      if (frame.isReduced && state === PersonState.InRoom && this.stillUntil[person] > this.clock && !this.isClosed(this.roomOf[person])) {
        this.drawStill(person, frame, enterStep)
        continue
      }
      const previousState = lookState(previousLooks[person])
      const isNew = previousState === PersonState.Outside || previousState === PersonState.Free
      const share = isNew || this.hasChangedBuilding(person, current, previous) ? 1 : progress
      const level = (yBefore + (y - yBefore) * share) / Y_UNITS_PER_LEVEL
      const floorY = (this.topLevel - level) * LEVEL_PX + ROOM_PX
      const x = (previousX[person] + (currentX[person] - previousX[person]) * share) * UNIT_PX
      if (x < left - LONGEST_WALK_PX || x > right + LONGEST_WALK_PX) {
        this.shownX[person] = NaN
        continue
      }
      const kind = lookKind(look)
      const body = this.adults.of(person, kind)
      if (state === PersonState.InRoom && this.roomOf[person] !== NOWHERE) {
        this.drawInRoom(person, body, frame, enterStep)
        continue
      }
      const index = this.cellIndex(Math.floor(currentX[person] / UNITS_PER_CELL), Math.floor(y / Y_UNITS_PER_LEVEL))
      const workplace = state === PersonState.InRoom ? this.workplaceAt(kind, index) : undefined
      if (workplace || state === PersonState.Repairing) {
        this.drawAtWork(person, body, kind, x, floorY, workplace, frame)
        continue
      }
      const child = this.hasChild(person, kind) ? this.children.of(person, 0) : undefined
      const hall = state === PersonState.InRoom ? this.lineAt(kind, index) : undefined
      if (hall) {
        this.drawInLine(person, body, child, lookPatience(look), currentX[person] * UNIT_PX, hall, frame, catchUpStep)
        continue
      }
      if (state === PersonState.InRoom || floorY - LEVEL_PX > bottom) {
        this.shownX[person] = NaN
        continue
      }
      this.shownY[person] = floorY
      if (state === PersonState.Waiting) this.drawWaiting(person, body, child, lookPatience(look), floorY, frame, catchUpStep)
      else if (state === PersonState.Riding) this.drawRiding(person, body, child, floorY, frame)
      // The tick in which somebody reaches the next floor already says that they walk.
      else if (state === PersonState.Climbing || (previousState === PersonState.Climbing && y !== yBefore)) {
        const stairsX = (state === PersonState.Climbing ? currentX : previousX)[person] * UNIT_PX
        const direction = this.moveTowards(person, stairsX + climbedShare(level) * STAIRS.width * CELL_PX, catchUpStep)
        const bottom = Math.floor(Math.min(y, yBefore) / Y_UNITS_PER_LEVEL)
        const goesRight = y >= yBefore === (bottom % 2 === 0)
        const facing = direction || (goesRight ? 1 : -1)
        this.drawBody(frame, STAIRS_PLANE, body, WALK, person, this.shownX[person], floorY, facing, this.light.outside)
        if (child) {
          const childX = this.shownX[person] - facing * CHILD_BEHIND_PX
          const across = (place: number) => Math.max(0, Math.min(1, (place - stairsX) / (STAIRS.width * CELL_PX)))
          // On a landing, about to leave, they are still at the same height.
          const isOnLanding = y === yBefore && y % Y_UNITS_PER_LEVEL === 0
          const slope = isOnLanding ? 0 : bottom % 2 === 0 ? 1 : -1
          const childY = floorY - (across(childX) - across(this.shownX[person])) * slope * LEVEL_PX
          this.drawBody(frame, STAIRS_PLANE, child, CHILD_WALK, person, childX, childY, facing, this.light.outside)
        }
      } else {
        const direction = this.moveTowards(person, this.insideWalls(x, Math.floor(y / Y_UNITS_PER_LEVEL)), catchUpStep)
        const facing = direction !== 0 ? direction : hash(person, 3) % 2 === 0 ? 1 : -1
        const isMoving = direction !== 0 || previousX[person] !== currentX[person]
        const color = this.corridorColor(Math.floor(y / Y_UNITS_PER_LEVEL), this.shownX[person])
        this.drawBody(frame, 2, body, isMoving ? WALK : STANDING, person, this.shownX[person], floorY, facing, color)
        if (child) this.drawBody(frame, 2, child, isMoving ? CHILD_WALK : CHILD_WAIT, person, this.shownX[person] - facing * CHILD_BEHIND_PX, floorY, facing, color)
      }
    }
  }

  /** Only seen when time runs very fast: upstairs in one building, then in another. Nobody glides over the street to get there. */
  private hasChangedBuilding(person: number, { x, y }: Snapshot, previous: Snapshot): boolean {
    const { outlines, size } = this.view!
    if (!outlines) return false
    const outline = nearestOutline(this.view!, Math.floor(x[person] / UNITS_PER_CELL))
    const isElsewhere = (cell: number) => nearestOutline(this.view!, cell) !== outline
    const isUpstairs = (height: number) => Math.floor(height / Y_UNITS_PER_LEVEL) !== size.basements
    if (isUpstairs(y[person]) && !Number.isNaN(this.shownX[person]) && isElsewhere(Math.floor(this.shownX[person] / CELL_PX))) this.shownX[person] = NaN
    return isElsewhere(Math.floor(previous.x[person] / UNITS_PER_CELL)) && (isUpstairs(y[person]) || isUpstairs(previous.y[person]))
  }

  /** Elevators stand against the walls of old buildings: over the streets, nobody leans out of a wall to wait for one. */
  private insideWalls(x: number, level: number): number {
    const { outlines, spans, size } = this.view!
    if (!outlines || level === size.basements) return x
    const span = spans[level].find(({ start, end }) => x >= start * CELL_PX - HALF_BODY_PX && x <= end * CELL_PX + HALF_BODY_PX)
    return span ? Math.max(span.start * CELL_PX + HALF_BODY_PX, Math.min(span.end * CELL_PX - HALF_BODY_PX, x)) : x
  }

  /** In a room, where they came in and in front of the furniture. Without a room, beside the elevator they repair. */
  private drawAtWork(person: number, body: Body, kind: number, x: number, floorY: number, room: PlacedRoom | undefined, frame: CrowdFrame): void {
    this.shownX[person] = room ? x : x + REPAIR_REACH_PX
    this.shownY[person] = floorY
    const color = room && !this.isClosed(room.id) ? this.light.inRoom(room, x - room.x) : this.light.outside
    const facing = !room || hash(person, room.id) % 2 === 0 ? 1 : -1
    this.drawBody(frame, 2, body, room ? AT_WORK[JOBS[kind - STAFF_KIND]]! : AT_SHAFT, person, this.shownX[person], floorY, facing, color, room?.id)
  }

  /** Nobody is seen in front of the upper levels of a tall room. */
  private corridorColor(level: number, x: number): number {
    const room = this.roomAt[this.cellIndex(Math.floor(x / CELL_PX), level)]?.room
    if (!room || level === room.level) return this.light.outside
    return faded(this.light.outside, 1 - Math.min(x - room.x, room.x + room.width - x) / EDGE_FADE_PX)
  }

  /** Moves what is drawn towards where the person is. Returns the direction, or 0 once there. */
  private moveTowards(person: number, x: number, step: number): number {
    const shown = this.shownX[person]
    const distance = x - shown
    // What is kept is rounded: a third of a flight is never reached exactly, and in pause somebody would turn round.
    if (Number.isNaN(shown) || Math.abs(distance) <= Math.max(step, ROUNDING_PX) || Math.abs(distance) > LONGEST_WALK_PX) {
      this.shownX[person] = x
      return Math.abs(distance) > 0.5 && Math.abs(distance) <= step ? Math.sign(distance) : 0
    }
    this.shownX[person] = shown + Math.sign(distance) * step
    return Math.sign(distance)
  }

  private drawInRoom(person: number, body: Body, frame: CrowdFrame, enterStep: number): void {
    if (this.spotOf[person] === AT_POST) return
    const places = this.places.get(this.roomOf[person])
    if (!places || this.spotOf[person] === NO_SPOT || this.isClosed(places.room.id)) {
      this.shownX[person] = NaN
      return
    }
    if (frame.elapsed > 0 && !places.isAsleep) this.strollIfTime(person, places, body)
    const { room, spots, isAsleep } = places
    const spot = spots[this.spotOf[person]]
    const [targetX, targetY] = [room.x + spot.x, room.y + spot.y]
    const isWalkable = !isInBasin(spot) && Math.abs(this.shownY[person] - targetY) <= LONGEST_STEP_UP_PX
    if (!isWalkable || !frame.hasMotion) this.shownX[person] = targetX
    const distance = Math.abs(targetX - this.shownX[person])
    const isStrolling = this.isStrolling[person] === 1
    const step = isStrolling ? (STROLL_PX_PER_SECOND * frame.elapsed) / 1000 : enterStep
    const isWalking = distance > step && distance <= LONGEST_WALK_PX
    if (isWalking) this.shownY[person] += ((targetY - this.shownY[person]) * step) / distance
    this.moveTowards(person, targetX, step)
    const color = this.light.inRoom(room, this.shownX[person] - room.x, isInAudience(spot))
    if (isWalking) this.drawBody(frame, spot.plane, body, WALK, person, this.shownX[person], this.shownY[person], targetX > this.shownX[person] ? 1 : -1, color)
    else {
      this.isStrolling[person] = 0
      this.shownY[person] = targetY
      const turn = turnOf(person, this.clock, ACTIVITY_MS)
      this.drawBody(frame, spot.plane, body, this.activitiesAt(spot, body, room.id, person, turn), person, targetX, targetY, spot.facing, color, turn, isAsleep, frame.isReduced, isInAudience(spot) ? this.light.edgeInShow(room) : 0)
    }
    this.drawChildInRoom(person, places, frame, enterStep)
  }

  private drawStill(person: number, frame: CrowdFrame, enterStep: number): void {
    const places = this.places.get(this.roomOf[person])!
    const spot = places.spots[this.spotOf[person]]
    const color = this.light.inRoom(places.room, spot.x, isInAudience(spot))
    frame.planes[this.stillPlane[person]].add(this.stillTexture[person], this.stillX[person], this.stillY[person], color)
    this.seenIn[person] = this.frame
    this.visiblePeople++
    this.drawChildInRoom(person, places, frame, enterStep)
  }

  private drawChildInRoom(person: number, { room, spots, isAsleep }: RoomPlaces, frame: CrowdFrame, step: number): void {
    const index = this.childSpotOf[person]
    if (index === NO_SPOT || isAsleep) return
    const spot = spots[index]
    const target = room.x + spot.x
    const distance = target - this.childX[person]
    const isUpstairs = room.height - spot.y > LEVEL_PX
    const isWalking = !isUpstairs && !isInBasin(spot) && Math.abs(distance) > step && Math.abs(distance) <= LONGEST_WALK_PX && frame.hasMotion
    this.childX[person] = isWalking ? this.childX[person] + Math.sign(distance) * step : target
    const color = this.light.inRoom(room, this.childX[person] - room.x, isInAudience(spot))
    const activities = isWalking ? CHILD_WALK : spot.activities
    this.drawBody(frame, spot.plane, this.children.of(person, 0), activities, person, this.childX[person], room.y + spot.y, isWalking ? Math.sign(distance) : spot.facing, color, turnOf(person, this.clock, WAITING_ACTIVITY_MS), false, false, isInAudience(spot) ? this.light.edgeInShow(room) : 0)
  }

  /** The list of the spot, or the one of the mood of the room for some of its people. */
  private activitiesAt({ activities }: Spot, body: Body, room: number, person: number, turn: number): readonly string[] {
    const mood = this.moods[room] ?? NO_MOOD
    if (mood === NO_MOOD || (mood < HAPPY_FROM && mood >= UNHAPPY_UNDER) || hash(person, turn + 1) % 100 >= MOOD_PERCENT) return activities
    const posture = postureOf(activities[0])
    if (posture !== 'standing' && posture !== 'seated') return activities
    const shown = (mood >= HAPPY_FROM ? HAPPY : UNHAPPY)[posture]
    return shown.some((name) => body.gestures.has(name)) ? shown : activities
  }

  /** From time to time, to another free place of the same floor of the room. */
  private strollIfTime(person: number, places: RoomPlaces, body: Body): void {
    const { spots, order, taken } = places
    const turn = strollTurn(person, this.clock)
    if (this.strollOf[person] === turn) return
    this.strollOf[person] = turn
    // Nobody gets up during a film.
    if (places.room.show > 0) return
    const from = this.spotOf[person]
    const posture = postureOf(spots[from].activities[0])
    if (posture !== 'standing' && posture !== 'seated') return
    const choice = hash(person, turn)
    if (choice % 100 >= STROLL_PERCENT[posture]) return
    const isReachable = (spot: Spot) => spot.plane === spots[from].plane && isSameArea(spot, spots[from]) && Math.abs(spot.y - spots[from].y) <= SAME_FLOOR_PX
    const free = order.filter((index) => taken[index] === NOBODY && isReachable(spots[index]) && hasElbowRoom(places, index) && canTake(body, spots[index]))
    if (free.length === 0) return
    const to = free[(choice >>> 8) % free.length]
    taken[from] = NOBODY
    taken[to] = person
    places.freedAt = this.reading
    this.spotOf[person] = to
    this.isStrolling[person] = 1
    this.stillUntil[person] = 0
  }

  private drawStaff(places: RoomPlaces | undefined, frame: CrowdFrame): void {
    if (!places || this.isClosed(places.room.id)) return
    const { room, staff } = places
    if (frame.elapsed > 0) moveStaff(staff, room, this.clock, frame.hasMotion ? frame.elapsed / 1000 : Infinity, () => this.seatsTaken(places))
    for (const member of staff) {
      const { person, seed, spot, x, y, direction } = member
      if (person === undefined && room.lamp < 0.5) continue
      const gesture = gestureOfStaff(member, hash(seed, turnOf(seed, this.clock, ACTIVITY_MS)))
      this.drawGesture(frame, spot.plane, gesture, seed, room.x + x, room.y + y, direction || spot.facing, this.light.inRoom(room, x))
      if (person !== undefined) this.seenIn[person] = this.frame
    }
  }

  /** Nobody is there in the simulation. */
  private drawPicket({ room, spots }: RoomPlaces, frame: CrowdFrame): void {
    if (this.isClosed(room.id)) return
    spots.filter(({ name }) => name.startsWith(PICKET_SPOT)).slice(0, this.strikers.length).forEach(({ x, y, plane, facing, activities }, index) => {
      const [gesture] = gesturesFor(this.strikers[index], activities)
      this.drawGesture(frame, plane, gesture, index, room.x + x, room.y + y, facing, this.light.inRoom(room, x))
    })
  }

  private seatsTaken({ spots, order, taken }: RoomPlaces): number[] {
    return order.filter((index) => taken[index] !== NOBODY && postureOf(spots[index].activities[0]) === 'seated').map((index) => spots[index].x)
  }

  private drawWaiting(person: number, body: Body, child: Body | undefined, patience: number, floorY: number, frame: CrowdFrame, step: number): void {
    const queue = this.queueOf[person]
    const place = this.spotOf[person]
    if (!queue || place === NO_SPOT) return
    const side = place % 2 === 0 ? -1 : 1
    const distance = QUEUE_FIRST_PX + Math.floor(place / 2) * QUEUE_STEP_PX + (hash(place, queue.level) % 5)
    this.drawInQueue(person, body, child, patience, side < 0 ? queue.left - distance : queue.right + distance, floorY, side, this.corridorColor(queue.level, this.shownX[person]), frame, step)
  }

  /** In front of the desk of an entrance hall, one behind the other. */
  private drawInLine(person: number, body: Body, child: Body | undefined, patience: number, x: number, room: PlacedRoom, frame: CrowdFrame, step: number): void {
    if (x - room.x <= LINE_END_PX) {
      this.shownX[person] = x
      this.lineExtras.set(room.id, (this.lineExtras.get(room.id) ?? 0) + 1)
      return
    }
    this.shownY[person] = room.y + LINE_Y_PX
    if (!this.isClosed(room.id)) this.drawInQueue(person, body, child, patience, x, room.y + LINE_Y_PX, -1, this.light.inRoom(room, x - room.x), frame, step)
  }

  /** `side`: where the queue is, seen from what it waits for. */
  private drawInQueue(person: number, body: Body, child: Body | undefined, patience: number, x: number, y: number, side: number, color: number, frame: CrowdFrame, step: number): void {
    const direction = this.moveTowards(person, x, step)
    const isMoving = direction !== 0
    const facing = isMoving ? direction : -side
    this.drawBody(frame, 2, body, isMoving ? WALK : WAITING[patience], person, this.shownX[person], y, facing, color, turnOf(person, this.clock, WAITING_ACTIVITY_MS))
    if (child) this.drawBody(frame, 2, child, isMoving ? CHILD_WALK : CHILD_WAIT, person, this.shownX[person] + side * CHILD_BESIDE_PX, y, facing, color)
  }

  private drawRiding(person: number, body: Body, child: Body | undefined, floorY: number, frame: CrowdFrame): void {
    const shaft = this.shaftAt[this.cellIndex(Math.floor(frame.current.x[person] / UNITS_PER_CELL), Math.floor(frame.current.y[person] / Y_UNITS_PER_LEVEL))]
    const seat = this.spotOf[person]
    if (!shaft || this.carOf[person] === NOWHERE || seat >= ridersShown(shaft)) return
    const x = shaft.x * CELL_PX + CAR_MARGIN_PX + 3 + seat * RIDER_STEP_PX
    this.shownX[person] = x
    const facing = hash(person, seat) % 2 === 0 ? 1 : -1
    this.drawBody(frame, 1, body, RIDING, person, x, floorY, facing, this.light.inCar, turnOf(person, this.clock, WAITING_ACTIVITY_MS))
    if (child) this.drawBody(frame, 1, child, CHILD_WAIT, person, x + CHILD_BESIDE_PX, floorY, facing, this.light.inCar)
  }

  /** `turn` chooses among the activities that this body knows. `edge`: colour of the outline, if any. */
  private drawBody(frame: CrowdFrame, plane: number, body: Body, activities: readonly string[], person: number, x: number, y: number, facing: number, color: number, turn = 0, isAsleep = false, isStill = false, edge = plane === STAIRS_PLANE ? OUTLINE_COLOR : 0): void {
    if (x < frame.area.left - MARGIN_PX || x > frame.area.right + MARGIN_PX || color >>> 24 === 0) return
    const gestures = gesturesFor(body, activities, isAsleep)
    if (gestures.length === 0) return
    this.drawGesture(frame, plane, gestures[hash(person, turn) % gestures.length], person, x, y, facing, color, isStill, edge)
    this.seenIn[person] = this.frame
  }

  private drawGesture({ planes, hasMotion }: CrowdFrame, plane: number, gesture: Gesture, person: number, x: number, y: number, facing: number, color: number, isStill = false, edge = 0): void {
    const picture = gesture.pictures[hasMotion && !isStill ? pictureAt(gesture, (this.clock + (hash(person, 17) % gesture.length)) % gesture.length) : 0]
    const { anchorX, anchorY } = gesture
    const texture = facing < 0 ? picture.texture : picture.mirrored
    const left = Math.round(x) + (facing < 0 ? picture.offsetX - anchorX : anchorX - picture.offsetX - picture.width)
    const top = Math.round(y) - anchorY + picture.offsetY
    if (edge >>> 24 > 0 && !isStill) for (const [aside, down] of OUTLINE) planes[plane].add(texture, left + aside, top + down, edge)
    planes[plane].add(texture, left, top, color)
    if (isStill) {
      this.stillUntil[person] = this.clock + ACTIVITY_MS - ((this.clock + phaseOf(person, ACTIVITY_MS)) % ACTIVITY_MS)
      this.stillTexture[person] = texture
      this.stillX[person] = left
      this.stillY[person] = top
      this.stillPlane[person] = plane
    }
    this.visiblePeople++
  }

  private drawRoomExtras(frame: CrowdFrame): void {
    for (const { id, x, y, width } of frame.visibleRooms) {
      const places = this.places.get(id)
      if (!places || this.isClosed(id)) continue
      const inLine = this.lineExtras.get(id)
      if (inLine) addNumber(frame.marks, `+${inLine}`, x + LINE_NUMBER_PX, y)
      if (places.extra > 0 && !places.isAsleep) {
        const everybody = [...this.peopleOnTop(id), ...places.staff.map((member) => member.x)]
        const isLeftTaken = everybody.some((person) => person < NUMBER_ROOM_PX)
        addNumber(frame.marks, `+${places.extra}`, isLeftTaken ? x + width - 32 : x + 4, y + 4)
      }
    }
  }

  /** After the last person, or over the left of the shaft when nobody fits beside it: the number of the car is on the right. */
  private drawQueueExtras({ marks, area }: CrowdFrame): void {
    for (const { extra, level, left, right, placesRight } of this.queuePlaces.values()) {
      const y = (this.topLevel - level) * LEVEL_PX
      if (extra > 0 && y < area.bottom && y + LEVEL_PX > area.top) addNumber(marks, `+${extra}`, placesRight > 0 ? right + QUEUE_FIRST_PX + placesRight * QUEUE_STEP_PX - 8 : left + 3, y + 6)
    }
  }

  private drawCarExtras({ previous, current, progress, marks, area }: CrowdFrame): void {
    for (const { id, x, kind, carCount } of this.view!.shafts) {
      const numbers: { y: number; extra: number }[] = []
      for (let car = id * MAX_CARS_PER_SHAFT; car < id * MAX_CARS_PER_SHAFT + carCount; car++) {
        const extra = (this.riders.get(car)?.length ?? 0) - ridersShown({ kind })
        if (extra <= 0) continue
        const level = previous.carLevel[car] + (current.carLevel[car] - previous.carLevel[car]) * progress
        const y = (this.topLevel - level) * LEVEL_PX
        // Two cars at the same level share one number: one over the other, they could not be read.
        const near = numbers.find((other) => Math.abs(other.y - y) < NUMBER_HEIGHT_PX)
        if (near) near.extra += extra
        else numbers.push({ y, extra })
      }
      for (const { y, extra } of numbers) {
        if (y < area.bottom && y + LEVEL_PX > area.top) addNumber(marks, `+${extra}`, (x + SHAFTS[kind].width) * CELL_PX - 24, y + 5)
      }
    }
  }

  queues(): Queue[] {
    const queues: Queue[] = []
    const waitsOf = new Map<QueuePlaces, number[]>()
    this.queueOf.forEach((queue, person) => {
      if (!queue) return
      const waits = waitsOf.get(queue) ?? []
      waits.push(this.tick - this.waitingSince[person])
      waitsOf.set(queue, waits)
    })
    for (const [{ key, level, taken, left, right }, waits] of waitsOf) {
      const furthest = (side: number) => Math.max(-1, ...Array.from(taken, (person = NOBODY, place) => (person !== NOBODY && place % 2 === side ? Math.floor(place / 2) : -1)))
      // The longer side stands for the whole queue: a frame around both would mostly hold the shafts.
      const [onLeft, onRight] = [furthest(0), furthest(1)]
      const isOnLeft = onLeft >= onRight
      const reach = QUEUE_FIRST_PX + (Math.max(onLeft, onRight) + 1) * QUEUE_STEP_PX
      const hasNoRoom = onLeft === -1 && onRight === -1
      queues.push({
        key, level, left: hasNoRoom ? left : isOnLeft ? left - reach : right, right: hasNoRoom ? right : isOnLeft ? left : right + reach, people: waits.length,
        impatient: waits.filter((wait) => wait > 5).length, longestWait: Math.max(...waits),
      })
    }
    return queues
  }

  /** How many people look like somebody else in their room, beside it or in their car. Uniforms do not count. */
  lookalikes(): number {
    let count = 0
    const looksOf = (people: readonly number[]) => people.filter((person) => person !== NOBODY && lookKind(this.lastLook[person]) < STAFF_KIND).map((person) => this.adults.current(person))
    for (const places of this.places.values()) {
      const looks = [places, ...places.beside].map(({ order, taken }) => looksOf(order.map((index) => taken[index])))
      const [own, ...others] = looks
      count += own.filter((look, index) => own.indexOf(look) !== index || others.some((other) => other.includes(look))).length
    }
    for (const riders of this.riders.values()) {
      const looks = looksOf(riders.slice(0, MOST_RIDERS_SHOWN))
      count += looks.length - new Set(looks).size
    }
    return count
  }

  hasRiders(car: number): boolean {
    return (this.riders.get(car)?.length ?? 0) > 0
  }

  peopleIn(room: number): number[] {
    return this.takenSpots(room).map(({ x }) => x)
  }

  /** On the highest floor of the room, where signs and numbers are. */
  peopleOnTop(room: number): number[] {
    return this.takenSpots(room).filter(({ y }) => y < LEVEL_PX).map(({ x }) => x)
  }

  private takenSpots(room: number): Spot[] {
    const places = this.places.get(room)
    return places?.spots.filter((_, index) => places.taken[index] !== NOBODY) ?? []
  }
}

/** How far across its stairwell somebody is: flights go right from even levels, left from the others, so that this never jumps. */
export const climbedShare = (level: number) => 1 - Math.abs((level % 2) - 1)

/** With a desk where newcomers are received. */
const isEntrance = ({ type, floor }: PlacedRoom) => type === 'hall' && floor === 0

/** Whether this body has something to do there, and can get there. */
const canTake = (body: Body, { activities, isRaised = false }: Spot, isAsleep = false): boolean =>
  !(isRaised && body.gestures.has('wheel')) && gesturesFor(body, activities, isAsleep).length > 0

/** In the water or on its edge: they are seen there at once, never on their way in their street clothes. */
const isInBasin = ({ activities: [first] }: Spot) => first === 'sitPoolside' || postureOf(first) === 'inWater'
const isInAudience = ({ activities: [first] }: Spot): boolean => postureOf(first) === 'fromBehind'

const ridersShown = ({ kind }: { kind: ShaftView['kind'] }) =>
  Math.floor((SHAFTS[kind].width * CELL_PX - CAR_MARGIN_PX * 2) / RIDER_STEP_PX) + 1
const MOST_RIDERS_SHOWN = ridersShown({ kind: 'express' })

function hasElbowRoom({ spots, order, taken }: RoomPlaces, index: number): boolean {
  const { x, y } = spots[index]
  return !order.some((other) => taken[other] !== NOBODY && Math.abs(spots[other].x - x) < ELBOW_ROOM_PX && Math.abs(spots[other].y - y) <= SAME_FLOOR_PX)
}

/** Everybody changes at their own time. */
const phaseOf = (person: number, length: number) => hash(person, 5) % length
const turnOf = (person: number, clock: number, length: number) => Math.floor((clock + phaseOf(person, length)) / length)
const strollTurn = (person: number, clock: number) => turnOf(person, clock, STROLL_MS)

function pictureAt({ ends }: Gesture, time: number): number {
  let index = 0
  while (index < ends.length - 1 && time >= ends[index]) index++
  return index
}
