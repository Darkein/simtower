import type { Price } from '../data/balance.ts'
import { roomSpec, type RoomType } from '../data/catalog.ts'
import { cutOffText } from '../data/texts.ts'
import { isStaffRoom } from '../sim/building.ts'
import type { Target } from '../sim/commands.ts'
import { isForStaffOnly } from '../sim/links.ts'
import { countOutlines, zoneAt } from '../sim/outlines.ts'
import { MAX_LEGS } from '../sim/people.ts'
import type { BuildingView, RoomView } from '../worker/protocol.ts'
import { withPrice, withRoom, withoutFlight, withoutRoom } from './links.ts'

/** How many elevators and flights lead to each zone from the street, by the number of zoneAt(), counted like the router of the simulation. Nothing for a zone out of reach. */
export function legsFromGround(view: BuildingView, isForStaff: boolean): (number | undefined)[] {
  const { size, rooms, shafts, stairs, innerStairs } = view
  const usable = shafts.filter(({ kind }) => isForStaff || kind !== 'service')
  const flights = [...stairs, ...innerStairs.filter((flight) => isForStaff || !isForStaffOnly(flight))]
  const hallZones = new Set(rooms.filter(({ type }) => type === 'hall').map(({ x, level }) => zoneAt(view, x, level)))
  const linksAt = Array.from({ length: (size.floors + size.basements) * countOutlines(view) }, (): { zones: number[]; isFlight: boolean }[] => [])
  const link = (zones: number[], isFlight: boolean) => zones.forEach((zone) => linksAt[zone].push({ zones, isFlight }))
  for (const { x, bottom } of flights) link([zoneAt(view, x, bottom), zoneAt(view, x, bottom + 1)], true)
  for (const { x, served } of usable) link(served.flatMap((isServed, level) => (isServed ? [zoneAt(view, x, level)] : [])), false)
  const legs: (number | undefined)[] = []
  /** The zones reached, and whether an elevator can be taken there: only in a hall, or after a flight. */
  let reached = new Map([[size.basements, true]])
  for (let count = 0; count <= MAX_LEGS; count++) {
    const next = new Map<number, boolean>()
    for (const [zone, canRide] of reached) {
      legs[zone] ??= count
      for (const { zones, isFlight } of linksAt[zone]) {
        if (!isFlight && !canRide) continue
        for (const stop of zones) if (!isFlight || stop !== zone) next.set(stop, next.get(stop) || isFlight || hallZones.has(stop))
      }
    }
    reached = next
  }
  return legs
}

/** Somebody can still take these stairs at one of their ends. */
export function isFlightUseful(view: BuildingView, legs: (number | undefined)[], x: number, bottom: number): boolean {
  return [bottom, bottom + 1].some((level) => (legs[zoneAt(view, x, level)] ?? MAX_LEGS) < MAX_LEGS)
}

/** Could people come to a new room there? The stairs of its block may be the only way. */
export const isPlaceReached = (view: BuildingView, type: RoomType, x: number, level: number): boolean =>
  roomSpec(type).isBuried || legsFromGround(withRoom(view, type, x, level), isStaffRoom(type))[zoneAt(view, x, level)] !== undefined

/** Said before something is demolished, when rooms can be reached only that way. */
export function cutOffWarning(view: BuildingView, { kind, id }: Target): string | undefined {
  if (kind === 'heap') return undefined
  if (kind === 'room') return compare(view, withoutRoom(view, id))
  return compare(view, kind === 'stairs' ? withoutFlight(view, id) : { ...view, shafts: view.shafts.filter((shaft) => shaft.id !== id) })
}

/** The same before a change of price: at another one, a block may be linked otherwise and lose its stairs. */
export const priceWarning = (view: BuildingView, id: number, price: Price): string | undefined => compare(view, withPrice(view, id, price))

function compare(before: BuildingView, after: BuildingView): string | undefined {
  const [wasReached, isReached] = [before, after].map((building) => {
    const [visitorLegs, staffLegs] = [legsFromGround(building, false), legsFromGround(building, true)]
    return ({ type, x, level }: RoomView) => roomSpec(type).isBuried || (isStaffRoom(type) ? staffLegs : visitorLegs)[zoneAt(building, x, level)] !== undefined
  })
  const cutOff = after.rooms.filter((room) => wasReached(room) && !isReached(room)).length
  return cutOff > 0 ? cutOffText(cutOff) : undefined
}
