import { describe, expect, it, test } from 'vitest'
import { DIRTY_FROM } from '../src/data/balance.ts'
import { ROOMS, type RoomType } from '../src/data/catalog.ts'
import { reviewerName } from '../src/data/texts.ts'
import { countDirty } from '../src/sim/cleaning.ts'
import type { Command } from '../src/sim/commands.ts'
import { demandBalance } from '../src/sim/demand.ts'
import { PersonState, Role } from '../src/sim/people.ts'
import { projectConditions } from '../src/sim/progress.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { CHILD_KIND, Snapshot, lookKind } from '../src/worker/protocol.ts'
import { writeSnapshot } from '../src/worker/writeSnapshot.ts'
import { LIFT, copyOf, newTower, room, roomOf, run, runTo } from './towers.ts'

/** So many rooms of a type, five on each floor. */
const roomsOf = (type: RoomType, count: number, fromFloor = 1): Command[] =>
  Array.from({ length: count }, (_, index) => room(type, 66 + (index % 5) * ROOMS[type].width, fromFloor + Math.floor(index / 5)))

const guestsOf = ({ people }: World, home: number): number[] =>
  Array.from({ length: people.count }, (_, person) => person).filter((person) =>
    people.state[person] !== PersonState.Free && people.role[person] === Role.Guest && people.home[person] === home)

const bookedIn = ({ building }: World, type: RoomType): number => building.activeRooms(type).reduce((sum, { bookedToday }) => sum + bookedToday, 0)

test('the family room opens with the second star, the hostel with the third', () => {
  expect(newTower([LIFT]).apply(room('familyRoom', 80, 1))).toBe('locked')
  const simulation = newTower([LIFT, room('familyRoom', 80, 1)], { star: 2 })
  expect(simulation.apply(room('hostel', 84, 1))).toBe('locked')
  simulation.world.star = 3
  expect(simulation.apply(room('hostel', 84, 1))).toBeUndefined()
})

test('families and students come in together, the guests of a usual room one by one', () => {
  const simulation = newTower([LIFT, room('hostel', 80, 1), room('familyRoom', 87, 1), ...roomsOf('hotelRoom', 5, 2)], { star: 3 })
  const { world } = simulation
  runTo(simulation, 0, at(6))
  const arrivals = (id: number) => guestsOf(world, id).map((person) => world.people.nextActionTick[person])
  const { id: hostel } = roomOf(world, 'hostel')
  const { id: family } = roomOf(world, 'familyRoom')
  expect([arrivals(hostel).length, arrivals(family).length]).toEqual([10, 4])
  expect([new Set(arrivals(hostel)).size, new Set(arrivals(family)).size]).toEqual([1, 1])
  expect(world.building.activeRooms('hotelRoom').some(({ id }) => new Set(arrivals(id)).size > 1)).toBe(true)
})

test('a hostel asks for a second receptionist in the evening', () => {
  const longestWait = (receptionists: number) => {
    const simulation = newTower([LIFT, room('hostel', 80, 1)], { star: 3 })
    simulation.world.building.rooms[0].teamSize = receptionists
    runTo(simulation, 1, at(23))
    return simulation.world.building.rooms[0].deskWaits![0]
  }
  expect(longestWait(1)).toBeGreaterThan(5)
  expect(longestWait(2)).toBeLessThanOrEqual(5)
})

test('only families come more on the weekend', () => {
  const simulation = newTower([LIFT, ...roomsOf('familyRoom', 50), ...roomsOf('hotelRoom', 50, 11)], { star: 3, demandPercent: 15 })
  const { world } = simulation
  for (const [day, percent] of [[1, 100], [2, 250], [3, 100]]) {
    runTo(simulation, day, at(6))
    const wanted = demandBalance(world, 'familyRoom').wanted
    expect(wanted).toBeGreaterThan(8)
    expect(Math.abs(bookedIn(world, 'familyRoom') - (wanted * percent) / 100), `families, day ${day}`).toBeLessThanOrEqual(3)
    expect(Math.abs(bookedIn(world, 'hotelRoom') - demandBalance(world, 'hotelRoom').wanted), `others, day ${day}`).toBeLessThanOrEqual(1)
  }
})

describe('the cleaning of a hostel', () => {
  it('takes as long as three usual rooms, and counts as much', () => {
    const simulation = newTower([LIFT, room('hostel', 80, 1), room('hotelRoom', 88, 1), room('janitor', 85, 0)], { star: 3 })
    const { world } = simulation
    // Without what Odette teaches to the cleaners.
    world.bonuses.length = 0
    runTo(simulation, 4, 0)
    const { jobs, workMinutes } = roomOf(world, 'janitor').crew!
    expect([jobs[1], workMinutes[1]]).toEqual([4, 64])

    for (const { type, id } of world.building.rooms) if (type === 'hostel' || type === 'hotelRoom') world.building.rooms[id].dirt = DIRTY_FROM
    expect(countDirty(world)).toBe(4)
  })

  it('leaves nothing for the guests to complain about when it is done every day', () => {
    const simulation = newTower([LIFT, room('hostel', 80, 1), room('janitor', 85, 0)], { star: 3 })
    const { world } = simulation
    for (let day = 1; day <= 8; day++) {
      runTo(simulation, day, at(7, 30))
      expect(roomOf(world, 'hostel').dirt).toBeLessThan(DIRTY_FROM)
    }
    expect(world.reviews.length).toBeGreaterThan(5)
    expect(world.reviews.map(({ cause }) => cause)).not.toContain('dirt')
  })
})

test('families count for the hotel and its palace, students for the hostel only', () => {
  const simulation = newTower([LIFT, room('hostel', 80, 1), room('familyRoom', 87, 1)], { star: 3 })
  const { world } = simulation
  world.policies.push('wellness', 'grandStanding', 'skyView')
  runTo(simulation, 1, 0)
  expect(world.establishments.hotel.attendance[1]).toBe(4)
  expect(world.establishments.hostel.attendance[1]).toBe(10)
  expect(projectConditions(world).find(({ name }) => name === 'hotelGuests')?.value).toBe(4)
})

describe('a family', () => {
  const simulation = newTower([LIFT, ...roomsOf('familyRoom', 10)], { star: 2 })
  const { world } = simulation
  const kindsIn = (simulated: World, home: number) => {
    const snapshot = Snapshot.forCapacity(simulated.people.capacity)
    writeSnapshot(simulated, snapshot)
    return guestsOf(simulated, home).map((person) => lookKind(snapshot.look[person])).sort((one, two) => one - two)
  }
  const { id } = roomOf(world, 'familyRoom')

  it('is made of two parents and two children, for the whole stay and in a saved game', () => {
    const family = [CHILD_KIND - 1, CHILD_KIND - 1, CHILD_KIND, CHILD_KIND]
    runTo(simulation, 0, at(6))
    expect(kindsIn(world, id)).toEqual(family)
    runTo(simulation, 0, at(23))
    expect(kindsIn(world, id)).toEqual(family)
    expect(kindsIn(copyOf(simulation).world, id)).toEqual(family)
  })

  it('signs its reviews like any other family', () => {
    run(simulation, TICKS_PER_DAY * 4)
    const reviews = world.reviews.filter((review) => world.building.rooms[review.room].type === 'familyRoom')
    expect(reviews.length).toBeGreaterThan(3)
    for (const review of reviews) {
      expect(review).toMatchObject({ public: 'family', figure: 0 })
      expect(reviewerName(review.public, review.figure, review.variant)).toMatch(/^\S+ [A-Z]\.$/)
    }
  })
})
