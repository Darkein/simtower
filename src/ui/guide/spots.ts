import { NOISE_CELLS } from '../../data/balance.ts'
import { ROOMS, SHAFTS, STAIRS, type RoomType } from '../../data/catalog.ts'
import { GUIDE_GOALS, type GuideStep } from '../../data/guide.ts'
import { heightOf } from '../../sim/building.ts'
import { isSameOutline, topFloorAt } from '../../sim/outlines.ts'
import type { BuildingView, DemandView, HeapView, ShaftView } from '../../worker/protocol.ts'
import { isAreaFree } from '../building.ts'

/** A place to build, in cells and floors. */
export interface Spot {
  x: number
  width: number
  bottomFloor: number
  topFloor: number
}

interface Block {
  x: number
  end: number
  bottom: number
  top: number
  isLoud: boolean
}

/** Farther from the elevator, people would walk too much. */
const FARTHEST_CELLS = 24

function blocksOf({ rooms, shafts, stairs }: BuildingView): Block[] {
  return [
    ...rooms.map(({ type, x, level }) => ({ x, end: x + ROOMS[type].width, bottom: level, top: level + heightOf(type) - 1, isLoud: ROOMS[type].noise !== 'low' })),
    ...shafts.map(({ kind, x, bottom, top }) => ({ x, end: x + SHAFTS[kind].width, bottom, top, isLoud: false })),
    ...stairs.map(({ x, bottom }) => ({ x, end: x + STAIRS.width, bottom, top: bottom + 1, isLoud: false })),
  ]
}

/** Cafés and shops are heard a few cells away, and right above and below. */
function isQuiet(blocks: Block[], x: number, width: number, low: number, high: number): boolean {
  return blocks.every(({ isLoud, x: start, end, bottom, top }) => {
    const margin = bottom <= high && top >= low ? NOISE_CELLS : 0
    return !isLoud || bottom > high + 1 || top < low - 1 || start >= x + width + margin || end <= x - margin
  })
}

export function tallestLift({ shafts, size }: BuildingView): ShaftView | undefined {
  return shafts.filter(({ kind, bottom, top }) => kind !== 'service' && bottom <= size.basements && top > size.basements).sort((one, two) => two.top - one.top)[0]
}

const groundHall = ({ rooms, size }: BuildingView) => rooms.find(({ type, level }) => type === 'hall' && level === size.basements)

/** Beside the hall, the ground floor keeps the place of a second one. */
function isKeptForHall(building: BuildingView, x: number, width: number, floor: number): boolean {
  const start = (groundHall(building)?.x ?? Infinity) + ROOMS.hall.width
  return floor === 0 && x + width > start && x < start + ROOMS.hall.width
}

function spotForLift(building: BuildingView): Spot | undefined {
  const { width } = SHAFTS.standard
  const hall = groundHall(building)
  if (!hall) return undefined
  for (let away = 0; away < FARTHEST_CELLS; away++) {
    for (const x of [hall.x - width - away, hall.x + ROOMS.hall.width + away]) {
      if (isSameOutline(building, x, hall.x) && isAreaFree(building, x, width, 0, GUIDE_GOALS.liftFloor)) return { x, width, bottomFloor: 0, topFloor: GUIDE_GOALS.liftFloor }
    }
  }
  return undefined
}

/** The free place nearest to the elevator, on the first of these floors that has one. A quiet place comes first. */
function spotForRoom(building: BuildingView, room: RoomType, floors: number[], needsQuiet: boolean): Spot | undefined {
  const lift = tallestLift(building)
  if (!lift) return undefined
  const { basements, floors: allFloors } = building.size
  const { width } = ROOMS[room]
  const height = heightOf(room)
  const blocks = blocksOf(building)
  const served = floors.filter((floor) => lift.served[floor + basements] && floor + height <= allFloors)
  for (const isStrict of needsQuiet ? [true, false] : [false]) {
    for (const floor of served) {
      const level = floor + basements
      const top = level + height - 1
      for (let away = 0; away < FARTHEST_CELLS; away++) {
        for (const x of [lift.x - width - away, lift.x + SHAFTS[lift.kind].width + away]) {
          const isFree = isSameOutline(building, x, lift.x) && isAreaFree(building, x, width, floor, top - basements) && !isKeptForHall(building, x, width, floor)
          if (isFree && (!isStrict || isQuiet(blocks, x, width, level, top))) return { x, width, bottomFloor: floor, topFloor: top - basements }
        }
      }
    }
  }
  return undefined
}

const upFrom = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index)

/** The floors where Odette would build this room, the best first: clients at the bottom, travellers at the top, homes in the calm. She shows no place under the ground. */
function floorsFor(room: RoomType, building: BuildingView): number[] {
  const top = (tallestLift(building)?.top ?? 0) - building.size.basements
  const { use, floors } = ROOMS[room]
  if (floors === 'basement') return []
  if (use === 'client') return upFrom(0, top)
  if (use === 'service') return upFrom(1, top)
  return use === 'hotel' ? upFrom(1, top).reverse() : [...upFrom(2, top), 1]
}

export function spotForNew(room: RoomType, building: BuildingView): Spot | undefined {
  const { use, noise } = ROOMS[room]
  return spotForRoom(building, room, floorsFor(room, building), use !== 'client' && use !== 'service' && noise === 'low')
}

/** What to clear when that room finds no place: the rubble nearest to the elevator, on the first of these floors that has some. */
export function rubbleToClear(room: RoomType, building: BuildingView): HeapView | undefined {
  const lift = tallestLift(building)
  if (!lift || !building.heaps) return undefined
  const distance = ({ x, width }: HeapView) => Math.abs(x + width / 2 - lift.x)
  const near = building.heaps.filter((heap) => !heap.find && isSameOutline(building, heap.x, lift.x)).toSorted((one, two) => distance(one) - distance(two))
  for (const floor of floorsFor(room, building)) {
    const level = floor + building.size.basements
    const heap = lift.served[level] ? near.find((other) => other.level === level) : undefined
    if (heap) return heap
  }
  return undefined
}

export const ROOM_OF_STEP: Partial<Record<GuideStep, RoomType>> = { tenants: 'office', cafe: 'cafe', janitor: 'janitor', hotel: 'hotelRoom' }

/** Before the second star: rooms worth advising, all open from the start. */
const ADVISED_ROOMS: RoomType[] = ['office', 'apartment', 'hotelRoom', 'shop', 'cafe', 'bakery', 'studio']
/** The population counts a quarter of the visitors. */
const PEOPLE_PER_CLIENT = 1 / 4

/** The room that would bring the most people for its price, among those that lack places. */
export function roomToAdvise(demand: DemandView[]): RoomType | undefined {
  const gains = demand.filter(({ type }) => ADVISED_ROOMS.includes(type)).map(({ type, wanted, offered }) => {
    const { capacity, cost, use } = ROOMS[type]
    const people = Math.min(capacity, wanted - offered) * (use === 'client' ? PEOPLE_PER_CLIENT : 1)
    return { type, people, gain: people / cost }
  })
  return gains.filter(({ people }) => people >= 1).sort((one, two) => two.gain - one.gain)[0]?.type
}

/** Another building, with nothing that goes up yet. */
export const hasEmptyBuilding = (building: BuildingView): boolean =>
  building.outlines?.some(({ x }) => building.shafts.every(({ kind, x: liftX }) => kind === 'service' || !isSameOutline(building, x, liftX))) === true

/** The floor to give to the elevator of a full tower. Nothing once it is as high as it can be. */
export function floorToRaise(building: BuildingView, highestFloor = building.size.floors - 1): number | undefined {
  const lift = tallestLift(building)
  if (!lift) return undefined
  const top = lift.top - building.size.basements
  const highest = Math.min(highestFloor, topFloorAt(building, lift.x))
  return top < highest ? Math.min(highest, top + GUIDE_GOALS.addedFloors) : undefined
}

/** Where Odette would build what the step asks for. */
export function spotFor(step: GuideStep, building: BuildingView): Spot | undefined {
  const room = ROOM_OF_STEP[step]
  return step === 'lift' ? spotForLift(building) : room && spotForNew(room, building)
}
