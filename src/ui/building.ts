import { computed, nextTick, ref } from 'vue'
import { LINKED_ROOMS, ROOMS, ROOM_TYPES, SHAFTS, STAIRS, roomSpec, type RoomType, type ShaftKind } from '../data/catalog.ts'
import { PLACES, hasRoomType } from '../data/places.ts'
import { PROJECTS, VOCATIONS } from '../data/policies.ts'
import { POLICY_TEXTS, ROOM_TEXTS, SHAFT_ABOUT, SHAFT_NAMES, STAIRS_TEXTS, VOCATION_NAMES, DEMOLISH_TEXTS, FEAT_DONE, FIND_TEXTS, GIVE_FIND, RUBBLE_TEXTS, featProgressText, featText, floorName, floorsName, formatMoney, linkRule } from '../data/texts.ts'
import type { Tool } from '../game.ts'
import type { ViewApi } from '../render/viewApi.ts'
import { hasFlight, heightOf, isStairwellFree, shaftCost } from '../sim/building.ts'
import { refundFor, worksPrice } from '../sim/economy.ts'
import { takesStairsAway } from '../sim/links.ts'
import { hasUpperHalls, isInsideWalls, type Area } from '../sim/outlines.ts'
import type { Target } from '../sim/commands.ts'
import type { BuildingView } from '../worker/protocol.ts'
import { useStatus, useUi } from './context.ts'
import { blocksIn, hasTwinBeside } from './links.ts'
import { teamText } from './staff.ts'

export const NEW_SHAFT_CARS = 2

export const FAMILIES = [
  { id: 'move', name: 'Circulation', short: 'Circulation', icon: 'move' },
  { id: 'rental', name: 'Habiter et travailler', short: 'Habiter', icon: 'live' },
  { id: 'client', name: 'Commerces', short: 'Commerces', icon: 'shops' },
  { id: 'service', name: 'Services', short: 'Services', icon: 'services' },
  { id: 'project', name: 'Grand projet', short: 'Projet', icon: 'project' },
] as const
export type FamilyId = (typeof FAMILIES)[number]['id']

export interface BuildItem {
  /** Also the end of the data-test attribute. */
  id: string
  tool: Tool
  name: string
  about: string
  price: number
  /** The one from which it can be built. */
  star: number
  perFloor?: number
  demand?: { wanted: number; offered: number }
  /** Why it stays closed. */
  lock?: string[]
  isTooExpensive: boolean
}

export const familyOf = (type: RoomType): FamilyId => {
  const { use } = roomSpec(type)
  return use === 'hotel' ? 'rental' : use === 'hall' ? 'move' : use
}

/** What can be built comes first, then the nearest star. Otherwise the order stays. */
export const sortItems = <Item extends Pick<BuildItem, 'lock' | 'star'>>(items: Item[]): Item[] =>
  items.toSorted((one, two) => Number(one.lock !== undefined) - Number(two.lock !== undefined) || one.star - two.star)

/** A tall room that people come into, by its lower floor only. The great projects are works to look at, and nobody goes into what is buried. */
export const hasEntranceFloor = (type: RoomType): boolean => heightOf(type) > 1 && roomSpec(type).use !== 'project' && !roomSpec(type).isBuried

export const isSameTool = (one: Tool | undefined, two: Tool | undefined) => JSON.stringify(one) === JSON.stringify(two)

export function toolName(tool: Tool): string {
  if (tool.kind === 'room') return ROOM_TEXTS[tool.room].name
  if (tool.kind === 'shaft') return SHAFT_NAMES[tool.shaft]
  return tool.kind === 'stairs' ? STAIRS_TEXTS.name : DEMOLISH_TEXTS.name
}

/** The family stays the same when the tray is closed and opened again. */
const family = ref<FamilyId>('move')

export function useBuildItems() {
  const { game, view } = useUi()
  const status = useStatus()
  const priceOf = (value: number) => worksPrice(value, status.value.star)
  const lockBefore = (star: number) => (star > status.value.star ? [`Dès la ${star}e étoile`] : undefined)
  const featOfRoom = (type: RoomType) => status.value.feats.find(({ room }) => room === type)

  function lockReason(type: RoomType): string[] {
    const { policy, use, star } = roomSpec(type)
    const starLock = lockBefore(star)
    const feat = featOfRoom(type)
    if (feat) return [...(starLock ?? []), feat.isDone ? FEAT_DONE : featProgressText(feat)]
    if (starLock) return starLock
    if (policy) return ['Politique', POLICY_TEXTS[policy].name]
    if (use !== 'project') return []
    if (status.value.project?.room === type) return ['Déjà en place']
    return ['Vocation', VOCATION_NAMES[VOCATIONS.find((vocation) => PROJECTS[vocation].room === type)!].toLowerCase()]
  }

  function roomItem(type: RoomType): BuildItem {
    const { star, cost } = roomSpec(type)
    const price = priceOf(cost)
    const feat = featOfRoom(type)
    const about = [ROOM_TEXTS[type].about, feat && !feat.isDone && featText(feat.room), teamText(type, status.value)].filter(Boolean).join(' ')
    return {
      id: type, tool: { kind: 'room', room: type }, name: ROOM_TEXTS[type].name, about, price, star,
      demand: status.value.demand.find((other) => other.type === type),
      lock: status.value.unlocked.includes(type) ? undefined : lockReason(type),
      isTooExpensive: price > status.value.money,
    }
  }

  function shaftItem(kind: ShaftKind): BuildItem {
    const { cost, costPerCar, costPerFloor, star } = SHAFTS[kind]
    const price = priceOf(cost + NEW_SHAFT_CARS * costPerCar)
    return {
      id: kind, tool: { kind: 'shaft', shaft: kind }, name: SHAFT_NAMES[kind], about: SHAFT_ABOUT[kind][view.input.value], price, star,
      perFloor: priceOf(costPerFloor), lock: lockBefore(star), isTooExpensive: price > status.value.money,
    }
  }

  function stairsItem(): BuildItem {
    const price = priceOf(STAIRS.cost)
    return { id: 'stairs', tool: { kind: 'stairs' }, name: STAIRS_TEXTS.name, about: STAIRS_TEXTS.about, price, star: 1, isTooExpensive: price > status.value.money }
  }

  function itemsOf(id: FamilyId): BuildItem[] {
    const rooms = ROOM_TYPES.filter((type) => familyOf(type) === id && hasRoomType(PLACES[status.value.place], type)).map(roomItem)
    if (id !== 'move') return sortItems(rooms)
    const place = PLACES[status.value.place]
    const isUseless = (kind: ShaftKind) => kind === 'express' && !hasUpperHalls({ size: place, outlines: place.outlines })
    const [firstShaft, ...otherShafts] = (Object.keys(SHAFTS) as ShaftKind[]).filter((kind) => !isUseless(kind)).map(shaftItem)
    return sortItems([firstShaft, stairsItem(), ...rooms, ...otherShafts])
  }

  /** Rooms of this place alone that stay apart, although their family says how the others are linked. */
  const unlinkedIn = (id: FamilyId) => PLACES[status.value.place].ownRooms?.filter((type) => familyOf(type) === id && !LINKED_ROOMS.includes(type)) ?? []
  const families = computed(() => FAMILIES.map((one) => ({ ...one, items: itemsOf(one.id) })))
  const chosen = computed(() => families.value.flatMap(({ items }) => items).find(({ tool }) => isSameTool(tool, game.ui.tool)))
  return {
    family,
    families,
    chosen,
    /** The rule of the chosen piece, or a word about the closed ones, or about those that are linked. */
    advice: computed(() => {
      const canUnlock = status.value.availablePolicies.length > 0 && (family.value === 'client' || family.value === 'rental')
      if (chosen.value) return chosen.value.about
      if (canUnlock) return 'Choisis une politique pour débloquer une de ces pièces.'
      return family.value === 'client' || family.value === 'service' ? linkRule(family.value, unlinkedIn(family.value)) : 'Choisis ce que tu veux construire, puis sa place dans la tour.'
    }),
    choose: (tool: Tool) => game.setTool(isSameTool(tool, game.ui.tool) ? undefined : tool),
    /** Opens the tray on these rooms, of the same family. A single one is ready to be placed, if there is enough money. */
    offer([type, ...others]: RoomType[]): void {
      family.value = familyOf(type)
      if (others.length === 0 && !roomItem(type).isTooExpensive) game.setTool({ kind: 'room', room: type })
      else game.openPanel('build')
      void nextTick(() => document.querySelector(`[data-test="build-${type}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' }))
    },
  }
}

export interface Designation {
  name: string
  place: string
  /** What is done to it. */
  action: string
  refund: number
  /** What it costs instead: rubble gives nothing back. */
  cost?: number
}
const { name: action } = DEMOLISH_TEXTS

/** Name, place and refund of what stands somewhere, before it is demolished. */
export function designate({ kind, id }: Target, building: BuildingView): Designation | undefined {
  const { rooms, shafts, stairs, heaps, size } = building
  if (kind === 'heap') {
    const heap = heaps?.find((other) => other.id === id)
    if (!heap) return undefined
    const { find, cost, level } = heap
    const place = floorName(level - size.basements)
    return find ? { name: FIND_TEXTS[find].name, place, action: GIVE_FIND.action, refund: -cost } : { name: RUBBLE_TEXTS.name, place, action: RUBBLE_TEXTS.action, refund: 0, cost }
  }
  if (kind === 'room') {
    const room = rooms.find((other) => other.id === id)
    return room && { action, name: ROOM_TEXTS[room.type].name, place: placeName(room.type, room.level - size.basements), refund: refundFor(ROOMS[room.type].cost) }
  }
  if (kind === 'stairs') {
    const flight = stairs.find((other) => other.id === id)
    return flight && { action, name: STAIRS_TEXTS.name, place: floorName(flight.bottom - size.basements), refund: refundFor(STAIRS.cost) }
  }
  const shaft = shafts.find((other) => other.id === id)
  return shaft && { action, name: SHAFT_NAMES[shaft.kind], place: floorName(shaft.bottom - size.basements), refund: shaftRefund(shaft.kind, shaft.top - shaft.bottom + 1, shaft.carCount) }
}

/** « 4 250 € » to pay, or « +12 000 € » that come back. */
export const amountText = ({ refund, cost }: Pick<Designation, 'refund' | 'cost'>): string => (cost === undefined ? `+${formatMoney(refund)}` : formatMoney(cost))

/** « Étage 4 », or « Étages 4 et 5 » for a tall room. */
export const placeName = (type: RoomType, floor: number): string => floorsName(floor, floor + heightOf(type) - 1)

/** The middle of a room or stairs; for a shaft, the part of it nearest to the level looked at. */
export function centerOf({ kind, id }: Target, { rooms, shafts, stairs, heaps }: BuildingView, lookedLevel: number): { x: number; level: number } | undefined {
  if (kind === 'room') {
    const room = rooms.find((other) => other.id === id)
    return room && { x: room.x + ROOMS[room.type].width / 2, level: room.level + (heightOf(room.type) - 1) / 2 }
  }
  if (kind === 'heap') {
    const heap = heaps?.find((other) => other.id === id)
    return heap && { x: heap.x + heap.width / 2, level: heap.level }
  }
  if (kind === 'stairs') {
    const flight = stairs.find((other) => other.id === id)
    return flight && { x: flight.x + STAIRS.width / 2, level: flight.bottom }
  }
  const shaft = shafts.find((other) => other.id === id)
  return shaft && { x: shaft.x + SHAFTS[shaft.kind].width / 2, level: Math.max(shaft.bottom, Math.min(shaft.top, lookedLevel)) }
}

/** Why nothing can be built there: it is not inside one building, or something stands there. Floors, from the ground. */
export function refusalAt(view: BuildingView, x: number, width: number, bottomFloor: number, topFloor: number): 'outside-walls' | 'occupied' | 'rubble' | undefined {
  const { rooms, shafts, stairs, heaps = [], size } = view
  const [low, high] = [bottomFloor + size.basements, topFloor + size.basements]
  if (!isInsideWalls(view, { x, width, bottom: low, top: high })) return 'outside-walls'
  const isClear = (otherX: number, otherWidth: number, otherLow: number, otherHigh: number) =>
    otherX >= x + width || otherX + otherWidth <= x || otherLow > high || otherHigh < low
  const isFree =
    rooms.every((room) => isClear(room.x, ROOMS[room.type].width, room.level, room.level + heightOf(room.type) - 1)) &&
    shafts.every((shaft) => isClear(shaft.x, SHAFTS[shaft.kind].width, shaft.bottom, shaft.top)) &&
    stairs.every((flight) => isClear(flight.x, STAIRS.width, flight.bottom, flight.bottom + 1))
  const covering = heaps.filter((heap) => !isClear(heap.x, heap.width, heap.level, heap.level))
  if (!isFree || covering.some(({ find }) => find)) return 'occupied'
  return covering.length > 0 ? 'rubble' : undefined
}
export const isAreaFree = (view: BuildingView, x: number, width: number, bottomFloor: number, topFloor: number): boolean =>
  refusalAt(view, x, width, bottomFloor, topFloor) === undefined

/** In the buildings that stood at the start: where an elevator could go from the bottom to the top at once. */
export function freeColumns(view: BuildingView, width: number): Area[] {
  const { outlines = [], size } = view
  return outlines.flatMap(({ x: left, width: cells, standing }) => {
    if (!standing) return []
    const { bottom, top } = standing
    const columns: Area[] = []
    let start = left
    for (let x = left; x <= left + cells; x++) {
      if (x < left + cells && isAreaFree(view, x, 1, bottom, top)) continue
      if (x - start >= width) columns.push({ x: start, width: x - start, bottom: bottom + size.basements, top: top + size.basements })
      start = x + 1
    }
    return columns
  })
}

/** A flight passes in front of the rooms of one floor, never of a taller one nor of a shaft. The inner stairs that it meets must find another place. */
export function isFlightPlaceFree(view: BuildingView, x: number, floor: number): boolean {
  const flight = { x, bottom: floor + view.size.basements }
  const tallRooms = view.rooms.filter(({ type }) => heightOf(type) > 1)
  if (!isStairwellFree(view.stairs, x, flight.bottom) || !isAreaFree({ ...view, rooms: tallRooms, stairs: [] }, x, STAIRS.width, floor, floor + 1)) return false
  const crossed = view.innerStairs.filter((inner) => !isStairwellFree([inner], x, flight.bottom))
  return crossed.length === 0 || !takesStairsAway(crossed.map(({ room }) => blocksIn(view).get(room)!), view.stairs, flight)
}

/** Can a room be built there, whatever its floor? */
export const isRoomPlaceFree = (view: BuildingView, type: RoomType, x: number, floor: number): boolean =>
  isAreaFree(heightOf(type) === 1 ? { ...view, stairs: [] } : view, x, ROOMS[type].width, floor, floor + heightOf(type) - 1)

/** Where a room goes when it is pointed one cell beside a place that links it to others. */
export const alignRoom = (view: BuildingView, type: RoomType, x: number, floor: number): number | undefined =>
  [x, x - 1, x + 1].find((cell) => hasTwinBeside(view, type, cell, floor + view.size.basements) && isRoomPlaceFree(view, type, cell, floor))

/** Where a flight goes when it is pointed almost in line with others: it starts or ends on their landing. */
export function alignFlight(view: BuildingView, x: number, floor: number): { x: number; floor: number } | undefined {
  const level = floor + view.size.basements
  const isAt = (cell: number, bottom: number) => hasFlight(view.stairs, cell, bottom)
  const columns = [x, x - 1, x + 1]
  const beside = columns.find((cell) => (isAt(cell, level - 1) || isAt(cell, level + 1)) && isFlightPlaceFree(view, cell, floor))
  if (beside !== undefined) return { x: beside, floor }
  // Just above the last landing: a gap there would lead nowhere.
  const above = columns.find((cell) => isAt(cell, level - 2) && isFlightPlaceFree(view, cell, floor - 1))
  return above === undefined ? undefined : { x: above, floor: floor - 1 }
}

export const shaftRefund = (kind: ShaftKind, floors: number, cars: number) => refundFor(shaftCost(kind, floors, cars))

/** In the low window of a card, a tall room shows all its floors. */
export const pictureScale = (tool: Tool): number => (tool.kind === 'room' ? 1 / heightOf(tool.room) : 1)

/** The picture of what a card builds. */
export function paintTool(view: ViewApi, canvas: HTMLCanvasElement, tool: Tool, isNight: boolean): void {
  const time = isNight ? 'night' : 'day'
  if (tool.kind === 'room') view.drawRoomPicture(canvas, tool.room)
  else view.drawPartPicture(canvas, tool.kind === 'shaft' ? `car.${tool.shaft}.${time}` : `${tool.kind}.${time}`)
}
