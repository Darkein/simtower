import { describe, expect, it } from 'vitest'
import { PUBLICS, roomSpec, type Public, type RoomType } from '../src/data/catalog.ts'
import { COOLING_CELLS, PLACES, SUN_HOURS, type CoolingGroup } from '../src/data/places.ts'
import { GOALS } from '../src/data/requests.ts'
import type { BuildCommand, Command } from '../src/sim/commands.ts'
import { coolingOf, isKeptAway } from '../src/sim/cooling.ts'
import { createGoal, isGoalDone } from '../src/sim/goals.ts'
import { maybeReview, moodFactors } from '../src/sim/moods.ts'
import { Role } from '../src/sim/people.ts'
import { openDemand, openTrouble } from '../src/sim/requests.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../src/sim/time.ts'
import type { Traffic } from '../src/sim/traffic.ts'
import type { World, WorldConfig } from '../src/sim/world.ts'
import { RoomFlag } from '../src/worker/protocol.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { copyOf, newTower, room, roomOf, run, runTo } from './towers.ts'

const LIFT: Command = { type: 'buildShaft', kind: 'standard', x: 50, bottom: -4, top: 10, cars: 4 }
/** From the left of the ground. */
const row = (type: RoomType, floor: number, count: number, width: number) => Array.from({ length: count }, (_, index) => room(type, index * width, floor))
const COOLING = room('cooling', 52, -4)
const SECOND_COOLING = room('cooling', 62, -4)
const FOUNDATION = room('foundation', 0, -2)
/** 160 cells of offices, 78 of hotel, 40 of homes, 40 of restaurants. */
const ROOMS = [...[1, 2, 3, 4].flatMap((floor) => row('office', floor, 10, 4)), ...[5, 6].flatMap((floor) => row('hotelRoom', floor, 13, 3)), ...row('apartment', 7, 10, 4), ...row('restaurant', 8, 5, 8)]

const newDesert = (commands: Command[], options: Partial<WorldConfig> = {}) => newTower(commands, { place: PLACES.desert, star: 5, demandPercent: 100, ...options })
const statusOf = (simulation: Simulation, id?: number) => gameStatus(simulation, id === undefined ? undefined : { kind: 'room', id }, 'cool')
const detailOf = (simulation: Simulation, id: number) => {
  const { detail } = statusOf(simulation, id)
  return detail?.kind === 'room' ? detail : undefined
}
function sharesOf(simulation: Simulation): number[] {
  simulation.refresh()
  const { clients, offices, hotel, homes } = coolingOf(simulation.world).coolness
  return [clients, offices, hotel, homes]
}
const serveFirst = (simulation: Simulation, group: CoolingGroup | undefined) => simulation.apply({ type: 'setCoolingFirst', group })
const breakDown = (world: World, id: number) => {
  world.breakdowns = [{ room: id, kind: 'tap', since: world.tick }]
}

describe('the coolness', () => {
  it('is the same for all, until a group comes first', () => {
    const simulation = newDesert([LIFT, ...ROOMS])
    expect(sharesOf(simulation)).toEqual([0, 0, 0, 0])
    simulation.apply(COOLING)
    // 150 cells for 318.
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
    expect(serveFirst(simulation, 'hotel')).toBeUndefined()
    // 72 cells left for 240.
    expect(sharesOf(simulation)).toEqual([30, 30, 100, 30])
    serveFirst(simulation, 'offices')
    expect(sharesOf(simulation)).toEqual([0, 93, 0, 0])
    serveFirst(simulation, undefined)
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
    for (const x of [62, 72]) simulation.apply(room('cooling', x, -4))
    expect(sharesOf(simulation)).toEqual([100, 100, 100, 100])
  })

  it('goes down with each room, and only for those that need it', () => {
    const simulation = newDesert([LIFT, COOLING, ...ROOMS])
    simulation.apply(room('garden', 52, 1))
    simulation.apply(room('parking', 0, -1))
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
    // Four cells on each of two floors.
    simulation.apply(room('duplex', 52, 2))
    simulation.apply(room('clinic', 52, 5))
    simulation.refresh()
    expect(coolingOf(simulation.world).cells).toEqual({ clients: 45, offices: 160, hotel: 78, homes: 48 })
    simulation.apply({ type: 'demolish', target: { kind: 'room', id: roomOf(simulation.world, 'clinic').id } })
    simulation.apply({ type: 'demolish', target: { kind: 'room', id: roomOf(simulation.world, 'duplex').id } })
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
  })

  it('needs a way to the lower floor of the coolings', () => {
    const simulation = newDesert([{ ...LIFT, bottom: -3 } as Command, ...ROOMS])
    expect(simulation.quote(COOLING)).toMatchObject({ cutOffRooms: 1, coolnessChange: { before: { hotel: 0 }, after: { hotel: 0 } } })
    simulation.apply(COOLING)
    const { id } = roomOf(simulation.world, 'cooling')
    expect(sharesOf(simulation)).toEqual([0, 0, 0, 0])
    expect(statusOf(simulation).roomLooks[id] & RoomFlag.Stopped).toBeTruthy()
    simulation.apply({ type: 'resizeShaft', shaft: 0, bottom: -4, top: 10 })
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
    expect(statusOf(simulation).roomLooks[id] & RoomFlag.Stopped).toBe(0)
    simulation.apply({ type: 'undo' })
    expect(sharesOf(simulation)).toEqual([0, 0, 0, 0])
  })

  it('is lost while a cooling is broken down or leaks', () => {
    const simulation = newDesert([LIFT, COOLING, SECOND_COOLING, ...ROOMS])
    const { world } = simulation
    const { id, level } = roomOf(world, 'cooling')
    runTo(simulation, 1, at(12))
    const before = sharesOf(simulation)
    expect(before).toEqual([94, 94, 94, 94])
    breakDown(world, id)
    run(simulation, 10)
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
    expect(statusOf(simulation).roomLooks[id] & RoomFlag.Stopped).toBeTruthy()
    expect(simulation.apply({ type: 'callContractor', target: { kind: 'room', id } })).toBeUndefined()
    run(simulation, at(3))
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
    run(simulation, at(1))
    expect(sharesOf(simulation)).toEqual(before)
    openTrouble(world, {} as Traffic, 'waterLeak', { room: id, level })
    run(simulation, 10)
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
  })

  it('comes back with an undo, as before the construction', () => {
    const simulation = newDesert([LIFT, COOLING, ...ROOMS])
    simulation.apply(SECOND_COOLING)
    expect(sharesOf(simulation)).toEqual([94, 94, 94, 94])
    simulation.apply({ type: 'undo' })
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
  })
})

describe('a cooling', () => {
  it('wears out like an occupied home, from the second star on, and breaks down', () => {
    const wearAfterADay = (star: number) => {
      const simulation = newDesert([LIFT, COOLING, FOUNDATION], { star })
      runTo(simulation, 1, 1)
      return [roomOf(simulation.world, 'cooling').wear, roomOf(simulation.world, 'foundation').wear]
    }
    expect([1, 2].map(wearAfterADay)).toEqual([[undefined, undefined], [4, undefined]])
    const simulation = newDesert([LIFT, COOLING, room('office', 52, 1)])
    const cooling = roomOf(simulation.world, 'cooling')
    expect(sharesOf(simulation)[1]).toBe(100)
    for (let day = 0; day < 10 && !simulation.world.breakdowns?.length; day++) {
      cooling.wear = 100
      run(simulation, TICKS_PER_DAY)
    }
    expect(simulation.world.breakdowns).toMatchObject([{ room: cooling.id }])
    expect(sharesOf(simulation)[1]).toBe(0)
  })
})

describe('the mood', () => {
  const pointsIn = (type: RoomType, audience: Public, coolness: number, time: number, isDemanding = false) => {
    const { world } = newDesert([LIFT, ...ROOMS], { isDemanding })
    world.tick = TICKS_PER_DAY + time
    world.cooling = { ...coolingOf(world), coolness: { clients: coolness, offices: coolness, hotel: coolness, homes: coolness } }
    const person = world.addPerson(Role.Visitor, PUBLICS.indexOf(audience), roomOf(world, type).id)
    return moodFactors(world, person, roomOf(world, type)).find(({ cause }) => cause === 'heat')?.points ?? 0
  }

  it('suffers in proportion, families and retired people more', () => {
    expect([0, 40, 100].map((coolness) => pointsIn('office', 'executive', coolness, at(22)))).toEqual([-12, -7, 0])
    expect((['family', 'retiree', 'student'] as const).map((audience) => pointsIn('apartment', audience, 0, at(22)))).toEqual([-18, -18, -12])
    expect([pointsIn('hotelRoom', 'tourist', 0, at(3), true), pointsIn('apartment', 'family', 0, at(3), true)]).toEqual([-18, -27])
  })

  it('of a client only suffers in daylight', () => {
    const { rise, set } = SUN_HOURS
    expect([rise - 1, rise, set - 1, set].map((time) => pointsIn('restaurant', 'tourist', 0, time))).toEqual([0, -12, -12, 0])
  })

  it('is untouched in the halls, and everywhere else than in the desert', () => {
    expect(pointsIn('hall', 'tourist', 0, at(12))).toBe(0)
    const { world } = newTower([room('cafe', 80, 0)])
    world.tick = at(14)
    const person = world.addPerson(Role.Visitor, 1, roomOf(world, 'cafe').id)
    expect(moodFactors(world, person, roomOf(world, 'cafe')).map(({ cause }) => cause)).not.toContain('heat')
  })

  it('is told in the reviews, the heat and the coolness', () => {
    const { world } = newDesert([LIFT, ...ROOMS])
    world.tick = at(12)
    const cafe = roomOf(world, 'restaurant')
    const person = world.addPerson(Role.Visitor, 1, cafe.id)
    const causesWith = (coolness: number, mood: number) => {
      world.cooling = { ...coolingOf(world), coolness: { clients: coolness, offices: 0, hotel: 0, homes: 0 } }
      world.reviews = []
      for (let visit = 0; visit < 400; visit++) maybeReview(world, person, cafe, mood, [{ cause: 'heat', points: -8 }, { cause: 'garden', points: 9 }])
      return new Set(world.reviews.map(({ cause }) => cause))
    }
    expect(causesWith(0, 40)).toEqual(new Set(['heat']))
    expect(causesWith(100, 80)).toEqual(new Set(['garden', 'cool']))
    expect(causesWith(79, 80)).toEqual(new Set(['garden']))
  })

  it('never regrets the heat in a cool room', () => {
    const { world } = newDesert([LIFT, ...ROOMS])
    world.tick = at(12)
    const cafe = roomOf(world, 'restaurant')
    const person = world.addPerson(Role.Visitor, PUBLICS.indexOf('tourist'), cafe.id)
    const regretsWith = (coolness: number) => {
      world.cooling = { ...coolingOf(world), coolness: { clients: coolness, offices: 0, hotel: 0, homes: 0 } }
      world.reviews = []
      const factors = moodFactors(world, person, cafe)
      expect(factors.map(({ cause }) => cause)).toContain('heat')
      for (let visit = 0; visit < 400; visit++) maybeReview(world, person, cafe, 80, factors)
      return new Set(world.reviews.map(({ regret }) => regret))
    }
    expect(regretsWith(79)).toContain('heat')
    for (const coolness of [80, 88]) expect(regretsWith(coolness)).not.toContain('heat')
  })
})

describe('the clients of the afternoon', () => {
  const SHOPS = [LIFT, ...row('shop', 0, 5, 6)]
  /** The times when somebody was lost, over two whole days. */
  function lossesIn(simulation: Simulation): number[] {
    const times: number[] = []
    const lost = ({ building }: World) => building.rooms.reduce((sum, { lostToHeatToday = 0 }) => sum + lostToHeatToday, 0)
    let before = 0
    run(simulation, 2 * TICKS_PER_DAY, (world) => {
      const now = lost(world)
      for (let count = before; count < now; count++) times.push(timeOfDay(world.tick))
      before = now
    })
    return times
  }

  it('are lost in the heat, from 13:00 to 17:00 only', () => {
    const simulation = newDesert(SHOPS)
    const times = lossesIn(simulation)
    expect(times.length).toBeGreaterThan(20)
    expect(Math.min(...times)).toBeGreaterThanOrEqual(at(13))
    expect(Math.max(...times)).toBeLessThan(at(17))
    const [shop] = simulation.world.building.activeRooms('shop')
    expect(shop.lostToHeatYesterday).toBeGreaterThan(0)
    expect(detailOf(simulation, shop.id)).toMatchObject({ coolness: 0, lostToHeatYesterday: shop.lostToHeatYesterday })
  })

  it('all come where it is cool, and in the other places', () => {
    const cool = newDesert([...SHOPS, COOLING])
    expect(lossesIn(cool)).toEqual([])
    const sea = newTower([...row('shop', 0, 5, 6)])
    expect(lossesIn(sea)).toEqual([])
    for (const { world } of [cool, sea]) for (const shop of world.building.activeRooms('shop')) expect(shop).not.toHaveProperty('lostToHeatToday')
  })

  it('are lost in proportion, and give back their place', () => {
    const { world } = newDesert(SHOPS)
    const shop = roomOf(world, 'shop')
    const shareLost = (coolness: number, time: number) => {
      world.tick = time
      world.cooling = { ...coolingOf(world), coolness: { clients: coolness, offices: 0, hotel: 0, homes: 0 } }
      shop.bookedToday = 4000
      shop.lostToHeatToday = 0
      for (let client = 0; client < 4000; client++) isKeptAway(world, shop)
      expect(shop.bookedToday).toBe(4000 - shop.lostToHeatToday)
      return shop.lostToHeatToday / 4000
    }
    expect(shareLost(0, at(13))).toBeCloseTo(0.5, 1)
    expect(shareLost(40, at(16, 59))).toBeCloseTo(0.3, 1)
    const { state } = world.rng
    const drawn = state[0]
    expect([shareLost(100, at(14)), shareLost(0, at(12, 59)), shareLost(0, at(17))]).toEqual([0, 0, 0])
    expect(state[0]).toBe(drawn)
  })

  it('give back no place when they were invited, without booking one', () => {
    const simulation = newDesert([LIFT], { demandPercent: 0 })
    const { world } = simulation
    world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: ['cinema'] }
    expect(simulation.apply(room('cinema', 0, 1))).toBeUndefined()
    const cinema = roomOf(world, 'cinema')
    const { capacity } = roomSpec('cinema')
    // The first show of the next day: between 14:00 and 15:00.
    const reward = { money: 0, mood: 0, attendance: 0, days: 0 }
    world.requests = [{ id: 900, template: 'congress', kind: 'opportunity', createdAt: 0, expiresAt: TICKS_PER_DAY, isAccepted: false, room: cinema.id, shaft: -1, level: cinema.level, amount: 60, cost: 0, reward }]
    expect(simulation.apply({ type: 'answerRequest', request: 900, accept: true })).toBeUndefined()
    runTo(simulation, 1, at(13, 59))
    cinema.bookedToday = capacity
    runTo(simulation, 1, at(15))
    expect(cinema.lostToHeatToday).toBeGreaterThan(15)
    expect(cinema.bookedToday).toBe(capacity)
  })

  it('come back as soon as their group is served first', () => {
    const simulation = newDesert([LIFT, COOLING, ...ROOMS, ...row('office', 9, 10, 4)])
    serveFirst(simulation, 'offices')
    expect(sharesOf(simulation)[0]).toBe(0)
    serveFirst(simulation, 'clients')
    expect(coolingOf(simulation.world).coolness.clients).toBe(100)
  })
})

describe('the foundations', () => {
  /** Whose top is the 11th floor. */
  const TOO_HIGH: BuildCommand[] = [
    room('office', 52, 11), room('duplex', 52, 10), room('cinema', 52, 10), { type: 'buildStairs', x: 60, floor: 10 },
    { type: 'buildShaft', kind: 'standard', x: 70, bottom: 0, top: 11, cars: 1 }, { type: 'buildShaft', kind: 'service', x: 70, bottom: 2, top: 11, cars: 1 },
  ]
  const lower = (command: BuildCommand): BuildCommand => (command.type === 'buildShaft' ? { ...command, top: command.top - 1 } : { ...command, floor: command.floor - 1 })
  const setUp = (commands: Command[] = [], options: Partial<WorldConfig> = {}) => {
    const simulation = newDesert([LIFT, ...commands], options)
    simulation.world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: ['cinema'] }
    return simulation
  }
  const demolishFoundation = (simulation: Simulation) => simulation.apply({ type: 'demolish', target: { kind: 'room', id: roomOf(simulation.world, 'foundation').id } })

  it('are needed above the tenth floor, by everything', () => {
    for (const command of TOO_HIGH) {
      const simulation = setUp()
      expect(simulation.quote(lower(command)).error, JSON.stringify(command)).toBeUndefined()
      expect(simulation.quote(command).error, JSON.stringify(command)).toBe('needs-foundation')
      expect(simulation.apply(command)).toBe('needs-foundation')
      expect(statusOf(simulation).ground).toMatchObject({ highestFloor: 10 })
      expect(simulation.apply(FOUNDATION)).toBeUndefined()
      expect(simulation.apply(command)).toBeUndefined()
      expect(demolishFoundation(simulation)).toBe('holds-tower')
      expect(detailOf(simulation, roomOf(simulation.world, 'foundation').id)?.foundation).toEqual({ highestFloorWithout: 10, isNeeded: true })
      const { building } = simulation.world
      const built = command.type === 'buildRoom' ? { kind: 'room' as const, id: building.rooms.length - 1 } : command.type === 'buildStairs' ? { kind: 'stairs' as const, id: 0 } : { kind: 'shaft' as const, id: 1 }
      simulation.apply({ type: 'demolish', target: built })
      expect(demolishFoundation(simulation)).toBeUndefined()
      expect(simulation.apply(command)).toBe('needs-foundation')
    }
  })

  it('are needed by the great project too', () => {
    const simulation = setUp()
    const { world } = simulation
    world.policies = ['innovation', 'connectedTower', 'businessDistrict']
    expect(simulation.quote(room('worldSeat', 52, 8)).error).toBeUndefined()
    expect(simulation.quote(room('worldSeat', 52, 9)).error).toBe('needs-foundation')
  })

  it('carry the ends of an elevator, whose change can be undone', () => {
    const simulation = setUp()
    const stretch = (top: number) => ({ type: 'resizeShaft', shaft: 0, bottom: -4, top }) as const
    expect(simulation.quote(stretch(11)).error).toBe('needs-foundation')
    expect(simulation.apply(stretch(11))).toBe('needs-foundation')
    simulation.apply(FOUNDATION)
    expect(simulation.apply(stretch(20))).toBeUndefined()
    expect(simulation.apply(stretch(21))).toBe('needs-foundation')
    expect(demolishFoundation(simulation)).toBe('holds-tower')
    expect(simulation.apply(stretch(10))).toBeUndefined()
    // The demolition is the last word: nothing stretches the elevator above the sand again.
    expect(demolishFoundation(simulation)).toBeUndefined()
    expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
    expect(simulation.apply(FOUNDATION)).toBeUndefined()
    expect(statusOf(simulation).ground?.highestFloor).toBe(20)
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(statusOf(simulation).ground?.highestFloor).toBe(10)
  })

  it('carry ten floors each, up to the top of the place', () => {
    const simulation = setUp()
    const highest = [0, 12, 24, 52, 64].map((x) => {
      expect(simulation.apply(room('foundation', x, -2))).toBeUndefined()
      return statusOf(simulation).ground?.highestFloor
    })
    expect(highest).toEqual([20, 30, 40, 50, 59])
    expect(simulation.quote(room('office', 52, 59)).error).toBeUndefined()
    expect(simulation.quote(room('office', 52, 60)).error).toBe('out-of-bounds')
    expect(simulation.apply(room('office', 52, 59))).toBeUndefined()
    expect(demolishFoundation(simulation)).toBe('holds-tower')
    expect(detailOf(simulation, roomOf(simulation.world, 'foundation').id)?.foundation?.highestFloorWithout).toBe(50)
  })

  it('stand under the ground, out of every way, and need no access', () => {
    const simulation = newDesert([])
    for (const type of ['foundation', 'cooling'] as const) {
      expect([0, -1, -2, -4, -5].map((floor) => simulation.quote(room(type, 10, floor)).error)).toEqual(['invalid-floor', 'invalid-floor', undefined, undefined, 'out-of-bounds'])
    }
    expect(simulation.quote(FOUNDATION).cutOffRooms).toBe(0)
    simulation.apply(FOUNDATION)
    simulation.refresh()
    const { id, isReachable } = roomOf(simulation.world, 'foundation')
    expect(isReachable).toBe(true)
    expect(statusOf(simulation).roomLooks[id] & (RoomFlag.Unreachable | RoomFlag.Stopped)).toBe(0)
    expect(simulation.quote({ type: 'buildStairs', x: 4, floor: -2 }).error).toBe('occupied')
    expect(simulation.quote({ type: 'buildShaft', kind: 'standard', x: 4, bottom: -3, top: 2, cars: 1 }).error).toBe('occupied')
    simulation.apply({ type: 'buildStairs', x: 30, floor: -2 })
    expect(simulation.quote(room('foundation', 22, -2)).error).toBe('occupied')
  })
})

describe('the quote', () => {
  it('tells the coolness of a room, or what a cooling brings', () => {
    const simulation = newDesert([LIFT, COOLING, ...ROOMS])
    // 150 cells for 326.
    expect(simulation.quote(room('restaurant', 52, 1))).toMatchObject({ coolness: 46 })
    serveFirst(simulation, 'hotel')
    expect(simulation.quote(room('hotelRoom', 52, 1))).toMatchObject({ coolness: 100 })
    expect(simulation.quote(room('office', 52, 1))).toMatchObject({ coolness: 29 })
    expect(simulation.quote(SECOND_COOLING).coolnessChange).toEqual({ before: { clients: 30, offices: 30, hotel: 100, homes: 30 }, after: { clients: 92, offices: 92, hotel: 100, homes: 92 } })
    for (const type of ['garden', 'janitor'] as const) expect(simulation.quote(room(type, 52, 1))).not.toHaveProperty('coolness')
  })

  it('counts the cells left under the ground', () => {
    const simulation = newDesert([LIFT])
    // Four basements of 90 cells, without two columns.
    expect(statusOf(simulation).ground?.basementCellsLeft).toBe(352)
    expect(simulation.quote(COOLING).basementCellsLeft).toBe(332)
    expect(simulation.quote(FOUNDATION).basementCellsLeft).toBe(328)
    expect(simulation.quote({ type: 'buildShaft', kind: 'service', x: 60, bottom: -3, top: 5, cars: 1 }).basementCellsLeft).toBe(346)
    expect(simulation.quote(room('office', 60, 3))).not.toHaveProperty('basementCellsLeft')
    simulation.apply(COOLING)
    expect(statusOf(simulation).ground?.basementCellsLeft).toBe(332)
  })
})

it('the view of the coolness has three levels, and nothing for the rooms that need none', () => {
  const simulation = newDesert([LIFT, COOLING, ...ROOMS])
  const { world } = simulation
  const levels = () => (['restaurant', 'office', 'hotelRoom', 'hall', 'cooling'] as const).map((type) => statusOf(simulation).overlayLevels[roomOf(world, type).id])
  simulation.refresh()
  expect(levels()).toEqual([2, 2, 2, 0, 0])
  serveFirst(simulation, 'hotel')
  expect(levels()).toEqual([3, 3, 1, 0, 0])
  expect(statusOf(simulation).cooling).toEqual({ supply: COOLING_CELLS, cells: { clients: 40, offices: 160, hotel: 78, homes: 40 }, coolness: { clients: 30, offices: 30, hotel: 100, homes: 30 }, first: 'hotel' })
})

describe('the requests about the coolness', () => {
  const { goal } = GOALS.coolHotel

  it('only come with enough cold, and wait for the next day', () => {
    const hot = newDesert([LIFT, ...ROOMS])
    hot.refresh()
    expect(createGoal(hot.world, goal, false)).toBeUndefined()
    const simulation = newDesert([LIFT, COOLING, ...ROOMS])
    const { world } = simulation
    simulation.refresh()
    expect(createGoal(world, goal, false)).toEqual({})
    // 160 cells of offices would need more than one cooling.
    expect(createGoal(world, { kind: 'cool', group: 'offices' }, false)).toBeUndefined()
    let request = openDemand(world)
    while (request && request.template !== 'coolHotel') request = openDemand(world)
    const isDone = () => isGoalDone(world, goal, request!)
    serveFirst(simulation, 'hotel')
    expect(isDone()).toBe(false)
    world.tick += TICKS_PER_DAY
    expect(isDone()).toBe(true)
    serveFirst(simulation, undefined)
    expect(isDone()).toBe(false)
    serveFirst(simulation, 'hotel')
    expect(createGoal(world, goal, false)).toBeUndefined()
  })

  it('are not met without any room to cool', () => {
    const simulation = newDesert([LIFT, COOLING, room('hotelRoom', 0, 5), ...row('office', 1, 10, 4)])
    const { world } = simulation
    let request = openDemand(world)
    while (request && request.template !== 'coolHotel') request = openDemand(world)
    // Hot or cool, only the rooms count here.
    request ??= { createdAt: 0 } as NonNullable<typeof request>
    serveFirst(simulation, 'hotel')
    world.tick += TICKS_PER_DAY
    expect([sharesOf(simulation)[2], isGoalDone(world, goal, request)]).toEqual([100, true])
    simulation.apply({ type: 'demolish', target: { kind: 'room', id: roomOf(world, 'hotelRoom').id } })
    expect([sharesOf(simulation)[2], isGoalDone(world, goal, request)]).toEqual([100, false])
  })

  it('never come elsewhere', () => {
    const { world } = newTower([])
    const templates: string[] = []
    for (let request = openDemand(world); request; request = openDemand(world)) templates.push(request.template)
    expect(templates.filter((template) => template.startsWith('cool'))).toEqual([])
  })
})

describe('a saved game', () => {
  it('goes on exactly like the one that was not left', () => {
    const simulation = newDesert([LIFT, FOUNDATION, COOLING, SECOND_COOLING, room('technical', 0, -4), room('janitor', 4, -4), ...ROOMS, ...row('shop', 9, 6, 6)])
    const { world } = simulation
    runTo(simulation, 1, at(13, 7))
    serveFirst(simulation, 'hotel')
    breakDown(world, roomOf(world, 'cooling').id)
    // Between two checks, the first ones after the repair, then in the evening.
    for (const minutes of [3, 41, 17, at(5), at(9), at(23)]) {
      run(simulation, minutes)
      const copy = copyOf(simulation)
      expect(copy.hash()).toBe(simulation.hash())
      copy.world.adoptPlace()
      run(copy, 60)
      run(simulation, 60)
      expect(copy.hash()).toBe(simulation.hash())
      expect(sharesOf(copy)).toEqual(sharesOf(simulation))
      expect(copy.world.coolingFirst).toBe('hotel')
    }
    expect(world.building.activeRooms('shop').some(({ lostToHeatYesterday = 0 }) => lostToHeatYesterday > 0)).toBe(true)
  })
})

it('a game does not depend on what the display reads', () => {
  const simulation = newDesert([LIFT, COOLING, ...ROOMS], { demandPercent: 100 })
  const { world } = simulation
  runTo(simulation, 1, at(9, 1))
  let request = openDemand(world)
  while (request && request.template !== 'coolHotel') request = openDemand(world)
  world.requests = [request!]
  serveFirst(simulation, 'hotel')
  const repairedAt = 2 * TICKS_PER_DAY + at(10)
  world.breakdowns = [{ room: roomOf(world, 'cooling').id, kind: 'tap', since: world.tick, until: repairedAt }]
  runTo(simulation, 2, at(9, 58))
  const [shown, hidden] = [copyOf(simulation), copyOf(simulation)]
  for (const { world: copied } of [shown, hidden]) copied.adoptPlace()
  const isOpen = ({ world: { requests } }: Simulation) => requests.some(({ template }) => template === 'coolHotel')
  while (hidden.tick < repairedAt + 60) {
    shown.step()
    statusOf(shown)
    hidden.step()
    expect(shown.hash(), `at ${hidden.tick - repairedAt}`).toBe(hidden.hash())
    expect(isOpen(shown)).toBe(hidden.tick < repairedAt)
  }
})

it('nothing of this exists elsewhere', () => {
  const simulation = newTower([room('office', 80, 1)], { star: 5 })
  for (const type of ['cooling', 'foundation'] as const) expect(simulation.apply(room(type, 80, -2))).toBe('locked')
  expect(serveFirst(simulation, 'hotel')).toBe('unavailable')
  expect(simulation.world.coolingFirst).toBeUndefined()
  const { cooling, ground, overlayLevels } = statusOf(simulation)
  expect([cooling, ground, Math.max(...overlayLevels)]).toEqual([undefined, undefined, 0])
  expect(Object.keys(simulation.quote(room('office', 84, 1)))).toEqual(['cost', 'error', 'cutOffRooms', 'link'])
  expect(simulation.quote({ type: 'buildShaft', kind: 'standard', x: 90, bottom: 0, top: 25, cars: 1 }).error).toBeUndefined()
})
