import {
  ANGRY_MOOD, ANGRY_REVIEW_PERCENT, BREAKDOWN_MOOD, DIRTY_FROM, HIGH_FLOOR, MOOD, PRICES, RATING_WEIGHT, REVIEW_PERCENT, SHORT_TRIP_MINUTES, START_RATING,
} from '../data/balance.ts'
import { PUBLICS, roomSpec } from '../data/catalog.ts'
import { FIGURES, FIGURE_BONUS } from '../data/figures.ts'
import { RECEPTION, STRIKE, TRADES } from '../data/staff.ts'
import { TASTES, type Rejected, type Sought } from '../data/tastes.ts'
import type { Room } from './building.ts'
import { Parking, Role } from './people.ts'
import { currentNoise } from './survey.ts'
import { isOnStrike } from './trades.ts'
import type { Breakdown, MoodCause, World } from './world.ts'

const MAX_REVIEWS = 40

export interface MoodFactor {
  cause: MoodCause
  points: number
}

export const breakdownOf = (world: World, room: number): Breakdown | undefined => world.breakdowns?.find((breakdown) => breakdown.room === room)

/** Lists what weighs on the mood of a person today, in the room they use. */
export function moodFactors(world: World, person: number, room: Room): MoodFactor[] {
  const { people } = world
  const audience = PUBLICS[people.public[person]]
  const { seeks, rejects } = TASTES[audience]
  const penalty = (cause: Rejected, points: number): MoodFactor => ({
    cause,
    points: -Math.round(rejects.includes(cause) ? (points * MOOD.rejectedPercent) / 100 : points),
  })
  const extraWalk = Math.max(0, people.longestWalk[person] - MOOD.walkFreeCells)
  const factors: MoodFactor[] = [
    penalty('wait', people.waitPenalty[person]),
    penalty('walk', Math.min(MOOD.walkMax, Math.floor(extraWalk / MOOD.walkCellsPerPoint))),
    penalty('dirt', room.dirt >= DIRTY_FROM ? MOOD.dirty : 0),
    penalty('noise', MOOD.noise[currentNoise(world, room)]),
    room.price === 'high' ? penalty('highPrice', -PRICES.high.mood) : { cause: 'lowPrice', points: PRICES[room.price].mood },
    ...placeFactors(world, room),
    { cause: 'trouble', points: breakdownOf(world, room.id) || room.closedUntil > world.tick ? BREAKDOWN_MOOD : 0 },
    { cause: 'reception', points: -receptionPenalty(world, person) },
    { cause: 'strike', points: TRADES.some((trade) => isOnStrike(world, trade)) ? STRIKE.mood : 0 },
  ]
  let sought = 0
  for (const cause of seeks) {
    if (sought >= MOOD.soughtMax || !isFound(world, person, room, cause)) continue
    sought += MOOD.sought
    factors.push({ cause, points: MOOD.sought })
  }
  for (const effect of world.effects) {
    if (effect.kind === 'mood' && (!effect.public || effect.public === audience)) factors.push({ cause: effect.amount > 0 ? 'event' : 'trouble', points: effect.amount })
  }
  return factors.filter(({ points }) => points !== 0)
}

/** The sea seen from the hotel, the clean air of the mountain. */
function placeFactors(world: World, room: Room): MoodFactor[] {
  const { hotelViewMood = 0, residentMood = 0 } = world.config.place
  const hasView = roomSpec(room.type).use === 'hotel' && isHigh(world, room)
  const isHome = room.type === 'apartment' || room.type === 'studio'
  return [{ cause: 'seaView', points: hasView ? hotelViewMood : 0 }, { cause: 'cleanAir', points: isHome ? residentMood : 0 }]
}

const isHigh = (world: World, room: Room) => world.building.toFloor(room.level) >= HIGH_FLOOR

function isFound(world: World, person: number, room: Room, sought: Sought): boolean {
  switch (sought) {
    case 'shortTrips':
      return world.people.longestTrip[person] <= SHORT_TRIP_MINUTES
    case 'parking':
      return world.people.parking[person] !== Parking.None
    case 'highRoom':
      return roomSpec(room.type).use === 'hotel' && isHigh(world, room)
    case 'calm':
      return currentNoise(world, room) === 'low'
    case 'lowPrice':
      return room.price === 'low'
    default:
      return room.amenities.includes(sought)
  }
}

export function moodFrom(factors: MoodFactor[]): number {
  const total = factors.reduce<number>((sum, { points }) => sum + points, MOOD.start)
  return Math.max(0, Math.min(100, total))
}

export const waitPenalty = (overwait: number) => Math.min(MOOD.waitMaxPerTrip, overwait * MOOD.waitPerMinute)

function receptionPenalty({ people, staffing, tick }: World, person: number): number {
  if (tick < (staffing?.calmUntil ?? 0)) return 0
  if (people.role[person] !== Role.Visitor && people.role[person] !== Role.Guest) return 0
  return Math.min(RECEPTION.moodMax, Math.max(0, people.moodSum[person] - RECEPTION.freeMinutes) * RECEPTION.moodPerMinute)
}

export const ratingFrom = (mood: number) => 1 + mood / 25

/** Some people publish a review, unhappy ones more often. */
export function maybeReview(world: World, person: number, room: Room, mood: number, factors: MoodFactor[]): void {
  const { rng, people } = world
  if (!rng.chance(mood < ANGRY_MOOD ? ANGRY_REVIEW_PERCENT : REVIEW_PERCENT)) return
  const rating = ratingFrom(mood)
  const establishment = world.establishmentOf(room)
  const figure = people.figure[person]
  const isCritic = figure === FIGURES.indexOf('viktor') + 1 && rating > START_RATING && world.bonuses.includes('viktor')
  establishment.rating += RATING_WEIGHT * (isCritic ? FIGURE_BONUS.criticWeight : 1) * (rating - establishment.rating)
  establishment.reviewCount++

  const isUnhappy = mood < MOOD.start
  const cause = factors.reduce<MoodFactor>(
    (strongest, factor) => ((isUnhappy ? factor.points < strongest.points : factor.points > strongest.points) ? factor : strongest),
    { cause: 'neutral', points: 0 },
  ).cause
  world.reviews.unshift({
    tick: world.tick, room: room.id, public: PUBLICS[people.public[person]], figure: figure <= FIGURES.length ? figure : 0,
    rating, cause, minutes: people.longestWait[person], variant: rng.next() % 1000,
  })
  world.reviews.length = Math.min(world.reviews.length, MAX_REVIEWS)
  world.events.push({ type: 'review', rating })
}
