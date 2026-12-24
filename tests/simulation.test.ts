import { expect, test } from 'vitest'
import { PLACES } from '../src/data/places.ts'
import { createStressTower } from '../src/data/scenes.ts'
import type { Command } from '../src/sim/commands.ts'
import { NOBODY, PersonState, Role } from '../src/sim/people.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'

const PLACE = { ...PLACES.city, width: 60, floors: 40, basements: 2, hallX: 0 }

function build(...commands: Command[]): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(1), place: PLACE, star: 3, money: 10_000_000, demandPercent: 1_000, hasTutorial: false })
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  return simulation
}

function run(simulation: Simulation, ticks: number): void {
  for (let tick = 0; tick < ticks; tick++) simulation.step()
}

function countState(simulation: Simulation, state: number, role?: number): number {
  const { people } = simulation.world
  let count = 0
  for (let person = 0; person < people.count; person++) {
    if (people.state[person] === state && (role === undefined || people.role[person] === role)) count++
  }
  return count
}

function expectQueuesAndCarsToMatchPeople(simulation: Simulation): void {
  const { people, building } = simulation.world
  const queued = new Set<number>()
  const riding = new Set<number>()
  for (const shaft of building.shafts) {
    let waitingInShaft = 0
    shaft.queueHead.forEach((head, call) => {
      let size = 0
      for (let person = head; person !== NOBODY; person = people.nextInQueue[person]) {
        queued.add(person)
        size++
      }
      expect(size).toBe(shaft.queueSize[call])
      waitingInShaft += size
    })
    expect(waitingInShaft).toBe(shaft.waitingTotal)
    for (let car = 0; car < shaft.maxCars; car++) {
      expect(shaft.carLoad[car]).toBeLessThanOrEqual(shaft.capacity)
      for (let seat = 0; seat < shaft.carLoad[car]; seat++) riding.add(shaft.passengers[car * shaft.capacity + seat])
    }
  }
  expect(queued.size).toBe(countState(simulation, PersonState.Waiting))
  expect(riding.size).toBe(countState(simulation, PersonState.Riding))
}

const shaft = (options: Partial<Extract<Command, { type: 'buildShaft' }>> = {}): Command => ({
  type: 'buildShaft', kind: 'standard', x: 12, bottom: 0, top: 10, cars: 2, ...options,
})
const office = (floor: number, x = 20): Command => ({ type: 'buildRoom', room: 'office', x, floor })

test('invalid constructions are refused without side effect', () => {
  const simulation = build(office(1))
  const before = simulation.hash()
  expect(simulation.apply(office(1, 22))).toBe('occupied')
  expect(simulation.apply(office(1, 58))).toBe('out-of-bounds')
  expect(simulation.apply(office(40))).toBe('out-of-bounds')
  expect(simulation.apply({ type: 'buildRoom', room: 'hall', x: 0, floor: 7 })).toBe('invalid-floor')
  expect(simulation.apply(shaft({ top: 31 }))).toBe('invalid-shaft')
  expect(simulation.apply(shaft({ cars: 9 }))).toBe('invalid-shaft')
  expect(simulation.hash()).toBe(before)
})

test('missing slabs are added down to the ground', () => {
  const { building } = build(office(5, 30)).world
  for (let floor = 1; floor <= 5; floor++) {
    expect(building.slabStart[building.toLevel(floor)]).toBeLessThanOrEqual(30)
    expect(building.slabEnd[building.toLevel(floor)]).toBeGreaterThanOrEqual(34)
  }
})

test('workers ride to their office in the morning and are gone at night', () => {
  const simulation = build(shaft(), office(8))
  run(simulation, TICKS_PER_DAY + at(11))
  expect(countState(simulation, PersonState.InRoom, Role.Employee)).toBe(6)
  run(simulation, at(12))
  expect(countState(simulation, PersonState.Outside, Role.Employee)).toBe(6)
  expect(simulation.world.stats.strandedTrips).toBe(0)
})

test('three flights of stairs replace an elevator, four do not', () => {
  const stairs = [0, 1, 2, 3].map((floor): Command => ({ type: 'buildStairs', x: floor % 2 ? 14 : 12, floor }))
  const reachable = build(...stairs, office(3))
  run(reachable, TICKS_PER_DAY + at(11))
  expect(countState(reachable, PersonState.InRoom, Role.Employee)).toBe(6)

  const tooHigh = build(...stairs, office(4))
  run(tooHigh, TICKS_PER_DAY + at(11))
  expect(tooHigh.world.building.rooms[1].occupants).toBe(0)
})

test('an express elevator only stops at halls and connects to a standard one', () => {
  const simulation = build(
    { type: 'buildRoom', room: 'hall', x: 0, floor: 15 },
    shaft({ kind: 'express', x: 12, top: 20 }),
    shaft({ x: 16, bottom: 15, top: 25 }),
    office(22),
  )
  const express = simulation.world.building.shafts[0]
  expect(Array.from(express.served.keys()).filter((level) => express.served[level])).toEqual([2, 17])
  run(simulation, TICKS_PER_DAY + at(11))
  expect(countState(simulation, PersonState.InRoom, Role.Employee)).toBe(6)
})

test('people already on their way adapt when a shaft is reconfigured at rush hour', () => {
  const simulation = createStressTower(1)
  run(simulation, TICKS_PER_DAY + at(9))
  for (let index = 0; index < simulation.world.building.shafts.length; index++) {
    simulation.apply({ type: 'configureShaft', shaft: index, cars: 2, skippedFloors: [7, 22] })
    run(simulation, 3)
    expectQueuesAndCarsToMatchPeople(simulation)
  }
  run(simulation, at(2))
  expectQueuesAndCarsToMatchPeople(simulation)
})

test('nobody is lost or duplicated during a full busy day', () => {
  const simulation = createStressTower(1)
  run(simulation, TICKS_PER_DAY)
  for (let quarter = 0; quarter < 96; quarter++) {
    run(simulation, 15)
    expectQueuesAndCarsToMatchPeople(simulation)
  }
  expect(simulation.world.stats.strandedTrips).toBe(0)
  expect(simulation.world.stats.longestWait).toBeLessThan(120)
})

test('idle cars wait where the priority of the time slot sends them', () => {
  const simulation = build(shaft({ cars: 1 }))
  const [car] = [simulation.world.building.shafts[0].carLevel]
  simulation.apply({ type: 'configureShaft', shaft: 0, priorities: ['up', 'balanced', 'down', 'balanced'] })
  run(simulation, at(16) - simulation.tick)
  expect(car[0]).toBe(simulation.world.building.toLevel(10))
  run(simulation, at(7))
  expect(car[0]).toBe(simulation.world.building.toLevel(5))
  run(simulation, at(10))
  expect(car[0]).toBe(simulation.world.building.toLevel(0))
})
