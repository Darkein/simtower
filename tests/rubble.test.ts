import { describe, expect, it, test } from 'vitest'
import { LAST_STAR } from '../src/data/balance.ts'
import { PUBLICS, ROOMS, SHAFTS, type Public } from '../src/data/catalog.ts'
import { rulesOf } from '../src/data/demanding.ts'
import { GUIDE_STEPS } from '../src/data/guide.ts'
import { FIND_KINDS, PLACES, PLACE_IDS, type FindKind, type Finds, type Outline, type Place, type Rubble } from '../src/data/places.ts'
import { isKeptFind, isRubble, type Heap, type Room } from '../src/sim/building.ts'
import type { BuildCommand, Command } from '../src/sim/commands.ts'
import { demandFor } from '../src/sim/demand.ts'
import { worksPrice } from '../src/sim/economy.ts'
import { moodFactors } from '../src/sim/moods.ts'
import { overlaps, spanAround, wallsOf, type Area, type Ground } from '../src/sim/outlines.ts'
import { Role } from '../src/sim/people.ts'
import { clearingCost } from '../src/sim/rubble.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { at } from '../src/sim/time.ts'
import type { MoodCause, WorldConfig } from '../src/sim/world.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { copyOf, newTower, room, runTo } from './towers.ts'

const RUBBLE: Rubble = { width: { min: 4, max: 6 }, costPerCell: 100, costPerFloor: 10, effect: { mood: -3 }, free: [] }
const FINDS: Finds = { count: 9, minPerOutline: 3, nearEntrance: 2, gift: 7_000, effect: { mood: 8, demandPercent: { tourist: 140 } } }

/** Invented places. An ordinary tower, that rises over ground full of rubble. */
const ORDINARY: Place = { ...PLACES.sea, hasSeasons: false, rubble: RUBBLE }
const HALL_X = ORDINARY.hallX
/** One old building, whole and closed, beside a tower that grows. */
const OLD: Outline = { x: 0, width: 40, floors: 6, basements: 1, doorX: 8, standing: { bottom: -1, top: 6 }, isFixed: true }
const NEW: Outline = { x: 45, width: 45, floors: 9, basements: 1, doorX: 50 }
const RUINS: Place = {
  ...ORDINARY, width: 90, floors: 10, basements: 1, hallX: 5, outlines: [OLD, NEW], finds: FINDS,
  rubble: { ...RUBBLE, free: [{ x: 20, width: 2, bottom: -1, top: 6 }, { x: 5, width: 35, bottom: 0, top: 0 }] },
}
/** The same without any rubble yet: each test lays its own. */
const BARE: Place = { ...RUINS, rubble: { ...RUBBLE, free: [{ x: 0, width: 90, bottom: -1, top: 9 }] } }

const lift = (x: number, bottom: number, top: number): Command & BuildCommand => ({ type: 'buildShaft', kind: 'standard', x, bottom, top, cars: 2 })
const clear = (id: number): Command => ({ type: 'demolish', target: { kind: 'heap', id } })
const inPlace = (place: Place, commands: Command[] = [], options: Partial<WorldConfig> = {}) => newTower(commands, { place, ...options })
const heapsOf = ({ world }: Simulation): Heap[] => world.building.heaps!
const heapAt = (simulation: Simulation, x: number, floor: number) => {
  const { building } = simulation.world
  return heapsOf(simulation).findIndex((heap) => heap.level === building.toLevel(floor) && x >= heap.x && x < heap.x + heap.width)
}

/** Heaps of four cells laid by hand, in floors. With a kind, a find already uncovered. */
function withHeaps(heaps: [x: number, floor: number, find?: FindKind][], commands: Command[] = [], options: Partial<WorldConfig> = {}): Simulation {
  const simulation = inPlace(BARE, [], options)
  const { building } = simulation.world
  building.layHeaps(heaps.map(([x, floor, find]) => ({ x, level: building.toLevel(floor), width: 4, ...(find && { find, isCleared: true }) })))
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  simulation.refresh()
  return simulation
}

/** What the last room does to the mood of somebody who uses it. */
function pointsIn(simulation: Simulation, cause: MoodCause, room = simulation.world.building.rooms.at(-1)!): number {
  const { world } = simulation
  const person = world.addPerson(Role.Resident, 0, room.id)
  return moodFactors(world, person, room).find((factor) => factor.cause === cause)?.points ?? 0
}

const reaches = (ground: Ground, one: Area, other: Area, cells?: number) => overlaps(spanAround(ground, one, cells), other)

test('only the left and the right touch, on one floor at least', () => {
  const ground: Ground = { size: { width: 40, floors: 20, basements: 0 } }
  const area = { x: 10, width: 4, bottom: 3, top: 4 }
  const beside = [{ x: 14, width: 2, bottom: 3, top: 3 }, { x: 14, width: 2, bottom: 4, top: 6 }, { x: 6, width: 4, bottom: 1, top: 9 }]
  const above = [{ x: 10, width: 4, bottom: 5, top: 5 }, { x: 13, width: 9, bottom: 5, top: 5 }]
  const below = [{ x: 10, width: 4, bottom: 2, top: 2 }, { x: 1, width: 10, bottom: 1, top: 2 }]
  const apart = [...above, ...below, { x: 14, width: 2, bottom: 5, top: 5 }, { x: 8, width: 2, bottom: 2, top: 2 }, { x: 15, width: 2, bottom: 3, top: 3 }, { x: 10, width: 4, bottom: 6, top: 6 }]
  for (const [others, expected] of [[beside, true], [apart, false]] as const) {
    for (const other of others) expect([reaches(ground, area, other), reaches(ground, other, area)], JSON.stringify(other)).toEqual([expected, expected])
  }
})

test('a longer reach counts its cells on both sides of the same floors, and stops at the walls', () => {
  const ground: Ground = { size: { width: 40, floors: 20, basements: 0 }, outlines: [{ x: 5, width: 20, floors: 10, basements: 0, doorX: 6 }, { x: 25, width: 15, floors: 10, basements: 0, doorX: 26 }] }
  const find = { x: 15, width: 4, bottom: 3, top: 3 }
  expect(spanAround(ground, find)).toEqual({ x: 14, width: 6, bottom: 3, top: 3 })
  expect(spanAround(ground, find, 5)).toEqual({ x: 10, width: 14, bottom: 3, top: 3 })
  expect(spanAround(ground, find, 12)).toEqual({ x: 5, width: 20, bottom: 3, top: 3 })
  const room = (x: number, bottom = 3, top = bottom) => ({ x, width: 4, bottom, top })
  expect([6, 7, 23, 24].map((x) => reaches(ground, find, room(x), 5))).toEqual([false, true, true, false])
  expect([room(7, 2), room(7, 4), room(15, 2), room(15, 4), room(7, 2, 3)].map((each) => reaches(ground, find, each, 5))).toEqual([false, false, false, false, true])
  // The next building starts right behind the wall.
  expect(reaches(ground, find, room(25), 12)).toBe(false)
})

describe('rubble alone, in an ordinary tower', () => {
  it('fills the ground around the entrance, in heaps of the right width, and nothing in the air', () => {
    for (const seed of [1, 2, 3]) {
      const simulation = inPlace(ORDINARY, [], { seed })
      const { building } = simulation.world
      const filled = new Set<string>()
      for (const { x, width, level, find } of heapsOf(simulation)) {
        expect(width).toBeGreaterThanOrEqual(RUBBLE.width.min)
        expect(width).toBeLessThanOrEqual(RUBBLE.width.max)
        expect(find).toBeUndefined()
        for (let cell = x; cell < x + width; cell++) filled.add(`${cell} ${building.toFloor(level)}`)
      }
      const cells = heapsOf(simulation).reduce((sum, { width }) => sum + width, 0)
      expect([filled.size, cells]).toEqual([ORDINARY.width * 3 - ROOMS.hall.width, ORDINARY.width * 3 - ROOMS.hall.width])
      expect([...filled].every((cell) => ['-2', '-1', '0'].includes(cell.split(' ')[1]))).toBe(true)
      expect(filled.has(`${HALL_X} 0`)).toBe(false)
    }
  })

  it('nothing is built on it before it is cleared, and then anything is', () => {
    const simulation = inPlace(ORDINARY, [], { star: LAST_STAR })
    const x = HALL_X + ROOMS.hall.width
    const refused: BuildCommand[] = [room('cafe', x, 0), lift(x, 0, 5), lift(x, -1, 5), { type: 'buildStairs', x, floor: 0 }, room('parking', 10, -2)]
    for (const command of refused) expect([simulation.quote(command).error, simulation.apply(command)], JSON.stringify(command)).toEqual(['rubble', 'rubble'])
    // The hall would still be there once the rubble is gone.
    expect(simulation.quote(room('cafe', HALL_X - 2, 0)).error).toBe('occupied')
    expect(simulation.quote(room('office', x, 1)).error).toBeUndefined()
    for (const cell of [x, x + 3]) if (isRubble(heapsOf(simulation)[heapAt(simulation, cell, 0)])) expect(simulation.apply(clear(heapAt(simulation, cell, 0)))).toBeUndefined()
    const next = heapsOf(simulation).findIndex((heap) => heap.level === simulation.world.building.groundLevel && isRubble(heap) && heap.x > x)
    const last = heapsOf(simulation)[next].x - ROOMS.cafe.width
    expect(simulation.quote(room('cafe', last, 0))).toMatchObject({ error: undefined, touched: { heaps: 1, finds: [], rubbleMood: -3, findMood: 0 } })
    expect(simulation.apply(room('cafe', x, 0))).toBeUndefined()
    expect(simulation.quote(lift(x, -1, 5)).error).toBe('occupied')
    // An ordinary tower may still grow: its place is not counted.
    expect(simulation.quote(room('office', x, 1)).cellsLeft).toBeUndefined()
  })

  it('costs more upstairs, never more with the stars, and needs the money', () => {
    const costs = [1, LAST_STAR].map((star) => {
      const { world } = inPlace(RUINS, [], { star })
      return world.building.heaps!.map((heap) => [heap.width, world.building.toFloor(heap.level), clearingCost(world, heap)])
    })
    expect(costs[1]).toEqual(costs[0])
    for (const [width, floor, cost] of costs[0]) expect(cost).toBe(width * (100 + 10 * Math.max(0, floor)))
    const simulation = inPlace(ORDINARY)
    const [heap] = heapsOf(simulation)
    const cost = clearingCost(simulation.world, heap)
    simulation.world.money = cost - 1
    expect(simulation.apply(clear(0))).toBe('not-enough-money')
    expect(isRubble(heap)).toBe(true)
    simulation.world.money = cost
    expect(simulation.apply(clear(0))).toBeUndefined()
    expect([simulation.world.money, simulation.world.ledgers[0].construction]).toEqual([0, -cost])
    expect(simulation.world.events.at(-1)).toEqual({ type: 'cleared', heap: 0 })
    for (const id of [0, -1, 9_999]) expect(simulation.apply(clear(id)), String(id)).toBe('invalid-target')
  })

  it('is never undone, not even in pause, and never comes back', () => {
    const simulation = inPlace(ORDINARY, [room('office', HALL_X, 1)])
    const { world } = simulation
    const x = HALL_X + ROOMS.hall.width
    const id = heapAt(simulation, x, 0)
    simulation.apply(clear(id))
    const { money } = world
    expect(simulation.undoable).toBeUndefined()
    expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
    expect([isRubble(heapsOf(simulation)[id]), world.money]).toEqual([false, money])
    expect(simulation.apply(lift(x, 0, 3))).toBeUndefined()
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(simulation.quote(lift(x, 0, 3)).error).toBeUndefined()
    simulation.apply(lift(x, 0, 3))
    expect(simulation.apply({ type: 'demolish', target: { kind: 'shaft', id: world.building.shafts.length - 1 } })).toBeUndefined()
    expect(simulation.quote(lift(x, 0, 3)).error).toBeUndefined()
    expect(simulation.apply({ type: 'callContractor', target: { kind: 'heap', id: 0 } })).toBe('unavailable')
  })

  it('people walk through it, and an elevator only stretches where it is clear', () => {
    const simulation = inPlace(ORDINARY)
    const x = HALL_X + ROOMS.hall.width + 12
    for (const cell of [x, x + 1]) if (isRubble(heapsOf(simulation)[heapAt(simulation, cell, 0)])) simulation.apply(clear(heapAt(simulation, cell, 0)))
    for (const command of [lift(x, 0, 4), room('office', x + 2, 3)]) expect(simulation.apply(command)).toBeUndefined()
    expect(simulation.quote({ type: 'resizeShaft', shaft: 0, bottom: -1, top: 4 }).error).toBe('rubble')
    runTo(simulation, 1, at(11))
    expect(simulation.world.building.rooms.at(-1)!.occupants).toBeGreaterThan(0)
    expect(simulation.world.stats.strandedTrips).toBe(0)
  })
})

describe('what is beside a room', () => {
  /** An office at x 10 on floor 2, with a heap on its left and another on its right. Then all those that it never notices: above, below, and at the corners. */
  const BESIDE: [number, number][] = [[6, 2], [14, 2]]
  const UNNOTICED: [number, number][] = [[10, 3], [8, 1], [12, 1], [14, 3], [6, 3]]
  const OFFICE = room('office', 10, 2)
  /** Those of the invented places in a relaxed game, and those of the rules in a demanding one. */
  const RELAXED = RUBBLE.effect
  const DEMANDING = rulesOf({ isDemanding: true }).rubble

  it('each heap on its left or on its right bothers it, and neither those above or below, nor those at the corners', () => {
    expect(DEMANDING.mood).toBeLessThan(RELAXED.mood)
    for (const [isDemanding, { mood }] of [[false, RELAXED], [true, DEMANDING]] as const) {
      for (let count = 0; count <= BESIDE.length; count++) {
        const expected = count === 0 ? 0 : mood * count
        const simulation = withHeaps([...BESIDE.slice(0, count), ...UNNOTICED], [], { isDemanding })
        const { touched } = simulation.quote(OFFICE)
        expect(touched, String(count)).toEqual(count === 0 ? undefined : { heaps: count, finds: [], rubbleMood: expected, findMood: 0 })
        simulation.apply(OFFICE)
        simulation.refresh()
        expect(pointsIn(simulation, 'rubble'), String(count)).toBe(expected)
        expect(gameStatus(simulation, { kind: 'room', id: 1 }, 'none').detail).toMatchObject(count === 0 ? { touched: undefined } : { touched })
        // Each of these heaps says the same of it.
        expect(buildingView(simulation).heaps!.map(({ neighbours }) => neighbours)).toEqual([...BESIDE.slice(0, count).map(() => 1), ...UNNOTICED.map(() => 0)])
      }
    }
  })

  it('a cleared heap bothers nobody any more, even in pause, and a relaxed game is bothered less', () => {
    const simulation = withHeaps([...BESIDE, ...UNNOTICED], [OFFICE], { isDemanding: true })
    expect(pointsIn(simulation, 'rubble')).toBe(2 * DEMANDING.mood)
    simulation.apply({ type: 'relax' })
    expect(pointsIn(simulation, 'rubble')).toBe(-6)
    simulation.apply(clear(0))
    simulation.refresh()
    expect(pointsIn(simulation, 'rubble')).toBe(-3)
    simulation.apply(clear(1))
    simulation.refresh()
    expect([pointsIn(simulation, 'rubble'), simulation.world.building.rooms[1].touched]).toEqual([0, undefined])
  })

  it('two finds do no more than one, a find above or below does nothing, and it adds up with the rubble', () => {
    const [left, right, above, below]: [number, number, FindKind][] = [[6, 2, 'fresco'], [14, 2, 'vault'], [10, 3, 'fireplace'], [10, 1, 'fresco']]
    for (const [heaps, finds, rubbleMood] of [[[left, [14, 2]], ['fresco'], -3], [[left, right], ['fresco', 'vault'], 0], [[left, above, below], ['fresco'], 0]] as const) {
      const simulation = withHeaps(heaps.map(([x, floor, find]) => [x, floor, find]), [OFFICE])
      expect([pointsIn(simulation, 'find'), pointsIn(simulation, 'rubble')]).toEqual([8, rubbleMood])
      expect(gameStatus(simulation, { kind: 'room', id: 1 }, 'none').detail).toMatchObject({ touched: { heaps: heaps.length - finds.length - (heaps.length === 3 ? 2 : 0), finds, rubbleMood, findMood: 8 } })
    }
    const alone = withHeaps([above, below], [OFFICE])
    expect([pointsIn(alone, 'find'), alone.quote(room('cafe', 10, 4)).touched]).toEqual([0, undefined])
    expect(gameStatus(alone, { kind: 'heap', id: 0 }, 'none').detail).toMatchObject({ kind: 'find', neighbours: 0, shops: 0 })
  })

  it('a find brings more tourists, once, to those who have some, and nobody else', () => {
    const demandOf = (heaps: Parameters<typeof withHeaps>[0], audience: Public) => {
      const { world } = withHeaps(heaps, [lift(20, 0, 5), room('cafe', 10, 2)])
      return demandFor(world, world.building.rooms.at(-1)!, audience, 1, 3)
    }
    for (const audience of PUBLICS) {
      const usual = demandOf([], audience)
      const expected = audience === 'tourist' ? usual * 1.4 : usual
      expect(usual).toBeGreaterThan(0)
      expect(demandOf([[6, 2, 'fresco']], audience), audience).toBeCloseTo(expected)
      expect(demandOf([[6, 2, 'fresco'], [14, 2, 'fresco'], [10, 3]], audience), audience).toBeCloseTo(expected)
      expect(demandOf([[6, 2]], audience), audience).toBe(usual)
    }
  })

  it('a room with clients sells more beside a find, once, and the ledger, the quote and the sheets all say so', () => {
    const place: Place = { ...BARE, finds: { ...FINDS, effect: { mood: 8, salesPercent: 150 } } }
    const finds: Parameters<typeof withHeaps>[0] = [[6, 2, 'fresco'], [14, 2, 'vault']]
    const clientsOf = (heaps: Parameters<typeof withHeaps>[0]) => {
      const simulation = withHeaps(heaps, [lift(20, 0, 5), room('cafe', 10, 2)], { place })
      const { world } = simulation
      const cafe = world.building.rooms.at(-1)!
      const quoted = withHeaps(heaps, [], { place }).quote(room('cafe', 10, 2)).touched
      const usual = ROOMS.cafe.income
      runTo(simulation, 1, at(20))
      expect(cafe.clientsToday).toBeGreaterThan(10)
      expect(cafe.revenueToday).toBe(world.ledgers[0].clients)
      const more = cafe.revenueToday - cafe.clientsToday * usual
      runTo(simulation, 2, at(1))
      const { detail } = gameStatus(simulation, { kind: 'room', id: cafe.id }, 'none')
      const sheets = heaps.map((_, id) => gameStatus(simulation, { kind: 'heap', id }, 'none').detail)
      return { quoted, more, share: more / (cafe.clientsYesterday * usual), detail, sheets }
    }
    const none = clientsOf([])
    expect([none.quoted, none.more]).toEqual([undefined, 0])
    expect(none.detail).toMatchObject({ touchedYesterday: 0 })
    for (const heaps of [finds.slice(0, 1), finds]) {
      const { quoted, more, share, detail, sheets } = clientsOf(heaps)
      expect(quoted).toMatchObject({ findMood: 8, moreSales: 50 })
      expect(share).toBe(0.5)
      expect(detail).toMatchObject({ touchedYesterday: more, touched: { moreSales: 50 } })
      for (const sheet of sheets) expect(sheet).toMatchObject({ neighbours: 1, shops: 1, moreSalesYesterday: more })
    }
  })

  it('a find may reach farther than the rubble: the quote, the rooms, the sheets and the heaps all count the same ones', () => {
    const place: Place = { ...BARE, finds: { ...FINDS, effect: { cells: 6, mood: 8, salesPercent: 150 } } }
    const heaps: Parameters<typeof withHeaps>[0] = [[14, 2, 'fresco'], [28, 2]]
    // The first and the last ones have one cell in its reach. The heap has its own neighbours: right beside it.
    const near = [room('cafe', 5, 2), room('office', 9, 2), room('cafe', 23, 2)]
    const far = [room('cafe', 1, 2), room('cafe', 14, 3), room('cafe', 14, 1), room('office', 8, 3), room('cafe', 32, 2)]
    const simulation = withHeaps(heaps, [lift(20, 0, 5), ...near, ...far], { place })
    const { rooms } = simulation.world.building
    const touchedOf = (from: number, count: number) => rooms.slice(-(near.length + far.length)).slice(from, from + count).map(({ touched }) => touched)
    expect(touchedOf(0, near.length)).toEqual(near.map(() => ({ heaps: 0, finds: ['fresco'] })))
    expect(touchedOf(near.length, far.length)).toEqual([...far.slice(1).map(() => undefined), { heaps: 1, finds: [] }])
    for (const [commands, touched] of [[near, { finds: ['fresco'], findMood: 8 }], [[...far.slice(0, 4), room('cafe', 4, 2)], undefined]] as const) {
      for (const command of commands) {
        const quoted = withHeaps(heaps, [], { place }).quote(command as BuildCommand).touched
        if (touched) expect(quoted).toMatchObject(touched)
        else expect(quoted).toBeUndefined()
      }
    }
    expect(gameStatus(simulation, { kind: 'heap', id: 0 }, 'none').detail).toMatchObject({ kind: 'find', neighbours: 3, shops: 2 })
    expect(buildingView(simulation).heaps!.map(({ neighbours }) => neighbours)).toEqual([3, 1])
    // Hidden under its heap, it says nothing yet.
    const hidden = withHeaps([[14, 2]], near, { place })
    heapsOf(hidden)[0].find = 'fresco'
    hidden.refresh()
    expect(buildingView(hidden).heaps!.map(({ neighbours }) => neighbours)).toEqual([0])
    expect(hidden.apply(clear(0))).toBeUndefined()
    hidden.refresh()
    expect(buildingView(hidden).heaps!.map(({ neighbours }) => neighbours)).toEqual([3])
  })

  it('a find changes neither a rent nor the price of a night', () => {
    const place: Place = { ...BARE, finds: { ...FINDS, effect: { mood: 0, salesPercent: 150 } } }
    const rooms = [lift(20, 0, 5), room('office', 10, 2), room('hotelRoom', 10, 3)]
    const play = (heaps: Parameters<typeof withHeaps>[0]) => {
      const simulation = withHeaps(heaps, rooms, { place })
      expect(withHeaps(heaps, [], { place }).quote(room('office', 10, 2)).touched?.moreSales).toBeUndefined()
      runTo(simulation, 2, at(12))
      const [today, yesterday] = simulation.world.ledgers
      return [today, yesterday, simulation.world.building.rooms.map(({ touchedToday }) => touchedToday)]
    }
    expect(play([[6, 2, 'fresco'], [6, 3, 'vault']])).toEqual(play([]))
  })

  it('a room that nobody pays for touches nothing, and a tall one touches on each of its floors', () => {
    const simulation = withHeaps([[6, 2], [6, 3], [14, 3], [10, 4], [14, 4]], [], { star: 3 })
    expect(simulation.quote(room('janitor', 10, 2)).touched).toBeUndefined()
    expect(simulation.quote(room('duplex', 10, 2)).touched).toMatchObject({ heaps: 3, rubbleMood: -9 })
    const neighboursWith = (command: Command) => {
      const each = withHeaps([[6, 2], [6, 3], [14, 3], [10, 4], [14, 4]], [command], { star: 3 })
      return buildingView(each).heaps!.map(({ neighbours }) => neighbours)
    }
    expect(neighboursWith(room('janitor', 10, 2))).toEqual([0, 0, 0, 0, 0])
    expect(neighboursWith(room('office', 10, 3))).toEqual([0, 1, 1, 0, 0])
    expect(neighboursWith(room('duplex', 10, 2))).toEqual([1, 1, 1, 0, 0])
  })
})

describe('finds', () => {
  const cellsIn = (simulation: Simulation, heap: Heap) => wallsOf(simulation.world.building, 0).width > heap.x

  it('are as many as the place says, some in each building, and one near the entrance', () => {
    const spread = new Set<string>()
    for (let seed = 1; seed <= 40; seed++) {
      const simulation = inPlace(RUINS, [], { seed })
      const heaps = heapsOf(simulation)
      const hidden = heaps.filter(({ find }) => find)
      expect(hidden).toHaveLength(FINDS.count)
      expect(hidden.filter((heap) => cellsIn(simulation, heap)).length).toBeGreaterThanOrEqual(FINDS.minPerOutline)
      expect(hidden.filter((heap) => !cellsIn(simulation, heap)).length).toBeGreaterThanOrEqual(FINDS.minPerOutline)
      // The hall is at x 5 on the ground floor, the rest of it is free: the nearest heaps are at x 0, or right above and below.
      expect(hidden.some(({ x, level }) => x < 20 && Math.abs(level - 1) <= 1), String(seed)).toBe(true)
      expect(heaps.some(isKeptFind)).toBe(false)
      spread.add(hidden.map(({ x, level }) => `${x} ${level}`).join())
    }
    expect(spread.size).toBeGreaterThan(35)
    const all = inPlace({ ...RUINS, finds: { ...FINDS, count: 9_999 } })
    expect(heapsOf(all).every(({ find }) => find !== undefined && FIND_KINDS.includes(find))).toBe(true)
  })

  it('nothing tells where they are before they are uncovered', () => {
    const simulation = inPlace(RUINS)
    const told = () => JSON.stringify([buildingView(simulation), gameStatus(simulation, { kind: 'heap', id: heapsOf(simulation).findIndex(({ find }) => find) }, 'none')])
    expect(told()).not.toMatch(/"find":"/)
    expect(gameStatus(simulation, { kind: 'heap', id: 0 }, 'none').detail).toBeUndefined()
    const id = heapsOf(simulation).findIndex(({ find }) => find)
    simulation.apply(clear(id))
    expect(simulation.world.events.at(-1)).toEqual({ type: 'cleared', heap: id, find: heapsOf(simulation)[id].find })
    expect(buildingView(simulation).heaps!.filter(({ find }) => find).map((heap) => heap.id)).toEqual([id])
  })

  it('stay where they are until they are given up, always for the same amount', () => {
    for (const star of [1, LAST_STAR]) {
      const simulation = inPlace(RUINS, [], { star })
      const { world } = simulation
      const { building } = world
      const id = heapsOf(simulation).findIndex(({ find, level }) => find && level > building.groundLevel)
      const { x, level, find } = heapsOf(simulation)[id]
      const office = room('office', x, building.toFloor(level))
      expect(simulation.quote(office).error).toBe('rubble')
      simulation.apply(clear(id))
      expect(simulation.quote(office).error, 'nothing is built in its place').toBe('occupied')
      expect(gameStatus(simulation, { kind: 'heap', id }, 'none').detail).toEqual({ kind: 'find', id, find, floor: building.toFloor(level), gift: FINDS.gift, neighbours: 0, shops: 0, moreSalesYesterday: 0 })
      expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
      // Even without a penny.
      world.money = -20_000
      expect(simulation.apply(clear(id))).toBeUndefined()
      expect([world.money, world.ledgers[0].rewards]).toEqual([FINDS.gift - 20_000, FINDS.gift])
      expect(world.events.at(-1)).toEqual({ type: 'findGiven', heap: id })
      expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
      expect(simulation.apply(clear(id))).toBe('invalid-target')
      world.money = 1_000_000
      expect(simulation.quote(office).error).toBeUndefined()
    }
  })

  it('may be worth nothing to the town, and none has to be near the entrance', () => {
    const simulation = inPlace({ ...RUINS, finds: { ...FINDS, gift: 0, nearEntrance: 0 } })
    const { world } = simulation
    expect(heapsOf(simulation).filter(({ find }) => find)).toHaveLength(FINDS.count)
    const id = heapsOf(simulation).findIndex(({ find }) => find)
    simulation.apply(clear(id))
    const { money } = world
    expect(simulation.apply(clear(id))).toBeUndefined()
    expect([isKeptFind(heapsOf(simulation)[id]), world.money, world.events.at(-1)]).toEqual([false, money, { type: 'findGiven', heap: id }])
    expect(simulation.apply(clear(id))).toBe('invalid-target')
  })

  it('are drawn from the seed, and change nothing else in the game', () => {
    const upstairs = [lift(50, 0, 6), ...[3, 4, 5].flatMap((floor) => [room('apartment', 54, floor), room('office', 60, floor)]), room('cafe', 54, 6), room('janitor', 60, 6)]
    /** The new tower grows over rubble in its cellar only: no room touches any. */
    const free = [{ x: 45, width: 45, bottom: 0, top: 0 }]
    const play = (changes: Partial<Place>, seed = 3) => {
      const simulation = inPlace({ ...RUINS, ...changes, rubble: { ...RUBBLE, free } }, upstairs, { seed })
      runTo(simulation, 4, at(12))
      return simulation
    }
    const [none, some, many, other] = [play({ finds: undefined }), play({}), play({ finds: { ...FINDS, count: 20 } }), play({}, 4)]
    const digest = ({ world }: Simulation) => [world.money, world.rng.state[0], world.people.count, world.reviews.length, world.stats]
    expect([digest(some), digest(many)]).toEqual([digest(none), digest(none)])
    const placesOf = (simulation: Simulation) => heapsOf(simulation).filter(({ find }) => find).map(({ x, level }) => [x, level])
    expect(placesOf(some)).toEqual(placesOf(play({})))
    expect(placesOf(some)).not.toEqual(placesOf(other))
  })
})

test('a game with rubble goes on from a save as if it had never stopped', () => {
  const simulation = inPlace(RUINS, [lift(20, 0, 6)])
  for (let id = 0; id < heapsOf(simulation).length; id++) if (id % 3 > 0) expect(simulation.apply(clear(id))).toBeUndefined()
  const { building } = simulation.world
  for (let floor = 1; floor <= 6; floor++) for (let x = 0; x < 37; x++) if (!simulation.quote(room('hotelRoom', x, floor)).error) simulation.apply(room('hotelRoom', x, floor))
  simulation.refresh()
  expect(building.rooms.some(({ touched }) => touched?.finds.length)).toBe(true)
  const given = heapsOf(simulation).findIndex(isKeptFind)
  simulation.apply(clear(given))
  runTo(simulation, 1, at(18))
  const copy = copyOf(simulation)
  expect(copy.hash()).toBe(simulation.hash())
  copy.world.adoptPlace()
  expect(copy.world.config.place.rubble!.free, 'its stairwells stay where they were').toEqual(RUINS.rubble!.free)
  copy.world.config = simulation.world.config
  const rubble = heapsOf(simulation).findIndex((heap) => isRubble(heap) && heap.find)
  for (const each of [simulation, copy]) {
    const { x, level } = heapsOf(each)[rubble]
    expect(each.quote(room('cafe', x, building.toFloor(level))).error).toBe('rubble')
    expect(each.apply(clear(rubble))).toBeUndefined()
    runTo(each, 3, at(13))
  }
  expect(copy.hash()).toBe(simulation.hash())
  expect(buildingView(copy)).toEqual(buildingView(simulation))
})

test('in a building that takes no other floor, a quote tells the free cells that would be left', () => {
  const simulation = inPlace(RUINS)
  // The hall stands at x 5: 25 cells beside it on the ground floor, and 2 for the stairwell on each of the seven others.
  const free = 25 + 7 * 2
  expect(simulation.quote(lift(20, 0, 4)).cellsLeft).toBe(free - 5 * SHAFTS.standard.width)
  expect(simulation.quote(room('cafe', 30, 0)).cellsLeft).toBe(free - ROOMS.cafe.width)
  expect(simulation.quote({ type: 'buildStairs', x: 20, floor: 0 }).cellsLeft).toBe(free)
  expect(simulation.quote(room('cafe', 60, 1)).cellsLeft, 'the other one grows').toBeUndefined()
  simulation.apply(lift(20, 0, 4))
  expect(simulation.quote({ type: 'resizeShaft', shaft: 0, bottom: -1, top: 6 }).cellsLeft).toBe(free - 8 * SHAFTS.standard.width)
  expect(simulation.quote({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 2 }).cellsLeft).toBe(free - 3 * SHAFTS.standard.width)
  const id = heapAt(simulation, 0, 1)
  const { width } = heapsOf(simulation)[id]
  delete heapsOf(simulation)[id].find
  simulation.apply(clear(id))
  expect(simulation.quote(room('cafe', 30, 0)).cellsLeft).toBe(free - 5 * SHAFTS.standard.width + width - ROOMS.cafe.width)
})

test('the display receives what stands, what it costs, and how far each building is cleared', () => {
  const simulation = inPlace(RUINS)
  const { world } = simulation
  const view = buildingView(simulation)
  expect(view.heaps).toHaveLength(heapsOf(simulation).length)
  expect(view.heaps![7]).toMatchObject({ id: 7, x: heapsOf(simulation)[7].x, cost: clearingCost(world, heapsOf(simulation)[7]), neighbours: 0 })
  expect(view.clearedPercent).toEqual([0, 0])
  expect(view.freeAtStart![0]).toEqual({ x: 20, width: 2, bottom: 0, top: 7 })
  heapsOf(simulation).forEach(({ x }, id) => {
    if (x < 45) simulation.apply(clear(id))
  })
  const after = buildingView(simulation)
  expect(after.clearedPercent).toEqual([100, 0])
  expect(after.heaps!.filter(({ x }) => x < 45).every(({ find, cost }) => find && cost === -FINDS.gift)).toBe(true)
  // Elsewhere, the display hears nothing about it.
  const { heaps, clearedPercent, freeAtStart } = buildingView(inPlace(PLACES.city))
  expect([heaps, clearedPercent, freeAtStart]).toEqual([undefined, undefined, undefined])
})

describe('Odette', () => {
  const notesOf = (place: Place) => {
    const simulation = Simulation.create({ ...defaultConfig(3), place })
    const notes = []
    for (let note = simulation.world.guide!.note; note; note = simulation.world.guide!.note) {
      notes.push(note)
      simulation.apply({ type: 'guide', action: 'closeNote' })
    }
    return notes
  }

  it('begins with the rubble, then with what it hides, where there is some', () => {
    expect([notesOf(RUINS), notesOf(ORDINARY), notesOf({ ...RUINS, rubble: undefined })]).toEqual([['rubble', 'finds'], ['rubble'], []])
  })

  it('has a place kept for the great project from the fourth star on, where nothing goes higher', () => {
    const isTold = (outlines: Outline[], star: number) => {
      const simulation = Simulation.create({ ...defaultConfig(3), star, place: { ...RUINS, outlines } })
      const { guide } = simulation.world
      guide!.step = GUIDE_STEPS.length
      for (let news = 0; news < 9; news++) simulation.apply({ type: 'guide', action: 'closeNote' })
      return guide!.told.includes('keepPlace')
    }
    expect([isTold([OLD], 3), isTold([OLD], 4), isTold([OLD, NEW], 4)]).toEqual([false, true, false])
  })
})

describe.each(PLACE_IDS.filter((id) => PLACES[id].rubble))('the rubble of a place of the game, %s', (id) => {
  const place = PLACES[id]
  const { outlines, finds, rubble } = place
  const start = (seed: number) => Simulation.create({ ...defaultConfig(seed, id), maxPeople: 10 })

  it('an elevator goes from the bottom to the top of each building at once, and the hall has place around it', () => {
    const { building } = start(1).world
    outlines!.forEach((outline, index) => {
      const free = Array.from({ length: outline.width - 1 }, (_, cell) => lift(outline.x + cell, -outline.basements, outline.floors)).filter((command) => !building.check(command))
      expect(free, String(index)).toHaveLength(1)
      // Against a wall: the rest of each floor is left for wide rooms.
      expect([outline.x, outline.x + outline.width - 2]).toContain((free[0] as { x: number }).x)
    })
    const beside = Array.from({ length: 205 }, (_, x) => x).filter((x) => building.isCellFree(x, building.groundLevel) && x > place.hallX && x < 125)
    expect(beside).toHaveLength(18)
    expect(building.heaps!.length).toBeGreaterThan(360)
    expect(building.heaps!.length).toBeLessThan(420)
    expect(finds!.count).toBeGreaterThanOrEqual(finds!.minPerOutline * outlines!.length)
    expect(rubble!.free.every((area) => outlines!.some((outline) => area.x >= outline.x && area.x + area.width <= outline.x + outline.width))).toBe(true)
  })

  it('to dig only to sell loses money in each building, except for the find near the entrance', () => {
    const games = 1_000
    const home = outlines!.findIndex(({ x, width }) => place.hallX >= x && place.hallX < x + width)
    /** Cheapest heap first: what is left when each find comes, then once all is cleared. */
    const nets = outlines!.map(() => new Map<number, number>())
    let nearEntrance = 0
    for (let seed = 1; seed <= games; seed++) {
      const { world } = start(seed)
      outlines!.forEach(({ x, width }, index) => {
        const own = world.building.heaps!.filter((heap) => heap.x >= x && heap.x < x + width).map((heap) => ({ cost: clearingCost(world, heap), find: heap.find })).sort((one, other) => one.cost - other.cost)
        const found = own.filter(({ find }) => find).length
        expect(found).toBeGreaterThanOrEqual(finds!.minPerOutline)
        // Under one cell chosen at random, no cell is worth its price.
        if (index !== home) expect((found * finds!.gift) / world.building.heaps!.filter((heap) => heap.x >= x && heap.x < x + width).reduce((sum, heap) => sum + heap.width, 0)).toBeLessThan(rubble!.costPerCell)
        let [net, count] = [0, 0]
        for (const { cost, find } of own) {
          net -= cost
          if (!find) continue
          net += finds!.gift
          count++
          nets[index].set(count, (nets[index].get(count) ?? 0) + net / games)
        }
      })
      const near = world.building.heaps!.filter((heap) => Math.abs(heap.x + heap.width / 2 - world.building.entranceX) < 8 && Math.abs(heap.level - world.building.groundLevel) <= 2)
      if (near.some(({ find }) => find)) nearEntrance++
    }
    nets.forEach((byCount, index) => {
      for (const [count, net] of byCount) if (!(index === home && count === 1)) expect(net, `building ${index}, ${count} finds`).toBeLessThan(0)
    })
    expect(nearEntrance).toBe(games)
  })
})

it('a room keeps its usual price beside rubble', () => {
  const simulation = withHeaps([[6, 2]], [], { star: 2 })
  expect(simulation.quote(room('office', 10, 2)).cost).toBe(worksPrice(ROOMS.office.cost, 2))
  const { rooms } = simulation.world.building as { rooms: Room[] }
  expect(rooms[0].touched).toBeUndefined()
})
