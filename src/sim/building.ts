import type { Price } from '../data/balance.ts'
import { STAFF_ROOMS } from '../data/staff.ts'
import type { Amenity } from '../data/tastes.ts'
import {
  HALL_LEVEL_STEP, LINKED_ROOMS, OCCUPANTS, ROOMS, SHAFTS, SLAB_COST_PER_CELL, STAIRS, roomSpec, type Noise, type Public, type RoomType,
} from '../data/catalog.ts'
import type { FindKind, Outline } from '../data/places.ts'
import type { BuildCommand, BuiltTarget, CommandError, Touched, WorldSize } from './commands.ts'
import { adoptPrice, blocksOf, innerStairsOf, linkSide, takesStairsAway, type Block, type InnerStairs, type LinkSide } from './links.ts'
import { countOutlines, hasUpperHallsAt, isInsideWalls, isSameOutline, outlineAt, storeyAt, wallsOf, zoneAt, type Area, type Span } from './outlines.ts'
import { MAX_SHAFTS, Shaft } from './shaft.ts'

export const MAX_ROOMS = 12_288

/** What the staff of a room did today, then yesterday. */
export interface Crew {
  jobs: [number, number]
  workMinutes: [number, number]
  travelMinutes: [number, number]
  /** What weighs on the morale: the jobs of yesterday, with what was left to do. Missing before the first night. */
  load?: number
}

export interface Room {
  id: number
  type: RoomType
  x: number
  level: number
  isDemolished: boolean
  builtAt: number
  price: Price
  dirt: number
  /** Who rents or sleeps here; chosen when the room is empty if several publics are possible. */
  audience: Public | undefined
  /** Tenants or guests of the night. */
  occupants: number
  /** People inside right now. */
  present: number
  /** Clients expected or served today. */
  bookedToday: number
  clientsToday: number
  clientsYesterday: number
  revenueToday: number
  revenueYesterday: number
  /** Upkeep and wages of its own team. Missing until its first night. */
  costYesterday?: number
  closedUntil: number
  /** Clients who found no free place. Missing in a game saved before the seats were limited. */
  refusedToday?: number
  refusedYesterday?: number
  /** Clients from outside whom the heat of the afternoon has kept away. Missing until the first one. */
  lostToHeatToday?: number
  lostToHeatYesterday?: number
  /** Only in the rooms that have a team, once hired. */
  crew?: Crew
  /** Size chosen by the player. Missing: the usual one. */
  teamSize?: number
  /** When the empty posts of the team are filled. Missing when there are none. */
  hireAt?: number
  /** From 0 to WEAR.max. Missing until the first day of wear. */
  wear?: number
  /** In a hall on the ground floor: when the last person of the queue will have been received, in minutes with decimals. */
  deskFreeAt?: number
  /** In a hall on the ground floor: those who found the queue too long. */
  leftToday?: number
  /** In a hall on the ground floor: the longest wait at the desk today, then yesterday, in minutes. */
  deskWaits?: [number, number]
  /** Computed by the survey after each change of the building. */
  isReachable: boolean
  noise: Noise
  amenities: Amenity[]
  /** The same. Missing when it touches neither rubble nor a find. */
  touched?: Touched
  /** What its finds, or its rubble, change in the revenue of the day, then of the day before. Missing until they change something. */
  touchedToday?: number
  touchedYesterday?: number
}

export interface Stairs {
  x: number
  bottom: number
  isDemolished: boolean
}

/** Rubble one floor high: not a room, and people walk through it. */
export interface Heap {
  x: number
  level: number
  width: number
  isCleared?: true
  /** Hidden until the heap is cleared, then kept there until it is given up. */
  find?: FindKind
}

export const isRubble = ({ isCleared }: Heap): boolean => !isCleared
export const isKeptFind = ({ isCleared, find }: Heap): boolean => isCleared === true && find !== undefined
export const areaOfHeap = ({ x, level, width }: Heap): Area => ({ x, width, bottom: level, top: level })

const FREE = 0
/** A room of one floor: a flight of stairs may pass in front of it. */
const CROSSABLE = 1
const SOLID = 2
const RUBBLE = 3

export class Building {
  size: WorldSize
  /** See outlines.ts. */
  readonly outlines: readonly Outline[] | undefined
  readonly levels: number
  readonly groundLevel: number
  /** Demolished items stay in place so that ids never change. */
  rooms: Room[] = []
  shafts: Shaft[] = []
  stairs: Stairs[] = []
  /** Those of the start, in the same order for ever. Missing where there were none. */
  heaps: Heap[] | undefined
  /** Incremented by every change that affects routes, surroundings or the display. */
  version = 0
  /** Floors of each building, by storey: see storeyAt(). */
  readonly slabStart: Int16Array
  readonly slabEnd: Int16Array
  /** Worked out from the rooms and the flights, once for each version. */
  private links: { version: number; blocks: Map<Room, Block<Room>>; innerStairs: Map<number, InnerStairs> } | undefined
  /** The rooms that stand, sorted out once for each version. */
  private active: { version: number; lists: Map<RoomType | 'opening', readonly Room[]> } | undefined
  /** The heaps and the finds that stand on each level, by their ids, until one of them goes. */
  private standing: number[][] | undefined
  /** What rooms, shafts and heaps take. Stairs take nothing. Not saved: marked again from them. */
  private cells: Uint8Array

  constructor(size: WorldSize, outlines?: readonly Outline[]) {
    this.size = size
    this.outlines = outlines
    this.levels = size.floors + size.basements
    this.groundLevel = size.basements
    this.slabStart = new Int16Array(this.storeys)
    this.slabEnd = new Int16Array(this.storeys)
    for (let storey = 0; storey < this.storeys; storey++) this.resetSlab(storey)
    this.cells = new Uint8Array(this.levels * size.width)
  }

  /** Levels of all the buildings. */
  get storeys(): number {
    return this.levels * countOutlines(this)
  }

  /** As it was before anything was built. */
  private resetSlab(storey: number): void {
    const { x, width, standing } = this.outlines?.[Math.floor(storey / this.levels)] ?? { x: 0, width: 0 }
    const floor = this.toFloor(storey % this.levels)
    const isStanding = standing !== undefined && floor >= standing.bottom && floor <= standing.top
    this.slabStart[storey] = isStanding ? x : this.size.width
    this.slabEnd[storey] = isStanding ? x + width : 0
  }

  /** Floors of each level, from the left. A level without any has none. */
  spansAt(level: number): Span[] {
    const spans: Span[] = []
    for (let storey = level; storey < this.storeys; storey += this.levels) {
      if (this.slabEnd[storey] > 0) spans.push({ start: this.slabStart[storey], end: this.slabEnd[storey] })
    }
    return spans
  }

  /** See outlines.ts. */
  zoneAt(x: number, level: number): number {
    return this.outlines ? zoneAt(this, x, level) : level
  }

  /** Do these two stand in the same building? */
  isTogether(one: { x: number }, other: { x: number }): boolean {
    return isSameOutline(this, one.x, other.x)
  }

  /** Adds free ground on the right: everything that stands keeps its place. */
  widen(width: number): void {
    this.size = { ...this.size, width }
    for (let storey = 0; storey < this.storeys; storey++) if (this.slabEnd[storey] === 0) this.slabStart[storey] = width
    this.cells = new Uint8Array(this.levels * width)
    this.markCells()
    this.version++
  }

  /** Those that visitors may take, and that count in what they expect. */
  get publicShafts(): Shaft[] {
    return this.shafts.filter(({ kind }) => kind !== 'service')
  }

  private get currentLinks() {
    if (this.links?.version !== this.version) {
      const blocks = blocksOf(this.rooms)
      this.links = { version: this.version, blocks, innerStairs: new Map(innerStairsOf(blocks.values(), this.stairs).map((flight) => [flight.room, flight])) }
    }
    return this.links!
  }

  /** The rooms linked to this one, itself included. */
  blockOf(room: Room): Block<Room> {
    return this.currentLinks.blocks.get(room) ?? [[room]]
  }

  /** By the id of the room at their foot. */
  get innerStairs(): ReadonlyMap<number, InnerStairs> {
    return this.currentLinks.innerStairs
  }

  toLevel(floor: number): number {
    return floor + this.size.basements
  }

  toFloor(level: number): number {
    return level - this.size.basements
  }

  /** Is there a hall where people walk to from there, without changing floors? */
  hasHallAt(x: number, level: number): boolean {
    const zone = this.zoneAt(x, level)
    return this.rooms.some((room) => room.type === 'hall' && !room.isDemolished && this.zoneAt(room.x, room.level) === zone)
  }

  get entranceX(): number {
    const hall = this.rooms.find((room) => room.type === 'hall' && room.level === this.groundLevel)
    return hall ? hall.x + ROOMS.hall.width / 2 : 0
  }

  activeRooms(type: RoomType): readonly Room[] {
    return this.listed(type, (room) => room.type === type)
  }

  /** Those with opening hours, of every type. */
  get openingRooms(): readonly Room[] {
    return this.listed('opening', ({ type }) => roomSpec(type).openings !== undefined)
  }

  private listed(name: RoomType | 'opening', isListed: (room: Room) => boolean): readonly Room[] {
    if (this.active?.version !== this.version) this.active = { version: this.version, lists: new Map() }
    const { lists } = this.active!
    const known = lists.get(name)
    if (known) return known
    const found = this.rooms.filter((room) => !room.isDemolished && isListed(room))
    lists.set(name, found)
    return found
  }

  /** Checks the location only: money and unlocked items are up to the caller. */
  check(command: BuildCommand): CommandError | undefined {
    if (command.type === 'buildRoom') {
      if (this.rooms.length === MAX_ROOMS) return 'too-many-rooms'
      const rule = roomSpec(command.room).floors
      const isAllowed =
        rule === 'any' ||
        (rule === 'ground' && command.floor >= 0) ||
        (rule === 'above' && command.floor > 0) ||
        (rule === 'basement' && command.floor + heightOf(command.room) - 1 < 0) ||
        (rule === 'hall' && command.floor >= 0 && command.floor % HALL_LEVEL_STEP === 0)
      if (!isAllowed) return 'invalid-floor'
    }
    if (command.type === 'buildShaft') {
      if (this.shafts.length === MAX_SHAFTS) return 'too-many-shafts'
      const spec = SHAFTS[command.kind]
      const span = command.top - command.bottom
      if (span < 1 || span > spec.maxSpan || command.cars < 1 || command.cars > spec.maxCars) return 'invalid-shaft'
    }
    const area = this.areaOf(command)
    const refusal = this.checkWalls(area)
    if (refusal) return refusal
    // An express elevator would find no hall upstairs.
    if (command.type === 'buildShaft' && command.kind === 'express' && !hasUpperHallsAt(this, area.x)) return 'invalid-target'
    if (command.type !== 'buildStairs') return this.checkCells(area, command.type === 'buildRoom' ? markOf(command.room) : SOLID)
    if (this.isFilled(area, SOLID, RUBBLE)) return 'occupied'
    const flight = { x: area.x, bottom: area.bottom }
    if (!isStairwellFree(this.stairs, area.x, area.bottom) || takesStairsAway(this.currentLinks.blocks.values(), this.stairs, flight)) return 'occupied'
    return this.hasRubble(area) ? 'rubble' : undefined
  }

  topFloorOf(command: BuildCommand): number {
    return this.toFloor(this.areaOf(command).top)
  }

  /** Free cells under the ground, once this is built. */
  freeCellsUnderground(command?: BuildCommand): number {
    let free = 0
    for (let outline = 0; outline < countOutlines(this); outline++) free += this.freeCellsIn({ ...wallsOf(this, outline), top: this.groundLevel - 1 })
    if (!command || command.type === 'buildStairs') return free
    const { width, bottom, top } = this.areaOf(command)
    return free - width * Math.max(0, Math.min(top, this.groundLevel - 1) - bottom + 1)
  }

  /** Free cells of the building where this stands, once it is built. Missing where the building may still grow. */
  freeCellsAround(command: BuildCommand): number | undefined {
    const area = this.areaOf(command)
    const free = this.freeCellsOf(area.x)
    return free === undefined || command.type === 'buildStairs' ? free : free - area.width * (area.top - area.bottom + 1)
  }

  /** The same for what stands already. */
  freeCellsOf(x: number): number | undefined {
    const outline = outlineAt(this, x)
    return this.outlines?.[outline]?.isFixed ? this.freeCellsIn(wallsOf(this, outline)) : undefined
  }

  private freeCellsIn({ x, width, bottom, top }: Area): number {
    let free = 0
    for (let level = bottom; level <= top; level++) {
      const start = level * this.size.width + x
      free += this.cells.subarray(start, start + width).reduce((sum, mark) => sum + Number(mark === FREE), 0)
    }
    return free
  }

  isCellFree(x: number, level: number): boolean {
    return this.cells[level * this.size.width + x] === FREE
  }

  /** The heaps and the finds that stand on a level, by their ids. */
  heapsOn(level: number): readonly number[] {
    if (!this.heaps) return []
    if (!this.standing) {
      const levels: number[][] = Array.from({ length: this.levels }, () => [])
      this.heaps.forEach((heap, id) => {
        if (isRubble(heap) || isKeptFind(heap)) levels[heap.level].push(id)
      })
      this.standing = levels
    }
    return this.standing[level] ?? []
  }

  /** Before the first minute, where nothing stands. */
  layHeaps(heaps: Heap[]): void {
    this.heaps = heaps
    this.standing = undefined
    this.markHeaps()
    this.version++
  }

  /** For good. A find that was hidden there stays, and still takes the place. */
  clearHeap(heap: Heap): void {
    heap.isCleared = true
    this.standing = undefined
    this.mark(areaOfHeap(heap), isKeptFind(heap) ? SOLID : FREE)
    this.version++
  }

  giveFind(heap: Heap): void {
    heap.find = undefined
    this.standing = undefined
    this.mark(areaOfHeap(heap), FREE)
    this.version++
  }

  cost(command: BuildCommand): number {
    return this.ownCost(command) + this.missingSlabCells(this.areaOf(command)) * SLAB_COST_PER_CELL
  }

  /** Builds a command already accepted by check(). */
  build(command: BuildCommand, tick: number): BuiltTarget {
    const area = this.areaOf(command)
    this.extendSlabs(area)
    this.version++
    if (command.type === 'buildRoom') {
      this.mark(area, markOf(command.room))
      this.addRoom(newRoom(this.rooms.length, command.room, area.x, area.bottom, tick))
      if (command.room === 'hall') this.refreshExpresses()
      return { kind: 'room', id: this.rooms.length - 1 }
    }
    if (command.type === 'buildShaft') {
      this.mark(area, SOLID)
      const shaft = new Shaft(this.shafts.length, command.kind, area.x, area.bottom, area.top, this.levels, command.cars)
      this.shafts.push(shaft)
      this.refreshServedLevels(shaft)
      return { kind: 'shaft', id: shaft.id }
    }
    this.stairs.push({ x: area.x, bottom: area.bottom, isDemolished: false })
    return { kind: 'stairs', id: this.stairs.length - 1 }
  }

  /** With the price of the neighbour that it is linked to. */
  private addRoom(room: Room): void {
    this.rooms.push(room)
    adoptPrice(this.rooms, room)
    this.version++
  }

  setPrice(room: Room, price: Price): void {
    const linked = this.blockOf(room).flat()
    for (const each of linked) each.price = price
    if (LINKED_ROOMS.includes(room.type)) this.version++
  }

  /** What follows from a room that is not built yet: how it is linked, and an answer worked out as if it stood there. */
  tryRoom<Answer>(type: RoomType, x: number, level: number, ask: (room: Room) => Answer): { link: { side: LinkSide; price: Price } | undefined; answer: Answer } {
    const { version, links, active } = this
    const room = newRoom(this.rooms.length, type, x, level, 0)
    this.addRoom(room)
    const side = linkSide(this.blockOf(room), room)
    const answer = ask(room)
    this.rooms.pop()
    this.version = version
    this.links = links
    this.active = active
    return { link: side && { side, price: room.price }, answer }
  }

  checkResize(shaft: Shaft, bottom: number, top: number): CommandError | undefined {
    const { width, maxSpan } = SHAFTS[shaft.kind]
    if (top - bottom < 1 || top - bottom > maxSpan) return 'invalid-shaft'
    const { x } = shaft
    return (
      this.checkWalls({ x, width, bottom, top }) ??
      this.checkCells({ x, width, bottom, top: Math.min(top, shaft.bottom - 1) }, SOLID) ??
      this.checkCells({ x, width, bottom: Math.max(bottom, shaft.top + 1), top }, SOLID)
    )
  }

  /** Base price of the floors added to a shaft, with their slabs, and of the floors taken away. */
  resizeValues(shaft: Shaft, bottom: number, top: number): { added: number; removed: number } {
    const { width, costPerFloor } = SHAFTS[shaft.kind]
    const kept = Math.max(0, Math.min(top, shaft.top) - Math.max(bottom, shaft.bottom) + 1)
    const slabs = this.missingSlabCells({ x: shaft.x, width, bottom, top }) * SLAB_COST_PER_CELL
    return {
      added: (top - bottom + 1 - kept) * costPerFloor + slabs,
      removed: (shaft.top - shaft.bottom + 1 - kept) * costPerFloor,
    }
  }

  resize(shaft: Shaft, bottom: number, top: number): void {
    const isShorter = bottom > shaft.bottom || top < shaft.top
    const area = { x: shaft.x, width: SHAFTS[shaft.kind].width, bottom, top }
    this.mark(areaOfShaft(shaft), FREE)
    this.mark(area, SOLID)
    this.extendSlabs(area)
    if (isShorter) this.dropBareSlabs(shaft)
    shaft.bottom = bottom
    shaft.top = top
    shaft.skippedLevels = shaft.skippedLevels.filter((level) => level >= bottom && level <= top)
    this.refreshServedLevels(shaft)
    this.version++
  }

  /** Above and under everything that stands in the building of a shaft, the slabs that only carried the shaft go with it. */
  private dropBareSlabs({ x: shaftX }: Shaft): void {
    const { x, width } = wallsOf(this, outlineAt(this, shaftX))
    const isBare = (level: number) => {
      const wholeLevel = { x, width, bottom: level, top: level }
      return !this.isFilled(wholeLevel, CROSSABLE) && !isCrossed(this.stairs, wholeLevel)
    }
    const drop = (level: number) => this.resetSlab(storeyAt(this, shaftX, level))
    for (let level = this.levels - 1; level > this.groundLevel && isBare(level); level--) drop(level)
    for (let level = 0; level < this.groundLevel && isBare(level); level++) drop(level)
  }

  /** Price paid for the item itself, without slabs. */
  valueOf(target: BuiltTarget): number {
    if (target.kind === 'room') return roomSpec(this.rooms[target.id].type).cost
    if (target.kind === 'stairs') return STAIRS.cost
    const { kind, bottom, top, carCount } = this.shafts[target.id]
    return shaftCost(kind, top - bottom + 1, carCount)
  }

  demolish(target: BuiltTarget): void {
    this.version++
    if (target.kind === 'room') {
      const room = this.rooms[target.id]
      room.isDemolished = true
      this.mark(areaOfRoom(room), FREE)
      if (room.type === 'hall') this.refreshExpresses()
    } else if (target.kind === 'stairs') {
      this.stairs[target.id].isDemolished = true
    } else {
      const shaft = this.shafts[target.id]
      shaft.isDemolished = true
      shaft.carCount = 0
      shaft.brokenCars = 0
      shaft.served.fill(0)
      this.mark(areaOfShaft(shaft), FREE)
    }
  }

  /** For a loaded game. */
  markCells(): void {
    this.cells.fill(FREE)
    for (const room of this.rooms) if (!room.isDemolished) this.mark(areaOfRoom(room), markOf(room.type))
    for (const shaft of this.shafts) if (!shaft.isDemolished) this.mark(areaOfShaft(shaft), SOLID)
    this.markHeaps()
  }

  private markHeaps(): void {
    for (const heap of this.heaps ?? []) if (isRubble(heap) || isKeptFind(heap)) this.mark(areaOfHeap(heap), isRubble(heap) ? RUBBLE : SOLID)
  }

  refreshServedLevels(shaft: Shaft): void {
    if (shaft.isDemolished) return
    shaft.served.fill(0)
    for (let level = shaft.bottom; level <= shaft.top; level++) {
      const canServe = shaft.kind !== 'express' || this.hasHallAt(shaft.x, level)
      shaft.served[level] = canServe && !shaft.skippedLevels.includes(level) ? 1 : 0
    }
  }

  private ownCost(command: BuildCommand): number {
    if (command.type === 'buildRoom') return roomSpec(command.room).cost
    if (command.type === 'buildStairs') return STAIRS.cost
    return shaftCost(command.kind, command.top - command.bottom + 1, command.cars)
  }

  private areaOf(command: BuildCommand): Area {
    if (command.type === 'buildRoom') {
      const level = this.toLevel(command.floor)
      return { x: command.x, width: ROOMS[command.room].width, bottom: level, top: level + heightOf(command.room) - 1 }
    }
    if (command.type === 'buildStairs') {
      const bottom = this.toLevel(command.floor)
      return { x: command.x, width: STAIRS.width, bottom, top: bottom + 1 }
    }
    return {
      x: command.x, width: SHAFTS[command.kind].width, bottom: this.toLevel(command.bottom), top: this.toLevel(command.top),
    }
  }

  /** They stop where there is a hall. */
  private refreshExpresses(): void {
    for (const shaft of this.shafts) if (shaft.kind === 'express') this.refreshServedLevels(shaft)
  }

  /** For a room or a shaft: what is SOLID cannot stand behind a flight. 'rubble' when the place only has to be cleared. */
  private checkCells(area: Area, mark: number): CommandError | undefined {
    if (this.isFilled(area, CROSSABLE, RUBBLE) || (mark === SOLID && isCrossed(this.stairs, area))) return 'occupied'
    return this.hasRubble(area) ? 'rubble' : undefined
  }

  private hasRubble(area: Area): boolean {
    return this.heaps !== undefined && this.isFilled(area, RUBBLE)
  }

  private checkWalls(area: Area): CommandError | undefined {
    if (!this.isInside(area)) return 'out-of-bounds'
    return isInsideWalls(this, area) ? undefined : 'outside-walls'
  }

  private isInside({ x, width, bottom, top }: Area): boolean {
    return x >= 0 && x + width <= this.size.width && bottom >= 0 && top < this.levels
  }

  /** Is there something of this mark, or of a higher one under the limit? */
  private isFilled({ x, width, bottom, top }: Area, lowestMark: number, limit = Infinity): boolean {
    for (let level = bottom; level <= top; level++) {
      for (let cell = x; cell < x + width; cell++) {
        const mark = this.cells[level * this.size.width + cell]
        if (mark >= lowestMark && mark < limit) return true
      }
    }
    return false
  }

  private mark({ x, width, bottom, top }: Area, value: number): void {
    for (let level = bottom; level <= top; level++) {
      this.cells.fill(value, level * this.size.width + x, level * this.size.width + x + width)
    }
  }

  private extendSlabs({ x, width, bottom, top }: Area): void {
    this.forEachSlabLevel(bottom, top, (level) => {
      const storey = storeyAt(this, x, level)
      this.slabStart[storey] = Math.min(this.slabStart[storey], x)
      this.slabEnd[storey] = Math.max(this.slabEnd[storey], x + width)
    })
  }

  private missingSlabCells({ x, width, bottom, top }: Area): number {
    let missing = 0
    this.forEachSlabLevel(bottom, top, (level) => {
      const storey = storeyAt(this, x, level)
      const start = this.slabStart[storey]
      const end = this.slabEnd[storey]
      const isEmpty = end === 0
      const covered = isEmpty ? 0 : end - start
      const needed = isEmpty ? width : Math.max(end, x + width) - Math.min(start, x)
      const isPartOfItem = level >= bottom && level <= top
      const alreadySlab = Math.max(0, Math.min(end, x + width) - Math.max(start, x))
      missing += needed - covered - (isPartOfItem ? width - alreadySlab : 0)
    })
    return missing
  }

  /** Every level that must be walkable for the area to rest on the ground. */
  private forEachSlabLevel(bottom: number, top: number, visit: (level: number) => void): void {
    const first = Math.min(bottom, this.groundLevel)
    const last = Math.max(top, this.groundLevel)
    for (let level = first; level <= last; level++) visit(level)
  }
}

/** Only the staff goes there. Cafés and shops have a team too, but are for everybody. */
export const isStaffRoom = (type: RoomType): boolean => STAFF_ROOMS.includes(type)

export const heightOf = (type: RoomType) => roomSpec(type).height ?? 1

/** A tall room counts on each of its floors: noise, power, dirt. People come in by the lowest one. */
export const isOnLevel = ({ type, level: bottom }: Pick<Room, 'type' | 'level'>, level: number): boolean => level >= bottom && level < bottom + heightOf(type)
export const levelsOf = ({ type, level }: Pick<Room, 'type' | 'level'>): number[] => Array.from({ length: heightOf(type) }, (_, step) => level + step)

const markOf = (type: RoomType) => (heightOf(type) === 1 ? CROSSABLE : SOLID)
export const areaOfRoom = ({ type, x, level }: Pick<Room, 'type' | 'x' | 'level'>): Area => ({ x, width: ROOMS[type].width, bottom: level, top: level + heightOf(type) - 1 })
const areaOfShaft = ({ kind, x, bottom, top }: Shaft): Area => ({ x, width: SHAFTS[kind].width, bottom, top })

export type Flight = Pick<Stairs, 'x' | 'bottom'> & { isDemolished?: boolean }

export const hasFlight = (stairs: readonly Flight[], x: number, bottom: number): boolean =>
  stairs.some((flight) => flight.x === x && flight.bottom === bottom && !flight.isDemolished)

/** Does a flight pass there? It is seen on the two levels that it links. */
export const isCrossed = (stairs: readonly Flight[], { x, width, bottom, top }: Area): boolean =>
  stairs.some((flight) => !flight.isDemolished && flight.x < x + width && flight.x + STAIRS.width > x && flight.bottom <= top && flight.bottom + 1 >= bottom)

/** Two flights only meet right above one another, on their common landing. */
export const isStairwellFree = (stairs: readonly Flight[], x: number, bottom: number): boolean =>
  !isCrossed(stairs.filter((flight) => flight.x !== x || flight.bottom === bottom), { x, width: STAIRS.width, bottom, top: bottom + 1 })

export const shaftCost = (kind: Shaft['kind'], levels: number, cars: number) =>
  SHAFTS[kind].cost + levels * SHAFTS[kind].costPerFloor + cars * SHAFTS[kind].costPerCar

function newRoom(id: number, type: RoomType, x: number, level: number, tick: number): Room {
  return {
    id, type, x, level, isDemolished: false, builtAt: tick, price: 'normal', dirt: 0, occupants: 0, present: 0,
    bookedToday: 0, clientsToday: 0, clientsYesterday: 0, revenueToday: 0, revenueYesterday: 0, closedUntil: 0,
    refusedToday: 0, refusedYesterday: 0, isReachable: false, noise: 'low', amenities: [], audience: OCCUPANTS[type]?.[0],
  }
}
