import { roomSpec, type RoomType } from '../data/catalog.ts'
import { BREAK_AFTER_HOURS, TEAMS, shiftsOf, type TeamSpec } from '../data/staff.ts'
import type { Building, Room } from './building.ts'
import { TICKS_PER_DAY, at, dayOf, timeOfDay } from './time.ts'

/** A team does not come in as one block: some are up to so many minutes early. */
const ARRIVAL_SPREAD = 10

/** The work of one person on a given day, in ticks. */
export interface Service {
  start: number
  end: number
  /** Missing where the doors never close between two openings. */
  breakAt: number | undefined
}

/** Upstairs, a hall has nobody. */
export const teamOf = ({ groundLevel }: Building, { type, level }: Pick<Room, 'type' | 'level'>): TeamSpec | undefined =>
  type === 'hall' && level !== groundLevel ? undefined : TEAMS[type]

export const postsOf = ({ teamSize }: Room, { usual }: TeamSpec): number => teamSize ?? usual

/** The team is split over the shifts, the first one served first. */
export const postsOnShift = (posts: number, shift: number, shiftCount: number): number => Math.floor((posts + shiftCount - 1 - shift) / shiftCount)

/** The service of the day of this tick. */
export function serviceOn(type: RoomType, shift: number, person: number, tick: number): Service {
  const { from, to } = shiftsOf(type)[shift]
  const midnight = dayOf(tick) * TICKS_PER_DAY
  const start = midnight + at(from) - (person % ARRIVAL_SPREAD)
  const { openings, showMinutes = 0 } = roomSpec(type)
  const [first, second] = openings ?? []
  // Never during a show.
  const gap = second && midnight + at(first[1]) + showMinutes
  return { start, end: midnight + at(to), breakAt: first ? gap : start + at(BREAK_AFTER_HOURS) }
}

export const isOpenHour = (type: RoomType, tick: number): boolean =>
  roomSpec(type).openings?.some(([from, to]) => timeOfDay(tick) >= at(from) && timeOfDay(tick) < at(to)) ?? false

/** People may take their seat so many minutes before the doors open. */
const EARLY_SEATS = 30

/** The end of the show that somebody who comes in now will see. Missing where there are none, once the last one is over, and at night. */
export function showEnd(type: RoomType, tick: number): number | undefined {
  const { openings, showMinutes } = roomSpec(type)
  if (!openings || !showMinutes) return undefined
  const midnight = dayOf(tick) * TICKS_PER_DAY
  const show = openings.find(([from, to]) => tick >= midnight + at(from) - EARLY_SEATS && tick < midnight + at(to) + showMinutes)
  return show && midnight + at(show[1]) + showMinutes
}
