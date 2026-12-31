import { expect, test } from 'vitest'
import { ROOM_TYPES, roomSpec } from '../src/data/catalog.ts'
import type { Command } from '../src/sim/commands.ts'
import { openTrouble } from '../src/sim/requests.ts'
import { Router } from '../src/sim/routing.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'

/** Every kind of change, those that move no route included. */
const COMMANDS: Command[] = [
  { type: 'buildShaft', kind: 'standard', x: 17, bottom: -1, top: 8, cars: 2 },
  { type: 'buildShaft', kind: 'standard', x: 19, bottom: 0, top: 6, cars: 1 },
  { type: 'buildShaft', kind: 'service', x: 11, bottom: -1, top: 6, cars: 1 },
  { type: 'buildRoom', room: 'office', x: 21, floor: 2 },
  { type: 'buildRoom', room: 'office', x: 21, floor: 3 },
  { type: 'undo' },
  { type: 'buildRoom', room: 'office', x: 21, floor: 3 },
  { type: 'setPrice', room: 1, price: 'low' },
  { type: 'configureShaft', shaft: 0, skippedFloors: [3] },
  { type: 'configureShaft', shaft: 0, cars: 3 },
  { type: 'buildStairs', x: 30, floor: 0 },
  { type: 'buildStairs', x: 30, floor: 1 },
  // The stairs inside the two offices step aside.
  { type: 'buildStairs', x: 23, floor: 3 },
  { type: 'buildShaft', kind: 'express', x: 7, bottom: 0, top: 15, cars: 1 },
  { type: 'buildRoom', room: 'hall', x: 22, floor: 15 },
  { type: 'buildShaft', kind: 'standard', x: 17, bottom: 15, top: 18, cars: 1 },
  { type: 'resizeShaft', shaft: 1, bottom: 0, top: 4 },
  { type: 'undo' },
  { type: 'demolish', target: { kind: 'stairs', id: 0 } },
  { type: 'demolish', target: { kind: 'room', id: 3 } },
  { type: 'demolish', target: { kind: 'shaft', id: 2 } },
]

interface Inside {
  publicNetwork: unknown
  staffNetwork: unknown
  routesBetween(network: unknown, from: number, to: number): unknown[]
}

test('the routes and the lists that are kept are those that would be found again', () => {
  const simulation = Simulation.create({ ...defaultConfig(3), money: 1e8, star: 4, hasTutorial: false })
  const { building } = simulation.world
  const { router } = simulation['traffic'] as unknown as { router: Inside }
  const everyRoute = (from: Inside) =>
    [from.publicNetwork, from.staffNetwork].flatMap((network) =>
      Array.from({ length: building.levels ** 2 }, (_, pair) => from.routesBetween(network, Math.floor(pair / building.levels), pair % building.levels)))
  const check = (name: string) => {
    expect(everyRoute(router), name).toEqual(everyRoute(new Router(building) as unknown as Inside))
    const standing = building.rooms.filter(({ isDemolished }) => !isDemolished)
    for (const type of ROOM_TYPES) expect(building.activeRooms(type), name).toEqual(standing.filter((room) => room.type === type))
    expect(building.openingRooms, name).toEqual(standing.filter(({ type }) => roomSpec(type).openings))
  }
  const placesInside = new Set<string>()
  COMMANDS.forEach((command, index) => {
    expect(simulation.apply(command), JSON.stringify(command)).toBeUndefined()
    for (const { room, x } of building.innerStairs.values()) placesInside.add(`${room} ${x}`)
    // Often after several changes.
    if (index % 3 !== 1) check(JSON.stringify(command))
  })
  expect(placesInside.size).toBeGreaterThan(1)
  openTrouble(simulation.world, simulation['traffic'], 'brokenCar', { shaft: 0 })
  expect(building.shafts[0].brokenCars).toBe(1)
  check('broken car')
})
