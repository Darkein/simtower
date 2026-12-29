import { expect, test } from 'vitest'
import { PLACES } from '../src/data/places.ts'
import type { Command } from '../src/sim/commands.ts'
import { PersonState, Role, isStaff } from '../src/sim/people.ts'
import { openTrouble } from '../src/sim/requests.ts'
import { fromSaveFile, loadWorld, saveWorld, toSaveFile } from '../src/sim/save.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import type { WorldConfig } from '../src/sim/world.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { copyOf, open } from './towers.ts'

const START: Command[] = [
  { type: 'buildShaft', kind: 'standard', x: 17, bottom: 0, top: 6, cars: 2 },
  { type: 'buildRoom', room: 'office', x: 13, floor: 2 },
  { type: 'buildRoom', room: 'office', x: 9, floor: 2 },
  { type: 'buildRoom', room: 'apartment', x: 13, floor: 4 },
  { type: 'buildRoom', room: 'hotelRoom', x: 13, floor: 6 },
  { type: 'buildRoom', room: 'cafe', x: 13, floor: 0 },
]

function newGame(options: Partial<WorldConfig> = {}, commands = START): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(7), ...options })
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  return simulation
}

const run = (simulation: Simulation, ticks: number) => {
  for (let tick = 0; tick < ticks; tick++) simulation.step()
}

test('the money always matches the ledger', () => {
  const simulation = newGame()
  run(simulation, TICKS_PER_DAY * 6)
  const { world } = simulation
  const moves = world.ledgers.flatMap((ledger) => Object.values(ledger)).reduce((sum, value) => sum + value, 0)
  expect(world.money).toBe(500_000 + moves)
  expect(world.ledgers.some(({ rents }) => rents > 0)).toBe(true)
  expect(world.ledgers.some(({ hotel }) => hotel > 0)).toBe(true)
  expect(world.ledgers.some(({ clients }) => clients > 0)).toBe(true)
})

test('occupants and presence counters match the people', () => {
  const simulation = newGame({ demandPercent: 300 })
  for (let hour = 0; hour < 24 * 7; hour++) {
    run(simulation, 60)
    const { people, building } = simulation.world
    for (const room of building.rooms) {
      let present = 0
      let occupants = 0
      for (let person = 0; person < people.count; person++) {
        if (people.state[person] === PersonState.InRoom && people.destination[person] === room.id && !isStaff(people.role[person])) present++
        const isTenant = people.role[person] === Role.Employee || people.role[person] === Role.Resident
        const isGuest = people.role[person] === Role.Guest && people.phase[person] > 0
        if (people.state[person] !== PersonState.Free && (isTenant || isGuest) && people.home[person] === room.id) occupants++
      }
      expect({ id: room.id, present, occupants }).toEqual({ id: room.id, present: room.present, occupants: room.occupants })
    }
  }
})

test('a removed elevator car pays back half of its base price', () => {
  const simulation = newGame()
  const { world } = simulation
  const { money } = world
  expect(simulation.apply({ type: 'configureShaft', shaft: 0, cars: 3 })).toBeUndefined()
  expect(world.money).toBe(money - 15_000)
  expect(simulation.apply({ type: 'configureShaft', shaft: 0, cars: 1 })).toBeUndefined()
  expect(world.money).toBe(money - 15_000 + 2 * 7_500)
  world.money = -100
  expect(simulation.apply({ type: 'configureShaft', shaft: 0, priorities: ['up', 'up', 'up', 'up'] })).toBeUndefined()
})

test('a request answered in pause waits for the time to run, then pays', () => {
  const simulation = newGame({ hasTutorial: false })
  const { world } = simulation
  while (!world.requests.some(({ template }) => template === 'moreShops')) run(simulation, 10)
  const status = () => {
    simulation.refresh()
    return gameStatus(simulation, undefined, 'none')
  }
  const shop: Command = { type: 'buildRoom', room: 'shop', x: 1, floor: 0 }
  expect(simulation.apply(shop)).toBeUndefined()
  expect(status().answeredRequests.map(({ template }) => template)).toEqual(['moreShops'])
  expect(status().requests.map(({ template }) => template)).not.toContain('moreShops')
  expect(simulation.apply({ type: 'undo' })).toBeUndefined()
  expect(status().requests.map(({ template }) => template)).toContain('moreShops')
  expect(simulation.apply(shop)).toBeUndefined()
  world.events = []
  run(simulation, 10)
  const shopId = world.building.rooms.length - 1
  expect(world.events).toContainEqual(expect.objectContaining({ type: 'success', target: { kind: 'room', id: shopId } }))
  expect(status().closedRequests[0]).toMatchObject({ template: 'moreShops', isDone: true })
})

test('a saved game continues exactly like the original', () => {
  const original = newGame({ demandPercent: 300 })
  run(original, TICKS_PER_DAY * 2 + at(9))
  const file = toSaveFile(saveWorld(original.world), original.hash())
  const { data, checksum } = fromSaveFile(file)
  const copy = new Simulation(loadWorld(data))
  expect(copy.hash()).toBe(checksum)
  run(original, TICKS_PER_DAY * 2)
  run(copy, TICKS_PER_DAY * 2)
  expect(copy.hash()).toBe(original.hash())
})

test.each(['sauvegardes/avant-2-etoiles', 'sauvegardes/grand-projet', 'tests/saves/old-stairs'])('a city saved when it was narrower gets its new ground: %s', (name) => {
  const simulation = open(`${name}.json`)
  const { world } = simulation
  const { building } = world
  world.star = 5
  world.money = 10_000_000
  const { width } = PLACES.city
  const lift = (bottom: number): Command => ({ type: 'buildShaft', kind: 'standard', x: width - 2, bottom, top: bottom + 1, cars: 1 })
  const [ground, sky] = [lift(0), lift(78)]
  expect(world.config.place.width).toBe(56)
  expect(simulation.apply(ground)).toBe('out-of-bounds')
  const before = structuredClone({ rooms: building.rooms, stairs: building.stairs })
  world.adoptPlace()
  expect(world.config.place.width).toBe(width)
  expect({ rooms: building.rooms, stairs: building.stairs }).toEqual(before)
  expect(building.check({ type: 'buildRoom', room: 'office', x: building.rooms[0].x, floor: 0 })).toBeDefined()
  expect(simulation.apply(ground)).toBeUndefined()
  // An empty floor only gets the ground that it needs, as in a new game.
  if (building.slabEnd.at(-1) === 0) {
    expect(simulation.apply(sky)).toBeUndefined()
    expect([building.slabStart.at(-1), building.slabEnd.at(-1)]).toEqual([width - 2, width])
  }
  const copy = copyOf(simulation)
  expect(copy.hash()).toBe(simulation.hash())
  run(simulation, 1500)
  run(copy, 1500)
  expect(copy.hash()).toBe(simulation.hash())
})

test('a game at the sea saved before its upkeep went up takes the new one', () => {
  const { sea } = PLACES
  const { world } = newGame({ place: { ...sea, upkeepPercent: 100 } }, [])
  world.adoptPlace()
  expect(world.config.place).toEqual(sea)
})

test('a game as wide as its place is left as it is', () => {
  const simulation = newGame()
  const before = simulation.hash()
  simulation.world.adoptPlace()
  expect(simulation.hash()).toBe(before)
})

test('damaged or foreign files are refused', () => {
  expect(() => fromSaveFile('hello')).toThrow()
  expect(() => fromSaveFile('{"game":"other"}')).toThrow()
})

test('undo gives everything back, only while the game is paused', () => {
  const simulation = newGame()
  const { world } = simulation
  const money = world.money
  const slabs = Array.from(world.building.slabEnd)
  simulation.apply({ type: 'buildRoom', room: 'office', x: 0, floor: 9 })
  expect(world.money).toBeLessThan(money)
  expect(simulation.apply({ type: 'undo' })).toBeUndefined()
  expect(world.money).toBe(money)
  expect(Array.from(world.building.slabEnd)).toEqual(slabs)
  simulation.apply({ type: 'buildRoom', room: 'office', x: 9, floor: 4 })
  simulation.step()
  expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
})

test('a removed car cannot be paid back twice', () => {
  const simulation = newGame()
  const { world } = simulation
  expect(simulation.apply({ type: 'buildShaft', kind: 'standard', x: 4, bottom: 0, top: 4, cars: 4 })).toBeUndefined()
  expect(simulation.apply({ type: 'configureShaft', shaft: 1, cars: 1 })).toBeUndefined()
  const { money } = world
  expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
  expect(world.money).toBe(money)
})

test('demolition refunds half the price and empties the room', () => {
  const simulation = newGame({ demandPercent: 300 })
  run(simulation, TICKS_PER_DAY + at(6))
  const { world } = simulation
  const money = world.money
  expect(world.building.rooms[1].occupants).toBeGreaterThan(0)
  expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: 1 } })).toBeUndefined()
  expect(world.money).toBe(money + 12_000)
  expect(world.building.rooms[1].occupants).toBe(0)
  expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: 0 } })).toBe('invalid-target')
  expect(simulation.apply({ type: 'demolish', target: { kind: 'shaft', id: 0 } })).toBeUndefined()
  run(simulation, TICKS_PER_DAY * 2)
  expect(simulation.apply({ type: 'buildRoom', room: 'office', x: 13, floor: 2 })).toBeUndefined()
})

test('locked rooms, exclusive policies and the loan follow their rules', () => {
  const simulation = newGame({ star: 2 })
  const { world } = simulation
  const spa: Command = { type: 'buildRoom', room: 'spa', x: 34, floor: 0 }
  expect(simulation.apply(spa)).toBe('locked')
  expect(simulation.apply({ type: 'choosePolicy', policy: 'wellness' })).toBeUndefined()
  expect(simulation.apply({ type: 'choosePolicy', policy: 'innovation' })).toBe('unavailable')
  expect(simulation.apply({ type: 'takeLoan' })).toBe('unavailable')
  world.money = -30_000
  expect(simulation.apply(spa)).toBe('not-enough-money')
  expect(simulation.apply({ type: 'takeLoan' })).toBeUndefined()
  expect([world.money, world.debt]).toEqual([40_000, 70_000])
  world.money = -1
  expect(simulation.apply({ type: 'takeLoan' })).toBe('unavailable')
})

test('a broken car frees its passengers, and a contractor brings it back in half a day', () => {
  const simulation = newGame({ demandPercent: 300, star: 2 })
  const { world } = simulation
  const [shaft] = world.building.shafts
  while (shaft.carLoad[1] === 0) run(simulation, 1)
  openTrouble(world, simulation['traffic'], 'brokenCar', { shaft: 0 })
  expect([shaft.activeCars, shaft.carLoad[1]]).toEqual([1, 0])
  expect(simulation.apply({ type: 'answerRequest', request: world.requests.at(-1)!.id, accept: true })).toBe('unavailable')
  expect(simulation.apply({ type: 'callContractor', target: { kind: 'shaft', id: 0 } })).toBeUndefined()
  run(simulation, 4 * 60)
  expect(shaft.activeCars).toBe(2)
})
