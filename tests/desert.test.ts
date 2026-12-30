import { describe, expect, it } from 'vitest'
import { PUBLICS, roomSpec, type Public, type RoomType } from '../src/data/catalog.ts'
import { COOLING_CELLS, PLACES, SUN_HOURS, type CoolingGroup } from '../src/data/places.ts'
import { GOALS } from '../src/data/requests.ts'
import type { BuildCommand, Command } from '../src/sim/commands.ts'
import { coolingOf, isKeptAway, startSunnyDay } from '../src/sim/cooling.ts'
import { createGoal, isGoalDone } from '../src/sim/goals.ts'
import { maybeReview, moodFactors } from '../src/sim/moods.ts'
import { Parking, Role } from '../src/sim/people.ts'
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
const choose = (simulation: Simulation, group: CoolingGroup | undefined) => simulation.apply({ type: 'setCoolingFirst', group })
/** Chosen, then in force: the clock stays where it is. */
function serveFirst(simulation: Simulation, group: CoolingGroup | undefined) {
  const error = choose(simulation, group)
  startSunnyDay(simulation.world)
  return error
}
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

  it('only come back the day after their group was chosen', () => {
    const simulation = newDesert([LIFT, COOLING, ...SHOPS.slice(1), ...[1, 2, 3, 4].flatMap((floor) => row('office', floor, 10, 4))])
    const { world } = simulation
    const lostOn = (day: number) => {
      runTo(simulation, day, at(23))
      return world.building.activeRooms('shop').reduce((sum, { lostToHeatToday = 0 }) => sum + lostToHeatToday, 0)
    }
    choose(simulation, 'offices')
    runTo(simulation, 1, at(12))
    choose(simulation, 'clients')
    expect([lostOn(1) > 5, lostOn(2)]).toEqual([true, 0])
  })
})

describe('a new first group', () => {
  const { rise, set } = SUN_HOURS
  const setUp = () => {
    const simulation = newDesert([LIFT, COOLING, ...ROOMS])
    choose(simulation, 'hotel')
    runTo(simulation, 1, at(12))
    return simulation
  }

  it('waits for the next sunrise, today or tomorrow', () => {
    const simulation = setUp()
    choose(simulation, 'homes')
    runTo(simulation, 2, rise - 1)
    expect(sharesOf(simulation)).toEqual([30, 30, 100, 30])
    run(simulation, 1)
    expect(sharesOf(simulation)).toEqual([39, 39, 39, 100])
    expect(simulation.world.coolingUntilSunrise).toBeUndefined()
    // In the night, the sunrise is a few hours away.
    runTo(simulation, 3, at(3))
    choose(simulation, undefined)
    runTo(simulation, 3, rise - 1)
    expect(sharesOf(simulation)).toEqual([39, 39, 39, 100])
    run(simulation, 1)
    expect(sharesOf(simulation)).toEqual([47, 47, 47, 47])
  })

  it('can be taken back before it counts', () => {
    const simulation = setUp()
    const before = simulation.hash()
    choose(simulation, 'offices')
    expect(simulation.world.coolingUntilSunrise).toEqual({ first: 'hotel' })
    choose(simulation, undefined)
    choose(simulation, 'hotel')
    expect(simulation.world.coolingUntilSunrise).toBeUndefined()
    expect(simulation.hash()).toBe(before)
  })

  it('is told by the status and by the quotes, beside the one of today', () => {
    const simulation = setUp()
    const today = { first: 'hotel', coolness: { clients: 30, offices: 30, hotel: 100, homes: 30 } }
    const tomorrow = { first: 'offices', coolness: { clients: 0, offices: 93, hotel: 0, homes: 0 } }
    expect(statusOf(simulation).cooling).toMatchObject(today)
    expect(statusOf(simulation).cooling?.next).toBeUndefined()
    expect(simulation.quote(SECOND_COOLING)).not.toHaveProperty('fromSunrise')
    choose(simulation, 'offices')
    expect(statusOf(simulation).cooling).toMatchObject({ ...today, next: tomorrow })
    expect(simulation.quote(room('hotelRoom', 52, 1))).toMatchObject({ coolness: 100, fromSunrise: { coolness: 0 } })
    expect(simulation.quote(SECOND_COOLING)).toMatchObject({
      coolnessChange: { before: today.coolness, after: { clients: 92, hotel: 100 } }, fromSunrise: { coolnessChange: { before: tomorrow.coolness, after: { clients: 88, offices: 100 } } },
    })
    choose(simulation, undefined)
    expect(statusOf(simulation).cooling?.next).toEqual({ first: undefined, coolness: { clients: 47, offices: 47, hotel: 47, homes: 47 } })
    // From nobody, the status of today says so too.
    runTo(simulation, 2, at(12))
    choose(simulation, 'hotel')
    expect(statusOf(simulation).cooling).toMatchObject({ first: undefined, next: { first: 'hotel' } })
  })

  it('delays neither a cooling nor a room, built, broken down or repaired', () => {
    const simulation = setUp()
    choose(simulation, 'offices')
    simulation.apply(SECOND_COOLING)
    expect(sharesOf(simulation)).toEqual([92, 92, 100, 92])
    simulation.apply(room('hotelRoom', 52, 1))
    expect(sharesOf(simulation)).toEqual([91, 91, 100, 91])
    breakDown(simulation.world, roomOf(simulation.world, 'cooling').id)
    run(simulation, 10)
    expect(sharesOf(simulation)).toEqual([28, 28, 100, 28])
  })

  it('never lets the same cold please tenants, guests and clients on one day', () => {
    // The best clock of all: each group is chosen just before it judges.
    const clock = (time: number): CoolingGroup => (time >= set || time < rise ? 'homes' : time < at(11) ? 'hotel' : 'clients')
    const simulation = newDesert([LIFT, COOLING, ...ROOMS, ...[52, 58, 64, 70].map((x) => room('shop', x, 0))])
    const { world } = simulation
    const served = new Set<CoolingGroup>()
    run(simulation, rise - timeOfDay(world.tick))
    for (let day = 0; day < 3; day++) {
      served.clear()
      for (let minute = 0; minute < TICKS_PER_DAY; minute += 30) {
        const { coolness } = coolingOf(world)
        for (const group of ['clients', 'hotel', 'homes'] as const) if (coolness[group] === 100) served.add(group)
        choose(simulation, clock(timeOfDay(world.tick)))
        run(simulation, 30)
      }
      if (day > 0) expect([...served]).toEqual(['homes'])
    }
  })
})

describe('the cars', () => {
  const { mood } = PLACES.desert.cars!
  const HOMES_AND_OFFICES = [LIFT, ...row('office', 1, 10, 4), ...row('familyRoom', 2, 5, 6)]
  const PARKINGS = [...Array.from({ length: 12 }, (_, index) => room('parking', index * 4, -1)), ...Array.from({ length: 12 }, (_, index) => room('parking', index * 4, -2))]
  const pointsOf = ({ world }: Simulation, type: RoomType) => {
    const { people } = world
    const found: number[] = []
    for (let person = 0; person < people.count; person++) {
      const home = world.building.rooms[people.home[person]]
      if (people.phase[person] === 0 && people.parking[person] === Parking.None) continue
      if (home?.type === type) found.push(moodFactors(world, person, home).find(({ cause }) => cause === 'parking')?.points ?? 0)
    }
    return new Set(found)
  }

  it('without a place cost mood to those who looked for one, and a place still pleases', () => {
    const [without, withPlaces] = [HOMES_AND_OFFICES, [...HOMES_AND_OFFICES, ...PARKINGS]].map((commands) => {
      const simulation = newDesert(commands)
      runTo(simulation, 1, at(21))
      return simulation
    })
    for (const type of ['office', 'familyRoom'] as const) {
      expect(pointsOf(without, type)).toEqual(new Set([-mood]))
      expect(pointsOf(withPlaces, type)).toEqual(new Set([8]))
    }
    const { id } = without.world.building.activeRooms('office').find(({ occupants }) => occupants > 0)!
    expect(detailOf(without, id)?.factors).toContainEqual({ cause: 'parking', points: -mood })
    expect(detailOf(without, id)?.missing).toContain('parking')
  })

  it('do not matter to the other publics, before car parks are unlocked, or elsewhere', () => {
    const others = newDesert([LIFT, ...row('hotelRoom', 1, 10, 3), ...row('studio', 2, 5, 4)])
    const early = newDesert(HOMES_AND_OFFICES.slice(0, 11), { star: 1 })
    const sea = newTower([{ ...LIFT, bottom: -1 } as Command, ...row('office', 1, 10, 4)], { star: 5 })
    for (const simulation of [others, early, sea]) runTo(simulation, 1, at(21))
    for (const [simulation, type] of [[others, 'hotelRoom'], [others, 'studio'], [early, 'office'], [sea, 'office']] as const) {
      expect(simulation.world.building.activeRooms(type).some(({ occupants }) => occupants > 0)).toBe(true)
      expect([...pointsOf(simulation, type)].filter((points) => points !== 0)).toEqual([])
      expect([...simulation.world.people.parking]).not.toContain(Parking.InVain)
    }
  })

  it('cost nothing to a tenant who has not come yet', () => {
    const { world } = newDesert(HOMES_AND_OFFICES)
    const office = roomOf(world, 'office')
    const person = world.addPerson(Role.Employee, PUBLICS.indexOf('executive'), office.id)
    expect(moodFactors(world, person, office).map(({ cause }) => cause)).not.toContain('parking')
  })

  it('are told in the reviews, as a cause and as a regret', () => {
    const { world } = newDesert(HOMES_AND_OFFICES)
    const office = roomOf(world, 'office')
    const person = world.addPerson(Role.Employee, PUBLICS.indexOf('executive'), office.id)
    world.people.parking[person] = Parking.InVain
    world.cooling = { ...coolingOf(world), coolness: { clients: 100, offices: 100, hotel: 100, homes: 100 } }
    const review = (final: number) => {
      world.reviews = []
      for (let visit = 0; visit < 60; visit++) maybeReview(world, person, office, final, moodFactors(world, person, office))
      return world.reviews
    }
    expect(new Set(review(40).map(({ cause }) => cause))).toEqual(new Set(['parking']))
    expect(new Set(review(80).map(({ regret }) => regret))).toEqual(new Set(['parking']))
  })
})

describe('the foundations', () => {
  /** Whose top is the 13th floor. */
  const TOO_HIGH: BuildCommand[] = [
    room('office', 52, 13), room('duplex', 52, 12), room('cinema', 52, 12), { type: 'buildStairs', x: 60, floor: 12 },
    { type: 'buildShaft', kind: 'standard', x: 70, bottom: 0, top: 13, cars: 1 }, { type: 'buildShaft', kind: 'service', x: 70, bottom: 2, top: 13, cars: 1 },
  ]
  const lower = (command: BuildCommand): BuildCommand => (command.type === 'buildShaft' ? { ...command, top: command.top - 1 } : { ...command, floor: command.floor - 1 })
  const setUp = (commands: Command[] = [], options: Partial<WorldConfig> = {}) => {
    const simulation = newDesert([LIFT, ...commands], options)
    simulation.world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: ['cinema'] }
    return simulation
  }
  const demolishFoundation = (simulation: Simulation) => simulation.apply({ type: 'demolish', target: { kind: 'room', id: roomOf(simulation.world, 'foundation').id } })

  it('are needed above the twelfth floor, by everything', () => {
    for (const command of TOO_HIGH) {
      const simulation = setUp()
      expect(simulation.quote(lower(command)).error, JSON.stringify(command)).toBeUndefined()
      expect(simulation.quote(command).error, JSON.stringify(command)).toBe('needs-foundation')
      expect(simulation.apply(command)).toBe('needs-foundation')
      expect(statusOf(simulation).ground).toMatchObject({ highestFloor: 12 })
      expect(simulation.apply(FOUNDATION)).toBeUndefined()
      expect(simulation.apply(command)).toBeUndefined()
      expect(demolishFoundation(simulation)).toBe('holds-tower')
      expect(detailOf(simulation, roomOf(simulation.world, 'foundation').id)?.foundation).toEqual({ highestFloorWithout: 12, isNeeded: true })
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
    expect(simulation.quote(room('worldSeat', 52, 10)).error).toBeUndefined()
    expect(simulation.quote(room('worldSeat', 52, 11)).error).toBe('needs-foundation')
  })

  it('carry the ends of an elevator, whose change can be undone', () => {
    const simulation = setUp()
    const stretch = (top: number) => ({ type: 'resizeShaft', shaft: 0, bottom: -4, top }) as const
    expect(simulation.quote(stretch(13)).error).toBe('needs-foundation')
    expect(simulation.apply(stretch(13))).toBe('needs-foundation')
    simulation.apply(FOUNDATION)
    expect(simulation.apply(stretch(24))).toBeUndefined()
    expect(simulation.apply(stretch(25))).toBe('needs-foundation')
    expect(demolishFoundation(simulation)).toBe('holds-tower')
    expect(simulation.apply(stretch(12))).toBeUndefined()
    // The demolition is the last word: nothing stretches the elevator above the sand again.
    expect(demolishFoundation(simulation)).toBeUndefined()
    expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
    expect(simulation.apply(FOUNDATION)).toBeUndefined()
    expect(statusOf(simulation).ground?.highestFloor).toBe(24)
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(statusOf(simulation).ground?.highestFloor).toBe(12)
  })

  it('carry twelve floors each, up to the top of the place', () => {
    const simulation = setUp()
    const highest = [0, 12, 24, 52].map((x) => {
      expect(simulation.apply(room('foundation', x, -2))).toBeUndefined()
      return statusOf(simulation).ground?.highestFloor
    })
    expect(highest).toEqual([24, 36, 48, 59])
    expect(simulation.quote(room('office', 52, 59)).error).toBeUndefined()
    expect(simulation.quote(room('office', 52, 60)).error).toBe('out-of-bounds')
    expect(simulation.apply(room('office', 52, 59))).toBeUndefined()
    expect(demolishFoundation(simulation)).toBe('holds-tower')
    expect(detailOf(simulation, roomOf(simulation.world, 'foundation').id)?.foundation?.highestFloorWithout).toBe(48)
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
  it('between the choice and the sunrise, keeps both', () => {
    const simulation = newDesert([LIFT, COOLING, ...ROOMS])
    // From nobody, then from a group.
    for (const [day, group, before] of [[1, 'hotel', undefined], [2, 'homes', 'hotel']] as const) {
      runTo(simulation, day, at(20))
      choose(simulation, group)
      const copy = copyOf(simulation)
      expect(copy.hash()).toBe(simulation.hash())
      expect([copy.world.coolingFirst, copy.world.coolingUntilSunrise]).toEqual([group, before ? { first: before } : {}])
      copy.world.adoptPlace()
      for (const each of [copy, simulation]) runTo(each, day + 1, SUN_HOURS.rise - 1)
      expect(sharesOf(copy)).toEqual(before ? [30, 30, 100, 30] : [47, 47, 47, 47])
      for (const each of [copy, simulation]) run(each, at(4))
      expect(sharesOf(copy)).toEqual(sharesOf(simulation))
      expect(coolingOf(copy.world).coolness[group]).toBe(100)
      expect(copy.hash()).toBe(simulation.hash())
    }
  })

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
