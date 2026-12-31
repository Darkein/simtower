import {
  ANGRY_MOOD, ANGRY_REVIEW_PERCENT, BREAKDOWN_MOOD, DIRTY_FROM, HIGH_FLOOR, MOOD, PRICES, RATING_WEIGHT, REVIEW_PERCENT, SHORT_TRIP_MINUTES, START_RATING, ratingFrom,
} from '../data/balance.ts'
import { HOMES, PUBLICS, roomSpec } from '../data/catalog.ts'
import { BAD_RATING, rulesOf } from '../data/demanding.ts'
import { FIGURES, FIGURE_BONUS } from '../data/figures.ts'
import { COOL_REVIEW_ONE_IN } from '../data/places.ts'
import { RECEPTION, STRIKE, TRADES } from '../data/staff.ts'
import { AMENITIES, TASTES, type Amenity, type Rejected, type Sought } from '../data/tastes.ts'
import type { Room } from './building.ts'
import { heatPenalty, isPleasantlyCool } from './cooling.ts'
import { servicePoints } from './morale.ts'
import { Parking, Role, hasParked } from './people.ts'
import { isUnlocked } from './progress.ts'
import { touchFactors } from './rubble.ts'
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
    penalty('heat', heatPenalty(world, room)),
    ...placeFactors(world, room),
    ...touchFactors(world, room),
    { cause: 'parking', points: people.parking[person] === Parking.InVain ? -(world.config.place.cars?.mood ?? 0) : 0 },
    { cause: 'trouble', points: breakdownOf(world, room.id) || room.closedUntil > world.tick ? BREAKDOWN_MOOD : 0 },
    { cause: 'reception', points: -receptionPenalty(world, person) },
    { cause: 'strike', points: TRADES.some((trade) => isOnStrike(world, trade)) ? STRIKE.mood : 0 },
    { cause: 'service', points: servicePoints(world, room) },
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
  const isHome = HOMES.includes(room.type)
  return [{ cause: 'seaView', points: hasView ? hotelViewMood : 0 }, { cause: 'cleanAir', points: isHome ? residentMood : 0 }]
}

const isHigh = (world: World, room: Room) => world.building.toFloor(room.level) >= HIGH_FLOOR

function isFound(world: World, person: number, room: Room, sought: Sought): boolean {
  switch (sought) {
    case 'shortTrips':
      return world.people.longestTrip[person] <= SHORT_TRIP_MINUTES
    case 'parking':
      return hasParked(world.people, person)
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

/** What this person looks for in vain, among all that the player can offer in this room. */
export function missingFor(world: World, person: number, room: Room): Sought[] {
  const isPossible = (sought: Sought) => {
    if (sought === 'highRoom') return roomSpec(room.type).use === 'hotel'
    if (sought === 'parking') return isUnlocked(world, 'parking')
    return !(sought in AMENITIES) || AMENITIES[sought as Amenity].rooms.some((type) => isUnlocked(world, type))
  }
  return TASTES[PUBLICS[world.people.public[person]]].seeks.filter((sought) => isPossible(sought) && !isFound(world, person, room, sought))
}

/** First what bothered, then what was missing, then what only separates a good stay from a perfect one. */
function regretOf(world: World, person: number, room: Room, factors: MoodFactor[], variant: number): MoodCause | undefined {
  const [worst] = factors.filter(({ points }) => points < 0).sort((a, b) => a.points - b.points)
  if (worst) return worst.cause
  const missing: MoodCause[] = missingFor(world, person, room)
  if (missing.length > 0) return pick(missing, variant)
  const details: MoodCause[] = []
  if (roomSpec(room.type).use === 'client' && servicePoints(world, room) < MOOD.service.max / 2) details.push('service')
  if (room.price !== 'low') details.push('lowPrice')
  return details.length > 0 ? pick(details, variant) : undefined
}

/** The wording depends on the last digits of the variant: this one must not follow them. */
const pick = <Item>(items: Item[], variant: number): Item => items[Math.floor(variant / 10) % items.length]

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

/** Some people publish a review, unhappy ones more often. */
export function maybeReview(world: World, person: number, room: Room, mood: number, factors: MoodFactor[]): void {
  const { rng, people } = world
  if (!rng.chance(mood < ANGRY_MOOD ? ANGRY_REVIEW_PERCENT : REVIEW_PERCENT)) return
  const rating = ratingFrom(mood)
  const establishment = world.establishmentOf(room)
  const figure = people.figure[person]
  const isCritic = figure === FIGURES.indexOf('viktor') + 1 && rating > START_RATING && world.bonuses.includes('viktor')
  const weight = rating < BAD_RATING ? rulesOf(world.config).badReviewWeight : RATING_WEIGHT
  establishment.rating += weight * (isCritic ? FIGURE_BONUS.criticWeight : 1) * (rating - establishment.rating)
  establishment.reviewCount++

  const isUnhappy = mood < MOOD.start
  const variant = rng.next() % 1000
  const strongest = factors.reduce((most, { points }) => (isUnhappy ? Math.min(most, points) : Math.max(most, points)), 0)
  const causes = strongest === 0 ? [] : factors.filter(({ points }) => points === strongest).map(({ cause }) => cause)
  const isCool = isPleasantlyCool(world, room)
  const praisesCoolness = !isUnhappy && isCool && Math.floor(variant / 100) % COOL_REVIEW_ONE_IN === 0
  // A cool room may still cost a point or two: too little to regret the heat beside a praise of the coolness.
  const regret = isUnhappy ? undefined : regretOf(world, person, room, isCool ? factors.filter(({ cause }) => cause !== 'heat') : factors, variant)
  world.reviews.unshift({
    tick: world.tick, room: room.id, public: PUBLICS[people.public[person]], figure: figure <= FIGURES.length ? figure : 0,
    rating, cause: praisesCoolness ? 'cool' : causes.length > 0 ? pick(causes, variant) : 'neutral', minutes: people.longestWait[person], variant,
    // A missing field and an undefined one are the same in a file, not in the checksum of the game.
    ...(regret && { regret }),
  })
  world.reviews.length = Math.min(world.reviews.length, MAX_REVIEWS)
  world.events.push({ type: 'review', rating })
}
