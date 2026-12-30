import { LINKED_ROOMS, ROOMS, type RoomType } from '../data/catalog.ts'
import type { Price } from '../data/balance.ts'
import { adoptPrice, blocksOf, innerStairsOf, type Block } from '../sim/links.ts'
import { zoneAt } from '../sim/outlines.ts'
import type { BuildingView, RoomView } from '../worker/protocol.ts'

const blocksByView = new WeakMap<BuildingView, Map<number, Block<RoomView>>>()

/** The linked rooms of each room, by its id. Worked out once: a view never changes, another one replaces it. */
export function blocksIn(view: BuildingView): Map<number, Block<RoomView>> {
  let blocks = blocksByView.get(view)
  if (!blocks) {
    blocks = new Map(Array.from(blocksOf(view.rooms), ([{ id }, block]) => [id, block]))
    blocksByView.set(view, blocks)
  }
  return blocks
}

/** The same building with other rooms: some floors gain or lose their inner stairs. The rooms stay in the order of their age. */
const withRooms = (view: BuildingView, rooms: RoomView[]): BuildingView => ({ ...view, rooms, innerStairs: innerStairsOf(blocksOf(rooms).values(), view.stairs) })

/** The price is the one of the whole block. */
export function withPrice(view: BuildingView, id: number, price: Price): BuildingView {
  const linked = new Set(blocksIn(view).get(id)?.flat().map((room) => room.id))
  return withRooms(view, view.rooms.map((room) => (room.id === id || linked.has(room.id) ? { ...room, price } : room)))
}

export function withRoom(view: BuildingView, type: RoomType, x: number, level: number): BuildingView {
  const room: RoomView = { id: (view.rooms.at(-1)?.id ?? 0) + 1, type, x, level, price: 'normal', isOpenLeft: false }
  const rooms = [...view.rooms, room]
  adoptPrice(rooms, room)
  return withRooms(view, rooms)
}

/** An express elevator only stops where there is a hall. */
export function withoutRoom(view: BuildingView, id: number): BuildingView {
  const rooms = view.rooms.filter((room) => room.id !== id)
  const hallZones = new Set(rooms.filter(({ type }) => type === 'hall').map(({ x, level }) => zoneAt(view, x, level)))
  const shafts = view.shafts.map((shaft) => (shaft.kind === 'express' ? { ...shaft, served: shaft.served.map((isServed, level) => isServed && hallZones.has(zoneAt(view, shaft.x, level))) } : shaft))
  return withRooms({ ...view, shafts }, rooms)
}

/** Without a paid flight, the block behind it may have its own stairs again. */
export const withoutFlight = (view: BuildingView, id: number): BuildingView => withRooms({ ...view, stairs: view.stairs.filter((flight) => flight.id !== id) }, view.rooms)

/** One of the rooms that link two floors, first those with stairs. */
export function roomOnTwoFloors(view: BuildingView): number | undefined {
  return view.innerStairs[0]?.room ?? [...blocksIn(view).values()].find((block) => block.length > 1)?.[0][0].id
}

/** Does a room of the same type stand right beside this place, below it or above it? */
export function hasTwinBeside({ rooms }: BuildingView, type: RoomType, x: number, level: number): boolean {
  const { width } = ROOMS[type]
  return LINKED_ROOMS.includes(type) && rooms.some((room) => room.type === type && Math.abs(room.x - x) / width + Math.abs(room.level - level) === 1)
}
