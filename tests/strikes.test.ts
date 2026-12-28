import { describe, expect, it, test } from 'vitest'
import type { Pay, Trade } from '../src/data/staff.ts'
import { moodFactors } from '../src/sim/moods.ts'
import { PersonState } from '../src/sim/people.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { employees } from '../src/sim/tasks.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import { isOnStrike, tradeOf } from '../src/sim/trades.ts'
import type { World } from '../src/sim/world.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, OFFICES, copyOf, newTower, open, room, roomOf, run, runTo } from './towers.ts'

const JANITOR = room('janitor', 73, 2)
const RESTAURANTS = [room('restaurant', 73, 3), room('restaurant', 73, 4)]
const NOTICE = at(20)
const STRIKE_DAY = 3

const setPay = (simulation: Simulation, trade: Trade, pay: Pay) => simulation.apply({ type: 'setPay', trade, pay })
const membersOf = (world: World, trade: Trade) => employees(world).filter((person) => tradeOf(world, person) === trade)
const setMorale = (world: World, trade: Trade, morale: number) => {
  for (const person of membersOf(world, trade)) world.people.mood[person] = morale
}
const conflictOf = (simulation: Simulation, trade: Trade) => gameStatus(simulation, undefined, 'none').staff.trades.find((view) => view.trade === trade)?.conflict
const conflicts = (world: World) => world.requests.filter(({ kind }) => kind === 'conflict').map(({ template, trade }) => `${template} ${trade}`)
const peaces = (world: World) => world.events.filter((event) => event.type === 'peace')

/** Badly paid waiters who give their notice on the first evening: the strike would start at six, on the third day. */
function towerWithNotice(commands = [LIFT, ...OFFICES, ...RESTAURANTS], trade: Trade = 'service'): Simulation {
  const simulation = newTower(commands, { star: 2 })
  runTo(simulation, 1, at(12))
  setPay(simulation, trade, 'low')
  runTo(simulation, 1, NOTICE - 1)
  setMorale(simulation.world, trade, 20)
  run(simulation, 1)
  // Angry for one evening only: another one would lock their pay for longer.
  setMorale(simulation.world, trade, 70)
  return simulation
}

/** Three agents who did the work of four, and give their notice on the first evening. */
function overworkedCleaners() {
  const simulation = newTower([LIFT, ...OFFICES, JANITOR], { star: 2 })
  const { world } = simulation
  const janitor = roomOf(world, 'janitor')
  runTo(simulation, 1, NOTICE - 1)
  janitor.crew!.load = 60
  setMorale(world, 'cleaning', 20)
  run(simulation, 1)
  return { simulation, world, janitor }
}

/** The same as towerWithNotice(), once the strike has begun. */
function towerOnStrike(commands?: Parameters<typeof towerWithNotice>[0], trade?: Trade): Simulation {
  const simulation = towerWithNotice(commands, trade)
  runTo(simulation, STRIKE_DAY, at(6))
  return simulation
}

describe('a strike notice', () => {
  it('comes at eight in the evening, for a strike of three days that begins 34 hours later', () => {
    const simulation = towerWithNotice()
    const { world } = simulation
    expect(world.events).toContainEqual({ type: 'incident' })
    const from = STRIKE_DAY * TICKS_PER_DAY + at(6)
    expect(conflictOf(simulation, 'service')).toEqual({ kind: 'notice', from, until: from + 3 * TICKS_PER_DAY })
    expect(world.requests.find(({ kind }) => kind === 'conflict')).toMatchObject({ template: 'strikeNotice', trade: 'service', room: -1, level: -1, expiresAt: from })
    runTo(simulation, STRIKE_DAY, at(6) - 1)
    expect([isOnStrike(world, 'service'), conflicts(world)]).toEqual([false, ['strikeNotice service']])
  })

  it('needs three people under 40, an expected morale under 50, and no calm days', () => {
    const noticeWith = (change: (simulation: Simulation) => void, commands = [LIFT, ...RESTAURANTS]) => {
      const simulation = newTower(commands, { star: 2 })
      runTo(simulation, 1, at(12))
      setPay(simulation, 'service', 'low')
      runTo(simulation, 1, NOTICE - 1)
      setMorale(simulation.world, 'service', 39)
      change(simulation)
      run(simulation, 1)
      return conflicts(simulation.world).length
    }
    expect(noticeWith(() => {})).toBe(1)
    expect(noticeWith(({ world }) => setMorale(world, 'service', 40))).toBe(0)
    expect(noticeWith((simulation) => setPay(simulation, 'service', 'normal'))).toBe(0)
    expect(noticeWith(() => {}, [LIFT, room('cafe', 73, 3)]), 'only two waiters').toBe(0)
    expect(noticeWith(({ world }) => (world.staffing!.calmUntil = world.tick + 10))).toBe(0)
    expect(noticeWith(({ world }) => (world.staffing!.trades.service.restUntil = world.tick + 10))).toBe(0)
  })

  it('comes from one trade in an evening, the angriest', () => {
    const simulation = newTower([LIFT, ...OFFICES, JANITOR, ...RESTAURANTS], { star: 2 })
    const { world } = simulation
    runTo(simulation, 1, at(12))
    for (const trade of ['service', 'cleaning'] as const) setPay(simulation, trade, 'low')
    runTo(simulation, 1, NOTICE - 1)
    setMorale(world, 'service', 30)
    setMorale(world, 'cleaning', 10)
    run(simulation, 1)
    expect(conflicts(world)).toEqual(['strikeNotice cleaning'])
    runTo(simulation, 2, NOTICE - 1)
    setMorale(world, 'service', 30)
    run(simulation, 1)
    expect(conflicts(world)).toEqual(['strikeNotice cleaning', 'strikeNotice service'])
  })

  it('cannot be avoided by a promise taken back the next minute', () => {
    const simulation = newTower([LIFT, ...OFFICES, JANITOR, ...RESTAURANTS], { star: 2 })
    const { world } = simulation
    const janitor = roomOf(world, 'janitor')
    const setTeam = (size: number) => simulation.apply({ type: 'setTeam', room: janitor.id, size })
    runTo(simulation, 1, at(12))
    setPay(simulation, 'service', 'low')
    runTo(simulation, 2, NOTICE - 1)
    for (const trade of ['service', 'cleaning'] as const) setMorale(world, trade, 20)
    janitor.crew!.load = 60
    setPay(simulation, 'service', 'normal')
    setTeam(4)
    run(simulation, 1)
    expect(conflicts(world)).toEqual([])
    expect([setPay(simulation, 'service', 'low'), setTeam(3)]).toEqual(['unavailable', 'invalid-target'])
  })

  it('outlives a day with less work', () => {
    const { simulation, world, janitor } = overworkedCleaners()
    runTo(simulation, 2, 0)
    expect(janitor.crew!.jobs[1]).toBeLessThan(45)
    expect(janitor.crew!.load).toBe(60)
    runTo(simulation, STRIKE_DAY, at(6))
    expect(isOnStrike(world, 'cleaning')).toBe(true)
  })

  it('keeps the same load for a new room to share, whatever work is left', () => {
    const { simulation, world, janitor } = overworkedCleaners()
    simulation.apply(room('janitor', 77, 2))
    world.staffing!.trades.cleaning.payLockedUntil = 0
    setPay(simulation, 'cleaning', 'low')
    for (const office of world.building.rooms.filter(({ type }) => type === 'office')) office.dirt = 90
    runTo(simulation, 2, 0)
    expect(conflicts(world)).toEqual(['strikeNotice cleaning'])
    expect(world.building.rooms.filter(({ type }) => type === 'janitor').map(({ crew }) => crew!.load ?? 0)).toEqual([janitor.crew!.load, 0])
    expect(janitor.crew!.load).toBe(60)
  })

  it('locks the pay for twelve days', () => {
    const simulation = towerWithNotice()
    expect(setPay(simulation, 'service', 'high')).toBeUndefined()
    expect(setPay(simulation, 'service', 'normal')).toBe('unavailable')
    run(simulation, 10)
    expect(conflictOf(simulation, 'service')).toBeUndefined()
    runTo(simulation, 13, NOTICE - 1)
    expect(setPay(simulation, 'service', 'normal')).toBe('unavailable')
    run(simulation, 1)
    expect(setPay(simulation, 'service', 'normal')).toBeUndefined()
  })

  it('locks nothing while the wages are unpaid: the player must save money', () => {
    const simulation = newTower([LIFT, ...OFFICES, JANITOR], { star: 2 })
    const { world } = simulation
    runTo(simulation, 1, NOTICE - 1)
    world.staffing!.areWagesUnpaid = true
    setMorale(world, 'cleaning', 20)
    run(simulation, 1)
    expect(conflicts(world)).toEqual(['strikeNotice cleaning'])
    expect(setPay(simulation, 'cleaning', 'low')).toBeUndefined()
    expect(simulation.apply({ type: 'setTeam', room: roomOf(world, 'janitor').id, size: 2 })).toBeUndefined()
  })

  it('locks the pay on the first evening with paid wages, even after the notice', () => {
    const simulation = towerWithNotice()
    const { world } = simulation
    world.staffing!.trades.service.payLockedUntil = 0
    runTo(simulation, 2, NOTICE - 1)
    setMorale(world, 'service', 20)
    run(simulation, 1)
    setPay(simulation, 'service', 'normal')
    expect(setPay(simulation, 'service', 'low')).toBe('unavailable')
  })
})

describe('what calls a notice off, as soon as the expected morale reaches 50', () => {
  const callOff = (simulation: Simulation, trade: Trade, remedy: () => void) => {
    const { world } = simulation
    world.events = []
    run(simulation, 30)
    expect(conflicts(world), 'nothing has changed').toEqual([`strikeNotice ${trade}`])
    remedy()
    simulation.refresh()
    run(simulation, 10)
    expect([conflicts(world), world.staffing!.trades[trade].strike, peaces(world)]).toEqual([[], undefined, [{ type: 'peace', trade, wasStrike: false, left: 0 }]])
    // The peace comes from the remedy, not from a team too small to strike. Later on, the angriest may resign.
    expect(membersOf(world, trade).length).toBeGreaterThanOrEqual(3)
    expect(world.closedRequests?.some(({ kind }) => kind === 'conflict') ?? false).toBe(false)
    runTo(simulation, STRIKE_DAY, at(12))
    expect([isOnStrike(world, trade), world.staffing!.trades[trade].restUntil]).toEqual([false, 0])
  }

  it('a better pay', () => {
    const simulation = towerWithNotice()
    callOff(simulation, 'service', () => setPay(simulation, 'service', 'normal'))
  })

  it('a break room', () => {
    const { simulation } = overworkedCleaners()
    callOff(simulation, 'cleaning', () => simulation.apply(room('breakRoom', 85, 3)))
  })

  it('one more person, for those who have too much work', () => {
    const { simulation, janitor } = overworkedCleaners()
    callOff(simulation, 'cleaning', () => simulation.apply({ type: 'setTeam', room: janitor.id, size: 4 }))
  })

  it('one more room for the same work, once somebody can go there', () => {
    const { simulation, world } = overworkedCleaners()
    expect(simulation.apply(room('janitor', 73, -2))).toBeUndefined()
    simulation.refresh()
    expect(roomOf(world, 'janitor').isReachable).toBe(false)
    callOff(simulation, 'cleaning', () => simulation.apply(room('janitor', 77, 2)))
  })

  it('shorter waits for the elevators', () => {
    const simulation = newTower([LIFT, ...OFFICES, ...RESTAURANTS], { star: 2 })
    const { world } = simulation
    const setWaits = (points: number) => {
      for (const person of membersOf(world, 'service')) world.people.moodSum[person] = points
    }
    runTo(simulation, 1, at(23))
    setWaits(15)
    runTo(simulation, 2, at(15, 30))
    world.staffing!.trades.service.pay = 'low'
    runTo(simulation, 2, NOTICE - 1)
    setWaits(15)
    setMorale(world, 'service', 20)
    run(simulation, 1)
    world.staffing!.trades.service.pay = 'normal'
    setWaits(5)
    run(simulation, 10)
    expect(conflicts(world)).toEqual(['strikeNotice service'])
    setWaits(4)
    run(simulation, 10)
    expect(conflicts(world)).toEqual([])
  })

  it('wages paid at last', () => {
    const simulation = newTower([LIFT, ...OFFICES, ...RESTAURANTS], { star: 2 })
    const { world } = simulation
    runTo(simulation, 1, NOTICE - 1)
    world.staffing!.areWagesUnpaid = true
    setMorale(world, 'service', 20)
    run(simulation, 1)
    expect(conflicts(world)).toEqual(['strikeNotice service'])
    runTo(simulation, 2, 0)
    expect(conflicts(world)).toEqual([])
  })
})

describe('a strike', () => {
  it('stops all the work of the trade, and its wages', () => {
    const simulation = towerOnStrike()
    const { world } = simulation
    const [first, second] = world.building.activeRooms('restaurant')
    expect(conflictOf(simulation, 'service')!.kind).toBe('strike')
    expect(world.requests.filter(({ kind }) => kind === 'conflict')).toMatchObject([{ template: 'strike', trade: 'service', room: 0, level: world.building.groundLevel, expiresAt: 6 * TICKS_PER_DAY + at(6) }])
    const { clientsToday } = first
    runTo(simulation, STRIKE_DAY + 1, 0, () => {
      expect([world.staffIn[first.id], world.staffIn[second.id], first.bookedToday]).toEqual([0, 0, 0])
      for (const person of membersOf(world, 'service')) expect(world.people.state[person]).toBe(PersonState.Outside)
    })
    expect([clientsToday, first.clientsYesterday, first.refusedYesterday]).toEqual([0, 0, 0])
    // Only the two receptionists: 200 € at the first star, 20 % more at the second.
    expect(world.ledgers[1].wages).toBe(-2 * 240)
  })

  it('sends home those who are at work when it begins, the rooms they were cleaning done', () => {
    const simulation = towerWithNotice([LIFT, ...OFFICES, JANITOR], 'cleaning')
    const { world } = simulation
    runTo(simulation, STRIKE_DAY, at(6) - 1)
    expect(membersOf(world, 'cleaning').filter((person) => world.people.state[person] !== PersonState.Outside).length).toBe(2)
    run(simulation, 60)
    expect(membersOf(world, 'cleaning').every((person) => world.people.state[person] === PersonState.Outside)).toBe(true)
    const { jobs } = roomOf(world, 'janitor').crew!
    const done = jobs[0]
    run(simulation, at(10))
    expect(jobs[0]).toBe(done)
  })

  it('leaves the reception to the visitors', () => {
    const simulation = towerOnStrike([LIFT, room('security', 77, 1), ...RESTAURANTS], 'front')
    runTo(simulation, STRIKE_DAY, at(13))
    expect(gameStatus(simulation, undefined, 'none').receptions).toMatchObject([{ perMinute: 1, perDay: 233 }])
    expect(simulation.world.building.rooms[0].clientsToday).toBeGreaterThan(10)
    expect(simulation.world.building.rooms[0].crew!.jobs[0]).toBe(0)
  })

  it('shows a picket by day, and nobody more in the tower', () => {
    const simulation = towerOnStrike([LIFT, room('security', 77, 1), ...RESTAURANTS], 'front')
    const pickets = (minute: number) => {
      runTo(simulation, STRIKE_DAY, minute)
      return gameStatus(simulation, undefined, 'none').pickets
    }
    expect(pickets(at(7, 59))).toEqual([])
    const both = [{ job: 'receptionist', count: 2 }, { job: 'guard', count: 2 }]
    expect(pickets(at(8))).toEqual(both)
    expect(pickets(at(17, 59))).toEqual(both)
    expect(pickets(at(18))).toEqual([])
  })

  it('weighs on the mood of all, once even for two trades', () => {
    const { world } = towerOnStrike()
    const tenant = Array.from(world.people.home.subarray(0, world.people.count)).findIndex((home) => world.building.rooms[home].type === 'office')
    const factors = () => moodFactors(world, tenant, world.building.rooms[1]).filter(({ cause }) => cause === 'strike')
    expect(factors()).toEqual([{ cause: 'strike', points: -4 }])
    world.staffing!.trades.front.strike = { from: world.tick, until: world.tick + 100 }
    expect(factors()).toEqual([{ cause: 'strike', points: -4 }])
  })

  it('ends the next morning once the expected morale reaches 50, and nobody resigns', () => {
    // A dirty kitchen would stay closed after an inspection.
    const simulation = towerOnStrike([LIFT, ...OFFICES, ...RESTAURANTS, JANITOR])
    const { world } = simulation
    const team = membersOf(world, 'service')
    runTo(simulation, STRIKE_DAY, at(10))
    setPay(simulation, 'service', 'normal')
    world.events = []
    runTo(simulation, STRIKE_DAY + 1, at(6) - 1)
    expect(isOnStrike(world, 'service')).toBe(true)
    run(simulation, 1)
    expect(peaces(world)).toEqual([{ type: 'peace', trade: 'service', wasStrike: true, left: 0 }])
    expect([conflicts(world), world.staffing!.trades.service]).toEqual([[], { pay: 'normal', payLockedUntil: 13 * TICKS_PER_DAY + NOTICE, restUntil: 14 * TICKS_PER_DAY + at(6) }])
    expect(membersOf(world, 'service')).toEqual(team)
    runTo(simulation, STRIKE_DAY + 1, at(12, 30))
    const restaurant = roomOf(world, 'restaurant')
    expect([world.staffIn[restaurant.id], restaurant.bookedToday > 10]).toEqual([4, true])
  })

  it('ends the next morning after one more room for the same work', () => {
    const { simulation, world } = overworkedCleaners()
    runTo(simulation, STRIKE_DAY, at(10))
    expect(isOnStrike(world, 'cleaning')).toBe(true)
    expect(simulation.apply(room('janitor', 77, 2))).toBeUndefined()
    world.events = []
    runTo(simulation, STRIKE_DAY + 1, at(6) - 1)
    expect(isOnStrike(world, 'cleaning')).toBe(true)
    run(simulation, 1)
    expect(peaces(world)).toEqual([{ type: 'peace', trade: 'cleaning', wasStrike: true, left: 0 }])
  })

  it('costs a quarter of the trade at its full term, then gives ten days of rest', () => {
    const simulation = towerOnStrike()
    const { world } = simulation
    runTo(simulation, 6, at(6) - 1)
    expect(membersOf(world, 'service').length).toBe(8)
    world.events = []
    run(simulation, 1)
    expect(peaces(world)).toEqual([{ type: 'peace', trade: 'service', wasStrike: true, left: 2 }])
    expect(world.events.some(({ type }) => type === 'resigned')).toBe(false)
    expect(membersOf(world, 'service').length).toBe(6)
    expect(world.closedRequests?.some(({ kind }) => kind === 'conflict') ?? false).toBe(false)
    runTo(simulation, 6, at(12, 30))
    expect(world.building.activeRooms('restaurant').map(({ id }) => world.staffIn[id])).toEqual([3, 3])
    const evenings: number[] = []
    // The most seen at once: some may resign again later, by chance.
    let staffed = 0
    for (let day = 6; day <= 16; day++) {
      runTo(simulation, day, NOTICE - 1)
      staffed = Math.max(staffed, membersOf(world, 'service').length)
      setMorale(world, 'service', 20)
      run(simulation, 1)
      setMorale(world, 'service', 45)
      if (conflicts(world).length > 0) evenings.push(day)
    }
    expect(evenings).toEqual([16])
    expect(staffed).toBe(8)
  })
})

test('there is nothing to answer to a conflict, and it takes the place of no other request', () => {
  const simulation = towerWithNotice()
  const { world } = simulation
  const { id } = world.requests.find(({ kind }) => kind === 'conflict')!
  for (const accept of [true, false]) expect(simulation.apply({ type: 'answerRequest', request: id, accept })).toBe('unavailable')
  const withConflict = newTower([LIFT, ...OFFICES, ...RESTAURANTS], { star: 2 })
  const without = newTower([LIFT, ...OFFICES, ...RESTAURANTS], { star: 2 })
  for (const each of [withConflict, without]) runTo(each, 1, at(7, 5))
  withConflict.world.requests.push(...Array.from({ length: 3 }, (_, index) => ({ ...world.requests.find(({ kind }) => kind === 'conflict')!, id: 1000 + index, expiresAt: 1e9 })))
  for (const each of [withConflict, without]) runTo(each, 1, at(20))
  const others = ({ world: { requests } }: Simulation) => requests.filter(({ kind }) => kind !== 'conflict')
  expect(others(without).length).toBeGreaterThan(0)
  expect(others(withConflict)).toEqual(others(without))
})

test.each([[STRIKE_DAY, at(5, 45)], [STRIKE_DAY + 1, at(5, 45)], [STRIKE_DAY + 2, at(13)]])('a game saved around a strike goes on exactly like the original: day %i, minute %i', (day, minute) => {
  const simulation = towerWithNotice([LIFT, ...OFFICES, JANITOR, room('security', 77, 1), ...RESTAURANTS], 'service')
  runTo(simulation, day, minute)
  const copy = copyOf(simulation)
  expect(copy.hash()).toBe(simulation.hash())
  for (const each of [simulation, copy]) run(each, TICKS_PER_DAY * 2)
  expect(copy.hash()).toBe(simulation.hash())
  for (const each of [simulation, copy]) {
    setPay(each, 'service', 'high')
    run(each, TICKS_PER_DAY * 2)
  }
  expect(copy.hash()).toBe(simulation.hash())
})

test('an older game has six calm days before any notice', () => {
  const simulation = open('sauvegardes/grand-projet.json')
  simulation.adopt()
  const { world } = simulation
  const start = Math.floor(world.tick / TICKS_PER_DAY)
  const evenings: number[] = []
  setPay(simulation, 'service', 'low')
  for (let day = 0; day <= 7; day++) {
    runTo(simulation, start + day, NOTICE - 1)
    setMorale(world, 'service', 20)
    run(simulation, 1)
    if (conflicts(world).length > 0) evenings.push(day)
  }
  expect(evenings).toEqual([6, 7])
  const copy = copyOf(simulation)
  for (const each of [simulation, copy]) run(each, TICKS_PER_DAY * 2)
  expect(isOnStrike(world, 'service')).toBe(true)
  expect(copy.hash()).toBe(simulation.hash())
})
