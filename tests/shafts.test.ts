import { expect, test } from 'vitest'
import type { Command } from '../src/sim/commands.ts'
import { refundFor } from '../src/sim/economy.ts'
import { MAX_LEGS, NOBODY, PersonState } from '../src/sim/people.ts'
import { Rng } from '../src/sim/rng.ts'
import { loadWorld, saveWorld } from '../src/sim/save.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import type { World, WorldConfig } from '../src/sim/world.ts'
import { endPoints, findEnd } from '../src/ui/shaftResizer.ts'
import { buildingView } from '../src/worker/writeStatus.ts'

const LIFT: Command = { type: 'buildShaft', kind: 'standard', x: 17, bottom: 0, top: 6, cars: 2 }
const resize = (top: number, bottom = 0, shaft = 0): Command => ({ type: 'resizeShaft', shaft, bottom, top })

function newTower(commands: Command[], options: Partial<WorldConfig> = {}): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(7), hasTutorial: false, ...options })
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  return simulation
}

/** One office on each side of the lift, up to the given floor. */
function crowdedTower(top: number, cars = 2): Simulation {
  const offices = Array.from({ length: top }, (_, index) => [9, 13, 19, 23].map((x): Command => ({ type: 'buildRoom', room: 'office', x, floor: index + 1 }))).flat()
  return newTower([{ ...LIFT, top, cars } as Command, ...offices], { demandPercent: 1000, money: 100_000_000 })
}

const run = (simulation: Simulation, ticks: number) => {
  for (let tick = 0; tick < ticks; tick++) simulation.step()
}

const runTo = (simulation: Simulation, day: number, minute: number) => run(simulation, day * TICKS_PER_DAY + minute - simulation.tick)

/** Every car stays in its shaft, and every rider and every line match what the shaft counts. */
function expectConsistentLifts({ building, people }: World): void {
  const inState = (state: number) => people.state.subarray(0, people.count).filter((value) => value === state).length
  const exitOf = (person: number) => people.legExit[person * MAX_LEGS + people.legIndex[person]]
  let riding = 0
  let waiting = 0
  for (const shaft of building.shafts) {
    if (shaft.isDemolished) continue
    const isInside = (level: number) => level >= shaft.bottom && level <= shaft.top
    for (let level = 0; level < shaft.levels; level++) if (shaft.served[level]) expect(isInside(level)).toBe(true)
    for (let car = 0; car < shaft.carCount; car++) {
      expect(isInside(shaft.carLevel[car])).toBe(true)
      const riders = shaft.passengers.subarray(car * shaft.capacity, car * shaft.capacity + shaft.carLoad[car])
      const exits = Array.from(riders, exitOf)
      expect(exits.every(isInside)).toBe(true)
      for (let level = 0; level < shaft.levels; level++) {
        expect(shaft.exitsAt[car * shaft.levels + level]).toBe(exits.filter((exit) => exit === level).length)
      }
      riding += riders.length
    }
    let total = 0
    shaft.queueHead.forEach((head, call) => {
      let size = 0
      let last = NOBODY
      for (let person = head; person !== NOBODY; person = people.nextInQueue[person]) {
        expect(people.state[person]).toBe(PersonState.Waiting)
        expect(isInside(people.level[person]) && isInside(exitOf(person))).toBe(true)
        last = person
        size++
      }
      expect([shaft.queueSize[call], shaft.queueTail[call]]).toEqual([size, last])
      total += size
    })
    expect(shaft.waitingTotal).toBe(total)
    waiting += total
  }
  expect([inState(PersonState.Riding), inState(PersonState.Waiting)]).toEqual([riding, waiting])
}

test('stretching a lift costs its floors, shortening it gives back half of their base price', () => {
  const simulation = newTower([LIFT], { star: 2 })
  const { world } = simulation
  const { money } = world
  expect(simulation.quote({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 8 })).toEqual({ cost: 5_000, error: undefined, cutOffRooms: 0 })
  expect(simulation.apply(resize(8))).toBeUndefined()
  expect(world.money).toBe(money - 5_000)
  expect(simulation.apply(resize(5))).toBeUndefined()
  expect(world.money).toBe(money - 5_000 + 3 * 1_000)
  expect(simulation.apply(resize(8))).toBeUndefined()
  expect(world.money).toBe(money - 5_000 + 3_000 - 3 * 2_000 * 1.25)
  expect(simulation.apply({ type: 'buildRoom', room: 'office', x: 17, floor: 10 })).toBeUndefined()
  expect(simulation.apply(resize(9))).toBeUndefined()
  expect(simulation.apply(resize(10)), 'a room is in the way').toBe('occupied')
})

test('the freed floors can be built again', () => {
  const simulation = newTower([LIFT, resize(3), { type: 'buildRoom', room: 'office', x: 16, floor: 4 }])
  expect(simulation.apply(resize(4))).toBe('occupied')
})

test('a lift keeps two floors at least, its longest span and the limits of the ground', () => {
  const simulation = newTower([LIFT], { money: 10_000_000 })
  expect(simulation.apply(resize(0))).toBe('invalid-shaft')
  expect(simulation.apply(resize(1))).toBeUndefined()
  expect(simulation.apply(resize(31))).toBe('invalid-shaft')
  expect(simulation.apply(resize(30))).toBeUndefined()
  expect(simulation.apply(resize(12, -40))).toBe('invalid-shaft')
  expect(simulation.apply(resize(5, -20))).toBe('out-of-bounds')
  expect(simulation.apply(resize(5, 0, 9))).toBe('invalid-target')
  simulation.world.money = 100
  expect(simulation.apply(resize(12))).toBeUndefined()
  expect(simulation.apply(resize(30))).toBe('not-enough-money')
  simulation.world.money = -40_000
  expect(simulation.apply(resize(6)), 'selling floors is possible in debt').toBeUndefined()
})

test('undo gives back the exact price and the exact shape', () => {
  const simulation = newTower([LIFT, { type: 'configureShaft', shaft: 0, skippedFloors: [2, 6] }], { star: 4 })
  const { world } = simulation
  const { building } = world
  const [shaft] = building.shafts
  const shape = () => JSON.stringify([
    world.money, shaft.bottom, shaft.top, [...shaft.skippedLevels].sort(), Array.from(shaft.served), Array.from(building.slabStart), Array.from(building.slabEnd), world.ledgers[0].construction,
  ])
  const before = shape()
  for (const change of [resize(12, -2), resize(4), resize(9, 3), resize(3, 2)]) {
    expect(simulation.apply(change)).toBeUndefined()
    expect(shape()).not.toBe(before)
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(shape()).toBe(before)
    expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
  }
  expect(simulation.apply(resize(4))).toBeUndefined()
  expect(simulation.apply({ type: 'configureShaft', shaft: 0, skippedFloors: [3] })).toBeUndefined()
  expect(simulation.apply({ type: 'undo' })).toBeUndefined()
  expect([...shaft.skippedLevels].sort(), 'what was chosen since stays').toEqual([3, 6].map((floor) => building.toLevel(floor)))
  expect(simulation.apply(resize(4))).toBeUndefined()
  simulation.step()
  expect(simulation.apply({ type: 'undo' }), 'an elevator pulled while the time runs').toBeUndefined()
  expect(shaft.top).toBe(building.toLevel(6))
  expect(simulation.apply(resize(4))).toBeUndefined()
  run(simulation, 121)
  expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
  expect(simulation.apply({ type: 'buildRoom', room: 'office', x: 19, floor: 1 })).toBeUndefined()
  simulation.step()
  expect(simulation.apply({ type: 'undo' }), 'anything else is only undone in pause').toBe('nothing-to-undo')
})

test('at rush hour, undoing puts everyone back on the way', () => {
  const simulation = crowdedTower(14, 3)
  const { world } = simulation
  runTo(simulation, 0, at(8))
  for (let round = 0; round < 6; round++) {
    const { money, ledgers } = world
    const { construction } = ledgers[0]
    expect(simulation.apply(resize(3))).toBeUndefined()
    for (let tick = 0; tick < 25; tick++) simulation.step()
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(world.building.shafts[0].top).toBe(world.building.toLevel(14))
    expect([world.money >= money, world.ledgers[0].construction]).toEqual([true, construction])
    expectConsistentLifts(world)
    run(simulation, 20)
    expectConsistentLifts(world)
  }
})

test('the floors that only carried the lift go with it', () => {
  const simulation = newTower([LIFT, { type: 'buildRoom', room: 'office', x: 13, floor: 2 }])
  const { building } = simulation.world
  const highest = () => building.toFloor(Array.from(building.slabEnd).findLastIndex((end) => end > 0))
  const lowest = () => building.toFloor(Array.from(building.slabEnd).findIndex((end) => end > 0))
  const paid = simulation.world.money
  expect(simulation.apply(resize(15, -4))).toBeUndefined()
  expect([highest(), lowest()]).toEqual([15, -4])
  expect(simulation.apply(resize(5, -1))).toBeUndefined()
  expect([highest(), lowest()]).toEqual([5, -1])
  expect(simulation.apply(resize(1))).toBeUndefined()
  expect([highest(), lowest()], 'an office still stands on floor 2').toEqual([2, 0])
  expect(simulation.world.money).toBeLessThan(paid)
  run(simulation, TICKS_PER_DAY)
})

test('a refund already spent cannot be undone on credit', () => {
  const simulation = newTower([LIFT])
  const { world } = simulation
  world.money = 0
  expect(simulation.apply(resize(1))).toBeUndefined()
  world.money = 500
  expect(simulation.apply({ type: 'undo' })).toBe('not-enough-money')
  world.money = 5_000
  expect(simulation.apply({ type: 'undo' })).toBeUndefined()
  expect(world.money).toBe(0)
  world.money = -3_000
  expect(simulation.apply(resize(1))).toBeUndefined()
  expect(simulation.apply({ type: 'undo' })).toBeUndefined()
  expect(world.money).toBe(-3_000)
})

test('no sequence of stretching, shortening and undoing ever earns money', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = new Rng(seed)
    const star = 1 + (seed % 5)
    const kind = star >= 3 && seed % 2 === 0 ? 'express' : 'standard'
    const simulation = newTower([], { star, money: 3_000_000 })
    const { world } = simulation
    const { building } = world
    const worth = () => world.money + building.shafts.reduce((sum, shaft, id) => sum + (shaft.isDemolished ? 0 : refundFor(building.valueOf({ kind: 'shaft', id }))), 0)
    let best = worth()
    const build = (): Command => ({ type: 'buildShaft', kind, x: 17, bottom: 0, top: rng.between(1, 25), cars: rng.between(1, 3) })
    expect(simulation.apply(build())).toBeUndefined()
    for (let step = 0; step < 250; step++) {
      const shaft = building.shafts.length - 1
      const { isDemolished } = building.shafts[shaft]
      const isUndo = rng.chance(30)
      const command: Command = isUndo ? { type: 'undo' }
        : isDemolished ? build()
        : rng.chance(85) ? resize(rng.between(0, 32), rng.between(-6, 8), shaft)
        : rng.chance(80) ? { type: 'configureShaft', shaft, cars: rng.between(1, 5) }
        : { type: 'demolish', target: { kind: 'shaft', id: shaft } }
      const before = worth()
      const quote = command.type === 'resizeShaft' ? simulation.quote(command) : undefined
      const { money } = world
      const error = simulation.apply(command)
      if (quote) expect([error, world.money]).toEqual([quote.error, error ? money : money - quote.cost])
      if (!isUndo) expect(worth()).toBeLessThanOrEqual(before)
      expect(worth()).toBeLessThanOrEqual(best)
      if (rng.chance(10)) {
        simulation.step()
        best = Math.max(best, worth())
      }
    }
  }
})

test('the quote counts the rooms that would be cut off, and changes nothing', () => {
  const rooms = [4, 5, 6, 6].map((floor, index): Command => ({ type: 'buildRoom', room: 'office', x: 19 + (index === 3 ? 4 : 0), floor }))
  const simulation = newTower([LIFT, ...rooms])
  const before = simulation.hash()
  const cutOff = (top: number, bottom = 0) => simulation.quote({ type: 'resizeShaft', shaft: 0, bottom, top }).cutOffRooms
  expect([cutOff(7), cutOff(6), cutOff(5), cutOff(4), cutOff(3), cutOff(6, 1)]).toEqual([0, 0, 2, 3, 4, 4])
  expect(simulation.hash()).toBe(before)
  expect(simulation.apply({ type: 'buildStairs', x: 27, floor: 4 })).toBeUndefined()
  expect([cutOff(4), cutOff(3)], 'stairs still lead to floor 5').toEqual([2, 4])
  expect(simulation.apply(resize(4))).toBeUndefined()
  simulation.refresh()
  expect(simulation.world.building.rooms.filter(({ isReachable }) => !isReachable)).toHaveLength(2)
})

test('an express lift only stops at the halls it still reaches', () => {
  const halls = [15, 30].map((floor): Command => ({ type: 'buildRoom', room: 'hall', x: 24, floor }))
  const simulation = newTower([{ type: 'buildShaft', kind: 'express', x: 12, bottom: 0, top: 30, cars: 2 }, ...halls], { star: 3, money: 10_000_000 })
  const { building } = simulation.world
  const stops = () => Array.from(building.shafts[0].served.keys()).filter((level) => building.shafts[0].served[level]).map((level) => building.toFloor(level))
  expect(stops()).toEqual([0, 15, 30])
  expect(simulation.quote({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 20 }).cutOffRooms).toBe(1)
  expect(simulation.apply(resize(20))).toBeUndefined()
  expect(stops()).toEqual([0, 15])
  expect(simulation.apply(resize(45))).toBeUndefined()
  expect(stops()).toEqual([0, 15, 30])
  expect(simulation.apply({ type: 'buildRoom', room: 'hall', x: 24, floor: 45 })).toBeUndefined()
  expect(stops()).toEqual([0, 15, 30, 45])
  expect(simulation.apply(resize(14, 1))).toBeUndefined()
  expect(stops()).toEqual([])
  run(simulation, TICKS_PER_DAY)
  expectConsistentLifts(simulation.world)
})

test('at rush hour, riders and lines get out of the floors taken away', () => {
  const simulation = crowdedTower(14, 3)
  const { world } = simulation
  const [shaft] = world.building.shafts
  runTo(simulation, 0, at(8))
  let redirected = 0
  for (const [top, bottom] of [[9, 0], [14, 0], [5, 2], [14, 0], [3, 0], [14, 0], [1, 0], [14, 0], [14, 6], [14, 0]]) {
    run(simulation, 7)
    for (let car = 0; car < shaft.carCount; car++) {
      const riders = Array.from(shaft.passengers.subarray(car * shaft.capacity, car * shaft.capacity + shaft.carLoad[car]))
      redirected += riders.filter((person) => people(world).exitOf(person) > world.building.toLevel(top)).length
    }
    expect(simulation.apply(resize(top, bottom))).toBeUndefined()
    expectConsistentLifts(world)
    for (let tick = 0; tick < 20; tick++) {
      simulation.step()
      expectConsistentLifts(world)
    }
  }
  expect(redirected, 'the test did meet people on their way up').toBeGreaterThan(10)
  run(simulation, TICKS_PER_DAY * 2)
  expectConsistentLifts(world)
  expect(shaft.waitingTotal).toBeLessThan(100)
})

test('a rider whose floor is gone gets out just before, and goes on by the stairs', () => {
  const offices = [21, 25].map((x): Command => ({ type: 'buildRoom', room: 'office', x, floor: 5 }))
  const simulation = newTower([{ ...LIFT, top: 5, cars: 1 } as Command, { type: 'buildStairs', x: 19, floor: 4 }, ...offices], { demandPercent: 1000 })
  const { world } = simulation
  const [shaft] = world.building.shafts
  const isRiding = () => shaft.carLoad[0] > 0 && shaft.carLevel[0] > world.building.toLevel(0)
  for (let tick = 0; tick < TICKS_PER_DAY * 3 && !isRiding(); tick++) simulation.step()
  const riders = Array.from(shaft.passengers.subarray(0, shaft.carLoad[0]))
  expect(riders.length).toBeGreaterThan(0)
  const destinations = riders.map((person) => world.people.destination[person])
  const { strandedTrips } = world.stats
  expect(simulation.apply(resize(4))).toBeUndefined()
  run(simulation, 15)
  expect(riders.map((person) => world.people.destination[person])).toEqual(destinations)
  expect(riders.every((person) => world.people.state[person] === PersonState.InRoom)).toBe(true)
  expect(world.stats.strandedTrips).toBe(strandedTrips)
})

test('people who wait for a floor that stays keep their place in the line', () => {
  const simulation = crowdedTower(12, 1)
  const { world } = simulation
  const [shaft] = world.building.shafts
  runTo(simulation, 0, at(8))
  while (shaft.waitingTotal < 20) simulation.step()
  const { people: crowd, building } = world
  const waiting = Array.from({ length: crowd.count }, (_, person) => person).filter((person) => crowd.state[person] === PersonState.Waiting)
  const staying = waiting.filter((person) => crowd.level[person] <= building.toLevel(8) && people(world).exitOf(person) <= building.toLevel(8))
  const since = staying.map((person) => crowd.waitStart[person])
  expect(staying.length).toBeGreaterThan(0)
  expect(staying.length).toBeLessThan(waiting.length)
  expect(simulation.apply(resize(8))).toBeUndefined()
  expect(staying.map((person) => (crowd.state[person] === PersonState.Waiting ? crowd.waitStart[person] : undefined))).toEqual(since)
})

test('a broken car stays in its shaft, and still works once repaired', () => {
  const simulation = crowdedTower(12)
  const { world } = simulation
  const [shaft] = world.building.shafts
  for (let hour = 0; hour < 24 * 40 && shaft.brokenCars === 0; hour++) run(simulation, 60)
  expect(shaft.activeCars).toBe(1)
  shaft.carLevel[1] = shaft.top
  expect(simulation.apply(resize(5))).toBeUndefined()
  expect(shaft.carLevel[1]).toBe(shaft.top)
  const request = world.requests.find(({ template }) => template === 'brokenCar')!
  expect(request.shaft).toBe(0)
  expect(simulation.apply({ type: 'answerRequest', request: request.id, accept: true })).toBeUndefined()
  run(simulation, TICKS_PER_DAY)
  expect(shaft.activeCars).toBe(2)
  expectConsistentLifts(world)
})

test('the same resizes give the same state, saved or not', () => {
  const play = (isSaved: boolean): string[] => {
    let simulation = crowdedTower(14, 3)
    const hashes: string[] = []
    const rng = new Rng(5)
    for (let round = 0; round < 60; round++) {
      run(simulation, rng.between(20, 200))
      simulation.apply(resize(rng.between(2, 14), rng.between(0, 1)))
      if (rng.chance(30)) simulation.apply({ type: 'undo' })
      expectConsistentLifts(simulation.world)
      if (isSaved) simulation = new Simulation(loadWorld(saveWorld(simulation.world)))
      hashes.push(simulation.hash())
    }
    return hashes
  }
  const first = play(false)
  expect(play(false)).toEqual(first)
  expect(play(true)).toEqual(first)
})

test('an end stops at the first obstacle on its way, and says why', () => {
  const simulation = newTower([LIFT, { type: 'buildRoom', room: 'office', x: 16, floor: 9 }, { type: 'buildShaft', kind: 'standard', x: 40, bottom: 1, top: 4, cars: 1 }])
  const view = buildingView(simulation)
  const [blocked, free] = view.shafts
  expect(findEnd(blocked, 'top', 7, view)).toEqual({ floor: 7 })
  expect(findEnd(blocked, 'top', 20, view)).toEqual({ floor: 8, limit: 'La place est déjà prise.' })
  expect(findEnd(blocked, 'top', -5, view)).toEqual({ floor: 1, limit: 'Un ascenseur relie au moins 2 étages.' })
  expect(findEnd(free, 'top', 70, view)).toEqual({ floor: 31, limit: 'Un ascenseur dessert 31 étages au plus.' })
  expect(findEnd(free, 'bottom', -30, view)).toEqual({ floor: -10, limit: 'Hors du terrain.' })
  expect(findEnd(free, 'bottom', 9, view)).toEqual({ floor: 3, limit: 'Un ascenseur relie au moins 2 étages.' })
})

test('the ends of an express lift go from one possible hall to the next', () => {
  const simulation = newTower([{ type: 'buildShaft', kind: 'express', x: 12, bottom: 0, top: 22, cars: 1 }], { star: 3, money: 10_000_000 })
  const view = buildingView(simulation)
  const [express] = view.shafts
  const topFor = (asked: number) => findEnd(express, 'top', asked, view).floor
  expect([22, 21, 20, 18, 15, 9, 27, 40, 79].map(topFor)).toEqual([22, 22, 22, 15, 15, 15, 30, 45, 75])
  expect(findEnd(express, 'bottom', -20, view)).toEqual({ floor: 0, limit: 'Un hall se place aux étages 0, 15, 30, 45…' })
})

test('the handles of a lift that looks tiny never cover each other', () => {
  for (const height of [2, 10, 44, 300]) {
    const { top, bottom } = endPoints({ x: 100, y: 200, width: 6, height }, 44)
    expect(bottom.y - top.y).toBeGreaterThanOrEqual(44)
    expect((top.y + bottom.y) / 2).toBe(200 + height / 2)
  }
})

const people = ({ people: crowd }: World) => ({ exitOf: (person: number) => crowd.legExit[person * MAX_LEGS + crowd.legIndex[person]] })
