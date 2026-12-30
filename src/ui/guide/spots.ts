import { NOISE_CELLS } from '../../data/balance.ts'
import { ROOMS, SHAFTS, STAIRS, type RoomType } from '../../data/catalog.ts'
import { GUIDE_GOALS, type GuideStep } from '../../data/guide.ts'
import { heightOf } from '../../sim/building.ts'
import { isInsideWalls, isSameOutline, topFloorAt } from '../../sim/outlines.ts'
import type { BuildingView, DemandView, ShaftView } from '../../worker/protocol.ts'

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

function isFree(blocks: Block[], x: number, width: number, bottom: number, top: number): boolean {
  return blocks.every((block) => block.x >= x + width || block.end <= x || block.bottom > top || block.top < bottom)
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
function secondHallBlock(building: BuildingView): Block[] {
  const hall = groundHall(building)
  if (!hall) return []
  const { basements } = building.size
  const { width } = ROOMS.hall
  return [{ x: hall.x + width, end: hall.x + 2 * width, bottom: basements, top: basements, isLoud: false }]
}

function spotForLift(building: BuildingView): Spot | undefined {
  const { basements } = building.size
  const { width } = SHAFTS.standard
  const [bottom, top] = [basements, basements + GUIDE_GOALS.liftFloor]
  const hall = groundHall(building)
  if (!hall) return undefined
  const blocks = blocksOf(building)
  for (let away = 0; away < FARTHEST_CELLS; away++) {
    for (const x of [hall.x - width - away, hall.x + ROOMS.hall.width + away]) {
      if (!isInsideWalls(building, { x, width, bottom, top }) || !isFree(blocks, x, width, bottom, top)) continue
      return { x, width, bottomFloor: 0, topFloor: GUIDE_GOALS.liftFloor }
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
  const blocks = [...blocksOf(building), ...secondHallBlock(building)]
  const served = floors.filter((floor) => lift.served[floor + basements] && floor + height <= allFloors)
  for (const isStrict of needsQuiet ? [true, false] : [false]) {
    for (const floor of served) {
      const level = floor + basements
      const top = level + height - 1
      for (let away = 0; away < FARTHEST_CELLS; away++) {
        for (const x of [lift.x - width - away, lift.x + SHAFTS[lift.kind].width + away]) {
          const isInside = isInsideWalls(building, { x, width, bottom: level, top }) && isSameOutline(building, x, lift.x)
          if (isInside && isFree(blocks, x, width, level, top) && (!isStrict || isQuiet(blocks, x, width, level, top))) return { x, width, bottomFloor: floor, topFloor: top - basements }
        }
      }
    }
  }
  return undefined
}

const upFrom = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index)

/** Where Odette would build this room: clients at the bottom, travellers at the top, homes in the calm. She shows no place under the ground. */
export function spotForNew(room: RoomType, building: BuildingView): Spot | undefined {
  const top = (tallestLift(building)?.top ?? 0) - building.size.basements
  const { use, floors } = ROOMS[room]
  if (floors === 'basement') return undefined
  if (use === 'client') return spotForRoom(building, room, upFrom(0, top), false)
  if (use === 'service') return spotForRoom(building, room, upFrom(1, top), false)
  return spotForRoom(building, room, use === 'hotel' ? upFrom(1, top).reverse() : [...upFrom(2, top), 1], ROOMS[room].noise === 'low')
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
