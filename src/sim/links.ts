import { INNER_STAIRS_PLACE, LINKED_ROOMS, MAX_LINKED_ROOMS, ROOMS, STAIRS, type RoomType } from '../data/catalog.ts'
import type { Price } from '../data/balance.ts'
import { isCrossed, isStaffRoom, isStairwellFree, type Flight } from './building.ts'

/** What the links depend on: the same for a room of the simulation and for one of the display. */
export interface LinkableRoom {
  id: number
  type: RoomType
  x: number
  level: number
  price: Price
  isDemolished?: boolean
}

/** Rooms without a wall between them, from left to right, and the floor linked to it. */
interface Row<Item> {
  rooms: Item[]
  partner?: Row<Item>
}

/** One or two floors of linked rooms, the lower one first. */
export type Block<Item> = Item[][]

/** Stairs inside a block, that come with it for nothing. */
export interface InnerStairs {
  x: number
  bottom: number
  /** The room at their foot. */
  room: number
  type: RoomType
}

/** Where a neighbour of a room may be, in the order in which their price is adopted. */
const SIDES = [{ columns: -1, levels: 0 }, { columns: 1, levels: 0 }, { columns: 0, levels: -1 }, { columns: 0, levels: 1 }] as const
export type LinkSide = 'beside' | 'below' | 'above'

const isLinkable = ({ type, isDemolished }: LinkableRoom) => !isDemolished && LINKED_ROOMS.includes(type)
const placeOf = (room: LinkableRoom, { columns, levels }: (typeof SIDES)[number]) => ({ x: room.x + columns * ROOMS[room.type].width, level: room.level + levels })

/**
 * The block of each room that may have linked neighbours.
 * The oldest room first: a new one joins a block, and never breaks another.
 */
export function blocksOf<Item extends LinkableRoom>(rooms: readonly Item[]): Map<Item, Block<Item>> {
  const rowOf = new Map<Item, Row<Item>>()
  const roomAt = new Map<string, Item>()
  for (const room of rooms) {
    if (!isLinkable(room)) continue
    const neighbourAt = (side: (typeof SIDES)[number]) => {
      const { x, level } = placeOf(room, side)
      const other = roomAt.get(`${level}/${x}`)
      return other?.type === room.type && other.price === room.price ? rowOf.get(other) : undefined
    }
    let row: Row<Item> = { rooms: [room] }
    rowOf.set(room, row)
    for (const side of SIDES) {
      const other = neighbourAt(side)
      if (!other) continue
      if (side.levels === 0) row = joinRows(row, other, rowOf) ?? row
      else if (!row.partner && !other.partner) {
        row.partner = other
        other.partner = row
      }
    }
    roomAt.set(`${room.level}/${room.x}`, room)
  }
  const blocks = new Map<Item, Block<Item>>()
  for (const [room, { rooms: row, partner }] of rowOf) {
    if (blocks.has(room)) continue
    const block = partner ? [row, partner.rooms].sort(([one], [two]) => one.level - two.level) : [row]
    for (const each of block.flat()) blocks.set(each, block)
  }
  return blocks
}

/** Two rows side by side become one. When both are linked to another floor, those two rows must become one as well. */
function joinRows<Item extends LinkableRoom>(one: Row<Item>, two: Row<Item>, rowOf: Map<Item, Row<Item>>): Row<Item> | undefined {
  if (!canJoin(one, two)) return undefined
  const [partner, otherPartner] = [one.partner, two.partner]
  const joined = mergeRows(one, two, rowOf)
  joined.partner = partner && otherPartner ? mergeRows(partner, otherPartner, rowOf) : (partner ?? otherPartner)
  if (joined.partner) joined.partner.partner = joined
  return joined
}

function canJoin<Item extends LinkableRoom>(one: Row<Item>, two: Row<Item>): boolean {
  const areTouching = (first: Row<Item>, second: Row<Item>) => {
    const [left, right] = first.rooms[0].x < second.rooms[0].x ? [first, second] : [second, first]
    const last = left.rooms.at(-1)!
    return left.rooms[0].level === right.rooms[0].level && last.x + ROOMS[last.type].width === right.rooms[0].x && left.rooms.length + right.rooms.length <= MAX_LINKED_ROOMS
  }
  return areTouching(one, two) && (!one.partner || !two.partner || areTouching(one.partner, two.partner))
}

function mergeRows<Item extends LinkableRoom>(one: Row<Item>, two: Row<Item>, rowOf: Map<Item, Row<Item>>): Row<Item> {
  const merged: Row<Item> = { rooms: [...one.rooms, ...two.rooms].sort((first, second) => first.x - second.x) }
  for (const room of merged.rooms) rowOf.set(room, merged)
  return merged
}

/** How a room is linked to its closest neighbour: another floor says more than the same one. */
export function linkSide<Item extends LinkableRoom>(block: Block<Item> | undefined, room: Item): LinkSide | undefined {
  const others = block?.flat().filter((other) => other !== room) ?? []
  const under = others.find(({ x, level }) => x === room.x && level !== room.level)
  if (under) return under.level < room.level ? 'below' : 'above'
  return others.length > 0 ? 'beside' : undefined
}

/** A new room takes the price of a neighbour when that links them: the left one first, then the right one, the one below and the one above. */
export function adoptPrice(rooms: readonly LinkableRoom[], room: LinkableRoom): void {
  for (const side of SIDES) {
    const { x, level } = placeOf(room, side)
    const neighbour = rooms.find((other) => !other.isDemolished && other.type === room.type && other.level === level && other.x === x)
    if (!neighbour) continue
    room.price = neighbour.price
    if (blocksOf(rooms).get(room)?.flat().includes(neighbour)) return
  }
  room.price = 'normal'
}

/** One staircase in each block of two floors, unless a flight in front of it already links them. A garden has none. */
export const innerStairsOf = (blocks: Iterable<Block<LinkableRoom>>, stairs: readonly Flight[]): InnerStairs[] =>
  [...new Set(blocks)].flatMap((block) => (isLinkedInFront(block, stairs) ? [] : (findStairs(block, stairs) ?? [])))

const hasStairs = ([[{ type }], upper]: Block<LinkableRoom>) => upper !== undefined && type !== 'garden'

function isLinkedInFront(block: Block<LinkableRoom>, stairs: readonly Flight[]): boolean {
  const [{ type, level }] = block[0]
  const flights = stairs.filter(({ bottom }) => bottom === level)
  return block.some((row) => isCrossed(flights, { x: row[0].x, width: row.length * ROOMS[type].width, bottom: level, top: level }))
}

/** The first free place, in front of the pair that made the block if it can: the stairs stay there when the block grows. */
function findStairs(block: Block<LinkableRoom>, stairs: readonly Flight[]): InnerStairs | undefined {
  if (!hasStairs(block)) return undefined
  const [lower, upper] = block
  const [{ type, level }] = lower
  const ageOf = (room: LinkableRoom) => Math.max(room.id, upper.find(({ x }) => x === room.x)!.id)
  const feet = lower.filter((room) => upper.some(({ x }) => x === room.x)).sort((one, two) => ageOf(one) - ageOf(two))
  const wanted = INNER_STAIRS_PLACE[type] ?? 0
  const places = [wanted, ...Array.from({ length: ROOMS[type].width - STAIRS.width + 1 }, (_, place) => place).filter((place) => place !== wanted)]
  return places.flatMap((place) => feet.map(({ id, x }) => ({ room: id, x: x + place, bottom: level, type }))).find(({ x }) => isStairwellFree(stairs, x, level))
}

/** Would a new flight leave two linked floors without any way between them? Their stairs step aside when there is room, or go when the flight does the same. */
export function takesStairsAway(blocks: Iterable<Block<LinkableRoom>>, stairs: readonly Flight[], flight: Flight): boolean {
  const after = [...stairs, flight]
  return [...new Set(blocks)].some((block) => {
    const crossed = findStairs(block, stairs)
    return crossed && !isLinkedInFront(block, stairs) && !isStairwellFree([crossed], flight.x, flight.bottom) && !isLinkedInFront(block, after) && !findStairs(block, after)
  })
}

/** Those of a room for the staff are not for the others. */
export const isForStaffOnly = ({ type }: InnerStairs): boolean => isStaffRoom(type)
