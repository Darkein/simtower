import { describe, expect, it, test } from 'vitest'
import type { Command } from '../src/sim/commands.ts'
import { seatsServed } from '../src/sim/demand.ts'
import { PersonState } from '../src/sim/people.ts'
import { isOpenHour, postsOf, teamOf } from '../src/sim/shifts.ts'
import { StaffPhase, employees } from '../src/sim/tasks.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { RoomFlag, type RoomDetail } from '../src/worker/protocol.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, OFFICES, copyOf, newTower, open, room, roomOf, run, runTo, teamAt } from './towers.ts'

const isInside = ({ people }: World, person: number) => people.state[person] !== PersonState.Outside
const crewView = (simulation: ReturnType<typeof newTower>, id: number) => (gameStatus(simulation, { kind: 'room', id }, 'none').detail as RoomDetail).crew!

test('the staff comes in by the entrance, works its shift, and goes home', () => {
  const simulation = newTower([LIFT, ...OFFICES, room('janitor', 73, 2), room('technical', 77, 2), room('security', 81, 2), room('cafe', 73, 3)], { star: 2 })
  const { world } = simulation
  const { people, building } = world
  const isOut = () => employees(world).every((person) => !isInside(world, person))
  let arrivals = 0
  runTo(simulation, 1, 0)
  expect(isOut()).toBe(true)
  runTo(simulation, 2, 0, () => {
    for (const person of employees(world)) {
      if (people.tripStart[person] !== world.tick || people.phase[person] !== StaffPhase.Off || people.destination[person] < 0) continue
      arrivals++
      expect(people.level[person]).toBe(building.groundLevel)
    }
    if (timeOfDay(world.tick) === at(9)) {
      expect(crewView(simulation, roomOf(world, 'janitor').id).shifts).toMatchObject([{ from: 5.5, hired: 2, present: 2 }, { from: 11, hired: 1, present: 0 }])
      expect(crewView(simulation, roomOf(world, 'cafe').id)).toMatchObject({ job: 'server', size: 2, posts: 2, limits: undefined, shifts: [{ from: 7.5, to: 18, present: 2 }] })
      expect(crewView(simulation, 0)).toMatchObject({ job: 'receptionist', limits: { min: 0, max: 4 }, shifts: [{ present: 1 }, { present: 0 }] })
    }
    if (timeOfDay(world.tick) === at(16)) {
      for (const type of ['technical', 'security', 'janitor'] as const) expect(crewView(simulation, roomOf(world, type).id).shifts.map(({ present }) => present)).toEqual([0, 1])
    }
  })
  expect(arrivals).toBe(employees(world).length)
  expect(employees(world).length).toBe(2 + 3 + 2 + 2 + 2)
  expect(isOut()).toBe(true)
  expect(world.stats.strandedTrips).toBe(0)
})

test('the shift of a person never changes, and nobody looks for something to do in a café', () => {
  const simulation = newTower([LIFT, ...OFFICES, room('janitor', 73, 2), room('cafe', 73, 3)])
  const { world } = simulation
  runTo(simulation, 1, 0)
  const before = employees(world).map((person) => [person, world.people.public[person]])
  const waiters = teamAt(world, roomOf(world, 'cafe').id)
  const dates = new Set<number>()
  runTo(simulation, 4, 0, () => waiters.forEach((person) => dates.add(world.people.nextActionTick[person])))
  expect(employees(world).map((person) => [person, world.people.public[person]])).toEqual(before)
  // For each of the two and for each day: in, break, back to work, out.
  expect(dates.size).toBeLessThan(2 * 3 * 7)
})

describe('a new room with clients', () => {
  const build = (minute: number) => {
    const simulation = newTower([LIFT, ...OFFICES])
    runTo(simulation, 1, minute)
    expect(simulation.apply(room('cafe', 85, 0))).toBeUndefined()
    const { world } = simulation
    return { simulation, world, cafe: roomOf(world, 'cafe') }
  }

  it('waits for its team: no booking, no refusal, no review', () => {
    const { simulation, world, cafe } = build(at(12))
    expect(crewView(simulation, cafe.id)).toMatchObject({ isAwaited: true, size: 0, posts: 2 })
    const start = world.tick
    while (cafe.builtAt !== -1) {
      expect([cafe.bookedToday, cafe.refusedToday, cafe.clientsToday, world.comingTo[cafe.id]]).toEqual([0, 0, 0, 0])
      expect(gameStatus(simulation, undefined, 'none').roomLooks[cafe.id] & (RoomFlag.Closed | RoomFlag.Understaffed)).toBe(RoomFlag.Closed)
      simulation.step()
    }
    expect(world.reviews.some(({ room: id }) => id === cafe.id)).toBe(false)
    expect(world.tick - start).toBeGreaterThanOrEqual(10)
    expect(world.tick - start).toBeLessThanOrEqual(65)
    expect(crewView(simulation, cafe.id).isAwaited).toBe(false)
    expect(cafe.bookedToday).toBeGreaterThan(0)
    runTo(simulation, 1, at(18))
    expect(cafe.clientsToday).toBeGreaterThan(5)
  })

  it('opens the next morning when it is built in the evening', () => {
    const { simulation, world, cafe } = build(at(20))
    runTo(simulation, 2, at(7))
    expect([cafe.bookedToday, world.staffIn[cafe.id]]).toEqual([0, 0])
    runTo(simulation, 2, at(18))
    expect(cafe.clientsToday).toBeGreaterThan(10)
  })
})

describe('the seats', () => {
  it('depend on those present, and a room without anybody is closed', () => {
    const simulation = newTower([LIFT, ...OFFICES, room('cafe', 85, 0)])
    const { world } = simulation
    const { id } = roomOf(world, 'cafe')
    runTo(simulation, 1, at(12, 30))
    const seatsWith = (present: number) => {
      world.staffIn[id] = present
      const { detail, roomLooks, demand } = gameStatus(simulation, { kind: 'room', id }, 'none')
      return [(detail as RoomDetail).seats, (detail as RoomDetail).usualSeats, roomLooks[id] & RoomFlag.Closed, demand.find(({ type }) => type === 'cafe')!.offered]
    }
    expect([2, 1, 0].map(seatsWith)).toEqual([[18, 18, 0, 80], [9, 18, 0, 80], [0, 18, RoomFlag.Closed, 80]])
    expect(seatsServed(world, world.building.rooms[1])).toBe(Infinity)
    const { refusedToday, clientsToday } = world.building.rooms[id]
    run(simulation, 60)
    expect(world.building.rooms[id].clientsToday - clientsToday, 'only those on their way').toBeLessThan(15)
    expect(world.building.rooms[id].refusedToday).toBe(refusedToday)
  })

  it('do not suffer from the breaks', () => {
    const simulation = newTower([LIFT, ...OFFICES, room('cafe', 85, 0), room('shop', 89, 0), room('restaurant', 73, 1), room('breakRoom', 73, 14)], { star: 2 })
    const { world } = simulation
    let breaks = 0
    runTo(simulation, 1, 0)
    runTo(simulation, 4, 0, () => {
      const { people, building } = world
      breaks += employees(world).filter((person) => people.phase[person] === StaffPhase.Resting && building.rooms[people.destination[person]].type === 'breakRoom').length
      for (const each of building.rooms) if (isOpenHour(each.type, world.tick)) expect(seatsServed(world, each), each.type).toBe({ cafe: 18, shop: 20, restaurant: 48 }[each.type as 'cafe'])
    })
    expect(breaks).toBeGreaterThan(8 * 3 * 30)
  })
})

describe('a break', () => {
  /** Where the members of a team spend their break, and how long. */
  const breaksOf = (commands: Command[], id: number) => {
    const simulation = newTower([LIFT, ...OFFICES, ...commands], { star: 2 })
    const { world } = simulation
    const { people, building } = world
    const places = new Set<string>()
    let minutes = 0
    runTo(simulation, 1, 0)
    runTo(simulation, 2, 0, () => {
      for (const person of teamAt(world, id)) {
        if (people.phase[person] !== StaffPhase.Resting || people.state[person] !== PersonState.InRoom) continue
        minutes++
        places.add(building.rooms[people.destination[person]].type)
      }
    })
    return { places: [...places], minutes: minutes / teamAt(world, id).length }
  }
  const JANITOR = OFFICES.length + 1

  it('is taken in the closest break room, or on the spot without any', () => {
    expect(breaksOf([room('janitor', 73, 2)], JANITOR)).toEqual({ places: ['janitor'], minutes: 30 })
    expect(breaksOf([room('janitor', 73, 2), room('breakRoom', 77, 2)], JANITOR)).toEqual({ places: ['breakRoom'], minutes: 30 })
    expect(breaksOf([room('janitor', 73, 2), room('breakRoom', 73, 18)], JANITOR), 'too far').toEqual({ places: ['janitor'], minutes: 30 })
  })
})

test('those present are counted right, whatever happens to the elevators and to the rooms', () => {
  const simulation = newTower([
    LIFT, ...OFFICES, room('janitor', 73, 2), room('technical', 77, 2), room('cafe', 73, 5), room('shop', 73, 6), room('restaurant', 73, 7), room('breakRoom', 73, 10), room('cafe', 73, 12),
  ], { star: 2 })
  const { world } = simulation
  const { people, building } = world
  const changes: Record<number, Command> = {
    [TICKS_PER_DAY + at(10, 5)]: { type: 'resizeShaft', shaft: 0, bottom: -1, top: 8 },
    [TICKS_PER_DAY + at(16)]: { type: 'resizeShaft', shaft: 0, bottom: -1, top: 20 },
    [TICKS_PER_DAY * 2 + at(13, 10)]: { type: 'demolish', target: { kind: 'room', id: roomOf(world, 'shop').id } },
    [TICKS_PER_DAY * 2 + at(14, 10)]: { type: 'demolish', target: { kind: 'room', id: roomOf(world, 'breakRoom').id } },
    [TICKS_PER_DAY * 3 + at(13, 45)]: { type: 'demolish', target: { kind: 'shaft', id: 0 } },
  }
  run(simulation, TICKS_PER_DAY * 5, () => {
    if (changes[world.tick]) expect(simulation.apply(changes[world.tick])).toBeUndefined()
    if (world.tick % 5 !== 0) return
    const loaded = copyOf(simulation).world
    expect(Array.from(world.staffIn.subarray(0, building.rooms.length))).toEqual(Array.from(loaded.staffIn.subarray(0, building.rooms.length)))
    for (const { id } of building.rooms) {
      expect(world.staffIn[id]).toBeGreaterThanOrEqual(0)
      expect(world.staffIn[id]).toBeLessThanOrEqual(8)
    }
    if (timeOfDay(world.tick) === at(23, 30)) expect(world.staff.filter((person) => people.state[person] !== PersonState.Free && isInside(world, person))).toEqual([])
  })
  expect(teamAt(world, roomOf(world, 'shop').id)).toEqual([])
})

test.each([[1, at(5, 45)], [1, at(10, 15)], [1, at(13, 45)], [2, at(20)]])('a game saved during a service goes on exactly like the original: day %i, minute %i', (day, minute) => {
  const simulation = newTower([LIFT, ...OFFICES, room('janitor', 73, 2), room('technical', 77, 2), room('cafe', 73, 5), room('restaurant', 73, 7), room('breakRoom', 73, 10)], { star: 2 })
  const { world } = simulation
  runTo(simulation, day, minute - 60)
  // Vacancies and new pays are on their way too.
  simulation.apply({ type: 'setTeam', room: roomOf(world, 'janitor').id, size: 4 })
  simulation.apply({ type: 'setPay', trade: 'service', pay: 'low' })
  for (const person of employees(world)) world.people.mood[person] = 20
  run(simulation, 60)
  const copy = copyOf(simulation)
  expect(copy.hash()).toBe(simulation.hash())
  expect(copy.world.staff).toEqual(world.staff)
  for (const each of [simulation, copy]) {
    run(each, TICKS_PER_DAY * 3)
    each.apply({ type: 'setPay', trade: 'service', pay: 'normal' })
    run(each, TICKS_PER_DAY * 3)
  }
  expect(copy.hash()).toBe(simulation.hash())
})

describe('the size of a team', () => {
  it('is chosen within its limits, where it changes something', () => {
    const simulation = newTower([LIFT, room('hall', 73, 15), room('janitor', 73, 2), room('cafe', 73, 3), room('security', 77, 3)], { star: 2 })
    const { world } = simulation
    const setTeam = (id: number, size: number) => simulation.apply({ type: 'setTeam', room: id, size })
    const janitor = roomOf(world, 'janitor').id
    expect([setTeam(janitor, 0), setTeam(janitor, 5), setTeam(janitor, 1.5), setTeam(roomOf(world, 'cafe').id, 1), setTeam(roomOf(world, 'security').id, 1), setTeam(1, 2), setTeam(99, 2)])
      .toEqual(Array(7).fill('invalid-target'))
    expect([setTeam(janitor, 4), setTeam(0, 0), setTeam(0, 3)]).toEqual([undefined, undefined, undefined])
    run(simulation, 60)
    expect([teamAt(world, janitor).length, teamAt(world, 0).length, teamAt(world, 1).length], 'a new team comes at once').toEqual([4, 3, 0])
  })

  it('grows after a day, three when the pay is low, and shrinks at once', () => {
    const simulation = newTower([LIFT, ...OFFICES, room('janitor', 73, 2)])
    const { world } = simulation
    const { id } = roomOf(world, 'janitor')
    const setTeam = (size: number) => expect(simulation.apply({ type: 'setTeam', room: id, size })).toBeUndefined()
    const shiftsNow = () => crewView(simulation, id).shifts.map(({ hired }) => hired)
    runTo(simulation, 1, at(10))
    setTeam(4)
    expect(crewView(simulation, id)).toMatchObject({ size: 3, posts: 4, hiringHours: 24 })
    setTeam(3)
    expect(crewView(simulation, id).hiringHours).toBeUndefined()
    setTeam(4)
    runTo(simulation, 2, at(9))
    expect(shiftsNow()).toEqual([2, 1])
    runTo(simulation, 2, at(10, 10))
    expect(shiftsNow()).toEqual([2, 2])
    setTeam(1)
    expect(shiftsNow()).toEqual([1, 0])
    run(simulation, 60)
    expect(world.staff.filter((person) => world.people.state[person] !== PersonState.Free && world.people.home[person] === id).length).toBe(1)
    simulation.apply({ type: 'setPay', trade: 'cleaning', pay: 'low' })
    runTo(simulation, 3, at(10))
    setTeam(2)
    expect(crewView(simulation, id).hiringHours).toBe(72)
  })

  it('does not hasten the replacement of somebody who resigned', () => {
    const simulation = newTower([LIFT])
    const { world } = simulation
    runTo(simulation, 1, at(10))
    const [first] = teamAt(world, 0).filter((person) => world.people.public[person] === 0)
    world.people.phase[first] = StaffPhase.Leaving
    const hireAt = world.tick + TICKS_PER_DAY
    world.building.rooms[0].hireAt = hireAt
    expect(simulation.apply({ type: 'setTeam', room: 0, size: 1 })).toBeUndefined()
    expect(world.building.rooms[0].hireAt).toBe(hireAt)
    run(simulation, 60)
    expect(teamAt(world, 0)).toEqual([])
  })

  it('does not go down while the pay is locked', () => {
    const simulation = newTower([LIFT, room('janitor', 73, 2)])
    const { world } = simulation
    const { id } = roomOf(world, 'janitor')
    const setTeam = (size: number) => simulation.apply({ type: 'setTeam', room: id, size })
    run(simulation, 60)
    world.staffing!.trades.cleaning.payLockedUntil = world.tick + 10
    expect([setTeam(4), setTeam(3)]).toEqual([undefined, 'invalid-target'])
    expect(world.building.rooms[id].teamSize).toBe(4)
    run(simulation, 10)
    expect(setTeam(3)).toBeUndefined()
  })
})

describe('an older game', () => {
  it.each(['sauvegardes/avant-2-etoiles', 'sauvegardes/grand-projet', ...['odette-0', 'odette-1', 'odette-2', 'odette-3', 'odette-pause'].map((name) => `tests/saves/${name}`)])('keeps its checksum, then finds all its teams: %s', (name) => {
    const simulation = open(`${name}.json`)
    const { world } = simulation
    expect(gameStatus(simulation, undefined, 'none').staff).toMatchObject({ trades: [], employees: 0 })
    simulation.adopt()
    const { rooms } = world.building
    for (const each of rooms) {
      const team = teamOf(world.building, each)
      if (!team || each.isDemolished || !each.isReachable || each.builtAt !== -1) continue
      expect(teamAt(world, each.id).length, `${each.type} ${each.id}`).toBe(postsOf(each, team))
      // Eight in the morning for both advanced games.
      if (each.type === 'cafe' && timeOfDay(world.tick) === at(8)) expect(world.staffIn[each.id]).toBe(2)
    }
    const { staff } = gameStatus(simulation, undefined, 'none')
    expect(staff.trades.every(({ morale, expectedMorale, pay }) => morale === 54 && expectedMorale >= 54 && pay === 'normal')).toBe(true)
    expect(world.staffing!.calmUntil).toBe(world.tick + 6 * TICKS_PER_DAY)
    const copy = copyOf(simulation)
    expect(copy.hash()).toBe(simulation.hash())
    for (const each of [simulation, copy]) run(each, TICKS_PER_DAY * 2)
    expect(copy.hash()).toBe(simulation.hash())
    expect(world.ledgers.every((ledger) => Object.values(ledger).every(Number.isFinite))).toBe(true)
    expect(world.ledgers[1].wages).toBeLessThan(0)
  })

  it('has enough receptionists for its visitors, and is not worn everywhere at once', () => {
    const [small, large] = ['avant-2-etoiles', 'grand-projet'].map((name) => {
      const simulation = open(`sauvegardes/${name}.json`)
      simulation.adopt()
      return simulation.world
    })
    expect([small, large].map((world) => teamAt(world, 0).length)).toEqual([1, 4])
    const wears = large.building.rooms.flatMap(({ wear }) => wear ?? [])
    expect(Math.max(...wears)).toBeLessThan(50)
    for (let from = 0; from < 50; from += 10) expect(wears.filter((wear) => wear >= from && wear < from + 10).length).toBeGreaterThan(wears.length / 10)
  })
})

test('Odette stays at the reception', () => {
  const isThere = ({ people, building, figures }: World) => people.state[figures[0].person] === PersonState.InRoom && building.rooms[people.destination[figures[0].person]].type === 'hall'
  const simulation = newTower([], { hasTutorial: true })
  run(simulation, TICKS_PER_DAY)
  expect(isThere(simulation.world)).toBe(true)
  const older = open('tests/saves/odette-3.json')
  run(older, 10)
  expect(isThere(older.world)).toBe(true)
})

test('a room is short of staff when not half of its team is there after an hour, and a strike does not add its sign', () => {
  const simulation = newTower([LIFT, ...OFFICES, room('janitor', 73, 2), room('restaurant', 73, 3)], { star: 2 })
  const { world } = simulation
  const { id } = roomOf(world, 'restaurant')
  const signs = () => gameStatus(simulation, undefined, 'none').roomLooks[id] & (RoomFlag.Closed | RoomFlag.Understaffed)
  const keep = (size: number) => {
    const team = teamAt(world, id)
    for (const person of team.slice(size)) Object.assign(world.people.phase, { [person]: StaffPhase.Leaving })
    world.building.rooms[id].hireAt = world.tick + TICKS_PER_DAY * 9
  }
  runTo(simulation, 1, at(12, 45))
  expect(signs()).toBe(0)
  runTo(simulation, 2, at(5))
  keep(2)
  runTo(simulation, 2, at(12, 45))
  expect(signs(), 'half of the team is enough').toBe(0)
  runTo(simulation, 3, at(5))
  keep(1)
  runTo(simulation, 3, at(12, 45))
  expect(signs()).toBe(RoomFlag.Understaffed)
  runTo(simulation, 4, at(5))
  keep(0)
  runTo(simulation, 4, at(12, 15))
  expect(signs()).toBe(RoomFlag.Closed)
  runTo(simulation, 4, at(12, 45))
  expect(signs()).toBe(RoomFlag.Closed | RoomFlag.Understaffed)
  world.staffing!.trades.service.strike = { from: world.tick, until: world.tick + TICKS_PER_DAY }
  expect(signs()).toBe(RoomFlag.Closed)
})
