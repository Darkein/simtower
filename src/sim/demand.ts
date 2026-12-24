import { DEMAND, PRICES, RATING_DEMAND, REPUTATION_DEMAND, VISITORS_FOOD_PERCENT, WEEKEND_VISITORS_PERCENT } from '../data/balance.ts'
import { OCCUPANTS, PUBLICS, ROOM_TYPES, roomSpec, type Public, type RoomType } from '../data/catalog.ts'
import { FIGURE_BONUS, FIGURE_SPECS } from '../data/figures.ts'
import { STORM_VISITORS_PERCENT } from '../data/places.ts'
import { POLICIES, POLICY_ATTENDANCE_PERCENT, VOCATION_PUBLICS } from '../data/policies.ts'
import type { Room } from './building.ts'
import { NOBODY, OUTSIDE_ROOM, PersonState, Role } from './people.ts'
import { TICKS_PER_DAY, at, dayOf, isWeekend, timeOfDay } from './time.ts'
import { isStormy, seasonPercent } from './weather.ts'
import type { World } from './world.ts'

const LAST_MOVE_IN = at(17)
/** Figures who bring more people of their own public once their story is over. */
const AMBASSADORS = ['ines', 'tanaka', 'lopes', 'colette'] as const

export const isRentalOccupant = (role: number) => role === Role.Employee || role === Role.Resident

/** Rooms that share the demand for their type. */
export function openRooms(world: World, type: RoomType): Room[] {
  return world.building.activeRooms(type).filter((room) => room.isReachable && room.closedUntil <= world.tick)
}

/** A room, or the idea of one not built yet. */
type RatedRoom = Pick<Room, 'type' | 'price' | 'id'>

/** People of a public who want this very room, before its capacity is applied. */
export function demandFor(world: World, room: RatedRoom, audience: Public, sharedBetween: number): number {
  const base = DEMAND[room.type]?.[audience]?.[world.star - 1] ?? 0
  const { favoredPercent } = world.config.place
  const factors =
    interpolate(RATING_DEMAND, world.ratingOf(room)) *
    interpolate(REPUTATION_DEMAND, world.reputation) *
    (PRICES[room.price].demand / 100) *
    ((favoredPercent[audience] ?? 100) / 100) *
    (bonusPercent(world, room.type, audience) / 100) *
    (seasonPercent(world, audience) / 100) *
    (world.config.demandPercent / 100)
  return (base * factors) / sharedBetween
}

function interpolate(values: readonly number[], rating: number): number {
  const index = Math.min(values.length - 2, Math.floor(rating) - 1)
  return values[index] + (values[index + 1] - values[index]) * (rating - 1 - index)
}

function bonusPercent(world: World, type: RoomType, audience: Public): number {
  let percent = 100
  for (const policy of world.policies) if (VOCATION_PUBLICS[POLICIES[policy].vocation].includes(audience)) percent += POLICY_ATTENDANCE_PERCENT
  for (const figure of AMBASSADORS) {
    if (FIGURE_SPECS[figure].public === audience && world.bonuses.includes(figure)) percent += FIGURE_BONUS.attendancePercent
  }
  if ((type === 'gallery' || type === 'studio') && world.bonuses.includes('salome')) percent += FIGURE_BONUS.artAttendancePercent
  for (const effect of world.effects) {
    const isConcerned = (!effect.public || effect.public === audience) && (!effect.roomTypes || effect.roomTypes.includes(type))
    if (effect.kind === 'attendance' && isConcerned) percent += effect.amount
  }
  return percent
}

/** Morning planning: tenants come and go, guests and visitors book their day. */
export function planDay(world: World): void {
  for (const type of ROOM_TYPES) {
    const { use } = roomSpec(type)
    if (use === 'rental') planTenants(world, type, 1 / 2)
    if (use === 'hotel') planGuests(world, type)
    if (use === 'client') planVisitors(world, type, openRooms(world, type), 1)
  }
}

/** Lets a room built during the day find its first users without waiting for the next morning. */
export function openRoom(world: World, room: Room): void {
  if (!room.isReachable) return
  const { use, openings } = roomSpec(room.type)
  const time = timeOfDay(world.tick)
  if (use === 'rental' && time < LAST_MOVE_IN) planTenants(world, room.type, 1, room)
  if (use === 'hotel' && time < at(18)) planGuests(world, room.type, room)
  if (use === 'client' && openings && time > at(6)) {
    const minutes = openings.reduce((sum, [from, to]) => sum + at(to) - at(from), 0)
    const left = openings.reduce((sum, [from, to]) => sum + Math.max(0, at(to) - Math.max(time, at(from))), 0)
    planVisitors(world, room.type, [room], left / minutes)
  }
}

/** Occupants wanted in each room; what one room cannot hold is lost, fractions go to the next one. */
function wantedOccupants(world: World, type: RoomType): Map<Room, number> {
  const { capacity } = roomSpec(type)
  const wanted = new Map<Room, number>()
  for (const audience of OCCUPANTS[type]!) {
    const rooms = openRooms(world, type).filter((room) => room.audience === audience)
    let carried = 0
    for (const room of rooms) {
      const share = demandFor(world, room, audience, rooms.length) + carried
      carried = share - Math.floor(share)
      wanted.set(room, Math.min(capacity, Math.floor(share)))
    }
  }
  return wanted
}

/** Empty homes go to the public that lacks the most places. */
function assignEmptyRooms(world: World, type: RoomType): void {
  const publics = OCCUPANTS[type]!
  if (publics.length === 1) return
  const rooms = openRooms(world, type)
  const { capacity } = roomSpec(type)
  const missing = publics.map((audience) => {
    const settled = rooms.filter((room) => room.occupants > 0 && room.audience === audience).length
    return demandFor(world, { type, price: 'normal', id: -1 }, audience, 1) - settled * capacity
  })
  for (const room of rooms) {
    if (room.occupants > 0) continue
    const choice = missing.indexOf(Math.max(...missing))
    room.audience = publics[choice]
    missing[choice] -= capacity
  }
}

function planTenants(world: World, type: RoomType, maxChange: number, only?: Room): void {
  assignEmptyRooms(world, type)
  const { capacity } = roomSpec(type)
  const limit = Math.ceil(capacity * maxChange)
  const leaving = new Map<number, number>()
  for (const [room, wanted] of wantedOccupants(world, type)) {
    if (only && room !== only) continue
    const change = Math.max(-limit, Math.min(limit, wanted - room.occupants))
    if (change < 0) leaving.set(room.id, -change)
    const role = room.audience === 'executive' ? Role.Employee : Role.Resident
    const publicIndex = PUBLICS.indexOf(room.audience!)
    for (let added = 0; added < change; added++) {
      const person = world.addPerson(role, publicIndex, room.id)
      if (person === NOBODY) return
      room.occupants++
      world.people.nextActionTick[person] = firstArrival(world, role)
    }
  }
  for (const room of world.building.activeRooms(type)) {
    if (!room.isReachable && room.occupants > 0) leaving.set(room.id, Math.min(limit, room.occupants))
  }
  if (leaving.size > 0) moveOut(world, leaving)
}

function firstArrival(world: World, role: number): number {
  const { rng, tick } = world
  const day = dayOf(tick)
  if (role === Role.Employee && isWeekend(day)) return (day + 1) * TICKS_PER_DAY + rng.between(at(7, 30), at(10))
  const dayStart = day * TICKS_PER_DAY
  const isEarly = timeOfDay(tick) < at(8)
  return isEarly ? dayStart + rng.between(at(7, 30), at(10)) : tick + rng.between(5, 60)
}

function moveOut(world: World, leaving: Map<number, number>): void {
  const { people } = world
  for (let person = 0; person < people.count; person++) {
    const left = leaving.get(people.home[person])
    const isTenant = people.state[person] !== PersonState.Free && isRentalOccupant(people.role[person])
    if (!left || !isTenant || people.figure[person] > 0) continue
    leaving.set(people.home[person], left - 1)
    sendAway(world, person)
  }
}

/** Ends a stay. People inside walk out by themselves and are removed at the door. */
export function sendAway(world: World, person: number): void {
  const { people, building } = world
  const isCheckedInGuest = people.role[person] === Role.Guest && people.phase[person] > 0
  if (isRentalOccupant(people.role[person]) || isCheckedInGuest) building.rooms[people.home[person]].occupants--
  people.role[person] = Role.Leaving
  if (people.state[person] === PersonState.Outside) people.remove(person)
  else people.nextActionTick[person] = world.tick
}

function planGuests(world: World, type: RoomType, only?: Room): void {
  const { rng, tick, people } = world
  const dayStart = dayOf(tick) * TICKS_PER_DAY
  const earliest = Math.max(at(15), timeOfDay(tick) + 5)
  for (const [room, wanted] of wantedOccupants(world, type)) {
    if (only && room !== only) continue
    for (let booked = room.bookedToday; booked < wanted; booked++) {
      const person = world.addPerson(Role.Guest, PUBLICS.indexOf(room.audience!), room.id)
      if (person === NOBODY) return
      room.bookedToday++
      people.nextActionTick[person] = dayStart + rng.between(earliest, at(20))
    }
  }
}

function planVisitors(world: World, type: RoomType, rooms: Room[], partOfDay: number): void {
  const { rng, tick, people } = world
  const { capacity, openings, isFood } = roomSpec(type)
  if (!openings) return
  const places = isFood ? (capacity * VISITORS_FOOD_PERCENT) / 100 : capacity
  const sharedBetween = openRooms(world, type).length
  const dayStart = dayOf(tick) * TICKS_PER_DAY
  const now = timeOfDay(tick)
  const next = openings.filter(([, to]) => at(to) > now)
  PUBLICS.forEach((audience, publicIndex) => {
    const weekPercent = isWeekend(dayOf(tick)) ? WEEKEND_VISITORS_PERCENT[audience] : 100
    const dayPercent = isStormy(world) ? (weekPercent * STORM_VISITORS_PERCENT) / 100 : weekPercent
    let carried = rng.between(0, 99) / 100
    for (const room of rooms) {
      const expected = demandFor(world, room, audience, sharedBetween) * partOfDay * (dayPercent / 100) + carried
      const visitors = Math.floor(expected)
      carried = expected - visitors
      for (let added = 0; added < visitors && room.bookedToday < places; added++) {
        const person = world.addPerson(Role.Visitor, publicIndex, room.id)
        if (person === NOBODY) return
        const [from, to] = next[rng.next() % next.length]
        room.bookedToday++
        people.nextActionTick[person] = dayStart + rng.between(Math.max(at(from), now + 1), at(to) - 1)
      }
    }
  })
}

/** A client room that still has a free place now, close to the given level. */
export function findClientRoom(world: World, nearLevel: number, isFoodOnly: boolean): number {
  const { rng, building, tick } = world
  const time = timeOfDay(tick)
  let best: Room | undefined
  let bestDistance = Infinity
  for (const room of building.rooms) {
    if (room.isDemolished || !room.isReachable || room.closedUntil > tick) continue
    const { use, isFood, openings, capacity } = roomSpec(room.type)
    if (use !== 'client' || (isFoodOnly && !isFood) || room.bookedToday >= capacity) continue
    if (!openings?.some(([from, to]) => time >= at(from) && time < at(to))) continue
    const distance = Math.abs(room.level - nearLevel) + rng.between(0, 12)
    if (distance < bestDistance) {
      best = room
      bestDistance = distance
    }
  }
  if (!best) return OUTSIDE_ROOM
  best.bookedToday++
  return best.id
}

/** People per day who want a room type in the whole tower, and the places offered to them. */
export function demandBalance(world: World, type: RoomType): { wanted: number; offered: number } {
  const isRented = OCCUPANTS[type] !== undefined
  const openNow = openRooms(world, type)
  let wanted = 0
  for (const audience of PUBLICS) {
    const rooms = isRented ? openNow.filter((room) => room.audience === audience) : openNow
    if (rooms.length === 0) wanted += demandFor(world, { type, price: 'normal', id: -1 }, audience, 1)
    for (const room of rooms) wanted += demandFor(world, room, audience, rooms.length)
  }
  return { wanted: Math.round(wanted), offered: openNow.length * roomSpec(type).capacity }
}
