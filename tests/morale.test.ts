import { describe, expect, it, test } from 'vitest'
import { DIRTY_FROM } from '../src/data/balance.ts'
import { WEAR, type Pay, type Trade } from '../src/data/staff.ts'
import { averageMorale, forecastMorale } from '../src/sim/morale.ts'
import { starConditions } from '../src/sim/progress.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { StaffPhase, employees } from '../src/sim/tasks.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import { isOnStrike } from '../src/sim/trades.ts'
import type { World } from '../src/sim/world.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, OFFICES, newTower, room, roomOf, run, runTo, teamAt } from './towers.ts'

const setPay = (simulation: Simulation, trade: Trade, pay: Pay) => simulation.apply({ type: 'setPay', trade, pay })
const tradeView = (simulation: Simulation, trade: Trade) => {
  simulation.refresh()
  return gameStatus(simulation, undefined, 'none').staff.trades.find((view) => view.trade === trade)!
}
const setMorale = (world: World, morale: number) => {
  for (const person of employees(world)) world.people.mood[person] = morale
}
const moraleOf = (world: World, id: number) => teamAt(world, id).map((person) => world.people.mood[person])

const JANITOR = room('janitor', 73, 2)
const CAFE = room('cafe', 73, 3)

describe('the pay', () => {
  it('changes at six, while the expected morale answers at once', () => {
    const simulation = newTower([LIFT, ...OFFICES, CAFE])
    const { world } = simulation
    const { trades } = world.staffing!
    runTo(simulation, 1, at(12))
    expect(setPay(simulation, 'service', 'high')).toBeUndefined()
    expect(tradeView(simulation, 'service')).toMatchObject({ pay: 'high', isPayNew: true, expectedMorale: 66, morale: 54, factors: [{ cause: 'pay', points: 12 }], wages: { low: 306, normal: 360, high: 432 } })
    expect(gameStatus(simulation, undefined, 'none').staff.payroll, 'the front desk and the waiters').toBe(2 * 200 + 2 * 180)
    runTo(simulation, 2, at(5, 59))
    expect(trades.service.pay).toBe('normal')
    run(simulation, 1)
    expect(trades.service).toEqual({ pay: 'high', payLockedUntil: 0, restUntil: 0 })
    expect(tradeView(simulation, 'service').isPayNew).toBe(false)
    runTo(simulation, 3, 0)
    expect(world.ledgers[1].wages).toBe(-(2 * 200 + 2 * 216))
    expect(world.ledgers[2].wages).toBe(-(2 * 200 + 2 * 180))
  })

  it('comes back to what it was without a trace, and does not go down while it is locked', () => {
    const simulation = newTower([LIFT, CAFE])
    const { world } = simulation
    const { service } = world.staffing!.trades
    run(simulation, 60)
    const before = simulation.hash()
    setPay(simulation, 'service', 'low')
    expect(simulation.hash()).not.toBe(before)
    setPay(simulation, 'service', 'normal')
    expect(simulation.hash()).toBe(before)
    service.payLockedUntil = world.tick + 5 * TICKS_PER_DAY
    expect(setPay(simulation, 'service', 'low')).toBe('unavailable')
    expect(setPay(simulation, 'service', 'high')).toBeUndefined()
    expect(setPay(simulation, 'service', 'normal'), 'a promise counts too').toBe('unavailable')
    expect(tradeView(simulation, 'service').payLockDays).toBe(5)
    run(simulation, 5 * TICKS_PER_DAY)
    expect(setPay(simulation, 'service', 'low')).toBeUndefined()
  })

  it('is not given beyond the overdraft: the morale falls and the agents stay in their room, until the next paid night', () => {
    const simulation = newTower([LIFT, JANITOR, CAFE])
    const { world } = simulation
    runTo(simulation, 1, at(23))
    world.money = -49_900
    runTo(simulation, 2, 0)
    expect(world.ledgers[1]).toMatchObject({ wages: -100, upkeep: 0 })
    expect(world.money).toBe(-50_000)
    expect(world.events).toContainEqual({ type: 'wagesUnpaid' })
    expect(gameStatus(simulation, undefined, 'none').staff.areWagesUnpaid).toBe(true)
    expect(tradeView(simulation, 'cleaning')).toMatchObject({ expectedMorale: 24, factors: [{ cause: 'unpaid', points: -30 }] })
    world.money = 100_000
    runTo(simulation, 3, 0)
    expect(moraleOf(world, roomOf(world, 'cafe').id)).toEqual([44, 44])
    expect(roomOf(world, 'janitor').crew!.jobs[1]).toBe(0)
    expect(world.staffing!.areWagesUnpaid).toBe(false)
  })

  it('is not given to those on strike', () => {
    const simulation = newTower([LIFT, CAFE])
    const { world } = simulation
    run(simulation, 60)
    // Badly paid, or they would come back at once.
    setPay(simulation, 'service', 'low')
    const { service } = world.staffing!.trades
    service.strike = { from: world.tick + 1, until: 3 * TICKS_PER_DAY + at(6) }
    expect([isOnStrike(world, 'service'), tradeView(simulation, 'service').conflict!.kind]).toEqual([false, 'notice'])
    run(simulation, 1)
    expect([isOnStrike(world, 'service'), tradeView(simulation, 'service').conflict!.kind]).toEqual([true, 'strike'])
    expect(gameStatus(simulation, undefined, 'none').staff.payroll).toBe(400)
    runTo(simulation, 1, at(12))
    expect(world.staffIn[roomOf(world, 'cafe').id]).toBe(0)
  })
})

describe('the morale', () => {
  it('goes a third of the way at each end of service, and reaches its goal', () => {
    const simulation = newTower([LIFT, CAFE])
    const { world } = simulation
    run(simulation, 60)
    const { id } = roomOf(world, 'cafe')
    setPay(simulation, 'service', 'high')
    const days: number[] = []
    for (let day = 1; day <= 12; day++) {
      runTo(simulation, day, at(17, 55))
      const [before] = moraleOf(world, id)
      runTo(simulation, day, at(18, 5))
      days.push(moraleOf(world, id)[0] - before)
    }
    expect(days.slice(0, 4)).toEqual([4, 3, 2, 1])
    expect(moraleOf(world, id)).toEqual([66, 66])
  })

  it('weighs the work of yesterday, for those who are left', () => {
    const simulation = newTower([LIFT, ...OFFICES, JANITOR, CAFE])
    const { world } = simulation
    runTo(simulation, 1, at(5))
    const load = (trade: Trade) => forecastMorale(world, trade).factors.find(({ cause }) => cause === 'load')?.points ?? 0
    const janitor = roomOf(world, 'janitor')
    const loadsFor = (jobs: number[]) => jobs.map((count) => {
      janitor.crew!.load = count
      return load('cleaning')
    })
    expect(loadsFor([0, 45, 50, 57, 68, 200])).toEqual([0, 0, -6, -13, -25, -25])
    simulation.apply({ type: 'setTeam', room: janitor.id, size: 4 })
    expect(loadsFor([60, 75]), 'one more person helps at once').toEqual([0, -13])

    const cafe = roomOf(world, 'cafe')
    cafe.clientsYesterday = 80
    expect(load('service')).toBe(0)
    // One of the two has left: the other does the work of both.
    const [gone, left] = teamAt(world, cafe.id)
    world.people.phase[gone] = StaffPhase.Leaving
    cafe.hireAt = world.tick + 2 * TICKS_PER_DAY
    runTo(simulation, 1, at(18, 5))
    expect(world.people.mood[left]).toBe(54 - 9)
  })

  it('weighs what was left to do as much as what was done', () => {
    const simulation = newTower([LIFT, ...OFFICES, JANITOR, room('janitor', 77, 2), room('technical', 81, 2)], { star: 2 })
    const { world } = simulation
    const [first, second] = world.building.activeRooms('janitor')
    const technical = roomOf(world, 'technical')
    runTo(simulation, 1, at(23, 59))
    const offices = world.building.activeRooms('office')
    for (const office of offices) Object.assign(office, { dirt: DIRTY_FROM - 1, wear: 0 })
    for (const office of offices.slice(0, 10)) Object.assign(office, { dirt: DIRTY_FROM, wear: WEAR.maintainFrom + 1 })
    const done = [first, second, technical].map(({ crew }) => crew!.jobs[0])
    simulation.step()
    expect([first, second, technical].map(({ crew }) => crew!.load)).toEqual([done[0] + 5, done[1] + 5, done[2] + 10])
    expect(first.crew!.jobs[1], 'the sheet only tells what was done').toBe(done[0])
  })

  it('is the one of the receptionists at the front desk, of the guards without any', () => {
    const simulation = newTower([LIFT, room('security', 73, 2)], { star: 2 })
    const { world } = simulation
    run(simulation, 60)
    const [hall, security] = [world.building.rooms[0], roomOf(world, 'security')]
    for (const person of teamAt(world, security.id)) world.people.mood[person] = 80
    hall.crew!.load = 5_000
    setPay(simulation, 'front', 'high')
    expect([averageMorale(world, 'front'), forecastMorale(world, 'front').morale]).toEqual([54, 54 + 12 - 25])
    expect(averageMorale(world)).toBe(67)
    simulation.apply({ type: 'setTeam', room: hall.id, size: 0 })
    expect([averageMorale(world, 'front'), forecastMorale(world, 'front').morale]).toEqual([80, 54 + 12])
  })

  it('weighs the waits of the last service, and forgets those before', () => {
    const simulation = newTower([LIFT, CAFE])
    const { world } = simulation
    const { id } = roomOf(world, 'cafe')
    runTo(simulation, 1, at(12))
    for (const person of teamAt(world, id)) world.people.waitPenalty[person] = 40
    expect(tradeView(simulation, 'service').expectedMorale).toBe(54)
    runTo(simulation, 1, at(18, 5))
    expect(moraleOf(world, id)).toEqual([49, 49])
    expect(tradeView(simulation, 'service')).toMatchObject({ expectedMorale: 39, factors: [{ cause: 'waits', points: -15 }] })
    runTo(simulation, 2, at(18, 5))
    expect(tradeView(simulation, 'service')).toMatchObject({ expectedMorale: 54, factors: [] })
  })

  it('likes a break room, by whole teams of 40 people at most', () => {
    const restaurants = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((floor) => room('restaurant', 73, floor))
    const simulation = newTower([LIFT, ...restaurants], { star: 2 })
    run(simulation, 60)
    const view = () => gameStatus(simulation, undefined, 'none').staff
    expect(view()).toMatchObject({ employees: 46, withoutBreakRoom: 46 })
    simulation.apply(room('breakRoom', 81, 13))
    simulation.refresh()
    // The hall and its two people come first, then nine restaurants.
    expect(view().withoutBreakRoom).toBe(46 - 2 - 9 * 4)
    expect(tradeView(simulation, 'front')).toMatchObject({ expectedMorale: 70, factors: [{ cause: 'breakRoom', points: 16 }] })
    simulation.apply(room('breakRoom', 81, 20))
    simulation.refresh()
    expect(view().withoutBreakRoom).toBe(0)
  })
})

describe('resignations', () => {
  /** Days of the resignations in a café that has had enough, and those with an empty post. */
  const watch = (pay: Pay, morale: number, days: number, calmUntil = 0) => {
    const simulation = newTower([LIFT, CAFE])
    const { world } = simulation
    run(simulation, 60)
    const { id } = roomOf(world, 'cafe')
    setPay(simulation, 'service', pay)
    world.staffing!.calmUntil = calmUntil
    let resigned = 0
    let emptyDays = 0
    runTo(simulation, 1, 0)
    for (let day = 1; day <= days; day++) {
      setMorale(world, morale)
      runTo(simulation, day, at(17))
      const hired = teamAt(world, id)
      expect(hired.length).toBeGreaterThanOrEqual(1)
      if (hired.length < 2) emptyDays++
      runTo(simulation, day + 1, 0)
      for (const event of world.events) if (event.type === 'resigned' && event.trade === 'service') resigned += event.count
      world.events = []
    }
    return { resigned, emptyDays }
  }

  it('wait for the end of a strike, from the evening of its notice', () => {
    const simulation = newTower([LIFT, ...[3, 4, 5, 6, 7].map((floor) => room('restaurant', 73, floor))], { star: 2 })
    const { world } = simulation
    setPay(simulation, 'service', 'low')
    runTo(simulation, 1, at(20) - 1)
    setMorale(world, 5)
    run(simulation, 1)
    expect(world.staffing!.trades.service.strike).toBeDefined()
    world.events = []
    runTo(simulation, 6, at(6) - 1, () => setMorale(world, 5))
    expect(world.events.filter((event) => event.type === 'resigned' && event.trade === 'service')).toEqual([])
    run(simulation, 1)
    expect(world.events).toContainEqual({ type: 'peace', trade: 'service', wasStrike: true, left: 5 })
  })

  it('come under 40, one at a time, and the post is filled after a day, three when the pay is low', () => {
    expect(watch('normal', 60, 40)).toEqual({ resigned: 0, emptyDays: 0 })
    const usual = watch('normal', 5, 60)
    expect(usual.resigned).toBeGreaterThan(5)
    expect(usual.emptyDays / usual.resigned).toBeCloseTo(1, 0)
    const low = watch('low', 5, 60)
    expect(low.emptyDays / low.resigned).toBeCloseTo(3, 0)
  })

  it('never come during the calm days', () => {
    expect(watch('normal', 5, 60, Infinity)).toEqual({ resigned: 0, emptyDays: 0 })
  })

  it('leave the place to somebody who starts at 54', () => {
    const simulation = newTower([LIFT, CAFE])
    const { world } = simulation
    run(simulation, 60)
    const { id } = roomOf(world, 'cafe')
    while (teamAt(world, id).length === 2) {
      setMorale(world, 5)
      run(simulation, 10)
    }
    expect(gameStatus(simulation, { kind: 'room', id }, 'none').detail).toMatchObject({ crew: { size: 1, posts: 2, hiringHours: 24 } })
    run(simulation, TICKS_PER_DAY + 20)
    expect(teamAt(world, id).length).toBe(2)
    expect(moraleOf(world, id)).toContain(54)
  })
})

test('a new star raises the going rate, says by how much, and calms everybody down', () => {
  const simulation = newTower([LIFT, ...OFFICES, CAFE])
  const { world } = simulation
  runTo(simulation, 1, at(23))
  world.populations = [1000, 1000, 1000]
  world.reviews = []
  run(simulation, 60)
  expect(world.star).toBe(2)
  // Two receptionists and two waiters: 20 % of 760 €.
  expect(world.events).toContainEqual({ type: 'star', star: 2, moreWages: 152 })
  expect(world.staffing!.calmUntil).toBe(world.tick + 6 * TICKS_PER_DAY)
  expect(gameStatus(simulation, undefined, 'none')).toMatchObject({ staff: { payroll: 912 } })
})

test('the staff must be content for the last two stars', () => {
  const simulation = newTower([LIFT, CAFE], { star: 3 })
  const { world } = simulation
  run(simulation, 60)
  const condition = () => starConditions(world).find(({ name }) => name === 'staffMorale')
  setMorale(world, 49)
  expect(condition()).toMatchObject({ value: 49, goal: 50, isDone: false })
  setMorale(world, 50)
  expect(condition()!.isDone).toBe(true)
  world.star = 4
  expect(condition()).toMatchObject({ goal: 60, isDone: false })
})
