import { readFileSync } from 'node:fs'
import { describe, expect, it, test } from 'vitest'
import { CREW_SIZE, DIRTY_FROM } from '../src/data/balance.ts'
import { isCleanable } from '../src/sim/cleaning.ts'
import type { Command } from '../src/sim/commands.ts'
import { averageWaitYesterday } from '../src/sim/goals.ts'
import { NOBODY, PersonState, Role, isStaff } from '../src/sim/people.ts'
import { starConditions } from '../src/sim/progress.ts'
import { repairPlace, repairState, type RepairState } from '../src/sim/repairs.ts'
import type { Request } from '../src/sim/requestTypes.ts'
import { fromSaveFile, loadWorld, saveWorld, toSaveFile } from '../src/sim/save.ts'
import type { Shaft } from '../src/sim/shaft.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { tasksOf } from '../src/sim/tasks.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../src/sim/time.ts'
import type { World, WorldConfig } from '../src/sim/world.ts'
import { CLEANER_KIND, RoomFlag, Snapshot, TECHNICIAN_KIND, lookKind, lookPatience, lookState, packLook, type RoomDetail } from '../src/worker/protocol.ts'
import { writeSnapshot } from '../src/worker/writeSnapshot.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'

const room = (type: Extract<Command, { type: 'buildRoom' }>['room'], x: number, floor: number): Command => ({ type: 'buildRoom', room: type, x, floor })
const lift = (top: number, cars = 4, bottom = -1): Command => ({ type: 'buildShaft', kind: 'standard', x: 63, bottom, top, cars })
const service = (top: number, bottom = -1): Command => ({ type: 'buildShaft', kind: 'service', x: 41, bottom, top, cars: 2 })
const COLUMNS = [51, 55, 59, 65, 69]
/** Offices, flats and hotel rooms on both sides of the lift. */
const manyRooms = (from: number, to: number, columns = COLUMNS): Command[] => Array.from({ length: to - from + 1 }, (_, index) => from + index).flatMap((floor) =>
  columns.map((x, index) => room((['office', 'apartment', 'hotelRoom'] as const)[(floor + index) % 3], x, floor)))

function newTower(commands: Command[], options: Partial<WorldConfig> = {}): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(3, 'sea'), hasTutorial: false, demandPercent: 2_000, money: 1_000_000_000, star: 1, ...options })
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  return simulation
}

const run = (simulation: Simulation, ticks: number, watch: (world: World) => void = () => {}) => {
  for (let tick = 0; tick < ticks; tick++) {
    simulation.step()
    watch(simulation.world)
  }
}

const crewOf = ({ building }: World, type: 'janitor' | 'technical') => building.rooms.find((each) => each.type === type)!.crew!
const ridersOf = (shaft: Shaft) => Array.from({ length: shaft.carCount }, (_, car) => [...shaft.passengers.subarray(car * shaft.capacity, car * shaft.capacity + shaft.carLoad[car])]).flat()

function queueOf({ people }: World, shaft: Shaft): number[] {
  const queue: number[] = []
  for (const head of shaft.queueHead) for (let person = head; person !== NOBODY; person = people.nextInQueue[person]) queue.push(person)
  return queue
}

test('agents take the elevator with everybody, and fill a place in its cars', () => {
  const simulation = newTower([lift(8, 1), ...manyRooms(1, 8), room('janitor', 77, 0)])
  let rides = 0
  run(simulation, TICKS_PER_DAY * 3, ({ people, building }) => {
    const [shaft] = building.shafts
    const riders = ridersOf(shaft)
    if (!riders.some((person) => people.role[person] === Role.Cleaner)) return
    rides++
    expect(riders.length).toBe(shaft.carLoad[0])
    expect(riders.length).toBeLessThanOrEqual(shaft.capacity)
  })
  expect(rides).toBeGreaterThan(50)
})

test('only the staff takes a service elevator, and does when it is quicker', () => {
  const simulation = newTower([lift(12, 1), service(12), ...manyRooms(1, 12), room('janitor', 43, -1)])
  let rides = 0
  run(simulation, TICKS_PER_DAY * 4, (world) => {
    const [, own] = world.building.shafts
    const users = [...ridersOf(own), ...queueOf(world, own)]
    rides += users.length
    expect(users.every((person) => isStaff(world.people.role[person]))).toBe(true)
  })
  expect(rides).toBeGreaterThan(100)
  const { world } = simulation
  expect(world.stats.strandedTrips).toBe(0)
  const [, own] = world.building.shafts
  const publicWait = averageWaitYesterday(world)
  own.slotWait.fill(10_000)
  own.slotBoardings.fill(10)
  expect(averageWaitYesterday(world), 'its queues are nobody’s problem').toEqual(publicWait)
})

test('a room behind a service elevator is out of reach for the public, not for the staff', () => {
  const simulation = newTower([lift(4), service(8)])
  const { building } = simulation.world
  const cafe = room('cafe', 51, 8)
  const janitor = room('janitor', 55, 8)
  expect(simulation.quote(cafe as never)).toMatchObject({ cutOffRooms: 1 })
  expect(simulation.quote(janitor as never)).toMatchObject({ cutOffRooms: 0 })
  for (const command of [cafe, janitor, room('cafe', 51, 3)]) expect(simulation.apply(command)).toBeUndefined()
  let cleanings = 0
  run(simulation, TICKS_PER_DAY * 8, (world) => {
    if (world.tick % TICKS_PER_DAY === 0) cleanings += crewOf(world, 'janitor').jobs[1]
  })
  expect(building.rooms.slice(1).map(({ isReachable }) => isReachable)).toEqual([false, true, true])
  const served = (id: number) => simulation.world.establishments[`room:${id}`]?.attendance.some((count) => count > 0) ?? false
  expect([served(1), served(3)]).toEqual([false, true])
  expect(cleanings, 'they come down to the other one').toBeGreaterThan(2)
})

test('a service elevator is resized, skips floors, is undone and demolished like the others, and needs no maintenance', () => {
  const simulation = newTower([lift(6, 2), service(6)], { star: 3 })
  const { world } = simulation
  const [, own] = world.building.shafts
  expect(starConditions(world).find(({ name }) => name === 'maintenance')?.goal).toBe(2)
  expect(simulation.apply({ type: 'buildShaft', kind: 'service', x: 45, bottom: 0, top: 4, cars: 5 })).toBe('invalid-shaft')
  expect(simulation.apply({ type: 'resizeShaft', shaft: 1, bottom: 0, top: 20 })).toBeUndefined()
  expect(own.served[world.building.toLevel(20)]).toBe(1)
  expect(simulation.apply({ type: 'undo' })).toBeUndefined()
  expect(own.top).toBe(world.building.toLevel(6))
  expect(simulation.apply({ type: 'configureShaft', shaft: 1, cars: 3, skippedFloors: [2] })).toBeUndefined()
  expect([own.carCount, own.served[world.building.toLevel(2)]]).toEqual([3, 0])
  expect(simulation.apply({ type: 'demolish', target: { kind: 'shaft', id: 1 } })).toBeUndefined()
})

test('a well placed team does 40 rooms a day at least, clearly fewer from far away or behind a queue', () => {
  const roomsDone = (janitor: Command, cars: number, extra: Command[] = []) => {
    const simulation = newTower([lift(29, cars), ...extra, ...manyRooms(18, 28, [43, 47, ...COLUMNS, 73]), janitor])
    let rooms = 0
    run(simulation, TICKS_PER_DAY * 8 - simulation.tick, (world) => {
      if (world.tick % TICKS_PER_DAY === 0 && world.tick > TICKS_PER_DAY * 3) rooms += crewOf(world, 'janitor').jobs[1]
    })
    return rooms / 5
  }
  const close = roomsDone(room('janitor', 59, 17), 6)
  expect(close).toBeGreaterThanOrEqual(40)
  expect(roomsDone(room('janitor', 5, -1), 6)).toBeLessThan(close * 0.85)
  const downstairs = room('janitor', 59, 0)
  const behindQueues = roomsDone(downstairs, 2)
  expect(behindQueues).toBeLessThan(close * 0.85)
  expect(roomsDone(downstairs, 2, [service(29)]), 'a service elevator is worth its price').toBeGreaterThan(behindQueues * 1.15)
})

test('an older game with all its teams in the basement of a tall tower stays clean', () => {
  const simulation = new Simulation(loadWorld(fromSaveFile(readFileSync('sauvegardes/grand-projet.json', 'utf8')).data))
  let mostDirty = 0
  run(simulation, TICKS_PER_DAY * 15, ({ tick, building }) => {
    if (tick % 60 !== 0) return
    const rooms = building.rooms.filter(({ isDemolished }) => !isDemolished)
    mostDirty = Math.max(mostDirty, rooms.filter(({ dirt }) => dirt >= DIRTY_FROM).length / rooms.length)
  })
  expect(mostDirty).toBeLessThan(0.05)
})

test('agents never meet in a room, never wake a guest, and count nowhere among the inhabitants', () => {
  const simulation = newTower([lift(8), ...manyRooms(1, 8), room('cafe', 85, 0), room('janitor', 77, 0), room('janitor', 89, 0)])
  let cleanings = 0
  run(simulation, TICKS_PER_DAY * 4, (world) => {
    const { people, building, staff } = world
    const busy = staff.filter((person) => people.phase[person] > 0)
    expect(tasksOf(world, Role.Cleaner).size).toBe(busy.length)
    for (const person of busy) {
      const target = building.rooms[people.destination[person]]
      if (people.state[person] !== PersonState.InRoom || people.nextActionTick[person] !== world.tick + 16) continue
      cleanings++
      if (target.type === 'hotelRoom') expect(target.occupants).toBe(0)
      else if (target.type === 'office') expect(target.present).toBe(0)
      else if (target.type === 'apartment' && target.present > 0) expect(timeOfDay(world.tick)).toBeLessThan(at(18))
    }
  })
  expect(cleanings).toBeGreaterThan(60)
  const { world } = simulation
  expect(world.staff.length).toBe(CREW_SIZE.janitor * 2)
  const janitor = world.building.rooms.find(({ type }) => type === 'janitor')!
  expect([janitor.occupants, janitor.present, world.populations.every((value) => value < 41 * 6 + 60)]).toEqual([0, 0, true])
  const people = gameStatus(simulation, undefined, 'none').averageMood.reduce((sum, { count }) => sum + count, 0)
  const free = world.people.state.subarray(0, world.people.count).filter((state) => state === PersonState.Free).length
  expect(people).toBe(world.people.count - free - world.staff.length - 1)
})

test('without money for the upkeep, the agents stay in their room', () => {
  const simulation = newTower([lift(8), ...manyRooms(1, 4), room('janitor', 77, 0)])
  run(simulation, TICKS_PER_DAY * 2)
  run(simulation, TICKS_PER_DAY, (world) => (world.isCleaningUnpaid = true))
  expect(crewOf(simulation.world, 'janitor').jobs[0]).toBeLessThan(2)
  expect(simulation.world.building.rooms.some(({ dirt }) => dirt >= 80)).toBe(true)
})

test('a demolished room dismisses its team, and a full tower goes on without one', () => {
  const simulation = newTower([lift(8), ...manyRooms(1, 8), room('janitor', 77, 0)])
  const { world } = simulation
  run(simulation, TICKS_PER_DAY + at(10) - simulation.tick)
  const id = world.building.rooms.findIndex(({ type }) => type === 'janitor')
  expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id } })).toBeUndefined()
  run(simulation, 120)
  expect(world.staff).toEqual([])
  expect(world.building.rooms.every(({ present }) => present >= 0)).toBe(true)

  const full = newTower([lift(8), ...manyRooms(1, 8), room('janitor', 77, 0)], { maxPeople: 40 })
  run(full, TICKS_PER_DAY * 2)
  expect(full.world.staff.length).toBeLessThanOrEqual(CREW_SIZE.janitor)
})

const TROUBLED = [lift(12, 4), ...manyRooms(1, 12), room('technical', 81, 0)]

function waitFor(simulation: Simulation, template: Request['template']): Request {
  for (let check = 0; check < 6 * 24 * 60; check++) {
    const request = simulation.world.requests.find((other) => other.template === template)
    if (request) return request
    run(simulation, 10)
  }
  throw new Error(`no ${template}`)
}

test.each(['waterLeak', 'powerCut', 'brokenCar'] as const)('a technician ends a trouble for free: %s', (template) => {
  const simulation = newTower(TROUBLED, { star: 2 })
  const { world } = simulation
  const request = waitFor(simulation, template)
  const { expiresAt } = request
  const place = repairPlace(request)!
  const upkeep = world.ledgers[0].upkeep
  const states: RepairState[] = []
  while (world.requests.includes(request)) {
    const state = gameStatus(simulation, undefined, 'none').requests.find(({ id }) => id === request.id)!.repair!
    if (states.at(-1) !== state) states.push(state)
    simulation.step()
  }
  expect(states.slice(-2)).toEqual(['coming', 'repairing'])
  expect(states).not.toContain('nobody')
  expect(world.tick).toBeLessThan(expiresAt - 60)
  expect(world.ledgers[0].upkeep).toBe(upkeep)
  expect(world.building.shafts[0].brokenCars).toBe(0)
  if (place >= 0) expect(world.building.rooms[place].closedUntil).toBeLessThanOrEqual(world.tick)
  run(simulation, 1)
  expect(crewOf(world, 'technical').jobs[0]).toBeGreaterThan(0)
})

describe('paying for a repair', () => {
  /** The same leak, at the moment when a technician reaches this state. */
  const leakWhen = (state: RepairState) => {
    const simulation = newTower(TROUBLED, { star: 2 })
    const { world } = simulation
    const request = waitFor(simulation, 'waterLeak')
    while (repairState(world, repairPlace(request)!, tasksOf(world, Role.Technician)) !== state) simulation.step()
    return { simulation, world, request }
  }
  const minutesLeft = (simulation: Simulation, request: Request) => {
    const start = simulation.tick
    while (simulation.world.requests.includes(request)) simulation.step()
    return simulation.tick - start
  }

  it('is quicker than a technician who is on his way', () => {
    const free = leakWhen('coming')
    const paid = leakWhen('coming')
    const { money } = paid.world
    expect(paid.simulation.apply({ type: 'answerRequest', request: paid.request.id, accept: true })).toBeUndefined()
    expect(paid.world.money).toBe(money - paid.request.cost)
    expect(minutesLeft(paid.simulation, paid.request)).toBeLessThan(minutesLeft(free.simulation, free.request) - 10)
  })

  it('is refused once he is at work', () => {
    const { simulation, world, request } = leakWhen('repairing')
    const { money } = world
    expect(simulation.apply({ type: 'answerRequest', request: request.id, accept: true })).toBe('unavailable')
    expect([world.money, request.isAccepted]).toEqual([money, false])
  })
})

test('agents clean a floor closed by a power cut, not a flooded room', () => {
  const simulation = newTower([lift(12, 4), ...manyRooms(1, 12), room('janitor', 77, 0)], { star: 2 })
  const { world } = simulation
  const { level, expiresAt } = waitFor(simulation, 'powerCut')
  const dark = world.building.rooms.find((each) => each.level === level && each.closedUntil === expiresAt)!
  Object.assign(dark, { dirt: 50, occupants: 0, present: 0 })
  expect(isCleanable(world, dark)).toBe(true)
  world.requests = [{ ...world.requests[0], template: 'waterLeak', room: dark.id, level }]
  expect(isCleanable(world, dark)).toBe(false)
})

test('small breakdowns come from the second star, about one a day for 40 rooms', () => {
  const countIn = (star: number, days: number) => {
    const simulation = newTower([lift(8), ...manyRooms(1, 8)], { star })
    const seen = new Set<string>()
    run(simulation, TICKS_PER_DAY * days, ({ breakdowns, star: now }) => {
      if (now === star) for (const { room: id, until } of breakdowns ?? []) seen.add(`${id}/${until}`)
    })
    return seen.size
  }
  expect(countIn(1, 4)).toBe(0)
  const count = countIn(3, 20)
  expect(count).toBeGreaterThan(10)
  expect(count).toBeLessThan(30)
})

test('a small breakdown weighs a little on the mood, and is repaired by a technician or ends by itself after two days', () => {
  const lastsFor = (commands: Command[]) => {
    const simulation = newTower(commands, { star: 3 })
    const { world } = simulation
    while (!world.breakdowns?.length) run(simulation, 10)
    const [breakdown] = world.breakdowns
    const start = world.tick
    const { detail, roomLooks } = gameStatus(simulation, { kind: 'room', id: breakdown.room }, 'none')
    const { breakdown: shown, factors } = detail as RoomDetail
    if (world.building.rooms[breakdown.room].occupants > 0) expect(factors).toContainEqual({ cause: 'trouble', points: -4 })
    expect(world.building.rooms[breakdown.room].closedUntil).toBeLessThanOrEqual(world.tick)
    const isNeglected = (roomLooks[breakdown.room] & RoomFlag.Neglected) !== 0
    expect(isNeglected).toBe(shown!.repair === 'nobody')
    while (world.breakdowns.includes(breakdown)) simulation.step()
    return { minutes: world.tick - start, repair: shown!.repair }
  }
  expect(lastsFor([lift(8), ...manyRooms(1, 8)])).toEqual({ minutes: TICKS_PER_DAY * 2, repair: 'nobody' })
  const repaired = lastsFor([lift(8), ...manyRooms(1, 8), room('technical', 81, 0)])
  expect(repaired.repair).not.toBe('nobody')
  expect(repaired.minutes).toBeLessThan(180)
})

test('a game saved before the staff existed hires it, then saves and restores it', () => {
  const { data, checksum } = fromSaveFile(readFileSync('sauvegardes/grand-projet.json', 'utf8'))
  const simulation = new Simulation(loadWorld(data))
  expect(simulation.hash()).toBe(checksum)
  const { world } = simulation
  const count = (type: 'janitor' | 'technical') => world.building.activeRooms(type).length * CREW_SIZE[type]
  expect(gameStatus(simulation, { kind: 'room', id: 1 }, 'none').detail).toMatchObject({ refusedToday: 0, refusedYesterday: 0 })
  run(simulation, TICKS_PER_DAY + at(6) - (simulation.tick % TICKS_PER_DAY))
  expect(world.staff.length).toBe(count('janitor') + count('technical'))
  expect(tasksOf(world, Role.Cleaner).size).toBeGreaterThan(5)

  const file = fromSaveFile(toSaveFile(saveWorld(world), simulation.hash()))
  const copy = new Simulation(loadWorld(file.data))
  expect(copy.hash()).toBe(file.checksum)
  expect(copy.world.staff).toEqual([...world.staff].sort((a, b) => a - b))
  for (const each of [simulation, copy]) run(each, TICKS_PER_DAY)
  expect(copy.hash()).toBe(simulation.hash())
})

test('the display tells the staff from the public', () => {
  for (const kind of [0, CLEANER_KIND, TECHNICIAN_KIND]) {
    const look = packLook(PersonState.Repairing, kind, 2)
    expect([lookState(look), lookKind(look), lookPatience(look)]).toEqual([PersonState.Repairing, kind, 2])
  }
  const simulation = newTower([lift(8), ...manyRooms(1, 8), room('janitor', 77, 0), room('technical', 81, 0)], { star: 2 })
  const { world } = simulation
  let cleaned = 0
  run(simulation, TICKS_PER_DAY * 2, () => {
    if (world.tick % 60 === 0) cleaned += gameStatus(simulation, undefined, 'none').roomLooks.filter((look) => look & RoomFlag.Cleaning).length
  })
  expect(cleaned).toBeGreaterThan(0)
  const snapshot = Snapshot.forCapacity(world.people.capacity)
  writeSnapshot(world, snapshot)
  const kinds = world.staff.map((person) => lookKind(snapshot.look[person]))
  expect(kinds.filter((kind) => kind === CLEANER_KIND).length).toBe(3)
  expect(kinds.filter((kind) => kind === TECHNICIAN_KIND).length).toBe(2)
  const id = world.building.rooms.findIndex(({ type }) => type === 'janitor')
  const { crew } = gameStatus(simulation, { kind: 'room', id }, 'none').detail as RoomDetail
  expect(crew).toMatchObject({ size: 3, jobsYesterday: crewOf(world, 'janitor').jobs[1] })
  expect(crew!.travelPercent).toBeGreaterThan(10)
})
