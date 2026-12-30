import { describe, expect, it, test } from 'vitest'
import { STAR_RULES } from '../src/data/balance.ts'
import { ROOMS, SHAFTS, SLAB_COST_PER_CELL, type RoomType, type ShaftKind } from '../src/data/catalog.ts'
import { GUIDE_GOALS, guideStepIndex } from '../src/data/guide.ts'
import { PLACES, PLACE_IDS, type Outline, type Place } from '../src/data/places.ts'
import type { BuildCommand, Command } from '../src/sim/commands.ts'
import { worksPrice } from '../src/sim/economy.ts'
import { createGoal } from '../src/sim/goals.ts'
import { guideView } from '../src/sim/guide.ts'
import { groundHalls } from '../src/sim/hall.ts'
import { zoneAt } from '../src/sim/outlines.ts'
import { PersonState, Role, UNITS_PER_CELL } from '../src/sim/people.ts'
import { starConditions } from '../src/sim/progress.ts'
import { openTrouble } from '../src/sim/requests.ts'
import { Rng } from '../src/sim/rng.ts'
import { Router, WALK_UNITS_PER_TICK } from '../src/sim/routing.ts'
import { saveWorld } from '../src/sim/save.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { currentNoise } from '../src/sim/survey.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import type { Traffic } from '../src/sim/traffic.ts'
import type { World, WorldConfig } from '../src/sim/world.ts'
import { isAreaFree, isRoomPlaceFree } from '../src/ui/building.ts'
import { floorToRaise } from '../src/ui/guide/spots.ts'
import { cutOffWarning, isPlaceReached, legsFromGround } from '../src/ui/reach.ts'
import { findEnd } from '../src/ui/shaftResizer.ts'
import { buildingView } from '../src/worker/writeStatus.ts'
import { copyOf, newTower, room, run, runTo } from './towers.ts'

/** Invented places: none of these tests knows a place of the game. */
const placeOf = (hallX: number, outlines: Outline[]): Place => ({
  ...PLACES.sea, hasSeasons: false, hallX, outlines,
  width: outlines.at(-1)!.x + outlines.at(-1)!.width, floors: Math.max(...outlines.map(({ floors }) => floors)) + 1, basements: Math.max(...outlines.map(({ basements }) => basements)),
})

/** Two new towers, with a street of ten cells between them. */
const TWINS = placeOf(5, [{ x: 0, width: 40, floors: 19, basements: 2, doorX: 12 }, { x: 50, width: 50, floors: 8, basements: 1, doorX: 90 }])
/** An old building that takes no other floor, beside a tower that grows. */
const MIXED = placeOf(40, [
  { x: 0, width: 30, floors: 12, basements: 2, doorX: 15, standing: { bottom: -1, top: 6 }, isFixed: true },
  { x: 36, width: 64, floors: 29, basements: 2, doorX: 45 },
])
const LIFT_OF_START = { kind: 'standard', x: 20, bottom: 0, top: 5, cars: 2 } as const
const FURNISHED = placeOf(5, [{
  x: 0, width: 60, floors: 9, basements: 0, doorX: 10, standing: { bottom: 0, top: 5 },
  rooms: [{ room: 'office', x: 22, floor: 3 }, { room: 'cafe', x: 22, floor: 1 }], shafts: [LIFT_OF_START],
}])

const lift = (x: number, bottom: number, top: number, kind: ShaftKind = 'standard'): Command & BuildCommand => ({ type: 'buildShaft', kind, x, bottom, top, cars: 2 })
const flight = (x: number, floor: number): Command & BuildCommand => ({ type: 'buildStairs', x, floor })
const inPlace = (place: Place, commands: Command[] = [], options: Partial<WorldConfig> = {}) => newTower(commands, { place, ...options })
const errorOf = (simulation: Simulation, command: BuildCommand) => simulation.quote(command).error
const trafficOf = (simulation: Simulation) => (simulation as unknown as { traffic: Traffic }).traffic
const roomAt = ({ building }: World, x: number, floor: number) => building.rooms.find((each) => each.x === x && building.toFloor(each.level) === floor)!
const isMoving = (state: number) => ([PersonState.Walking, PersonState.Waiting, PersonState.Riding, PersonState.Climbing] as number[]).includes(state)

test('each place describes buildings that fit on its ground, one after another, with a street between them', () => {
  for (const { id, width, floors, basements, hallX, outlines = [] } of PLACE_IDS.map((each) => PLACES[each])) {
    outlines.forEach((outline, index) => {
      const next = outlines[index + 1]?.x ?? width + 1
      expect(outline.x >= 0 && outline.x + outline.width < next, `${id} ${index}`).toBe(true)
      expect(outline.floors < floors && outline.basements <= basements, `${id} ${index}`).toBe(true)
      expect(outline.doorX >= outline.x && outline.doorX < outline.x + outline.width, `${id} ${index}`).toBe(true)
      const { bottom, top } = outline.standing ?? { bottom: 0, top: 0 }
      expect(bottom >= -outline.basements && bottom <= 0 && top >= 0 && top <= outline.floors, `${id} ${index}`).toBe(true)
    })
    if (outlines.length > 0) expect(outlines.some(({ x, width: cells }) => hallX >= x && hallX + ROOMS.hall.width <= x + cells), id).toBe(true)
  }
})

describe('two new towers side by side', () => {
  it('nothing leaves the walls, and nothing goes from one to the other', () => {
    const simulation = inPlace(TWINS, [], { star: 5 })
    const refused: BuildCommand[] = [
      room('cafe', 42, 0), room('office', 38, 1), room('office', 48, 1), flight(39, 1), lift(39, 0, 3), lift(44, 0, 3), room('office', 60, 9), lift(60, 0, 9), flight(60, 8), room('parking', 60, -2),
    ]
    for (const command of refused) expect(errorOf(simulation, command), JSON.stringify(command)).toBe('outside-walls')
    for (const command of [room('office', 98, 1), room('office', 10, 20), lift(20, -3, 2)]) expect(errorOf(simulation, command), JSON.stringify(command)).toBe('out-of-bounds')
    for (const command of [room('office', 36, 1), room('office', 50, 8), room('office', 10, 19), lift(98, -1, 8)]) expect(errorOf(simulation, command), JSON.stringify(command)).toBeUndefined()
    simulation.apply(lift(60, 0, 8))
    expect(simulation.quote({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 9 }).error).toBe('outside-walls')
  })

  it('each one pays for its own floors, and none crosses the street', () => {
    const simulation = inPlace(TWINS, [room('office', 10, 1)])
    const { building, star } = simulation.world
    // The hall is in the other tower: this one starts from the bare ground.
    const { cost } = simulation.quote(room('office', 60, 2))
    expect(cost).toBe(worksPrice(ROOMS.office.cost + 2 * ROOMS.office.width * SLAB_COST_PER_CELL, star))
    expect(simulation.apply(room('office', 60, 2))).toBeUndefined()
    const spans = [0, 1, 2, 3].map((floor) => building.spansAt(building.toLevel(floor)))
    expect(spans).toEqual([[{ start: 5, end: 15 }, { start: 60, end: 64 }], [{ start: 10, end: 14 }, { start: 60, end: 64 }], [{ start: 60, end: 64 }], []])
    expect(buildingView(simulation).spans[building.toLevel(1)]).toEqual(spans[1])
  })

  it('a shortened elevator only takes the bare floors of its own tower', () => {
    const simulation = inPlace(TWINS, [lift(20, 0, 7), lift(60, 0, 7)])
    const { building } = simulation.world
    expect(simulation.apply({ type: 'resizeShaft', shaft: 1, bottom: 0, top: 3 })).toBeUndefined()
    expect(building.spansAt(building.toLevel(5))).toEqual([{ start: 20, end: 22 }])
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(building.spansAt(building.toLevel(5))).toEqual([{ start: 20, end: 22 }, { start: 60, end: 62 }])
  })

  it('an elevator only serves its own tower', () => {
    const simulation = inPlace(TWINS, [lift(20, 0, 7), room('office', 22, 5), room('office', 60, 5), room('cafe', 64, 0)])
    simulation.refresh()
    expect(simulation.world.building.rooms.map(({ isReachable }) => isReachable)).toEqual([true, true, false, true])
    expect([simulation.quote(room('office', 70, 3)).cutOffRooms, simulation.quote(room('office', 26, 3)).cutOffRooms]).toEqual([1, 0])
    simulation.apply(lift(80, 0, 5))
    simulation.refresh()
    expect(simulation.world.building.rooms.every(({ isReachable }) => isReachable)).toBe(true)
  })

  it('an undone construction leaves no floor behind', () => {
    const simulation = inPlace(TWINS, [lift(60, 0, 3)])
    const { money, building } = simulation.world
    const [starts, ends] = [[...building.slabStart], [...building.slabEnd]]
    expect(simulation.apply(room('office', 70, 4))).toBeUndefined()
    expect(simulation.apply({ type: 'undo' })).toBeUndefined()
    expect(simulation.world.money).toBe(money)
    expect([[...building.slabStart], [...building.slabEnd]]).toEqual([starts, ends])
  })
})

describe('a fixed building beside a tower that grows', () => {
  it('its floors are free, and it takes no other one', () => {
    const simulation = inPlace(MIXED)
    const { building, star } = simulation.world
    expect(building.spansAt(building.toLevel(6))).toEqual([{ start: 0, end: 30 }])
    expect(building.spansAt(building.toLevel(7))).toEqual([])
    expect(simulation.quote(room('office', 4, 6)).cost).toBe(worksPrice(ROOMS.office.cost, star))
    for (const command of [room('office', 4, 7), lift(4, 0, 7), flight(4, 6), lift(4, -2, 3)]) expect(errorOf(simulation, command), JSON.stringify(command)).toBe('outside-walls')
    expect(errorOf(simulation, room('office', 40, 7))).toBeUndefined()
    expect(simulation.apply(lift(4, 0, 6))).toBeUndefined()
    expect(simulation.apply({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 2 })).toBeUndefined()
    expect(building.spansAt(building.toLevel(6)), 'the old floors stay').toEqual([{ start: 0, end: 30 }])
  })

  it('goes on from a save as if it had never stopped', () => {
    const rooms = [1, 3, 5].flatMap((floor) => [room('apartment', 8, floor), room('office', 18, floor), room('apartment', 60, floor)])
    const simulation = inPlace(MIXED, [lift(4, 0, 6), lift(50, 0, 8), ...rooms, room('cafe', 64, 1), room('janitor', 14, 2)])
    runTo(simulation, 1, at(13))
    const copy = copyOf(simulation)
    expect(copy.hash()).toBe(simulation.hash())
    copy.world.adoptPlace()
    // The walls of a game stay the ones it was started with.
    expect(copy.world.config.place).toMatchObject({ outlines: MIXED.outlines, width: MIXED.width })
    copy.world.config = simulation.world.config
    for (const each of [simulation, copy]) {
      expect(each.apply(room('office', 24, 6))).toBeUndefined()
      expect(errorOf(each, room('office', 24, 7))).toBe('outside-walls')
      runTo(each, 2, at(14))
    }
    expect(copy.hash()).toBe(simulation.hash())
    expect(saveWorld(copy.world).building).toEqual(saveWorld(simulation.world).building)
  })
})

describe('a place that starts with rooms and an elevator', () => {
  it('has them from the first minute, for nothing, after the entrance', () => {
    const simulation = Simulation.create({ ...defaultConfig(3), place: FURNISHED })
    const { building, money, ledgers } = simulation.world
    expect(building.rooms.map(({ type, x, level }) => [type, x, building.toFloor(level)])).toEqual([['hall', 5, 0], ['office', 22, 3], ['cafe', 22, 1]])
    expect(building.shafts.map(({ kind, x, bottom, top, carCount: cars }) => ({ kind, x, bottom, top, cars }))).toEqual([LIFT_OF_START])
    expect([money, ledgers[0].construction]).toEqual([defaultConfig(3).money, 0])
    expect(simulation.apply({ type: 'undo' })).toBe('nothing-to-undo')
    expect(guideView(simulation.world)?.step, 'Odette sees the elevator').toBe('lift')
    runTo(simulation, 1, at(13))
    expect(building.rooms[1].occupants).toBeGreaterThan(0)
    expect(building.rooms[2].clientsYesterday + building.rooms[2].clientsToday).toBeGreaterThan(0)
    expect(guideView(simulation.world)?.step).not.toBe('lift')
    // It is an ordinary tower for the rest.
    expect(simulation.apply(room('office', 30, 6))).toBeUndefined()
  })

  it('refuses a start that cannot be built', () => {
    const [outline] = FURNISHED.outlines!
    const place = { ...FURNISHED, outlines: [{ ...outline, rooms: [{ room: 'office', x: 58, floor: 1 }] as const }] }
    expect(() => Simulation.create({ ...defaultConfig(3), place })).toThrow('office')
  })
})

describe('from one building to another', () => {
  /** The tops are three legs away from the street on each side: an elevator, then two flights. */
  const HIGH = [lift(20, 0, 4), flight(24, 4), flight(28, 5), lift(60, 0, 5), flight(64, 5), flight(68, 6)]
  const COMMANDS = [
    ...HIGH, room('apartment', 6, 6), room('apartment', 14, 6), room('cafe', 80, 7), room('restaurant', 86, 7), room('cafe', 70, 0), room('janitor', 80, 6), room('office', 54, 7),
  ]

  it('a trip with more legs than a single plan goes on from the street', () => {
    const simulation = inPlace(TWINS, COMMANDS, { star: 5 })
    const { world } = simulation
    const { people, building } = world
    runTo(simulation, 1, at(11))
    const cafe = roomAt(world, 80, 7)
    const from = roomAt(world, 14, 6)
    const person = world.addPerson(Role.Visitor, 0, cafe.id)
    const traffic = trafficOf(simulation)
    people.phase[person] = 4
    traffic.place(person, from)
    people.actAt(person, Number.MAX_SAFE_INTEGER)
    const direct = traffic.router.travelTicks(people, person, building.groundLevel, 60 * UNITS_PER_CELL)
    const whole = traffic.router.travelTicks(people, person, cafe.level, cafe.x * UNITS_PER_CELL)
    expect(whole).toBeGreaterThan(direct)
    expect(whole).toBeLessThan(Infinity)
    const { strandedTrips } = world.stats
    const inStreet = new Set<number>()
    traffic.sendTo(person, cafe.id)
    run(simulation, 200, () => {
      const x = people.x[person] / UNITS_PER_CELL
      if (x >= 40 && x < 50 && people.level[person] === building.groundLevel) inStreet.add(x)
    })
    expect(inStreet.size, 'crosses the street on foot').toBeGreaterThan(1)
    expect(world.stats.strandedTrips).toBe(strandedTrips)
    expect(cafe.clientsToday).toBeGreaterThan(0)
  })

  it('nobody is ever stranded, and nobody walks in the air', () => {
    const simulation = inPlace(TWINS, COMMANDS, { star: 5 })
    const { world } = simulation
    const { people, building } = world
    let crossings = 0
    runTo(simulation, 4, 0, () => {
      for (let person = 0; person < people.count; person++) {
        if (!isMoving(people.state[person])) continue
        const x = people.x[person] / UNITS_PER_CELL
        const isInStreet = x >= 40 && x < 50
        if (isInStreet && people.level[person] !== building.groundLevel) throw new Error(`in the air at ${x}, level ${people.level[person]}`)
        crossings += Number(isInStreet)
      }
    })
    expect(world.stats.strandedTrips).toBe(0)
    expect(crossings).toBeGreaterThan(100)
    expect(roomAt(world, 80, 7).clientsYesterday).toBeGreaterThan(0)
  })

  it('queues stay inside their building', () => {
    const offices = [1, 2, 3, 4, 5, 6].flatMap((floor) => [56, 60, 64, 68].map((x) => room('office', x, floor)))
    const simulation = inPlace(TWINS, [{ ...lift(52, 0, 6), cars: 1 } as Command, ...offices])
    const { people } = simulation.world
    let [longest, leftmost] = [0, Infinity]
    runTo(simulation, 2, at(12), () => {
      let waiting = 0
      for (let person = 0; person < people.count; person++) {
        if (people.state[person] !== PersonState.Waiting) continue
        waiting++
        leftmost = Math.min(leftmost, people.x[person])
      }
      longest = Math.max(longest, waiting)
    })
    expect(longest).toBeGreaterThan(8)
    expect(leftmost).toBe(50 * UNITS_PER_CELL)
  })

  it('everyone comes in and leaves by the door of the building they go to', () => {
    const simulation = inPlace(TWINS, [lift(20, 0, 4), lift(60, 0, 4), room('office', 26, 2), room('office', 66, 2), room('cafe', 70, 1), room('janitor', 76, 1)])
    const { world } = simulation
    const { people } = world
    const traffic = trafficOf(simulation)
    const doors = { in: new Set<string>(), out: new Set<string>() }
    const note = (way: 'in' | 'out', person: number) => {
      const role = people.role[person] === Role.Employee ? 'employee' : people.role[person] === Role.Visitor ? 'visitor' : 'staff'
      doors[way].add(`${role} of ${world.building.rooms[people.home[person]].x} by ${Math.floor(people.x[person] / UNITS_PER_CELL)}`)
    }
    // Where they are when they come in: before their first step.
    const { plan } = traffic.router
    traffic.router.plan = function (crowd, person, ...rest) {
      if (crowd.state[person] === PersonState.Outside) note('in', person)
      return plan.call(this, crowd, person, ...rest)
    }
    const wasWalking = new Set<number>()
    runTo(simulation, 2, at(12), () => {
      for (let person = 0; person < people.count; person++) {
        if (people.state[person] === PersonState.Outside && wasWalking.has(person)) note('out', person)
        if (people.state[person] === PersonState.Walking) wasWalking.add(person)
        else wasWalking.delete(person)
      }
    })
    const workers = ['employee of 26 by 12', 'employee of 66 by 90', 'staff of 5 by 12', 'staff of 70 by 90', 'staff of 76 by 90']
    // The only hall is in the first tower: visitors go through it before they cross the street.
    expect([...doors.in].sort()).toEqual([...workers, 'visitor of 70 by 12'])
    expect([...doors.out].sort()).toEqual(workers)
  })

  it('visitors take the hall that costs the least time, wait and walk', () => {
    const simulation = inPlace(TWINS, [lift(20, 0, 4), lift(60, 0, 4), room('hall', 80, 0), room('cafe', 70, 1), room('cafe', 26, 1)], { demandPercent: 0 })
    const { world } = simulation
    const { people, building } = world
    runTo(simulation, 1, at(9, 30))
    const [near, far] = [building.rooms[0], groundHalls(world)[1]]
    const hallFor = (cafeX: number) => {
      const person = world.addPerson(Role.Visitor, 0, roomAt(world, cafeX, 1).id)
      people.nextActionTick[person] = world.tick + 1
      for (let tick = 0; people.state[person] !== PersonState.InRoom && tick < 60; tick++) simulation.step()
      return people.destination[person]
    }
    expect([hallFor(70), hallFor(26)]).toEqual([far.id, near.id])
    // Crossing the street costs less than a long wait.
    far.deskFreeAt = world.tick + 28
    expect(hallFor(70)).toBe(near.id)
    const street = 60 * UNITS_PER_CELL / WALK_UNITS_PER_TICK
    far.deskFreeAt = world.tick + Math.floor(street / 4)
    expect(hallFor(70)).toBe(far.id)
  })
})

describe('what stays in a building', () => {
  const SHOPS = [lift(20, 0, 4), lift(60, 0, 4), room('cafe', 24, 2), room('cafe', 64, 2), room('office', 30, 2), room('office', 70, 2)]

  it('a power cut closes the floor of one building only', () => {
    const simulation = inPlace(TWINS, SHOPS)
    runTo(simulation, 1, at(12))
    const { world } = simulation
    const cafe = roomAt(world, 64, 2)
    openTrouble(world, trafficOf(simulation), 'powerCut', { room: cafe.id, level: cafe.level })
    const isClosed = (x: number) => roomAt(world, x, 2).closedUntil > world.tick
    expect([24, 30, 64, 70].map(isClosed)).toEqual([false, false, true, true])
    expect(simulation.apply(room('cafe', 76, 2))).toBeUndefined()
    expect(simulation.apply(room('cafe', 8, 2))).toBeUndefined()
    expect([8, 76].map(isClosed)).toEqual([false, true])
  })

  it('so does a loud floor, and the noise of a neighbour across a narrow street', () => {
    const simulation = inPlace(TWINS, SHOPS)
    const { world } = simulation
    simulation.refresh()
    const office = roomAt(world, 70, 2)
    const calm = currentNoise(world, roomAt(world, 30, 2))
    world.loudLevels.push({ level: office.level, until: Infinity, room: office.id })
    expect([currentNoise(world, office), currentNoise(world, roomAt(world, 30, 2))]).toEqual(['high', calm])

    const [left, right] = TWINS.outlines!
    const noiseWith = (street: number) => {
      const place = street === 0 ? placeOf(5, [{ ...left, width: 80 }]) : placeOf(5, [left, { ...right, x: 40 + street, doorX: 60 }])
      const narrow = inPlace(place, [room('cafe', 40 - ROOMS.cafe.width, 2), room('office', 40 + street, 2)])
      narrow.refresh()
      return narrow.world.building.rooms[2].noise
    }
    expect([noiseWith(0), noiseWith(1)]).toEqual(['medium', 'low'])
  })
})

describe('height', () => {
  it('the used floors of all the buildings add up for the fifth star', () => {
    const cafes = [1, 2, 3].flatMap((floor) => [room('cafe', 24, floor), room('cafe', 64, floor)])
    const simulation = inPlace(TWINS, [lift(20, 0, 7), lift(60, 0, 7), ...cafes, room('cafe', 64, 0), room('cafe', 72, 1), room('cafe', 64, 7)], { star: 4 })
    simulation.refresh()
    expect(starConditions(simulation.world).find(({ name }) => name === 'floors')).toMatchObject({ value: 7, goal: STAR_RULES[5].usedFloors })
  })

  it('an express elevator needs a building that has room for a hall upstairs', () => {
    const simulation = inPlace(TWINS, [], { star: 5 })
    expect(errorOf(simulation, lift(20, 0, 15, 'express'))).toBeUndefined()
    expect(errorOf(simulation, lift(60, 0, 7, 'express'))).toBe('invalid-target')
    expect(errorOf(simulation, room('hall', 60, 15))).toBe('outside-walls')
    for (const command of [lift(20, 0, 15, 'express'), room('hall', 6, 15), lift(30, 15, 18), room('office', 34, 17)] as const) expect(simulation.apply(command)).toBeUndefined()
    simulation.refresh()
    expect(simulation.world.building.rooms.at(-1)!.isReachable).toBe(true)
  })

  it('a hall upstairs only opens the changes of its own building', () => {
    const place = placeOf(5, [{ x: 0, width: 40, floors: 19, basements: 0, doorX: 9 }, { x: 45, width: 40, floors: 19, basements: 0, doorX: 60 }])
    const simulation = inPlace(place, [room('hall', 6, 15), lift(20, 0, 15, 'express'), lift(60, 0, 15, 'express'), lift(66, 0, 15), lift(68, 15, 18), room('office', 70, 17)], { star: 5 })
    const { building } = simulation.world
    simulation.refresh()
    expect(building.shafts.slice(0, 2).map(({ served }) => served[15])).toEqual([1, 0])
    expect(building.rooms.at(-1)!.isReachable).toBe(false)
    expect(simulation.apply(room('hall', 46, 15))).toBeUndefined()
    simulation.refresh()
    expect(building.rooms.at(-2)!.isReachable).toBe(true)
    expect(building.shafts[1].served[15]).toBe(1)
  })

  it('Odette never asks for more floors than the building of the elevator has', () => {
    const low = placeOf(5, [{ x: 0, width: 40, floors: 5, basements: 0, doorX: 9 }, { x: 45, width: 40, floors: 25, basements: 0, doorX: 60 }])
    const simulation = Simulation.create({ ...defaultConfig(3), place: low, money: 10_000_000 })
    const { world } = simulation
    simulation.apply(lift(20, 0, 3))
    world.guide!.step = guideStepIndex('stretch') - 1
    expect(simulation.apply({ type: 'guide', action: 'skip' })).toBeUndefined()
    expect(guideView(world)).toMatchObject({ step: 'stretch', progress: { value: 3, goal: 5 } })
    expect(floorToRaise(buildingView(simulation))).toBe(5)
    // In the high one, the step asks for as much as anywhere else.
    const other = copyOf(simulation)
    other.apply(lift(60, 0, 6))
    expect(guideView(other.world)?.progress?.goal ?? 0).toBeLessThanOrEqual(GUIDE_GOALS.tallEnough)
    expect(simulation.apply({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 5 })).toBeUndefined()
    expect(guideView(world)?.step).not.toBe('stretch')
    expect(floorToRaise(buildingView(simulation))).toBeUndefined()
  })

  it('nobody asks for a room higher than a building could hold it', () => {
    const highRoom = { kind: 'floor', room: 'hotelRoom', floor: 10 } as const
    const goalIn = (tops: number[], width: number) => {
      const outlines = tops.map((floors, index): Outline => ({ x: index * 60, width: index === 0 ? 40 : width, floors, basements: 0, doorX: index * 60 }))
      return createGoal(inPlace(placeOf(5, outlines)).world, highRoom, true)
    }
    expect([goalIn([9], 0), goalIn([10], 0), goalIn([4, 14], 12), goalIn([4, 14], 4)]).toEqual([undefined, { amount: 10 }, { amount: 10 }, undefined])
  })
})

describe('the interface and the simulation agree', () => {
  const TYPES = ['cafe', 'office', 'janitor', 'apartment', 'duplex', 'hall'] as const satisfies RoomType[]

  function randomTown(rng: Rng): Simulation {
    const place = placeOf(5, [
      { x: 0, width: 26, floors: 7, basements: 1, doorX: 8, standing: { bottom: -1, top: 5 }, isFixed: true }, { x: 28, width: 24, floors: 6, basements: 0, doorX: 30 }, { x: 53, width: 20, floors: 17, basements: 1, doorX: 60 },
    ])
    const simulation = inPlace(place, [], { star: 5 })
    const x = () => rng.between(-1, 72)
    for (let step = 0; step < 90; step++) {
      const floor = rng.between(-1, 7)
      const chance = rng.between(0, 9)
      if (chance < 3) simulation.apply(flight(x(), floor))
      else if (chance < 5) simulation.apply(lift(x(), floor, floor + rng.between(1, 4), (['standard', 'service'] as const)[rng.between(0, 1)]))
      else if (chance === 5) simulation.apply(lift(54 + rng.between(0, 8), 0, 15, 'express'))
      else simulation.apply(room(TYPES[rng.between(0, TYPES.length - 1)], x(), rng.between(0, 9) === 0 ? 15 : floor))
    }
    return simulation
  }

  it('on what is served, on what would be cut off, and on where rooms and elevators fit', () => {
    const rng = new Rng(5)
    let [served, unserved, warnings, walls] = [0, 0, 0, 0]
    for (let round = 0; round < 25; round++) {
      const simulation = randomTown(rng)
      const { building } = simulation.world
      const view = buildingView(simulation)
      const router = new Router(building)
      for (const type of ['office', 'janitor'] as const) {
        const legs = legsFromGround(view, type === 'janitor')
        for (const x of [2, 30, 60]) for (let level = 0; level < building.levels; level++) {
          const isServed = router.isReachable({ type, x, level })
          expect(legs[zoneAt(view, x, level)] !== undefined, `round ${round}, ${type}, ${x} ${level}`).toBe(isServed)
          if (isServed) served++
          else unserved++
        }
      }
      const reached = new Set(building.rooms.filter((each) => router.isReachable(each)).map(({ id }) => id))
      for (const target of [...view.shafts.map(({ id }) => ({ kind: 'shaft', id }) as const), ...view.rooms.slice(1).map(({ id }) => ({ kind: 'room', id }) as const)]) {
        const after = copyOf(simulation)
        expect(after.apply({ type: 'demolish', target })).toBeUndefined()
        const routerAfter = new Router(after.world.building)
        const isCutOff = [...reached].some((id) => !after.world.building.rooms[id].isDemolished && !routerAfter.isReachable(after.world.building.rooms[id]))
        expect(cutOffWarning(view, target) !== undefined, `round ${round}, ${target.kind} ${target.id}`).toBe(isCutOff)
        warnings += Number(isCutOff)
      }
      for (let floor = 1; floor < 18; floor++) for (let x = -1; x < 74; x++) {
        const quote = simulation.quote(room('office', x, floor))
        expect(isRoomPlaceFree(view, 'office', x, floor), `round ${round}, ${x} ${floor}`).toBe(!quote.error)
        if (!quote.error) expect(isPlaceReached(view, 'office', x, building.toLevel(floor)), `round ${round}, ${x} ${floor}`).toBe(quote.cutOffRooms === 0)
        expect(isAreaFree(view, x, SHAFTS.standard.width, floor, floor + 1), `round ${round}, elevator at ${x} ${floor}`).toBe(!building.check(lift(x, floor, floor + 1)))
        walls += Number(quote.error === 'outside-walls')
      }
    }
    expect(Math.min(served, unserved, walls)).toBeGreaterThan(50)
    expect(warnings, 'some demolitions cut rooms off').toBeGreaterThan(15)
  })

  it('on where an elevator that is pulled must stop', () => {
    const simulation = inPlace(MIXED, [lift(4, 0, 4), lift(50, 0, 4)])
    const view = buildingView(simulation)
    expect(findEnd(view.shafts[0], 'top', 12, view)).toEqual({ floor: 6, limit: 'Hors des murs.' })
    expect(findEnd(view.shafts[1], 'top', 12, view)).toEqual({ floor: 12 })
  })
})

test('a week in each invented place strands nobody', () => {
  const towers = [
    inPlace(TWINS, [lift(20, 0, 9), lift(60, 0, 8), ...[1, 2, 3, 4].flatMap((floor) => [room('office', 24, floor), room('apartment', 64, floor), room('hotelRoom', 30, floor)]), room('cafe', 80, 1), room('technical', 80, 0), room('janitor', 34, 1)], { star: 3 }),
    inPlace(MIXED, [lift(20, 0, 6), lift(60, 0, 8), ...[1, 2, 3, 4].flatMap((floor) => [room('office', 24, floor), room('apartment', 64, floor)]), room('cafe', 5, 1), room('janitor', 70, 1), room('technical', 5, 2)], { star: 3 }),
  ]
  for (const simulation of towers) {
    run(simulation, 7 * TICKS_PER_DAY)
    expect(simulation.world.stats.strandedTrips).toBe(0)
    expect(simulation.world.population).toBeGreaterThan(10)
    expect(copyOf(simulation).hash()).toBe(simulation.hash())
  }
})
