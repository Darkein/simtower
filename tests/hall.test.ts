import { describe, expect, it, test } from 'vitest'
import { PUBLICS } from '../src/data/catalog.ts'
import { deskWait } from '../src/sim/hall.ts'
import { moodFactors } from '../src/sim/moods.ts'
import { PersonState, Role } from '../src/sim/people.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { Snapshot, lookPatience, type RoomDetail } from '../src/worker/protocol.ts'
import { writeSnapshot } from '../src/worker/writeSnapshot.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, OFFICES, copyOf, newTower, open, room, roomOf, run, runTo, teamAt } from './towers.ts'

const SECOND_HALL = room('hall', 85, 0)
const CAFES = [1, 2, 3].map((floor) => room('cafe', 73, floor))

/** Only the people that the test sends come in. */
function quietTower(commands = CAFES, receptionists?: number): Simulation {
  const simulation = newTower([LIFT, ...commands], { demandPercent: 0, star: 2 })
  if (receptionists !== undefined) simulation.apply({ type: 'setTeam', room: 0, size: receptionists })
  runTo(simulation, 1, at(9))
  return simulation
}

/** So many people at the door in the next minute. */
function send(world: World, count: number, role: number = Role.Visitor, home = roomOf(world, 'cafe').id): number[] {
  return Array.from({ length: count }, () => {
    const person = world.addPerson(role, PUBLICS.indexOf('tourist'), home)
    world.people.nextActionTick[person] = world.tick + 1
    return person
  })
}

const reception = (simulation: Simulation, hall = 0) => gameStatus(simulation, undefined, 'none').receptions.find((view) => view.room === hall)!
const lineOf = ({ people }: World, group: number[], hall = 0) => group.filter((person) => people.state[person] === PersonState.InRoom && people.destination[person] === hall)

describe('the reception', () => {
  it('takes three people a minute for each receptionist who is there, one without any', () => {
    const minutesFor = (receptionists: number, minute: number) => {
      const simulation = quietTower(CAFES, receptionists)
      const { world } = simulation
      runTo(simulation, 1, minute)
      send(world, 30)
      const start = world.tick + 1
      while (world.building.rooms[0].clientsToday < 30) simulation.step()
      return world.tick - start
    }
    // One of the two, or two of the four, are there in the morning; all of them at noon.
    expect([minutesFor(0, at(9)), minutesFor(2, at(9)), minutesFor(4, at(9)), minutesFor(4, at(12, 30))]).toEqual([30, 10, 5, 3])
  })

  it('remembers its longest wait until the end of the next day', () => {
    const simulation = quietTower()
    const { world } = simulation
    const [hall] = world.building.rooms
    send(world, 60)
    run(simulation, 1)
    expect(hall.deskWaits![0]).toBeCloseTo(59 / 3)
    expect(hall.deskWaits![1]).toBe(0)
    runTo(simulation, 2, 0)
    expect(hall.deskWaits).toEqual([0, expect.closeTo(59 / 3)])
    runTo(simulation, 3, 0)
    expect(hall.deskWaits).toEqual([0, 0])
  })

  it('shows its line and its figures', () => {
    const simulation = quietTower()
    const { world } = simulation
    expect(reception(simulation)).toEqual({ room: 0, waiting: 0, waitMinutes: 0, perMinute: 3, perDay: 1400, receivedToday: 0, receivedYesterday: 0, leftToday: 0 })
    const group = send(world, 60)
    run(simulation, 3)
    const waiting = lineOf(world, group)
    expect(waiting.length).toBeGreaterThan(50)
    expect(reception(simulation)).toMatchObject({ waiting: waiting.length, receivedToday: 60 - waiting.length, waitMinutes: 18 })
    expect(gameStatus(simulation, { kind: 'room', id: 0 }, 'none').detail).toMatchObject({ reception: { waiting: waiting.length } })
    expect((gameStatus(simulation, { kind: 'room', id: 1 }, 'none').detail as RoomDetail).reception).toBeUndefined()

    run(simulation, 5)
    const snapshot = Snapshot.forCapacity(world.people.capacity)
    writeSnapshot(world, snapshot)
    const desk = world.building.rooms[0].x * 4 + 32
    const line = lineOf(world, group).sort((one, two) => world.people.nextActionTick[one] - world.people.nextActionTick[two] || one - two)
    expect(line.slice(0, 9).map((person) => desk - snapshot.x[person])).toEqual([0, 2, 4, 6, 8, 10, 12, 12, 12])
    expect(new Set(line.map((person) => lookPatience(snapshot.look[person])))).toEqual(new Set([1]))
    run(simulation, 5)
    writeSnapshot(world, snapshot)
    expect(lookPatience(snapshot.look[lineOf(world, group)[0]])).toBe(2)
  })

  it('counts the work of its team, and stays clean', () => {
    const simulation = quietTower(CAFES, 1)
    const { world } = simulation
    const [hall] = world.building.rooms
    send(world, 30)
    runTo(simulation, 1, at(16))
    // After three in the afternoon, nobody is there: they manage alone.
    send(world, 5)
    runTo(simulation, 2, 0)
    expect([hall.clientsYesterday, hall.clientsToday, hall.crew!.jobs]).toEqual([35, 0, [0, 30]])
    expect([hall.dirt, roomOf(world, 'cafe').dirt]).toEqual([0, 40])
    expect(world.establishments['room:0']).toBeUndefined()
    expect(reception(simulation)).toMatchObject({ receivedToday: 0, receivedYesterday: 35, perDay: 700 })
    simulation.apply({ type: 'setTeam', room: 0, size: 0 })
    expect(reception(simulation)).toMatchObject({ perMinute: 1, perDay: 233 })
  })

  it('weighs on the mood beyond five minutes, apart from the elevators, and only for those who waited there', () => {
    const { world } = quietTower()
    const cafe = roomOf(world, 'cafe')
    const pointsAfter = (role: number, minutes: number) => {
      const [person] = send(world, 1, role)
      world.people.moodSum[person] = minutes
      world.people.waitPenalty[person] = 6
      const factors = moodFactors(world, person, cafe)
      expect(factors).toContainEqual({ cause: 'wait', points: -6 })
      return factors.find(({ cause }) => cause === 'reception')?.points ?? 0
    }
    expect([0, 5, 6, 10, 15, 30].map((minutes) => pointsAfter(Role.Visitor, minutes))).toEqual([0, 0, -2, -10, -20, -20])
    expect([pointsAfter(Role.Guest, 10), pointsAfter(Role.Employee, 180)]).toEqual([-10, 0])
    world.staffing!.calmUntil = world.tick + 1
    expect(pointsAfter(Role.Guest, 30), 'not during the calm days').toBe(0)
  })

  it('takes a seat, or a room in the hotel, only once they are received', () => {
    const simulation = quietTower([...CAFES, room('hotelRoom', 77, 1)])
    const { world } = simulation
    const [cafe, hotel] = [roomOf(world, 'cafe'), roomOf(world, 'hotelRoom')]
    send(world, 6)
    const [guest] = send(world, 1, Role.Guest, hotel.id)
    run(simulation, 1)
    expect([hotel.occupants, world.comingTo[cafe.id] + cafe.present]).toEqual([0, 0])
    while (hotel.occupants === 0) simulation.step()
    expect(world.people.destination[guest]).toBe(hotel.id)
    run(simulation, 20)
    expect(cafe.clientsToday).toBe(6)
  })
})

describe('a line of more than half an hour', () => {
  const crowd = (isCalm: boolean) => {
    const simulation = quietTower()
    const { world } = simulation
    if (isCalm) world.staffing!.calmUntil = world.tick + TICKS_PER_DAY
    const group = send(world, 200)
    run(simulation, 3)
    return { simulation, world, group, hall: world.building.rooms[0] }
  }

  it('sends people away at once, and some of them say why', () => {
    const { simulation, world, group, hall } = crowd(false)
    // Thirty minutes for three a minute, and the one who comes right then.
    expect([hall.leftToday! + hall.clientsToday + lineOf(world, group).length, hall.leftToday]).toEqual([200, 109])
    const reviews = world.reviews.filter(({ cause }) => cause === 'reception')
    expect(reviews.length).toBeGreaterThan(5)
    expect(reviews.length).toBeLessThan(50)
    expect(reviews.every(({ room: id, rating }) => id === roomOf(world, 'cafe').id && rating < 3)).toBe(true)
    expect(reception(simulation)).toMatchObject({ leftToday: 109, waitMinutes: 28 })
    run(simulation, 60)
    expect([hall.clientsToday, world.parkedCars]).toEqual([91, 0])
    runTo(simulation, 2, 0)
    expect(hall.leftToday).toBe(0)
  })

  it('sends nobody away during the calm days', () => {
    const { simulation, world, hall } = crowd(true)
    run(simulation, 90)
    expect([hall.leftToday, hall.clientsToday]).toEqual([undefined, 200])
    expect(world.reviews.filter(({ cause }) => cause === 'reception').every(({ rating }) => rating > 1)).toBe(true)
  })
})

describe('a second hall on the ground floor', () => {
  it('shares the visitors: everybody takes the shortest line', () => {
    const simulation = quietTower([...CAFES, SECOND_HALL])
    const { world } = simulation
    const second = roomOf(world, 'hall').id
    expect(teamAt(world, second).length).toBe(1)
    const group = send(world, 90)
    run(simulation, 1)
    expect(group.filter((person) => world.people.destination[person] === second).length).toBe(45)
    run(simulation, 25)
    const received = [0, second].map((id) => world.building.rooms[id].clientsToday)
    expect(received).toEqual([45, 45])
    expect(world.building.rooms[0].leftToday).toBeUndefined()
  })

  it('may be demolished with its line, which goes to the first one; the entrance never goes', () => {
    const simulation = quietTower([...CAFES, SECOND_HALL])
    const { world } = simulation
    const second = roomOf(world, 'hall').id
    const group = send(world, 90)
    run(simulation, 4)
    const before = world.building.rooms[second].clientsToday
    expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: 0 } })).toBe('invalid-target')
    expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: second } })).toBeUndefined()
    run(simulation, 60)
    const { rooms } = world.building
    expect([rooms[second].clientsToday, rooms[0].clientsToday, rooms[second].present]).toEqual([before, 90 - before, 0])
    expect(group.every((person) => world.people.state[person] !== PersonState.InRoom || world.people.destination[person] !== second)).toBe(true)
    expect(gameStatus(simulation, undefined, 'none').receptions.map(({ room: id }) => id)).toEqual([0])
    expect(teamAt(world, second)).toEqual([])
  })

  it('upstairs, has no desk', () => {
    const simulation = quietTower([...CAFES, room('hall', 73, 15)])
    expect(gameStatus(simulation, undefined, 'none').receptions.length).toBe(1)
  })
})

test('a game saved with people in line goes on exactly like the original', () => {
  const simulation = newTower([LIFT, ...OFFICES, ...CAFES, SECOND_HALL, room('hotelRoom', 77, 1)], { star: 2 })
  runTo(simulation, 1, at(15, 30))
  send(simulation.world, 150)
  run(simulation, 5)
  expect(reception(simulation).waiting).toBeGreaterThan(20)
  const copy = copyOf(simulation)
  expect(copy.hash()).toBe(simulation.hash())
  for (const each of [simulation, copy]) run(each, TICKS_PER_DAY * 2)
  expect(copy.hash()).toBe(simulation.hash())
})

test('a large older game keeps its visitors and wins its project during the calm days, then loses some of them', () => {
  const simulation = open('sauvegardes/grand-projet.json')
  simulation.adopt()
  const { world } = simulation
  const [hall] = world.building.rooms
  const day = Math.ceil(world.tick / TICKS_PER_DAY)
  const { calmUntil } = world.staffing!
  let longestWait = 0
  let lowestRating = 5
  const watch = () => {
    longestWait = Math.max(longestWait, deskWait(world, hall))
    lowestRating = Math.min(lowestRating, world.establishments.hotel.rating)
  }
  run(simulation, calmUntil - world.tick, watch)
  // From 3.94 to 4.12 with other draws, before the service of the teams counted as well as after.
  expect(lowestRating).toBeGreaterThan(3.9)
  expect(world.finishedAt).toBeGreaterThan(0)
  expect(hall.leftToday).toBeUndefined()
  expect(hall.clientsYesterday).toBeGreaterThan(4_000)
  expect(longestWait).toBeGreaterThan(30)
  longestWait = 0
  runTo(simulation, day + 7, at(20), watch)
  expect(hall.leftToday).toBeGreaterThan(50)
  expect(longestWait).toBeLessThanOrEqual(31)
})
