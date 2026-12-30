import { describe, expect, it } from 'vitest'
import { MOOD, ratingFrom } from '../src/data/balance.ts'
import { PUBLICS, type Public } from '../src/data/catalog.ts'
import { MORALE } from '../src/data/staff.ts'
import { REGRET_TEXTS } from '../src/data/texts.ts'
import { TASTES } from '../src/data/tastes.ts'
import { maybeReview, missingFor, moodFactors, moodFrom, type MoodFactor } from '../src/sim/moods.ts'
import { servicePoints } from '../src/sim/morale.ts'
import { Parking, Role } from '../src/sim/people.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { at } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { quoteOf } from '../src/ui/requests.ts'
import type { Overlay, RoomDetail } from '../src/worker/protocol.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, OFFICES, newTower, room, roomOf, runTo, teamAt } from './towers.ts'

const CAFE = room('cafe', 73, 2)

function towerWith(commands = [CAFE], star = 2): Simulation {
  const simulation = newTower([LIFT, ...commands], { demandPercent: 0, star })
  runTo(simulation, 1, at(9))
  return simulation
}

function setMorale(world: World, id: number, morale: number): void {
  for (const person of teamAt(world, id)) world.people.mood[person] = morale
}
const visitor = (world: World, audience: Public) => world.addPerson(Role.Visitor, PUBLICS.indexOf(audience), roomOf(world, 'cafe').id)

/** The next review of this person, who is sure to write one in the end. */
function reviewOf(world: World, person: number, factors?: MoodFactor[]) {
  const cafe = roomOf(world, 'cafe')
  const known = factors ?? moodFactors(world, person, cafe)
  world.reviews = []
  while (world.reviews.length === 0) maybeReview(world, person, cafe, moodFrom(known), known)
  return world.reviews[0]
}

describe('the service of a team', () => {
  it('follows its morale, up to a limit, and changes nothing at the usual morale', () => {
    const { world } = towerWith()
    const cafe = roomOf(world, 'cafe')
    const pointsAt = (morale: number) => {
      setMorale(world, cafe.id, morale)
      return servicePoints(world, cafe)
    }
    expect([MORALE.start, 66, 82, 40, 10].map(pointsAt)).toEqual([0, 6, 8, -7, -8])
    expect(moodFactors(world, visitor(world, 'tourist'), cafe)).toContainEqual({ cause: 'service', points: -8 })
  })

  it('makes five stars possible, with everything that a client looks for and a low price', () => {
    const { world } = towerWith()
    const cafe = roomOf(world, 'cafe')
    const person = visitor(world, 'executive')
    world.people.parking[person] = Parking.Parked
    setMorale(world, cafe.id, 54)
    expect(ratingFrom(moodFrom(moodFactors(world, person, cafe)))).toBeCloseTo(4.36)
    setMorale(world, cafe.id, 80)
    cafe.price = 'low'
    expect(ratingFrom(moodFrom(moodFactors(world, person, cafe)))).toBe(5)
    expect(reviewOf(world, person)).not.toHaveProperty('regret')
  })
})

describe('what a happy client regrets', () => {
  it('is something missing first, then the service or the price', () => {
    const { world } = towerWith()
    const cafe = roomOf(world, 'cafe')
    const person = visitor(world, 'executive')
    setMorale(world, cafe.id, 54)
    expect(missingFor(world, person, cafe)).toEqual(['parking'])
    expect(reviewOf(world, person).regret).toBe('parking')
    world.people.parking[person] = Parking.Parked
    expect(['service', 'lowPrice']).toContain(reviewOf(world, person).regret)
    setMorale(world, cafe.id, 80)
    expect(reviewOf(world, person).regret).toBe('lowPrice')
  })

  it('never names what this room or this tower cannot offer yet', () => {
    const { world } = towerWith()
    const cafe = roomOf(world, 'cafe')
    expect(missingFor(world, visitor(world, 'tourist'), cafe)).toEqual(['restaurant'])
    expect(missingFor(world, visitor(world, 'artist'), cafe)).toEqual(['garden'])
    world.star = 1
    expect(missingFor(world, visitor(world, 'tourist'), cafe)).toEqual([])
    expect(missingFor(world, visitor(world, 'executive'), cafe)).toEqual([])
  })

  it('is left out by the unhappy ones, who say what is wrong', () => {
    const { world } = towerWith()
    const review = reviewOf(world, visitor(world, 'tourist'), [{ cause: 'noise', points: -12 }])
    expect(review.cause).toBe('noise')
    expect(review).not.toHaveProperty('regret')
  })

  it('is written after the praise', () => {
    expect(quoteOf({ cause: 'shortTrips', regret: 'parking', variant: 1, minutes: 0, rating: 4.4 })).toBe('Jamais loin, jamais longtemps. J’adore. Mais j’ai tourné une heure pour me garer.')
    expect(quoteOf({ cause: 'service', variant: 0, minutes: 0, rating: 4.7 })).toContain('sourire')
    expect(quoteOf({ cause: 'service', variant: 0, minutes: 0, rating: ratingFrom(MOOD.start - 8) })).toContain('soupir')
    expect(quoteOf({ cause: 'parking', variant: 0, minutes: 0, rating: 4.7 })).toContain('luxe')
    expect(quoteOf({ cause: 'parking', variant: 0, minutes: 0, rating: ratingFrom(MOOD.start - 8) })).toContain('Pas une place')
    const wanted = Object.values(TASTES).flatMap(({ seeks, rejects }) => [...seeks, ...rejects])
    for (const cause of wanted) expect(REGRET_TEXTS, cause).toHaveProperty(cause)
  })
})

describe('the views of the ratings and of the profits', () => {
  const see = (simulation: Simulation, overlay: Overlay, id: number) => {
    return gameStatus(simulation, undefined, overlay).overlayLevels[id]
  }

  it('gives a level to the rooms that have a rating, the one of the number in their sheet', () => {
    const simulation = towerWith()
    const { world } = simulation
    const cafe = roomOf(world, 'cafe')
    expect(see(simulation, 'rating', cafe.id)).toEqual(0)
    const establishment = world.establishmentOf(cafe)
    establishment.reviewCount = 1
    const at = (rating: number) => {
      establishment.rating = rating
      return see(simulation, 'rating', cafe.id)
    }
    expect([4.4, 3.96, 3.94, 2.9].map(at)).toEqual([1, 1, 2, 3])
  })

  it('counts the upkeep and the wages of the room, from its first night', () => {
    const simulation = newTower([LIFT, CAFE, OFFICES[0]], { demandPercent: 0, star: 2 })
    const cafe = roomOf(simulation.world, 'cafe')
    expect(see(simulation, 'profit', cafe.id)).toEqual(0)
    runTo(simulation, 1, at(9))
    // 500 € of upkeep, 20 % more at the sea, and two waiters at 216 €.
    expect(see(simulation, 'profit', cafe.id)).toEqual(3)
    expect(cafe.costYesterday).toBe(1032)
    expect(see(simulation, 'profit', 0)).toEqual(0)
    cafe.revenueYesterday = 1032 + 500
    expect(see(simulation, 'profit', cafe.id)).toEqual(2)
    cafe.revenueYesterday = 1032 + 600
    expect(see(simulation, 'profit', cafe.id)).toBe(1)
    const detail = gameStatus(simulation, { kind: 'room', id: cafe.id }, 'none').detail as RoomDetail
    expect(detail).toMatchObject({ profitYesterday: 600, crew: { morale: expect.any(Number) } })
  })
})
