import { LAST_STAR, STAR_RULES, VISITORS_FOOD_PERCENT } from '../../src/data/balance.ts'
import { ROOMS, SHAFTS, roomSpec, type Public, type RoomType } from '../../src/data/catalog.ts'
import type { Outline, Place } from '../../src/data/places.ts'
import { FEAT_ROOMS } from '../../src/data/feats.ts'
import { POLICIES, POLICY_IDS, PROJECTS, type Vocation } from '../../src/data/policies.ts'
import { heightOf, isKeptFind, isRubble, type Heap, type Room } from '../../src/sim/building.ts'
import { worksPrice } from '../../src/sim/economy.ts'
import { groundHalls } from '../../src/sim/hall.ts'
import { overlaps, wallsOf, type Area } from '../../src/sim/outlines.ts'
import { clearingCost, countNeighbours, neighboursOf, reachOf } from '../../src/sim/rubble.ts'
import type { Shaft } from '../../src/sim/shaft.ts'
import type { Simulation } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY } from '../../src/sim/time.ts'
import type { World } from '../../src/sim/world.ts'

// Here an area is in cells and floors, not in levels.

/** One of the buildings, as its player shares it out. */
interface House {
  walls: Area
  doorX: number
  /** Columns of the elevators, in building order. The first one is the free one, where there is one. */
  lifts: number[]
  /** Kept on the ground floor, for the visitors who would walk too far from another hall. */
  hallX?: number
}

export interface Plan {
  x: number
  floor: number
  /** Heaps to clear first, by their ids. */
  heaps: number[]
  clearing: number
}

/** What fills a cell, besides the heap that it names from 0 on. */
const FREE = -1
const TAKEN = -2

/** Cells above the ground that an elevator serves well. */
const CELLS_PER_LIFT = 250
/** Farther from its door, a building wants a hall of its own. */
const HALL_CELLS = 30
/** From this width on, a room finds no place in a building where the smaller ones came first. */
const WIDE = 12
/** Star from which a player counts the cells left: before it, only the money is short, and homes pay better. */
const SHORT_FROM = 3
/** Too narrow for any room, then for one that receives clients. */
const NARROW = Math.min(...Object.values(ROOMS).map(({ width }) => width))
const NARROW_SHOP = Math.min(...Object.values(ROOMS).filter(({ use }) => use === 'client').map(({ width }) => width))
/** The population counts a quarter of the visitors. */
const PEOPLE_PER_CLIENT = 1 / 4
/** More people than the last star asks for: some leave, some rooms are not full. */
const PEOPLE_MARGIN = 1.1

/** What a player gives for each of these, in euros. */
export interface Worth {
  /** A floor better placed for this room. */
  floor: number
  /** A cell nearer to the elevator. */
  walk: number
  /** A cell that nothing could fill any more. */
  lostCell: number
  /** Beside something that stands, a room breaks no wide place. */
  flush: number
  /** Rubble that no longer bothers a room. */
  relief: number
  /** The better mood of a room beside a find. */
  find: number
}

/** In what another player differs from the careful one. */
export interface Habits {
  worth?: Partial<Worth>
  /**
   * Builds where it is clear, and clears in an order of its own until its next room finds a place there. Only the elevators, the halls and the places kept for the great ones are cleared on purpose.
   * rows: the next row from one wall to the other, one building after another, the ground floor and the cellars first, then up. cheapest: the cheapest heap of the open buildings.
   */
  order?: 'rows' | 'cheapest'
  /** What becomes of every find, whatever stands around. Missing: each one is weighed. */
  finds?: 'keep' | 'give'
}

const CAREFUL_WORTH: Worth = { floor: 600, walk: 60, lostCell: 8_000, flush: 3_000, relief: 2_500, find: 2_000 }
/** Share of what the cells cleared beside a room will save to the next one. */
const CLEARED_SHARE = 0.6
/** For each cell farther from the entrance, a building is so much dearer to open, by cell. */
const DISTANCE_PRICE = 5
/** Paying rooms that receive clients or guests before a building deserves its hall. */
const ROOMS_FOR_HALL = 3
/** What a player has learnt to expect, to weigh a find. */
const EXPECTED = {
  /** Around this day the money of the great project is there, and earning more brings nothing. */
  lastDay: 138,
  /** The money of today is spent on rooms that earn: it is worth so much more each day, by star. */
  growthPerDay: [0.1, 0.05, 0.03, 0.03, 0.03],
  /** What a room with clients sells, out of what it could. */
  filled: 0.85,
  /** Their cells still to come, by star, and what one of these sells in a day. Before the third star, nearly all is homes and hotel rooms. */
  shopCells: [6, 12, 360, 360, 120],
  salesPerCell: 700,
  /** Some go elsewhere, for another reason. */
  hope: 0.9,
}

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index)
const hallArea = (x: number): Area => ({ x, width: ROOMS.hall.width, bottom: 0, top: 0 })
const isServed = (lifts: readonly Shaft[], level: number) => lifts.some(({ bottom, top }) => bottom <= level && top >= level)
const isPaid = (type: RoomType) => roomSpec(type).income > 0

/** People that a full room adds to the population, for each of its cells. */
export function peoplePerCell(type: RoomType): number {
  const { width, capacity, use, isFood } = roomSpec(type)
  const people = use === 'client' ? capacity * PEOPLE_PER_CLIENT * (isFood ? VISITORS_FOOD_PERCENT / 100 : 1) : capacity
  return people / (width * heightOf(type))
}

/** An elevator goes where the cells are free from the lowest floor to the highest one, or else against the wall nearest to the entrance. */
function houseOf({ doorX }: Outline, walls: Area, { rubble, hallX }: Place): House {
  const { x, width } = walls
  const { width: lift } = SHAFTS.standard
  const shaft = rubble?.free.find((area) => area.x >= x && area.x + area.width <= x + width && area.width >= lift && area.bottom <= walls.bottom && area.top >= walls.top)
  const first = shaft?.x ?? (hallX > x + width / 2 ? x + width - lift : x)
  const step = first - x < width / 2 ? lift : -lift
  const count = Math.ceil((width * walls.top) / CELLS_PER_LIFT)
  const isAcrossHall = (column: number) => column < hallX + ROOMS.hall.width && hallX < column + lift
  const lifts = range(0, width / lift).map((index) => first + index * step).filter((column) => column >= x && column + lift <= x + width && !isAcrossHall(column)).slice(0, count)
  const isFar = lifts.length > 0 && width >= ROOMS.hall.width + lifts.length * lift && Math.abs(hallX + ROOMS.hall.width / 2 - doorX) > HALL_CELLS
  const last = lifts.at(-1)!
  return { walls, doorX, lifts, ...(isFar && { hallX: step > 0 ? last + lift : last - ROOMS.hall.width }) }
}

/**
 * A player in a place whose buildings are already there: which one to open, what to clear, what to keep, and where each room goes.
 * The planner decides what to build, and this answers where. Everything comes from Place.outlines and Place.rubble.
 */
export class Town {
  readonly houses: House[]
  private readonly simulation: Simulation
  private readonly worth: Worth
  private readonly habits: Habits
  /** Kept free for the first room of each of these types: the great project, the great places, and the wide rooms of the vocation. */
  private readonly reserved = new Map<RoomType, Area>()
  private readonly project: RoomType
  /** A row that could not be paid to its end. */
  private isRowStarted = false
  /** Worked out for one version of the building. */
  private map: { version: number; cells: Int16Array; neighbours: number[]; plans: Map<string, Plan | undefined>; reaches: Map<Heap, Area>; hopedSales?: number } | undefined

  constructor(simulation: Simulation, vocation: Vocation, habits: Habits = {}) {
    this.simulation = simulation
    this.habits = habits
    this.worth = { ...CAREFUL_WORTH, ...habits.worth }
    const { building, config: { place } } = simulation.world
    this.houses = place.outlines!.map((outline, index) => {
      const { bottom, top, ...cells } = wallsOf(building, index)
      return houseOf(outline, { ...cells, bottom: building.toFloor(bottom), top: building.toFloor(top) }, place)
    })
    this.project = PROJECTS[vocation].room
    const ofPolicies = POLICY_IDS.filter((id) => POLICIES[id].vocation === vocation).map((id) => POLICIES[id].unlocks).filter((type) => ROOMS[type].width >= WIDE)
    this.reserve(this.project)
    // The widest first: they have the least choice.
    for (const type of [...ofPolicies, ...FEAT_ROOMS].toSorted((a, b) => ROOMS[b].width - ROOMS[a].width)) this.reserve(type)
  }

  private get world(): World {
    return this.simulation.world
  }

  // ---- The ground

  /** Halls of today and of tomorrow. */
  private get hallAreas(): Area[] {
    return [this.world.config.place.hallX, ...this.houses.flatMap(({ hallX = [] }) => hallX)].map(hallArea)
  }

  /** Where it is the cheapest to clear, against the wall away from the elevators. For a place kept until the end, the cells that it wastes beside it count first. */
  private reserve(type: RoomType): void {
    const { building } = this.world
    const isUntilTheEnd = type === this.project
    const { width, floors } = roomSpec(type)
    const height = heightOf(type)
    const places = this.houses.flatMap(({ walls, lifts }) => {
      const isRightward = lifts[0] - walls.x < walls.width / 2
      const room = walls.width - lifts.length * SHAFTS.standard.width
      const starts = range(0, Math.floor(room / width) - 1).map((index) => (isRightward ? walls.x + walls.width - (index + 1) * width : walls.x + index * width))
      return starts.flatMap((x) => range(floors === 'above' ? 1 : 0, walls.top - height + 1).map((bottom) => ({ x, width, bottom, top: bottom + height - 1, waste: isUntilTheEnd ? room - width : 0 })))
    }).filter((area) => this.isOpen(area) && ![...this.reserved.values()].some((other) => overlaps(area, other)) && !this.hallAreas.some((hall) => overlaps(area, hall)))
    const costs = new Map(places.map((place) => [place, (building.heaps ?? []).reduce((sum, heap) => sum + (overlaps(place, { ...heap, bottom: building.toFloor(heap.level), top: building.toFloor(heap.level) }) ? clearingCost(this.world, heap) : 0), 0)]))
    const [best] = places.sort((a, b) => a.waste - b.waste || costs.get(a)! - costs.get(b)!)
    if (best) this.reserved.set(type, { x: best.x, width, bottom: best.bottom, top: best.top })
  }

  /** Free, or only under rubble. */
  private isOpen({ x, width, bottom, top }: Area): boolean {
    const { building } = this.world
    return range(bottom, top).every((floor) => {
      const level = building.toLevel(floor)
      const rubble = building.heapsOn(level).map((id) => building.heaps![id]).filter(isRubble)
      return range(x, x + width - 1).every((cell) => building.isCellFree(cell, level) || rubble.some((heap) => cell >= heap.x && cell < heap.x + heap.width))
    })
  }

  private get current() {
    const { building } = this.world
    if (this.map?.version === building.version) return this.map
    const { width } = building.size
    const cells = new Int16Array(building.levels * width).fill(TAKEN)
    for (const { walls } of this.houses) {
      for (const floor of range(walls.bottom, walls.top)) {
        const level = building.toLevel(floor)
        for (let x = walls.x; x < walls.x + walls.width; x++) if (building.isCellFree(x, level)) cells[level * width + x] = FREE
      }
    }
    building.heaps?.forEach((heap, id) => {
      const start = heap.level * width + heap.x
      if (isRubble(heap)) cells.fill(id, start, start + heap.width)
    })
    const keep = (area: Area) => {
      for (const floor of range(area.bottom, area.top)) {
        const start = building.toLevel(floor) * width + area.x
        for (let cell = start; cell < start + area.width; cell++) if (cells[cell] >= FREE) cells[cell] = TAKEN
      }
    }
    for (const [type, area] of this.reserved) if (building.activeRooms(type).length === 0) keep(area)
    for (const hall of this.hallAreas) keep(hall)
    for (const { walls, lifts } of this.houses) for (const x of lifts) keep({ x, width: SHAFTS.standard.width, bottom: walls.bottom, top: walls.top })
    const reaches = new Map((building.heaps ?? []).filter(isKeptFind).map((find) => [find, this.reachOf(find)]))
    this.map = { version: building.version, cells, neighbours: building.heaps ? countNeighbours(this.world) : [], plans: new Map(), reaches }
    return this.map
  }

  /** Where a find pleases people. */
  private reachOf(find: Heap): Area {
    const { building } = this.world
    const floor = building.toFloor(find.level)
    return { ...reachOf(this.world, find), bottom: floor, top: floor }
  }

  private isIn({ walls }: House, x: number): boolean {
    return x >= walls.x && x < walls.x + walls.width
  }

  private liftsOf(house: House): Shaft[] {
    return this.world.building.publicShafts.filter((shaft) => !shaft.isDemolished && this.isIn(house, shaft.x))
  }

  private get openHouses(): House[] {
    return this.houses.filter((house) => this.liftsOf(house).length > 0)
  }

  /** Cells where a room could still go, once cleared. */
  private cellsLeftIn({ walls }: House): number {
    const { building } = this.world
    const { cells } = this.current
    return range(walls.bottom, walls.top).reduce((sum, floor) => {
      const start = building.toLevel(floor) * building.size.width + walls.x
      return sum + cells.subarray(start, start + walls.width).filter((cell) => cell >= FREE).length
    }, 0)
  }

  // ---- What to build where

  /**
   * How much a room deserves its cells: 1 where it brings as many people as the last star asks from each cell left, less under that.
   * With space to spare, everything is worth building; once it runs short, the rooms open to visitors come first.
   * `least`: for those that are needed for something else than their number.
   */
  interestOf(type: RoomType, least: number): number {
    const cells = this.houses.reduce((sum, house) => sum + this.cellsLeftIn(house), 0)
    const wanted = STAR_RULES[LAST_STAR].population * PEOPLE_MARGIN - this.world.population
    if (wanted <= 0 || this.world.star < SHORT_FROM) return 1
    return Math.min(1, Math.max(least, (peoplePerCell(type) / (wanted / Math.max(1, cells))) ** 2))
  }

  /** Once nothing is free: where this room would bring the most people more than what stands there. The homes of the `spared` publics stay. */
  bestSwap(type: RoomType, floors: readonly number[], people: number, leastGain: number, spared: readonly Public[]): { plan: Plan; rooms: number[] } | undefined {
    const { building } = this.world
    const { width } = ROOMS[type]
    const height = heightOf(type)
    const standing = building.rooms.filter((room) => !room.isDemolished)
    let best: { plan: Plan; rooms: number[] } | undefined
    let bestGain = leastGain
    for (const house of this.openHouses) {
      const { walls } = house
      for (const floor of floors) {
        if (floor < walls.bottom || floor + height - 1 > walls.top) continue
        const near = standing.filter((room) => this.isIn(house, room.x) && building.toFloor(room.level) <= floor + height - 1 && building.toFloor(room.level) + heightOf(room.type) > floor)
        for (let x = walls.x; x + width <= walls.x + walls.width; x++) {
          const there = near.filter((room) => room.x < x + width && x < room.x + ROOMS[room.type].width)
          if (there.length === 0 || !there.every((room) => isPaid(room.type) && ROOMS[room.type].width < WIDE && !(room.audience && spared.includes(room.audience)))) continue
          const gain = people - there.reduce((sum, room) => sum + (roomSpec(room.type).use === 'client' ? Math.max(room.clientsToday, room.clientsYesterday) * PEOPLE_PER_CLIENT : room.occupants), 0)
          if (gain <= bestGain || !this.isOnlyRooms(x, width, floor, height, there)) continue
          const plan = this.planAt(x, width, floor, height)
          bestGain = gain
          best = { plan, rooms: there.map(({ id }) => id) }
        }
      }
    }
    return best
  }

  /** Neither an elevator, nor a find, nor a place kept. */
  private isOnlyRooms(x: number, width: number, floor: number, height: number, rooms: Room[]): boolean {
    const { building } = this.world
    return range(floor, floor + height - 1).every((each) => range(x, x + width - 1).every((cell) => {
      if (this.current.cells[building.toLevel(each) * building.size.width + cell] >= FREE) return true
      return rooms.some((room) => cell >= room.x && cell < room.x + ROOMS[room.type].width && each >= building.toFloor(room.level) && each < building.toFloor(room.level) + heightOf(room.type))
    }))
  }

  /** The best place for a room on these floors, the best ones first. The others are dearer to clear, farther to walk, or bothered by their neighbours. */
  find(type: RoomType, floors: readonly number[], name: string, isAccepted: (x: number, floor: number) => boolean, height = heightOf(type)): Plan | undefined {
    const { plans } = this.current
    const key = `${type} ${height} ${name} ${floors.join()}`
    if (!plans.has(key)) plans.set(key, this.search(type, floors, isAccepted, height))
    return plans.get(key)
  }

  private search(type: RoomType, floors: readonly number[], isAccepted: (x: number, floor: number) => boolean, height: number): Plan | undefined {
    const { building } = this.world
    const { width } = ROOMS[type]
    let best: Plan | undefined
    let bestScore = Infinity
    for (const house of this.openHouses) {
      const { walls } = house
      const lifts = this.liftsOf(house)
      for (const [rank, floor] of floors.entries()) {
        if (floor < walls.bottom || floor + height - 1 > walls.top || !isServed(lifts, building.toLevel(floor))) continue
        for (let x = walls.x; x + width <= walls.x + walls.width; x++) {
          const area = { x, width, bottom: floor, top: floor + height - 1 }
          const heaps = this.heapsIn(area)
          if (!heaps || (this.habits.order && heaps.length > 0)) continue
          const clearing = heaps.reduce((sum, id) => sum + clearingCost(this.world, building.heaps![id]), 0)
          const walk = Math.min(...lifts.map((lift) => Math.abs(lift.x + 1 - x - width / 2)))
          const score = rank * this.worth.floor + walk * this.worth.walk + clearing + this.sideEffects(type, area, heaps)
          if (score >= bestScore || !isAccepted(x, floor)) continue
          best = { x, floor, heaps, clearing }
          bestScore = score
        }
      }
    }
    return best
  }

  /** Right above or below a room of this type that no other floor is linked to yet. */
  findPartner(type: RoomType, floors: readonly number[], isAccepted: (x: number, floor: number) => boolean): Plan | undefined {
    const { building } = this.world
    const plans = building.activeRooms(type).filter((room) => building.blockOf(room).length === 1).flatMap(({ x, level }) => [level + 1, level - 1].flatMap((other): Plan[] => {
      const floor = building.toFloor(other)
      const heaps = floors.includes(floor) ? this.heapsIn({ x, width: ROOMS[type].width, bottom: floor, top: floor }) : undefined
      return heaps && isAccepted(x, floor) ? [this.planAt(x, ROOMS[type].width, floor, 1)] : []
    }))
    return plans.toSorted((a, b) => a.clearing - b.clearing)[0]
  }

  /** Within the reach of a find that is kept: a room with clients earns more there than anywhere else. */
  findNearFind(type: RoomType, floors: readonly number[], isAccepted: (x: number, floor: number) => boolean): Plan | undefined {
    const reaches = [...this.current.reaches.values()]
    const { width } = ROOMS[type]
    const isNear = (x: number, floor: number) => reaches.some((reach) => overlaps(reach, { x, width, bottom: floor, top: floor + heightOf(type) - 1 }))
    return reaches.length === 0 ? undefined : this.find(type, floors, 'near a find', (x, floor) => isNear(x, floor) && isAccepted(x, floor))
  }

  /** The heaps in the way, or nothing where something else stands. */
  private heapsIn({ x, width, bottom, top }: Area): number[] | undefined {
    const { building } = this.world
    const { cells } = this.current
    const heaps: number[] = []
    for (let floor = bottom; floor <= top; floor++) {
      const start = building.toLevel(floor) * building.size.width + x
      for (let cell = start; cell < start + width; cell++) {
        if (cells[cell] < FREE) return undefined
        if (cells[cell] !== FREE && !heaps.includes(cells[cell])) heaps.push(cells[cell])
      }
    }
    return heaps
  }

  /** What is on both sides of an area: the ids of the heaps, and the free cells. */
  private around({ x, width, bottom, top }: Area): { heaps: Set<number>; free: number } {
    const { building } = this.world
    const { cells } = this.current
    const around = { heaps: new Set<number>(), free: 0 }
    for (let floor = bottom; floor <= top; floor++) {
      for (const cellX of [x - 1, x + width]) {
        if (cellX < 0 || cellX >= building.size.width) continue
        const cell = cells[building.toLevel(floor) * building.size.width + cellX]
        if (cell >= 0) around.heaps.add(cell)
        else if (cell === FREE) around.free++
      }
    }
    return around
  }

  private sideEffects(type: RoomType, area: Area, cleared: number[]): number {
    const { building } = this.world
    const { neighbours } = this.current
    let cost = 0
    for (const id of cleared) {
      const heap = building.heaps![id]
      const used = Math.max(0, Math.min(area.x + area.width, heap.x + heap.width) - Math.max(area.x, heap.x))
      cost -= clearingCost(this.world, heap) * (1 - used / heap.width) * CLEARED_SHARE + neighbours[id] * this.worth.relief
    }
    for (const floor of range(area.bottom, area.top)) {
      const gaps = [this.gapFrom(area.x - 1, floor, -1), this.gapFrom(area.x + area.width, floor, 1)]
      for (const gap of gaps) if (gap < NARROW) cost += gap * this.worth.lostCell
      if (gaps.includes(0)) cost -= this.worth.flush
    }
    if (!isPaid(type)) return cost
    for (const id of this.around(area).heaps) if (!cleared.includes(id)) cost += this.worth.relief
    const reaches = [...this.current.reaches.values()].filter((reach) => overlaps(reach, area))
    if (reaches.length === 0) return cost
    const isShop = roomSpec(type).use === 'client'
    // Any other room takes the place of one that the find would make richer.
    const change = isShop ? this.extraSales(type) : -range(area.x, area.x + area.width - 1).filter((x) => reaches.some((reach) => x >= reach.x && x < reach.x + reach.width)).length * this.hopedSales
    return cost - this.worth.find - change * this.daysWorth
  }

  /** Cells up to the next thing that stands, no farther than what a room needs. */
  private gapFrom(x: number, floor: number, step: number): number {
    const { building } = this.world
    const start = building.toLevel(floor) * building.size.width
    let gap = 0
    while (gap < NARROW && x + gap * step >= 0 && x + gap * step < building.size.width && this.current.cells[start + x + gap * step] >= FREE) gap++
    return gap
  }

  /** Clears what a plan needs. False when a find was kept in its place: it needs another plan. */
  clearFor({ heaps }: Pick<Plan, 'heaps'>, mustGive = false): boolean {
    return heaps.map((id) => this.clear(id, mustGive)).every((isGone) => isGone)
  }

  /** Clears a heap, then keeps or gives what it hid. False when something still stands there. */
  private clear(id: number, mustGive = false): boolean {
    const { finds } = this.habits
    const heap = this.world.building.heaps![id]
    const demolish = () => !this.simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })
    if (isRubble(heap) && !demolish()) return false
    if (!isKeptFind(heap)) return true
    if (finds === 'keep') this.makeWayFor(heap)
    if (finds === 'keep' || (!mustGive && finds !== 'give' && this.isWorthKeeping(heap))) return false
    return demolish()
  }

  /** For who never gives a find: what was to stand there goes elsewhere. */
  private makeWayFor({ x, width, level }: Heap): void {
    const floor = this.world.building.toFloor(level)
    const area = { x, width, bottom: floor, top: floor }
    for (const [type, place] of [...this.reserved]) {
      if (!overlaps(place, area)) continue
      this.reserved.delete(type)
      this.reserve(type)
    }
    const house = this.houses.find((each) => this.isIn(each, x))!
    const { walls, doorX, hallX } = house
    const columnOf = (left: number): Area => ({ ...walls, x: left, width: SHAFTS.standard.width })
    const nearest = (to: number, size: number, isRight: (left: number) => boolean) =>
      range(walls.x, walls.x + walls.width - size).filter(isRight).sort((a, b) => Math.abs(a - to) - Math.abs(b - to))[0] as number | undefined
    // Each elevator to come keeps a column of its own.
    house.lifts = house.lifts.reduce<number[]>((kept, lift) => {
      const isBlocked = overlaps(columnOf(lift), area)
      const isFree = (left: number) => this.isOpen(columnOf(left)) && ![...kept, ...house.lifts].some((other) => overlaps(columnOf(left), columnOf(other)))
      return [...kept, ...[isBlocked ? (nearest(lift, SHAFTS.standard.width, isFree) ?? []) : lift].flat()]
    }, [])
    if (hallX !== undefined && overlaps(hallArea(hallX), area)) house.hallX = nearest(doorX, ROOMS.hall.width, (left) => this.isOpen(hallArea(left)) && !house.lifts.some((lift) => overlaps(hallArea(left), columnOf(lift))))
    this.map = undefined
  }

  // ---- To keep a find, or to give it

  /** What one euro a day from now on is worth today. */
  private get daysWorth(): number {
    const { tick, star, money, ledgers: [today, day = today] } = this.world
    const earned = Math.max(1, day.rents + day.hotel + day.clients + day.wages + day.upkeep)
    const daysLeft = star < LAST_STAR ? Math.max(8, EXPECTED.lastDay - tick / TICKS_PER_DAY) : Math.max(0, worksPrice(ROOMS[this.project].cost, star) - money) / earned
    return (1 - Math.exp(-this.growthPerDay * daysLeft)) / this.growthPerDay
  }

  private get growthPerDay(): number {
    return EXPECTED.growthPerDay[this.world.star - 1]
  }

  private get extraShare(): number {
    return ((this.world.config.place.finds?.effect.salesPercent ?? 100) - 100) / 100
  }

  /** What a find adds to this room in a day. */
  private extraSales(type: RoomType): number {
    const { use, income, capacity } = roomSpec(type)
    return use === 'client' ? income * capacity * EXPECTED.filled * this.extraShare : 0
  }

  /** What it would add to one cell of a room to come: there are not enough of them for all the cells that the finds reach. */
  private get hopedSales(): number {
    const { current, world: { star } } = this
    if (current.hopedSales !== undefined) return current.hopedSales
    const reaches = [...current.reaches.values()]
    const cells = reaches.reduce((sum, reach, index) => sum + this.shopCellsIn(reach, reaches.slice(0, index)), 0)
    return (current.hopedSales = Math.min(1, EXPECTED.shopCells[star - 1] / Math.max(1, cells)) * EXPECTED.hope * EXPECTED.salesPerCell * this.extraShare)
  }

  /** Cells where a room with clients could still come, out of the reach of the other finds. */
  private shopCellsIn({ x: left, width, bottom: floor }: Area, others: readonly Area[]): number {
    const { building } = this.world
    const start = building.toLevel(floor) * building.size.width
    const isOpen = (x: number) => x >= 0 && x < building.size.width && this.current.cells[start + x] >= FREE
    const isWide = (x: number) => {
      let [from, to] = [x, x]
      while (to - from + 1 < NARROW_SHOP && isOpen(from - 1)) from--
      while (to - from + 1 < NARROW_SHOP && isOpen(to + 1)) to++
      return to - from + 1 >= NARROW_SHOP
    }
    return range(left, left + width - 1).filter((x) => isOpen(x) && isWide(x) && !others.some((other) => overlaps(other, { x, width: 1, bottom: floor, top: floor }))).length
  }

  /** What the shops in its reach bring until the end, those that another find does not reach already, and the gift that can still be had then, against the gift of today and the price of clearing as many cells elsewhere. */
  private isWorthKeeping(heap: Heap): boolean {
    const { building, config: { place } } = this.world
    const floor = building.toFloor(heap.level)
    if (this.isAwaited({ x: heap.x, width: heap.width, bottom: floor, top: floor })) return false
    const { gift } = place.finds!
    const others = [...this.current.reaches].filter(([find]) => find !== heap).map(([, reach]) => reach)
    const areaOf = ({ type, x, level }: Room): Area => ({ x, width: ROOMS[type].width, bottom: building.toFloor(level), top: building.toFloor(level) + heightOf(type) - 1 })
    const shops = neighboursOf(this.world, heap).filter((room) => !others.some((reach) => overlaps(reach, areaOf(room))))
    const sales = shops.reduce((sum, { type }) => sum + this.extraSales(type), 0) + this.shopCellsIn(this.reachOf(heap), others) * this.hopedSales
    const giftLater = gift * (1 - this.growthPerDay * this.daysWorth)
    return sales * this.daysWorth + giftLater > gift + heap.width * place.rubble!.costPerCell
  }

  /** An elevator, a hall or a great room will stand there. */
  private isAwaited(area: Area): boolean {
    const { building } = this.world
    const reserved = [...this.reserved].filter(([type]) => building.activeRooms(type).length === 0).map(([, place]) => place)
    const columns = this.houses.flatMap(({ walls, lifts }) => lifts.map((x) => ({ ...walls, x, width: SHAFTS.standard.width })))
    return [...reserved, ...this.hallAreas, ...columns].some((place) => overlaps(place, area))
  }

  /** A find that no longer earns its place is given up: the gift is the same at any time. */
  private giveFinds(): void {
    if (this.habits.finds || this.world.building.activeRooms(this.project).length > 0) return
    this.world.building.heaps?.forEach((heap, id) => {
      if (isKeptFind(heap) && !this.isWorthKeeping(heap)) this.simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })
    })
  }

  /** Clears what bothers the most rooms for its price, as long as it is worth it. */
  tidy(budget: number): void {
    const { building } = this.world
    this.giveFinds()
    if (this.isRowStarted) this.clearInOrder(budget)
    if (!building.heaps || this.habits.order) return
    const { neighbours } = this.current
    const bothersome = building.heaps.map((heap, id) => ({ id, cost: isRubble(heap) ? clearingCost(this.world, heap) : Infinity, worth: neighbours[id] * this.worth.relief }))
      .filter(({ cost, worth }) => cost < worth).sort((a, b) => a.cost / a.worth - b.cost / b.worth)
    let left = budget
    for (const { id, cost } of bothersome) {
      if (cost > left) return
      left -= cost
      this.clear(id)
    }
  }

  /** Chooses neither where it builds nor what it clears for it. */
  get isOrdered(): boolean {
    return this.habits.order !== undefined
  }

  /** The next heap in the order of this player, or its next row. True as soon as one is left, even when the money is still missing. */
  clearInOrder(budget: number): boolean {
    const { building } = this.world
    const isByRow = this.habits.order === 'rows'
    const open = this.openHouses.toSorted((a, b) => this.liftsOf(a)[0].id - this.liftsOf(b)[0].id)
    const heaps = (building.heaps ?? []).flatMap((heap, id) => {
      const house = open.findIndex((each) => this.isIn(each, heap.x))
      const floor = building.toFloor(heap.level)
      const area = { x: heap.x, width: heap.width, bottom: floor, top: floor }
      return isRubble(heap) && house !== -1 ? [{ id, x: heap.x, space: isByRow ? 0 : this.around(area).free, row: house * building.levels * 2 + (floor < 0 ? -floor : floor === 0 ? 0 : building.levels + floor), cost: clearingCost(this.world, heap) }] : []
    })
    if (heaps.length === 0) return false
    // Among the cheapest ones, the one that makes a free place wider.
    heaps.sort((a, b) => (isByRow ? a.row - b.row || a.x - b.x : a.cost - b.cost || b.space - a.space))
    let left = budget
    this.isRowStarted = false
    for (const { id, cost } of isByRow ? heaps.filter(({ row }) => row === heaps[0].row) : heaps.slice(0, 1)) {
      if (cost > left) {
        this.isRowStarted = isByRow
        return true
      }
      left -= cost
      this.clear(id)
    }
    return true
  }

  // ---- Elevators and halls

  /** Columns for one more elevator in the same building. */
  columnsBeside(shaft: Shaft): number[] {
    return this.houses.find((house) => this.isIn(house, shaft.x))?.lifts ?? []
  }

  /** The building to open next: the least to pay for each cell, the first elevator, the hall and the rubble all counted. */
  nextHouse(): { x: number; bottom: number; top: number } | undefined {
    const { building, config } = this.world
    const entrance = config.place.hallX + ROOMS.hall.width / 2
    const closed = this.houses.filter((house) => house.lifts.length > 0 && this.liftsOf(house).length === 0)
    const costOf = (house: House) => {
      const { walls, hallX } = house
      const works = SHAFTS.standard.cost + SHAFTS.standard.costPerFloor * (walls.top - walls.bottom + 1) + (hallX === undefined ? 0 : ROOMS.hall.cost)
      const heaps = building.heaps?.filter((heap) => isRubble(heap) && this.isIn(house, heap.x)) ?? []
      const rubble = heaps.reduce((sum, heap) => sum + clearingCost(this.world, heap), 0)
      return (worksPrice(works, this.world.star) + rubble) / Math.max(1, this.cellsLeftIn(house)) + DISTANCE_PRICE * Math.abs(house.doorX - entrance)
    }
    const isEntrance = (house: House) => Number(this.isIn(house, config.place.hallX))
    const [next] = closed.toSorted((a, b) => isEntrance(b) - isEntrance(a) || costOf(a) - costOf(b))
    return next && { x: next.lifts[0], bottom: next.walls.bottom, top: Math.min(next.walls.top, next.walls.bottom + SHAFTS.standard.maxSpan) }
  }

  /** Part of the open buildings that can still take rooms. */
  get openShare(): number {
    const open = this.openHouses
    const all = open.reduce((sum, { walls }) => sum + walls.width * (walls.top - walls.bottom + 1), 0)
    return open.reduce((sum, house) => sum + this.cellsLeftIn(house), 0) / Math.max(1, all)
  }

  /** Where visitors come and have no hall near. */
  hallWanted(): Plan | undefined {
    const { building } = this.world
    const halls = groundHalls(this.world)
    const isServed = (house: House) => halls.some((hall) => this.isIn(house, hall.x))
    const hosts = (house: House) => building.rooms.filter(({ type, x, isDemolished }) => !isDemolished && (roomSpec(type).use === 'client' || roomSpec(type).use === 'hotel') && this.isIn(house, x)).length
    const [house] = this.openHouses.filter((each) => each.hallX !== undefined && !isServed(each) && hosts(each) >= ROOMS_FOR_HALL).sort((a, b) => hosts(b) - hosts(a))
    return house && this.planAt(house.hallX!, ROOMS.hall.width, 0, 1)
  }

  planOfShaft(x: number, bottom: number, top: number): Plan {
    return this.planAt(x, SHAFTS.standard.width, bottom, top - bottom + 1)
  }

  /** Nothing once a first room of this type stands there. */
  placeReservedFor(type: RoomType): Plan | undefined {
    const area = this.reserved.get(type)
    return area && this.world.building.activeRooms(type).length === 0 ? this.planAt(area.x, area.width, area.bottom, heightOf(type)) : undefined
  }

  private planAt(x: number, width: number, floor: number, height: number): Plan {
    const { building } = this.world
    const heaps = (building.heaps ?? []).flatMap((heap, id) => {
      const isIn = (isRubble(heap) || isKeptFind(heap)) && heap.x < x + width && x < heap.x + heap.width && building.toFloor(heap.level) >= floor && building.toFloor(heap.level) < floor + height
      return isIn ? [id] : []
    })
    return { x, floor, heaps, clearing: heaps.reduce((sum, id) => sum + Math.max(0, clearingCost(this.world, building.heaps![id])), 0) }
  }
}

/** What became of the buildings, their rubble and their finds. */
export interface TownReport {
  people: number
  heaps: number
  cleared: number
  kept: number
  given: number
  /** Percent of the cells with a room, an elevator or a find. */
  used: number
  built: number
  demolished: number
}

export function reportTown({ building, config, population }: World): TownReport {
  const { outlines = [], finds } = config.place
  const { heaps = [], rooms } = building
  const all = outlines.reduce((sum, { width, floors, basements }) => sum + width * (floors + basements + 1), 0)
  const rubble = heaps.filter(isRubble)
  const free = outlines.reduce((sum, { x }) => sum + (building.freeCellsOf(x) ?? 0), 0)
  const kept = heaps.filter(isKeptFind).length
  return {
    people: population, heaps: heaps.length, cleared: heaps.length - rubble.length, kept, given: (finds?.count ?? 0) - kept - rubble.filter(({ find }) => find).length,
    used: Math.round((100 * (all - free - rubble.reduce((sum, { width }) => sum + width, 0))) / Math.max(1, all)),
    built: rooms.length, demolished: rooms.filter(({ isDemolished }) => isDemolished).length,
  }
}
