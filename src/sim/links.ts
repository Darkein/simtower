import { LINKED_ROOMS, MAX_LINKED_ROOMS, ROOMS } from '../data/catalog.ts'
import type { Room } from './building.ts'

/**
 * The rooms that have no wall between them, from left to right, for each room that may have such neighbours.
 * The oldest first: a new room joins a group, and never changes the others.
 */
export function linkedRooms(rooms: readonly Room[]): Map<Room, Room[]> {
  const groupOf = new Map<Room, Room[]>()
  const roomAt = new Map<string, Room>()
  for (const room of rooms) {
    const { type, x, level, price, isDemolished } = room
    if (isDemolished || !LINKED_ROOMS.includes(type)) continue
    const { width } = ROOMS[type]
    let group = [room]
    for (const besideX of [x - width, x + width]) {
      const beside = roomAt.get(`${level}/${besideX}`)
      if (beside?.type !== type || beside.price !== price) continue
      const others = groupOf.get(beside)!
      if (group.length + others.length <= MAX_LINKED_ROOMS) group = besideX < x ? [...others, ...group] : [...group, ...others]
    }
    roomAt.set(`${level}/${x}`, room)
    for (const member of group) groupOf.set(member, group)
  }
  return groupOf
}

/** A new room takes the price of a neighbour when that links them, the left one first. */
export function adoptPrice(rooms: readonly Room[], room: Room): void {
  const { width } = ROOMS[room.type]
  for (const x of [room.x - width, room.x + width]) {
    const beside = rooms.find((other) => !other.isDemolished && other.type === room.type && other.level === room.level && other.x === x)
    if (!beside) continue
    room.price = beside.price
    if (linkedRooms(rooms).get(room)?.includes(beside)) return
  }
  room.price = 'normal'
}
