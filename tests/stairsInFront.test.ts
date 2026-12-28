import { describe, expect, it, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { MOOD } from '../src/data/balance.ts'
import type { Command } from '../src/sim/commands.ts'
import { moodFactors } from '../src/sim/moods.ts'
import { PersonState } from '../src/sim/people.ts'
import { Router } from '../src/sim/routing.ts'
import { fromSaveFile, loadWorld } from '../src/sim/save.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { LIFT, copyOf, newTower, open, room, roomOf, run } from './towers.ts'

const flight = (x: number, floor: number): Command => ({ type: 'buildStairs', x, floor })
const shaft = (x: number, bottom: number, top: number): Command => ({ type: 'buildShaft', kind: 'standard', x, bottom, top, cars: 1 })
const demolish = (kind: 'room' | 'stairs' | 'shaft', id: number): Command => ({ type: 'demolish', target: { kind, id } })

describe('where stairs may stand', () => {
  it('in front of rooms, whichever comes first, the hall included', () => {
    const s = newTower([room('office', 80, 1), flight(81, 1), room('cafe', 80, 2), flight(70, 0), room('office', 68, 1)])
    expect(s.world.building.rooms[0]).toMatchObject({ type: 'hall', x: 65 })
    expect(s.apply(room('office', 82, 1)), 'a room still takes its cells').toBe('occupied')
  })
  it('never where an elevator passes, whichever comes first', () => {
    const s = newTower([shaft(80, 0, 4), flight(90, 1)])
    expect([79, 80, 81].map((x) => s.apply(flight(x, 1)))).toEqual(['occupied', 'occupied', 'occupied'])
    expect(s.apply(flight(80, 5))).toBeUndefined()
    expect([89, 90, 91].map((x) => s.apply(shaft(x, 2, 5)))).toEqual(['occupied', 'occupied', 'occupied'])
    expect(s.apply(shaft(92, 0, 5))).toBeUndefined()
    expect(s.apply({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 5 }), 'its next floor holds a landing').toBe('occupied')
  })
  it('never in front of a room of several floors', () => {
    const s = newTower([LIFT, flight(80, 6)], { star: 5 })
    s.world.policies.push('businessDistrict')
    const { building } = s.world
    const project = (x: number, floor: number) => building.check({ type: 'buildRoom', room: 'worldSeat', x, floor })
    expect([project(75, 7), project(75, 4), project(75, 3), project(82, 5)]).toEqual(['occupied', 'occupied', undefined, undefined])
    building.build({ type: 'buildRoom', room: 'worldSeat', x: 90, floor: 5 }, 0)
    expect([4, 5, 7, 8].map((floor) => s.apply(flight(95, floor)))).toEqual(['occupied', 'occupied', 'occupied', undefined])
  })
  it('stacked at the same x only', () => {
    const s = newTower([flight(80, 0), flight(80, 2), flight(80, 1)])
    for (const [x, floor] of [[80, 1], [79, 1], [81, 1], [81, 3], [79, 3]]) expect(s.apply(flight(x, floor))).toBe('occupied')
    expect(s.apply(flight(82, 1))).toBeUndefined()
    expect(s.apply(flight(80, 3))).toBeUndefined()
    expect(s.apply(flight(-1, 0))).toBe('out-of-bounds')
  })
})

describe('taking things away', () => {
  it('leaves what is behind, or in front', () => {
    const s = newTower([room('office', 80, 1), flight(81, 1), flight(81, 2)])
    const { building } = s.world
    s.apply(demolish('stairs', 0))
    expect(building.rooms[1].isDemolished).toBe(false)
    expect(s.apply(room('office', 80, 1))).toBe('occupied')
    s.apply(flight(81, 1))
    s.apply(demolish('room', 1))
    expect(building.stairs.map(({ isDemolished }) => isDemolished)).toEqual([true, false, false])
    expect(s.apply(room('cafe', 80, 1))).toBeUndefined()
    s.apply({ type: 'undo' })
    expect(s.apply(room('shop', 79, 1))).toBeUndefined()
  })
  it('undoes a flight with the floor it brought', () => {
    const s = newTower([])
    s.apply(flight(80, 0))
    expect(s.world.building.slabEnd[s.world.building.toLevel(1)]).toBe(82)
    s.apply({ type: 'undo' })
    expect(s.world.building.stairs.length).toBe(1)
    expect(s.world.building.slabEnd.slice(s.world.building.toLevel(1)).every((end) => end === 0)).toBe(true)
  })
  it('takes a flight out of the middle of a stack, and puts it back', () => {
    const s = newTower([flight(80, 0), flight(80, 2), flight(80, 1)])
    const standing = () => s.world.building.stairs.filter(({ isDemolished }) => !isDemolished).map(({ bottom }) => s.world.building.toFloor(bottom))
    s.apply({ type: 'undo' })
    expect(standing()).toEqual([0, 2])
    expect(s.apply(flight(80, 1))).toBeUndefined()
    s.apply(demolish('stairs', 0))
    expect(standing()).toEqual([2, 1])
    expect(s.apply(shaft(80, -1, 0)), 'nothing stands at its foot any more').toBeUndefined()
  })
  it('keeps the floors of a flight when the elevator beside it goes down', () => {
    const s = newTower([shaft(80, 0, 9), flight(84, 5)])
    s.apply({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 3 })
    const { building } = s.world
    const has = (floor: number) => building.slabEnd[building.toLevel(floor)] > 0
    expect([5, 6, 7, 8].map(has)).toEqual([true, true, false, false])
  })
})

describe('routes on foot', () => {
  const lifts = [50, 52, 54, 56].map((x): Command => ({ type: 'buildShaft', kind: 'standard', x, bottom: 0, top: 6, cars: 4 }))
  const stack = [0, 1, 2, 3].map((floor) => flight(80, floor))
  /** The links of the ways from the ground to a floor: stairs are negative. */
  const waysTo = (commands: Command[], floor: number): number[][] => {
    const { building } = newTower(commands, { money: 1e9 }).world
    const router = new Router(building) as unknown as { publicNetwork: unknown; routesBetween(network: unknown, from: number, to: number): { links: number[] }[] }
    return router.routesBetween(router.publicNetwork, building.groundLevel, building.toLevel(floor)).map(({ links }) => links)
  }
  const onFoot = (ways: number[][]) => ways.filter((links) => links.every((link) => link < 0))

  it('are offered beside four elevators, up to three flights', () => {
    const footLinks = [1, 2, 3, 4].map((floor) => onFoot(waysTo([...lifts, ...stack], floor))[0]?.length)
    expect(footLinks).toEqual([1, 2, 3, undefined])
  })
  it('go on by the nearest flight, and change nothing without stairs', () => {
    expect(onFoot(waysTo([...lifts, flight(20, 0), flight(100, 1), flight(24, 1)], 2)), 'by the third flight').toContainEqual([-1, -3])
    expect(waysTo(lifts, 2)).toEqual([[0], [1], [2], [3]])
  })
})

describe('games', () => {
  const PATH = 'tests/saves/old-stairs.json'
  it('an older one opens with its checksum, and its stairs give their cells back', () => {
    const s = open(PATH)
    const { stairs } = s.world.building
    expect(stairs.length).toBe(8)
    const { x, bottom } = stairs[2]
    expect(s.apply(room('office', x - 1, s.world.building.toFloor(bottom)))).toBeUndefined()
    expect(s.apply(shaft(x, s.world.building.toFloor(bottom), s.world.building.toFloor(bottom) + 1))).toBe('occupied')
  })
  it('an older one always goes on the same way, saved again or not', () => {
    const [one, two] = [open(PATH), open(PATH)]
    run(one, 1000)
    run(two, 1000)
    const three = copyOf(two)
    expect(three.hash()).toBe(one.hash())
    for (const each of [one, two, three]) run(each, 2000)
    expect(two.hash()).toBe(one.hash())
    expect(three.hash()).toBe(one.hash())
  })
  it('cells are not trusted: a damaged part of the file changes nothing', () => {
    const { data } = fromSaveFile(readFileSync(PATH, 'utf8'))
    ;(data.building.cells as Uint8Array).fill(1)
    expect(new Simulation(loadWorld(data)).apply(room('office', 2, 1))).toBeUndefined()
  })
  it('a new one keeps rooms behind stairs', () => {
    const s = newTower([room('office', 80, 1), flight(81, 1)])
    const copy = copyOf(s)
    expect(copy.hash()).toBe(s.hash())
    expect([copy.apply(room('office', 80, 1)), copy.apply(room('office', 80, 2)), copy.apply(shaft(81, 2, 3))]).toEqual(['occupied', undefined, 'occupied'])
  })
})

test('the rooms crossed hear the passage, on both floors, and no other', () => {
  const s = newTower([LIFT, ...[9, 10, 11, 12].flatMap((floor) => [room('apartment', 80, floor), room('apartment', 84, floor)]), room('cafe', 50, 10), room('studio', 40, 10), room('office', 30, 10), flight(82, 10), flight(51, 10), flight(41, 10), flight(31, 10)])
  s.refresh()
  const { rooms } = s.world.building
  expect(rooms.filter(({ type }) => type === 'apartment').map(({ noise }) => noise)).toEqual(['low', 'low', 'medium', 'low', 'medium', 'low', 'low', 'low'])
  expect((['cafe', 'studio', 'office'] as const).map((type) => roomOf(s.world, type).noise)).toEqual(['low', 'low', 'medium'])
  s.apply(room('garden', 90, 8))
  s.refresh()
  expect(rooms[3].noise).toBe('low')
})

test('people come and go behind the stairs, on foot, by the lowest level', () => {
  const s = newTower([...[0, 1, 2].map((floor) => flight(81, floor)), ...[1, 2, 3].map((floor) => room('office', 80, floor)), room('cafe', 80, 0)])
  let climbs = 0
  const { people, building } = s.world
  const inside = new Set<number>()
  run(s, 1440 * 3, () => {
    for (let person = 0; person < people.count; person++) {
      if (people.state[person] === PersonState.Climbing) climbs++
      if (people.state[person] === PersonState.InRoom) {
        inside.add(people.destination[person])
        expect(people.level[person]).toBe(building.rooms[people.destination[person]].level)
      }
    }
  })
  expect(climbs).toBeGreaterThan(100)
  expect([...inside].sort()).toEqual([0, 1, 2, 3, 4])
  expect(s.world.stats.strandedTrips).toBe(0)
  const someone = people.home.findIndex((home, person) => home === 1 && people.role[person] === 0)
  expect(moodFactors(s.world, someone, building.rooms[1])).toContainEqual({ cause: 'noise', points: -Math.round(MOOD.noise.medium * 1.5) })
})
