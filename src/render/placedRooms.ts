import { ROOMS, type RoomType } from '../data/catalog.ts'
import type { PlaceId } from '../data/places.ts'
import { heightOf } from '../sim/building.ts'
import type { BuildingView, RoomView } from '../worker/protocol.ts'
import type { RoomPictures, TowerAtlas } from './atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX } from './atlas/types.ts'
import { hash } from './hash.ts'

/** A hall has the materials of its place, and one plan for the ground floor. */
// Borrowed from the city until the old town is drawn.
const HALL_SCHEMES: Record<PlaceId, number> = { city: 0, sea: 1, mountain: 2, desert: 3, oldTown: 0 }

/** The picture that stands for this type, before any of it is built. */
export const usualPictures = (atlas: TowerAtlas, type: RoomType, place: PlaceId | undefined): RoomPictures | undefined =>
  atlas.roomsOf(type).find(({ art }) => type !== 'hall' || !place || art.scheme === HALL_SCHEMES[place])

/** A room of the building with the furniture it got. */
export interface PlacedRoom {
  id: number
  type: RoomType
  /** Missing when the atlas has no picture for this type. */
  pictures: RoomPictures | undefined
  /** In cells. */
  cell: number
  cells: number
  level: number
  levels: number
  floor: number
  /** Top left corner and size in art pixels, slab included. */
  x: number
  y: number
  width: number
  height: number
  /** The floors of the room, from 0, where a wall stands between it and the one that touches it on the left. */
  partitions: number[]
  /** How bright the lamps are now, from 0 to 1. The display makes it go up and down. */
  lamp: number
  /** How far a show is on, from 0 to 1: the lamps of its hall are down. */
  show: number
}

/**
 * Chooses the furniture of every room, different from the one of the neighbours built before it.
 * Only older rooms are looked at, so that a new room never changes the ones already there.
 */
export function placeRooms(view: BuildingView, atlas: TowerAtlas, previous: readonly PlacedRoom[]): PlacedRoom[] {
  const topLevel = view.size.floors + view.size.basements - 1
  const known = new Map(previous.map((room) => [room.id, room]))
  const chosen = new Map<number, PlacedRoom>()
  const roomAt = new Map<number, PlacedRoom>()
  const placeKey = (cell: number, level: number) => level * view.size.width + cell

  for (const room of view.rooms) {
    const cells = ROOMS[room.type].width
    const levels = heightOf(room.type)
    const beside = Array.from({ length: levels }, (_, step) => [room.x - 1, room.x + cells].map((cell) => roomAt.get(placeKey(cell, room.level + step)))).flat()
    const aboveAndBelow: (PlacedRoom | undefined)[] = []
    for (let cell = room.x; cell < room.x + cells; cell++) aboveAndBelow.push(roomAt.get(placeKey(cell, room.level - 1)), roomAt.get(placeKey(cell, room.level + levels)))
    const placed: PlacedRoom = {
      id: room.id, type: room.type, cell: room.x, cells, level: room.level, levels, floor: room.level - view.size.basements,
      x: room.x * CELL_PX, y: (topLevel - room.level - levels + 1) * LEVEL_PX, width: cells * CELL_PX, height: levels * LEVEL_PX,
      pictures: known.get(room.id)?.pictures ?? chooseFurniture(room, room.level - view.size.basements, view.place, atlas, beside, aboveAndBelow),
      lamp: known.get(room.id)?.lamp ?? 0, show: known.get(room.id)?.show ?? 0, partitions: [],
    }
    chosen.set(room.id, placed)
    for (let cell = room.x; cell < room.x + cells; cell++) {
      for (let level = room.level; level < room.level + levels; level++) roomAt.set(placeKey(cell, level), placed)
    }
  }
  for (const { id, x, level, isOpenLeft } of view.rooms) {
    if (isOpenLeft || x === 0) continue
    const placed = chosen.get(id)!
    for (let step = 0; step < placed.levels; step++) if (roomAt.has(placeKey(x - 1, level + step))) placed.partitions.push(step)
  }
  return [...chosen.values()]
}

/** The choice that looks the least like the neighbours: the ones on the same floor count most. */
function chooseFurniture(room: RoomView, floor: number, place: PlaceId, atlas: TowerAtlas, beside: (PlacedRoom | undefined)[], aboveAndBelow: (PlacedRoom | undefined)[]): RoomPictures | undefined {
  const all = atlas.roomsOf(room.type)
  const fits = ({ art }: RoomPictures) => (room.type === 'hall' ? art.scheme === HALL_SCHEMES[place] && art.plan === (floor === 0 ? 1 : 0) : art.isBasement === floor < 0)
  const own = all.filter(fits)
  const choices = own.length > 0 ? own : all
  const start = hash(room.id, room.x) % Math.max(1, choices.length)
  const likeness = (choice: RoomPictures) => {
    const compare = (neighbours: (PlacedRoom | undefined)[], weight: number) => {
      const alike = neighbours.filter((other) => other?.type === room.type)
      return Math.max(0, ...alike.map((other) => (other?.pictures?.art.plan === choice.art.plan ? weight * 2 : 0) + (other?.pictures?.art.scheme === choice.art.scheme ? weight : 0)))
    }
    return compare(beside, 4) + compare(aboveAndBelow, 1)
  }
  let best: { choice: RoomPictures; score: number } | undefined
  for (let index = 0; index < choices.length; index++) {
    const choice = choices[(start + index) % choices.length]
    const score = likeness(choice)
    if (!best || score < best.score) best = { choice, score }
  }
  return best?.choice
}
