import { describe, expect, it } from 'vitest'
import { PLACES, SEASON_DAYS, type PlaceId } from '../src/data/places.ts'
import { debtText, loanText, placePerks, seasonText, stormText } from '../src/data/texts.ts'
import { planDay } from '../src/sim/demand.ts'
import { earn } from '../src/sim/economy.ts'
import { maybeReview } from '../src/sim/moods.ts'
import { Role } from '../src/sim/people.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import { planStorms, seasonPercent } from '../src/sim/weather.ts'
import type { WorldConfig } from '../src/sim/world.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, copyOf, newTower, room, roomOf, runTo } from './towers.ts'

const MODES = [false, true]
const inPlace = (place: PlaceId, isDemanding: boolean, options: Partial<WorldConfig> = {}) => ({ place: PLACES[place], isDemanding, ...options })

describe('the loan', () => {
  const [relaxed, demanding] = MODES.map((isDemanding) => () => {
    const simulation = newTower([], inPlace('city', isDemanding, { money: -30_000 }))
    expect(simulation.apply({ type: 'takeLoan' })).toBeUndefined()
    return simulation
  })

  it('gives less, and takes more of what is earned', () => {
    const [{ world: easy }, { world: hard }] = [relaxed(), demanding()]
    expect([easy.money, easy.debt, hard.money, hard.debt]).toEqual([40_000, 70_000, 25_000, 55_000])
    for (const world of [easy, hard]) earn(world, 'rewards', 10_000)
    expect([easy.money, easy.debt, hard.money, hard.debt]).toEqual([48_000, 68_000, 31_500, 51_500])
  })

  it('comes back later, unless the game is relaxed meanwhile', () => {
    const [easy, hard] = [relaxed(), demanding()]
    const canTakeAfter = (simulation: typeof easy, days: number) => {
      simulation.world.money = -1
      simulation.world.tick = simulation.world.lastLoanTick + days * TICKS_PER_DAY
      return gameStatus(simulation, undefined, 'none').canTakeLoan
    }
    expect([8, 9].map((days) => canTakeAfter(easy, days))).toEqual([false, true])
    expect([17, 18, 9].map((days) => canTakeAfter(hard, days))).toEqual([false, true, false])
    const { debt } = hard.world
    expect(hard.apply({ type: 'relax' })).toBeUndefined()
    expect(gameStatus(hard, undefined, 'none').canTakeLoan).toBe(true)
    expect(hard.world.debt).toBe(debt)
  })
})

it('only a review under 3 weighs more', () => {
  const weightOf = (mood: number, isDemanding: boolean) => {
    const { world } = newTower([LIFT, room('cafe', 73, 2)], { isDemanding })
    const cafe = roomOf(world, 'cafe')
    const person = world.addPerson(Role.Visitor, 0, cafe.id)
    const establishment = world.establishmentOf(cafe)
    const before = establishment.rating
    while (establishment.reviewCount === 0) maybeReview(world, person, cafe, mood, [])
    return (establishment.rating - before) / (1 + mood / 25 - before)
  }
  // Moods of 49 and 50: ratings of 2.96 and 3.
  expect(weightOf(49, false)).toBeCloseTo(0.08)
  expect(weightOf(49, true)).toBeCloseTo(0.12)
  for (const isDemanding of MODES) for (const mood of [50, 90]) expect(weightOf(mood, isDemanding)).toBeCloseTo(0.08)
})

describe('the noise of the street', () => {
  const FLOORS = [1, 5, 6, 10, 11]
  const tower = (place: PlaceId, isDemanding: boolean) => {
    const x = PLACES[place].hallX + 10
    const lift = { ...LIFT, x, bottom: 0, top: 12 } as typeof LIFT
    return newTower([lift, ...FLOORS.map((floor) => room('office', x + 2, floor))], inPlace(place, isDemanding))
  }
  const noises = ({ world }: ReturnType<typeof tower>) => world.building.activeRooms('office').map(({ noise }) => noise)

  it('goes higher, and comes down as soon as the game is relaxed, even paused', () => {
    const [relaxed, demanding] = MODES.map((isDemanding) => tower('city', isDemanding))
    for (const simulation of [relaxed, demanding]) simulation.refresh()
    expect(noises(relaxed)).toEqual(['medium', 'medium', 'low', 'low', 'low'])
    expect(noises(demanding)).toEqual(['medium', 'medium', 'medium', 'medium', 'low'])
    demanding.apply({ type: 'relax' })
    expect(noises(demanding)).toEqual(noises(relaxed))
  })

  it('does not appear where there is no street', () => {
    const simulation = tower('sea', true)
    simulation.refresh()
    expect(new Set(noises(simulation))).toEqual(new Set(['low']))
  })
})

it('the low season keeps fewer tourists, the high one as many', () => {
  const percents = MODES.map((isDemanding) => {
    const { world } = newTower([], inPlace('sea', isDemanding))
    const high = seasonPercent(world, 'tourist')
    world.tick = SEASON_DAYS * TICKS_PER_DAY
    return [high, seasonPercent(world, 'tourist'), seasonPercent(world, 'family')]
  })
  expect(percents).toEqual([[120, 40, 100], [120, 25, 100]])
})

describe('the storms', () => {
  it('come more often', () => {
    const delays = MODES.map((isDemanding) => {
      const { world } = newTower([], inPlace('mountain', isDemanding))
      return Array.from({ length: 300 }, () => {
        world.stormDay = -1
        planStorms(world)
        return world.stormDay
      })
    })
    expect(delays.map((days) => [Math.min(...days), Math.max(...days)])).toEqual([[8, 16], [5, 10]])
  })

  it('keep more visitors away', () => {
    const [relaxed, demanding] = MODES.map((isDemanding) => {
      const simulation = newTower([LIFT, room('shop', 73, 1)], inPlace('mountain', isDemanding, { demandPercent: 50 }))
      runTo(simulation, 1, at(5))
      const { world } = simulation
      const shop = roomOf(world, 'shop')
      const bookedIn = (stormDay: number) => {
        shop.bookedToday = 0
        world.stormDay = stormDay
        planDay(world)
        return shop.bookedToday
      }
      return bookedIn(1) / bookedIn(9)
    })
    expect(relaxed).toBeCloseTo(0.5, 1)
    expect(demanding).toBeCloseTo(0.35, 1)
  })
})

describe('the choice', () => {
  it('is only given up once, and never taken back', () => {
    const relaxed = newTower([])
    expect(relaxed.apply({ type: 'relax' })).toBe('unavailable')
    expect(gameStatus(relaxed, undefined, 'none').isDemanding).toBe(false)
    const demanding = newTower([], { isDemanding: true })
    expect(gameStatus(demanding, undefined, 'none').isDemanding).toBe(true)
    expect(demanding.apply({ type: 'relax' })).toBeUndefined()
    expect(gameStatus(demanding, undefined, 'none').isDemanding).toBe(false)
    expect(demanding.apply({ type: 'relax' })).toBe('unavailable')
  })

  it('is kept in a file, and by the changes of the place', () => {
    const copy = copyOf(newTower([LIFT], { isDemanding: true }))
    copy.world.adoptPlace()
    expect(copy.world.config.isDemanding).toBe(true)
    copy.apply({ type: 'relax' })
    expect(copyOf(copy).world.config.isDemanding).toBe(false)
  })
})

it('every text gives the values of the game under way', () => {
  const [relaxed, demanding] = MODES.map((isDemanding) => ({ isDemanding }))
  expect([loanText(relaxed), loanText(demanding)]).toEqual([expect.stringMatching(/40\s000\s€$/), expect.stringMatching(/25\s000\s€$/)])
  expect([debtText('1 €', relaxed), debtText('1 €', demanding)]).toEqual([expect.stringContaining('(20 % des revenus'), expect.stringContaining('(35 % des revenus')])
  expect([placePerks('city', relaxed).at(-1), placePerks('city', demanding).at(-1)]).toEqual(['Bruit de la rue du 1er au 5e étage', 'Bruit de la rue du 1er au 10e étage'])
  expect([seasonText('low', relaxed).about, seasonText('low', demanding).about]).toEqual(['Les touristes sont 60 % moins nombreux.', 'Les touristes sont 75 % moins nombreux.'])
  expect(seasonText('high', demanding)).toEqual(seasonText('high', relaxed))
  expect([stormText('now', relaxed).short, stormText('now', demanding).short]).toEqual(['Tempête : moitié moins de visiteurs.', 'Tempête : 65 % de visiteurs en moins.'])
  expect(stormText('coming', relaxed).about).toMatch(/^Moitié moins de visiteurs demain\. /)
})
