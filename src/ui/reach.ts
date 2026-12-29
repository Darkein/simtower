import type { Price } from '../data/balance.ts'
import { roomSpec, type RoomType } from '../data/catalog.ts'
import { cutOffText } from '../data/texts.ts'
import { isStaffRoom } from '../sim/building.ts'
import type { Target } from '../sim/commands.ts'
import { isForStaffOnly } from '../sim/links.ts'
import { MAX_LEGS } from '../sim/people.ts'
import type { BuildingView, RoomView } from '../worker/protocol.ts'
import { withPrice, withRoom, withoutFlight, withoutRoom } from './links.ts'

/** How many elevators and flights lead to each level from the ground, counted like the router of the simulation. Nothing for a level out of reach. */
export function legsFromGround({ size, rooms, shafts, stairs, innerStairs }: BuildingView, isForStaff: boolean): (number | undefined)[] {
  const usable = shafts.filter(({ kind }) => isForStaff || kind !== 'service')
  const flights = [...stairs, ...innerStairs.filter((flight) => isForStaff || !isForStaffOnly(flight))]
  const hallLevels = new Set(rooms.filter(({ type }) => type === 'hall').map(({ level }) => level))
  const legs: (number | undefined)[] = []
  /** The levels reached, and whether an elevator can be taken there: only in a hall, or after a flight. */
  let reached = new Map([[size.basements, true]])
  for (let count = 0; count <= MAX_LEGS; count++) {
    const next = new Map<number, boolean>()
    for (const [level, canRide] of reached) {
      legs[level] ??= count
      for (const { bottom } of flights) {
        if (bottom === level) next.set(level + 1, true)
        if (bottom + 1 === level) next.set(bottom, true)
      }
      if (!canRide) continue
      for (const { served } of usable.filter((shaft) => shaft.served[level])) {
        served.forEach((isServed, stop) => isServed && next.set(stop, next.get(stop) || hallLevels.has(stop)))
      }
    }
    reached = next
  }
  return legs
}

/** Somebody can still take these stairs at one of their ends. */
export function isFlightUseful(legs: (number | undefined)[], bottom: number): boolean {
  return Math.min(legs[bottom] ?? MAX_LEGS, legs[bottom + 1] ?? MAX_LEGS) < MAX_LEGS
}

/** Could people come to a new room there? The stairs of its block may be the only way. */
export const isPlaceReached = (view: BuildingView, type: RoomType, x: number, level: number): boolean =>
  roomSpec(type).isBuried || legsFromGround(withRoom(view, type, x, level), isStaffRoom(type))[level] !== undefined

/** Said before something is demolished, when rooms can be reached only that way. */
export function cutOffWarning(view: BuildingView, { kind, id }: Target): string | undefined {
  if (kind === 'room') return compare(view, withoutRoom(view, id))
  return compare(view, kind === 'stairs' ? withoutFlight(view, id) : { ...view, shafts: view.shafts.filter((shaft) => shaft.id !== id) })
}

/** The same before a change of price: at another one, a block may be linked otherwise and lose its stairs. */
export const priceWarning = (view: BuildingView, id: number, price: Price): string | undefined => compare(view, withPrice(view, id, price))

function compare(before: BuildingView, after: BuildingView): string | undefined {
  const [wasReached, isReached] = [before, after].map((building) => {
    const [visitorLegs, staffLegs] = [legsFromGround(building, false), legsFromGround(building, true)]
    return ({ type, level }: RoomView) => roomSpec(type).isBuried || (isStaffRoom(type) ? staffLegs : visitorLegs)[level] !== undefined
  })
  const cutOff = after.rooms.filter((room) => wasReached(room) && !isReached(room)).length
  return cutOff > 0 ? cutOffText(cutOff) : undefined
}
