import { expect, test } from 'vitest'
import { PUBLICS, roomSpec } from '../src/data/catalog.ts'
import type { Command } from '../src/sim/commands.ts'
import { PersonState, Role } from '../src/sim/people.ts'
import { loadWorld, saveWorld } from '../src/sim/save.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import type { RoomDetail } from '../src/worker/protocol.ts'

const LIFT: Command = { type: 'buildShaft', kind: 'standard', x: 63, bottom: 0, top: 8, cars: 4 }
const OFFICES = [1, 2, 3, 4, 5, 6].flatMap((floor) => [51, 55, 59, 65, 69].map((x): Command => ({ type: 'buildRoom', room: 'office', x, floor })))
const cafe = (x: number): Command => ({ type: 'buildRoom', room: 'cafe', x, floor: 0 })
const { seats = 0 } = roomSpec('cafe')

function newTower(commands: Command[], demandPercent = 1_000): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(3, 'sea'), hasTutorial: false, demandPercent, money: 100_000_000 })
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  return simulation
}

/** Everybody who is going to a room, one by one. */
function countComing({ people }: World, room: number): number {
  let count = 0
  for (let person = 0; person < people.count; person++) {
    const isMoving = [PersonState.Walking, PersonState.Waiting, PersonState.Riding, PersonState.Climbing].some((state) => state === people.state[person])
    if (isMoving && people.destination[person] === room) count++
  }
  return count
}

/** Sixty people come to the first café within an hour, in the afternoon, when they are all open. */
function dayOfCrowd(simulation: Simulation): number {
  const { world } = simulation
  const cafes = world.building.rooms.filter(({ type }) => type === 'cafe').map(({ id }) => id)
  const [chosen] = cafes
  while (world.tick < TICKS_PER_DAY + at(15)) simulation.step()
  for (let added = 0; added < 60; added++) {
    const person = world.addPerson(Role.Visitor, PUBLICS.indexOf('tourist'), chosen)
    world.people.nextActionTick[person] = world.tick + 5 + added
  }
  for (let tick = 0; tick < 90; tick++) {
    simulation.step()
    for (const id of cafes) {
      expect(world.building.rooms[id].present + world.comingTo[id]).toBeLessThanOrEqual(seats)
      if (tick % 10 === 0) expect(world.comingTo[id]).toBe(countComing(world, id))
    }
  }
  return chosen
}

test('a full café turns people away, counts them, and they say so', () => {
  const simulation = newTower([LIFT, ...OFFICES, cafe(75)])
  const { world } = simulation
  const id = dayOfCrowd(simulation)
  const room = world.building.rooms[id]
  expect(room.refusedToday).toBeGreaterThan(10)
  expect(world.reviews.some((review) => review.room === id && review.cause === 'full')).toBe(true)
  const detail = gameStatus(simulation, { kind: 'room', id }, 'none').detail as RoomDetail
  expect(detail).toMatchObject({ seats, takenSeats: room.present + world.comingTo[id], refusedToday: room.refusedToday, refusedYesterday: room.refusedYesterday })
  const refused = room.refusedToday
  while (world.tick % TICKS_PER_DAY !== 0) simulation.step()
  expect(room.refusedYesterday).toBeGreaterThanOrEqual(refused!)
  expect(room.refusedToday).toBe(0)
})

test('people turned away try another room of the same type first', () => {
  // Few people of their own, or all the rooms would be full.
  const alone = newTower([LIFT, ...OFFICES, cafe(75)], 100)
  const helped = newTower([LIFT, ...OFFICES, cafe(75), cafe(79), cafe(83), cafe(87)], 100)
  const refusals = (simulation: Simulation) => {
    const { world } = simulation
    const total = () => world.building.rooms.reduce((sum, { refusedToday = 0 }) => sum + refusedToday, 0)
    while (world.tick < TICKS_PER_DAY + at(15)) simulation.step()
    const before = total()
    dayOfCrowd(simulation)
    return total() - before
  }
  expect(refusals(helped)).toBeLessThan(refusals(alone) / 2)
})

test('tenants who find no free table stay in their room', () => {
  const simulation = newTower([LIFT, ...OFFICES, cafe(75)])
  const { world } = simulation
  const id = world.building.rooms.length - 1
  while (world.tick < TICKS_PER_DAY + 12 * 60) simulation.step()
  // As if everybody was already on the way.
  world.comingTo[id] = seats
  const { clientsToday, refusedToday = 0 } = world.building.rooms[id]
  const { trips } = world.stats
  while (world.building.rooms[id].refusedToday! <= refusedToday + 5) simulation.step()
  expect(world.building.rooms[id].clientsToday).toBeLessThanOrEqual(clientsToday + seats)
  expect(world.stats.trips - trips).toBeLessThan(seats * 2)
})

test('those on their way are found again in a loaded game', () => {
  const simulation = newTower([LIFT, ...OFFICES, cafe(75)])
  const { world } = simulation
  while (world.tick < TICKS_PER_DAY || !world.comingTo.some((count) => count > 2)) simulation.step()
  expect(loadWorld(saveWorld(world)).comingTo).toEqual(world.comingTo)
})
