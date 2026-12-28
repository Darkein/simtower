import { cutOffText } from '../data/texts.ts'
import { isStaffRoom } from '../sim/building.ts'
import type { Target } from '../sim/commands.ts'
import { MAX_LEGS } from '../sim/people.ts'
import type { BuildingView, RoomView } from '../worker/protocol.ts'

/** How many elevators and flights lead to each level from the ground, counted like the router of the simulation. Nothing for a level out of reach. */
export function legsFromGround({ size, rooms, shafts, stairs }: BuildingView, isForStaff: boolean): (number | undefined)[] {
  const usable = shafts.filter(({ kind }) => isForStaff || kind !== 'service')
  const hallLevels = new Set(rooms.filter(({ type }) => type === 'hall').map(({ level }) => level))
  const legs: (number | undefined)[] = []
  /** The levels reached, and whether an elevator can be taken there: only in a hall, or after a flight. */
  let reached = new Map([[size.basements, true]])
  for (let count = 0; count <= MAX_LEGS; count++) {
    const next = new Map<number, boolean>()
    for (const [level, canRide] of reached) {
      legs[level] ??= count
      for (const { bottom } of stairs) {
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

/** Said before an elevator or stairs are demolished, when rooms can be reached only that way. */
export function cutOffWarning(view: BuildingView, { kind, id }: Target): string | undefined {
  const isKept = (other: Target['kind']) => (item: { id: number }) => other !== kind || item.id !== id
  const findReached = (building: BuildingView) => {
    const [visitorLegs, staffLegs] = [legsFromGround(building, false), legsFromGround(building, true)]
    return ({ type, level }: RoomView) => (isStaffRoom(type) ? staffLegs : visitorLegs)[level] !== undefined
  }
  const isReached = findReached(view)
  const isStillReached = findReached({ ...view, stairs: view.stairs.filter(isKept('stairs')), shafts: view.shafts.filter(isKept('shaft')) })
  const cutOff = view.rooms.filter((room) => isReached(room) && !isStillReached(room)).length
  return cutOff > 0 ? cutOffText(cutOff) : undefined
}
