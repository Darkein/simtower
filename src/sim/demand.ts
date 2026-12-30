import { DEMAND, PRICES, RATING_DEMAND, REPUTATION_DEMAND, VISITORS_FOOD_PERCENT, WEEKEND_VISITORS_PERCENT } from '../data/balance.ts'
import { OCCUPANTS, PUBLICS, ROOM_TYPES, roomSpec, type Public, type RoomType } from '../data/catalog.ts'
import { rulesOf } from '../data/demanding.ts'
import { FAMILY_ROLES, FIGURES, FIGURE_BONUS, FIGURE_SPECS } from '../data/figures.ts'
import { POLICIES, POLICY_ATTENDANCE_PERCENT, VOCATION_PUBLICS } from '../data/policies.ts'
import { TEAMS, TRADE_OF_JOB } from '../data/staff.ts'
import type { Room } from './building.ts'
import { NOBODY, OUTSIDE_ROOM, PersonState, Role } from './people.ts'
import { touchPercent } from './rubble.ts'
import { isOpenHour } from './shifts.ts'
import { employees } from './tasks.ts'
import { TICKS_PER_DAY, at, dayOf, isWeekend, timeOfDay } from './time.ts'
import { isOnStrike } from './trades.ts'
import { isStormy, seasonPercent } from './weather.ts'
import type { World } from './world.ts'

const LAST_MOVE_IN = at(17)
/** Farther than any floor. */
const FULL_ROOM_DISTANCE = 1000
/** The first guests of a family room. The others are their children. */
const PARENTS = 2
/** Figures who bring more people of their own public once their story is over. */
const AMBASSADORS = ['ines', 'tanaka', 'lopes', 'colette'] as const

export const isRentalOccupant = (role: number) => role === Role.Employee || role === Role.Resident

/** Rooms that share the demand for their type. */
function usableRooms(world: World, type: RoomType): Room[] {
  return world.building.activeRooms(type).filter((room) => room.isReachable && room.closedUntil <= world.tick)
}

/** Those with clients that have somebody to serve today. A new one waits for its team. */
function servedRooms(world: World, type: RoomType): Room[] {
  if (isOnStrike(world, TRADE_OF_JOB[TEAMS[type]!.job])) return []
  const hired = new Set(employees(world).map((person) => world.people.home[person]))
  return usableRooms(world, type).filter((room) => room.builtAt === -1 && hired.has(room.id))
}

/** Clients are only served by somebody who is there. */
export const isAttended = ({ staffIn }: World, { id, type }: Room): boolean => roomSpec(type).use !== 'client' || staffIn[id] > 0

/** A room, or the idea of one not built yet. */
type RatedRoom = Pick<Room, 'type' | 'price' | 'id' | 'touched'>

/** People of a public who want this very room, before its capacity is applied. */
export function demandFor(world: World, room: RatedRoom, audience: Public, sharedBetween: number, reputation: number): number {
  const base = DEMAND[room.type]?.[audience]?.[world.star - 1] ?? 0
  const { favoredPercent } = world.config.place
  const factors =
    interpolate(RATING_DEMAND, world.ratingOf(room)) *
    interpolate(REPUTATION_DEMAND, reputation) *
    (PRICES[room.price].demand / 100) *
    ((favoredPercent[audience] ?? 100) / 100) *
    (bonusPercent(world, room.type, audience) / 100) *
    (seasonPercent(world, audience) / 100) *
    (touchPercent(world, room, audience) / 100) *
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
    if (use === 'client') planVisitors(world, type, servedRooms(world, type), 1)
  }
}

/** Lets a room built during the day find its first users without waiting for the next morning. */
export function openRoom(world: World, room: Room): void {
  if (!room.isReachable || room.closedUntil > world.tick) return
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
  const { capacity, weekendPercent = 100 } = roomSpec(type)
  const weekPercent = isWeekend(dayOf(world.tick)) ? weekendPercent : 100
  const wanted = new Map<Room, number>()
  const { reputation } = world
  for (const audience of OCCUPANTS[type]!) {
    const rooms = usableRooms(world, type).filter((room) => room.audience === audience)
    let carried = 0
    for (const room of rooms) {
      const share = demandFor(world, room, audience, rooms.length, reputation) * (weekPercent / 100) + carried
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
  const rooms = usableRooms(world, type)
  const { capacity } = roomSpec(type)
  const { reputation } = world
  const missing = publics.map((audience) => {
    const settled = rooms.filter((room) => room.occupants > 0 && room.audience === audience).length
    return demandFor(world, { type, price: 'normal', id: -1 }, audience, 1, reputation) - settled * capacity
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
      world.people.actAt(person, firstArrival(world, role))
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
  else people.actAt(person, world.tick)
}

function planGuests(world: World, type: RoomType, only?: Room): void {
  const { rng, tick, people } = world
  const { isGroup } = roomSpec(type)
  const dayStart = dayOf(tick) * TICKS_PER_DAY
  const earliest = Math.max(at(15), timeOfDay(tick) + 5)
  for (const [room, wanted] of wantedOccupants(world, type)) {
    if (only && room !== only) continue
    const groupTime = isGroup ? rng.between(earliest, at(20)) : undefined
    for (let booked = room.bookedToday; booked < wanted; booked++) {
      const person = world.addPerson(Role.Guest, PUBLICS.indexOf(room.audience!), room.id)
      if (person === NOBODY) return
      room.bookedToday++
      people.actAt(person, dayStart + (groupTime ?? rng.between(earliest, at(20))))
      if (type === 'familyRoom') people.figure[person] = FIGURES.length + 1 + FAMILY_ROLES.indexOf(booked < PARENTS ? 'parent' : 'child')
    }
  }
}

function planVisitors(world: World, type: RoomType, rooms: Room[], partOfDay: number): void {
  const { rng, tick, people, reputation } = world
  const { capacity, openings, isFood } = roomSpec(type)
  if (!openings) return
  const places = isFood ? (capacity * VISITORS_FOOD_PERCENT) / 100 : capacity
  const sharedBetween = servedRooms(world, type).length
  const dayStart = dayOf(tick) * TICKS_PER_DAY
  const now = timeOfDay(tick)
  const next = openings.filter(([, to]) => at(to) > now)
  PUBLICS.forEach((audience, publicIndex) => {
    const weekPercent = isWeekend(dayOf(tick)) ? WEEKEND_VISITORS_PERCENT[audience] : 100
    const dayPercent = isStormy(world) ? (weekPercent * rulesOf(world.config).stormVisitorsPercent) / 100 : weekPercent
    let carried = rng.between(0, 99) / 100
    for (const room of rooms) {
      const expected = demandFor(world, room, audience, sharedBetween, reputation) * partOfDay * (dayPercent / 100) + carried
      const visitors = Math.floor(expected)
      carried = expected - visitors
      for (let added = 0; added < visitors && room.bookedToday < places; added++) {
        const person = world.addPerson(Role.Visitor, publicIndex, room.id)
        if (person === NOBODY) return
        const [from, to] = next[rng.next() % next.length]
        room.bookedToday++
        people.actAt(person, dayStart + rng.between(Math.max(at(from), now + 1), at(to) - 1))
      }
    }
  })
}

/** Seats that those present can serve. Without limit where there are none. */
export function seatsServed({ staffIn }: World, { id, type }: Room): number {
  const { seats } = roomSpec(type)
  return seats === undefined ? Infinity : Math.floor(seats * Math.min(1, staffIn[id] / TEAMS[type]!.usual))
}

/** A free place at this very moment, once those on their way have come. */
export const hasFreeSeat = (world: World, room: Room): boolean => room.present + world.comingTo[room.id] < seatsServed(world, room)

export const countRefusal = (room: Room) => {
  room.refusedToday = (room.refusedToday ?? 0) + 1
}

/** A client room open now that still takes people today, close to the given level. One with a free seat comes before any full one. */
export function closestClientRoom(world: World, nearLevel: number, isWanted: (type: RoomType) => boolean): Room | undefined {
  const { rng, building, tick } = world
  const types = new Set(ROOM_TYPES.filter((type) => isWanted(type) && isOpenHour(type, tick)))
  let best: Room | undefined
  let bestDistance = Infinity
  for (const room of building.openingRooms) {
    if (!types.has(room.type) || !room.isReachable || room.closedUntil > tick || !isAttended(world, room)) continue
    if (room.bookedToday >= roomSpec(room.type).capacity) continue
    const distance = Math.abs(room.level - nearLevel) + rng.between(0, 12) + (hasFreeSeat(world, room) ? 0 : FULL_ROOM_DISTANCE)
    if (distance < bestDistance) {
      best = room
      bestDistance = distance
    }
  }
  return best
}

/** Books a place for somebody of the tower, before the trip: nobody crosses it for nothing. */
export function findClientRoom(world: World, nearLevel: number, isFoodOnly: boolean): number {
  const room = closestClientRoom(world, nearLevel, (type) => !isFoodOnly || roomSpec(type).isFood === true)
  if (!room) return OUTSIDE_ROOM
  if (!hasFreeSeat(world, room)) {
    countRefusal(room)
    return OUTSIDE_ROOM
  }
  room.bookedToday++
  return room.id
}

/** People per day who want a room type in the whole tower, and the places offered to them. */
export function demandBalance(world: World, type: RoomType): { wanted: number; offered: number } {
  const isRented = OCCUPANTS[type] !== undefined
  const openNow = usableRooms(world, type)
  const { reputation } = world
  let wanted = 0
  for (const audience of PUBLICS) {
    const rooms = isRented ? openNow.filter((room) => room.audience === audience) : openNow
    if (rooms.length === 0) wanted += demandFor(world, { type, price: 'normal', id: -1 }, audience, 1, reputation)
    for (const room of rooms) wanted += demandFor(world, room, audience, rooms.length, reputation)
  }
  return { wanted: Math.round(wanted), offered: openNow.length * roomSpec(type).capacity }
}
