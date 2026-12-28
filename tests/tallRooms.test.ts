import { describe, expect, it, test } from 'vitest'
import { ROOMS } from '../src/data/catalog.ts'
import { roomsMeeting } from '../src/data/requests.ts'
import { isGoalDone } from '../src/sim/goals.ts'
import { isCleanable } from '../src/sim/cleaning.ts'
import { starConditions } from '../src/sim/progress.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import type { Request } from '../src/sim/requestTypes.ts'
import { openTrouble } from '../src/sim/requests.ts'
import { currentNoise } from '../src/sim/survey.ts'
import { LIFT, copyOf, newTower, room, roomOf, run } from './towers.ts'

const X = 80
/** The surroundings of each room are known. */
function surveyed(...[commands, options]: Parameters<typeof newTower>): Simulation {
  const simulation = newTower(commands, options)
  simulation.refresh()
  return simulation
}
const FLIGHT = { type: 'buildStairs', floor: 3, x: X + 1 } as const

describe('a duplex', () => {
  it('stands on two floors, on the ground or higher, and no flight passes in front', () => {
    const simulation = newTower([LIFT, room('duplex', X, 3)], { star: 3 })
    const { building } = simulation.world
    const of = (floor: number, x = X) => simulation.quote({ type: 'buildRoom', room: 'duplex', x, floor }).error
    expect([of(2), of(3), of(4)]).toEqual(['occupied', 'occupied', 'occupied'])
    expect([of(5), of(1), of(0, 100)]).toEqual([undefined, undefined, undefined])
    expect(of(-2, 100)).toBe('invalid-floor')
    expect([simulation.quote(FLIGHT).error, simulation.quote({ ...FLIGHT, floor: 4 }).error]).toEqual(['occupied', 'occupied'])
    expect(simulation.quote({ type: 'buildRoom', room: 'office', x: X, floor: 4 }).error).toBe('occupied')
    expect(building.blockOf(roomOf(simulation.world, 'duplex'))).toHaveLength(1)
  })

  it('is entered by its lower floor', () => {
    const lift = { type: 'buildShaft', kind: 'standard', x: X - 4, bottom: 0, top: 3, cars: 1 } as const
    const reached = (floor: number) => roomOf(surveyed([lift, room('duplex', X, floor)], { star: 3 }).world, 'duplex').isReachable
    expect([reached(3), reached(4)]).toEqual([true, false])
  })

  it('hears its neighbours on both floors', () => {
    const noiseWith = (...others: Parameters<typeof newTower>[0]) => roomOf(surveyed([LIFT, room('duplex', X, 20), ...others], { star: 3 }).world, 'duplex').noise
    expect(noiseWith()).toBe('low')
    for (const floor of [19, 20, 21, 22]) expect(noiseWith(room('restaurant', X + (floor === 20 || floor === 21 ? ROOMS.duplex.width : 0), floor)), `floor ${floor}`).toBe('high')
    expect(noiseWith(room('restaurant', X, 23))).toBe('low')
  })

  it('makes noise heard, and loses its power, on each of its floors', () => {
    for (const step of [0, 1]) {
      const simulation = surveyed([LIFT, room('duplex', X, 20)], { star: 3 })
      const { world } = simulation
      const duplex = roomOf(world, 'duplex')
      world.loudLevels.push({ level: duplex.level + step, until: Infinity })
      expect(currentNoise(world, duplex)).toBe('high')
      openTrouble(world, simulation['traffic'], 'powerCut', { level: duplex.level + step })
      expect(duplex.closedUntil).toBeGreaterThan(world.tick)
      duplex.dirt = 100
      expect(isCleanable(world, duplex), 'closed and dark, it can be cleaned').toBe(true)
    }
  })

  it('shares the rating of the apartments', () => {
    const { world } = newTower([LIFT, room('apartment', X, 3), room('duplex', X, 4)], { star: 3 })
    expect(world.establishmentOf(roomOf(world, 'duplex'))).toBe(world.establishmentOf(roomOf(world, 'apartment')))
  })

  it('counts for two floors in use', () => {
    const floorsOf = (...rooms: Parameters<typeof newTower>[0]) => {
      const { world } = surveyed([LIFT, ...rooms], { star: 4 })
      for (const each of world.building.rooms) each.occupants = 1
      return starConditions(world).find(({ name }) => name === 'floors')!.value
    }
    expect([floorsOf(room('apartment', X, 3)), floorsOf(room('duplex', X, 3))]).toEqual([1, 2])
  })

  it('is lived in, and plays the same once saved and loaded', () => {
    const simulation = newTower([LIFT, ...[1, 3, 5].map((floor) => room('duplex', X, floor))], { star: 3 })
    run(simulation, 3 * 1440)
    const lived = simulation.world.building.activeRooms('duplex')
    expect(lived.some(({ occupants }) => occupants > 0)).toBe(true)
    for (const { audience } of lived) expect(['family', 'retiree']).toContain(audience)
    const copy = copyOf(simulation)
    for (const each of [simulation, copy]) run(each, 1440)
    expect(copy.hash()).toBe(simulation.hash())
  })
})

test('a bakery stands for a café, not the other way round', () => {
  expect([roomsMeeting('cafe'), roomsMeeting('bakery')]).toEqual([['cafe', 'bakery'], ['bakery']])
  const { world } = surveyed([LIFT, room('bakery', X, 3)])
  const asked = { level: world.building.toLevel(4), amount: 2 } as Request
  expect(isGoalDone(world, { kind: 'near', wanted: 'cafe', homes: 'office', floors: [2] }, asked)).toBe(true)
  expect(roomOf(world, 'bakery').amenities).toContain('cafe')
  const { world: other } = newTower([LIFT, room('cafe', X, 3)])
  expect(isGoalDone(other, { kind: 'near', wanted: 'bakery', homes: 'apartment', floors: [2] }, asked)).toBe(false)
})

test('a surgery suffers from its neighbours', () => {
  const noiseBeside = (type: 'restaurant' | 'office') => roomOf(surveyed([LIFT, room('clinic', X, 20), room(type, X + ROOMS.clinic.width, 20)], { star: 2 }).world, 'clinic').noise
  expect([noiseBeside('restaurant'), noiseBeside('office')]).toEqual(['high', 'low'])
})

test('a bakery that answers a request for a café is the one celebrated', () => {
  const simulation = newTower([LIFT, room('cafe', X, 15), room('apartment', X, 4)], { star: 2 })
  const { world } = simulation
  world.requests = [{ id: 1, template: 'cafeNearFlats', kind: 'demand', public: 'student', level: world.building.toLevel(4), amount: 2, room: -1, shaft: -1, createdAt: 0, expiresAt: 1e6, isAccepted: true, cost: 0, reward: { money: 0, mood: 0, attendance: 0, days: 0 } }]
  expect(simulation.apply(room('bakery', X, 3))).toBeUndefined()
  world.events = []
  run(simulation, 10)
  expect(world.events).toContainEqual(expect.objectContaining({ type: 'success', target: { kind: 'room', id: roomOf(world, 'bakery').id } }))
})
