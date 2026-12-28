import { describe, expect, it, test } from 'vitest'
import { ROOMS, type RoomType } from '../src/data/catalog.ts'
import { FEATS, FEAT_ROOMS } from '../src/data/feats.ts'
import { createGoal, isGoalDone } from '../src/sim/goals.ts'
import { isUnlocked } from '../src/sim/progress.ts'
import type { Request } from '../src/sim/requestTypes.ts'
import { serviceOn, showEnd } from '../src/sim/shifts.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { at, timeOfDay } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, copyOf, newTower, room, roomOf, run, runTo } from './towers.ts'

const X = 80
/** The great places are open from the start. */
function openTower(commands: Parameters<typeof newTower>[0], star = 4): Simulation {
  const simulation = newTower([LIFT], { star })
  simulation.world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: [...FEAT_ROOMS] }
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  simulation.refresh()
  return simulation
}
const FLATS = [3, 4, 5, 6].flatMap((floor) => [0, 1, 2, 3].map((index) => room('apartment', X + index * 4, floor)))
const announced = (world: World) => world.events.flatMap((event) => (event.type === 'feat' ? [event.rooms] : []))
/** Every flat full of these people, one minute before midnight. */
function filledWith(simulation: Simulation, audience: 'student' | 'retiree', occupants: number): World {
  const { world } = simulation
  world.building.activeRooms('apartment').forEach((flat, index) => Object.assign(flat, { audience, occupants: index === 0 ? occupants : 0 }))
  world.events = []
  return world
}

describe('a feat', () => {
  it('is counted at midnight, opens its place for good and is announced once', () => {
    const simulation = newTower([LIFT, ...FLATS], { star: 3 })
    const cinema = { type: 'buildRoom', room: 'cinema', x: 100, floor: 0 } as const
    runTo(simulation, 0, at(23, 59))
    let world = filledWith(simulation, 'student', FEATS.cinema.goal - 1)
    run(simulation, 1)
    expect(world.feats).toMatchObject({ values: { cinema: FEATS.cinema.goal - 1 }, done: [] })
    expect(simulation.quote(cinema).error).toBe('locked')
    runTo(simulation, 1, at(23, 59))
    world = filledWith(simulation, 'student', FEATS.cinema.goal)
    run(simulation, 1)
    expect(announced(world)).toEqual([['cinema']])
    expect(simulation.quote(cinema).error).toBeUndefined()
    runTo(simulation, 2, at(23, 59))
    filledWith(simulation, 'student', 0)
    run(simulation, 1)
    expect([announced(world), isUnlocked(world, 'cinema')]).toEqual([[], true])
    expect(gameStatus(simulation, undefined, 'none').feats.find(({ room }) => room === 'cinema')).toEqual({ room: 'cinema', value: 0, goal: FEATS.cinema.goal, isDone: true })
  })

  it('done before its star is kept, and opens nothing yet', () => {
    const simulation = newTower([LIFT, ...FLATS], { star: 3 })
    runTo(simulation, 0, at(23, 59))
    const world = filledWith(simulation, 'retiree', FEATS.pool.goal)
    run(simulation, 1)
    expect([world.feats?.done, announced(world), isUnlocked(world, 'pool')]).toEqual([['pool'], [], false])
    world.star = 4
    expect(isUnlocked(world, 'pool')).toBe(true)
  })

  it('counts the clients of a day in every shop, whatever they do elsewhere', () => {
    const simulation = newTower([LIFT, room('shop', X, 1), room('shop', X, 2), room('restaurant', X, 0)], { star: 4 })
    const { world } = simulation
    runTo(simulation, 0, at(23, 59))
    for (const shop of world.building.activeRooms('shop')) shop.clientsToday = FEATS.departmentStore.goal / 2
    roomOf(world, 'restaurant').clientsToday = 50
    world.events = []
    run(simulation, 1)
    expect(world.feats?.values.departmentStore).toBe(FEATS.departmentStore.goal)
    expect(announced(world)).toEqual([['departmentStore']])
  })

  it('counts the requests satisfied once the star of the museum is there', () => {
    const simulation = newTower([LIFT, room('shop', X, 1)], { star: 3 })
    const { world } = simulation
    /** Somebody asks for what is there already. */
    const satisfy = () => {
      world.requests = [{ id: 1, template: 'moreShops', kind: 'demand', public: 'tourist', room: -1, shaft: -1, level: -1, amount: 1, createdAt: 0, expiresAt: Infinity, isAccepted: false, cost: 0, reward: { money: 0, mood: 0, attendance: 0, days: 0 } }]
      run(simulation, 10)
    }
    satisfy()
    expect([world.closedRequests?.[0].isDone, world.satisfiedRequests]).toEqual([true, undefined])
    world.star = 4
    for (let count = 0; count < FEATS.museum.goal; count++) satisfy()
    expect(world.satisfiedRequests).toBe(FEATS.museum.goal)
    world.events = []
    runTo(simulation, 1, 0)
    expect(announced(world)).toEqual([['museum']])
  })

  it('changes nothing in the game when it is looked at before the first midnight', () => {
    const simulation = newTower([LIFT, room('hotelRoom', X, 5), room('shop', X, 1)])
    const before = simulation.hash()
    gameStatus(simulation, undefined, 'none')
    expect(simulation.hash()).toBe(before)
  })

  it('is kept in a save', () => {
    const simulation = openTower([])
    const copy = copyOf(simulation)
    expect([copy.world.feats, copy.hash()]).toEqual([simulation.world.feats, simulation.hash()])
  })
})

describe('a great place', () => {
  it('stands on all its floors, from the ground up, and nothing passes in front', () => {
    const places: RoomType[] = ['cinema', 'pool', 'departmentStore', 'museum']
    for (const type of places) {
      const simulation = openTower([room(type, X, 1)])
      const of = (floor: number, x = X) => simulation.quote({ type: 'buildRoom', room: type, x, floor }).error
      const { height } = ROOMS[type] as { height: number }
      expect([of(-height, 100), of(height, X), of(height + 1, X), of(0, 100)], type).toEqual(['invalid-floor', 'occupied', undefined, undefined])
      expect(simulation.quote({ type: 'buildStairs', floor: 1, x: X + 2 }).error, type).toBe('occupied')
      expect(roomOf(simulation.world, type).isReachable, type).toBe(true)
    }
  })

  it('has clients, a team, and plays the same once saved and loaded', () => {
    const simulation = openTower([room('cinema', X, 0), room('pool', X, 2), room('departmentStore', X, 4), room('museum', X, 7)])
    run(simulation, 2 * 1440)
    const { world } = simulation
    for (const type of FEAT_ROOMS) expect(roomOf(world, type).clientsYesterday, type).toBeGreaterThan(0)
    const copy = copyOf(simulation)
    for (const each of [simulation, copy]) run(each, 1440)
    expect(copy.hash()).toBe(simulation.hash())
  })

  it('shows films that everybody watches to the end', () => {
    const simulation = openTower([room('cinema', X, 0)])
    const { openings, showMinutes } = ROOMS.cinema
    const seen: number[] = []
    let before = 0
    runTo(simulation, 1, 0)
    run(simulation, 1440, (world) => {
      const { present } = roomOf(world, 'cinema')
      if (present < before) seen.push(timeOfDay(world.tick))
      before = present
    })
    const ends = openings.map(([, to]) => at(to) + showMinutes)
    expect(seen.length).toBeGreaterThan(0)
    const { start, end, breakAt } = serviceOn('cinema', 0, 0, 0)
    expect([start < at(openings[0][0]), end, breakAt], 'the team stays until the end').toEqual([true, ends.at(-1), ends[0]])
    for (const time of seen) expect(ends.some((end) => time >= end && time <= end + 6), `${time}`).toBe(true)
  })

  it('keeps nobody who comes once the last film is over', () => {
    expect([at(13, 40), at(16), at(16, 50), at(22, 39)].map((time) => showEnd('cinema', time))).toEqual([at(16, 40), at(16, 40), at(19, 40), at(22, 40)])
    expect([0, at(1), at(12), at(22, 40), at(23, 30)].map((time) => showEnd('cinema', time))).toEqual([undefined, undefined, undefined, undefined, undefined])
  })

  it('full of water breaks down by its pipes only', () => {
    const simulation = openTower([room('pool', X, 0)])
    const { world } = simulation
    const pool = roomOf(world, 'pool')
    const kinds = new Set<string>()
    for (let day = 1; day < 40; day++) {
      pool.wear = 100
      world.breakdowns = undefined
      world.staffing!.calmUntil = 0
      runTo(simulation, day, at(21))
      for (const { kind, room } of world.breakdowns ?? []) if (room === pool.id) kinds.add(kind)
    }
    expect([...kinds].toSorted()).toEqual(['heating', 'tap'])
  })
})

test('a department store stands for a shop, and each great place is only asked for when there is none', () => {
  const { world } = openTower([room('departmentStore', X, 0)])
  const goal = { kind: 'more', room: 'shop', count: 1 } as const
  expect(createGoal(world, goal, false)).toEqual({ amount: 2 })
  expect(isGoalDone(world, goal, { amount: 1 } as Request)).toBe(true)
  const total = (type: RoomType) => createGoal(world, { kind: 'total', rooms: [type], count: 1 }, false)
  expect([total('departmentStore'), total('cinema')]).toEqual([undefined, { amount: 1 }])
  world.feats!.done = []
  expect(total('cinema')).toBeUndefined()
})
