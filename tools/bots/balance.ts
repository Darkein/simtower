/**
 * Plays every kind of player in every place and checks what the rules expect of them, on several threads.
 * Usage: node tools/bots/balance.ts [kinds of player, monoculture or ruined] [number of seeds, 5] [places] [both | relaxed | demanding] [first seed, 1] [options anywhere]
 * BOT_THREADS=4 takes the whole computer: without it, two cores stay free.
 *
 * The results are kept in node_modules/.cache/bots, and read again as long as no file that a game runs has changed: src/sim, src/data, the bots, not this file.
 * --new: plays every game again, whatever is kept.
 * --screen: for an attempt. Plays 2 seeds first, and stops there when a check fails clearly, see SCREENING.
 * --whole: plays to the end the games that are only compared with the careful player. Without it, and when careful is played too, they stop once they are
 * surely too late, see LATER: every OK and every FAIL stays the same.
 */
import { DEMAND } from '../../src/data/balance.ts'
import { ROOMS, ROOM_TYPES, roomSpec } from '../../src/data/catalog.ts'
import { FEAT_ROOMS, featOf, type FeatRoom } from '../../src/data/feats.ts'
import { PLACES, PLACE_IDS, type PlaceId } from '../../src/data/places.ts'
import { VOCATIONS, VOCATION_PUBLICS, type Vocation } from '../../src/data/policies.ts'
import type { Period } from './game.ts'
import { FOLDER_NAME, KeptResults } from './kept.ts'
import { HOT_STYLES, LATEST_ROOMS, RUBBLE_STYLES } from './planner.ts'
import { Players, THREADS } from './players.ts'
import { CURVE_DAYS, KINDS, RECOVERY_DAYS, RUIN, USES, WRECK_DAYS, lastDayOf, type Game, type Kind, type Result } from './trial.ts'

/** When a hard place must let its careful players finish. */
const HARD_PLACE_END = { from: 133, to: 163 }
/** Those whose demanding games are compared with the relaxed ones. */
const DEMANDING_KINDS: readonly Kind[] = ['careful', 'distracted', 'ruined', 'tolerant']
const isHotKind = (kind: Kind) => HOT_STYLES.some((style) => style === kind)
const isRubbleKind = (kind: Kind) => RUBBLE_STYLES.some((style) => style === kind)

/**
 * The players whose end is only compared with the one of the careful player: by how many percent of its days their checks want them later.
 * The checks read these numbers. Never here: a player whose checks need the exact end, that it finishes, or what happens in its last days.
 */
const LATER = { stacker: 0, enthusiast: 0, collector: 0, payer: 15, unrepaired: 10, uncooled: 20, chilled: 0, even: 0, carless: 8, swapped: 0, switcher: 0, rowByRow: 3, tolerant: 3, cheapest: 3, homely: 10 } satisfies Partial<Record<Kind, number>>
/** The same for who never thinks about a find. Their exact end counts too, to compare them. */
const FINDS_LATER = 3
const FINDS_GAP = 8
/** In low buildings the staff hardly waits for the elevators, and is seldom angry: who never looks at it must at least end later. */
const STAFF_LATER = 3
/** They go on for so many percent more, to tell a player a little too late from one that is lost. */
const LATER_DETAIL = 20

/**
 * With two seeds, a check fails clearly when it still fails with its limit moved by so much: `limit` is a part of its value, or of the days of the careful player
 * where the limit is a delay, and `games` a part of the games where the check counts them. Measured on the ten pairs of seeds out of five, in the desert: 99 % of
 * the median delays lose less than 5.3 points beside those of the five seeds, and no share of later games moves by more than a third.
 * A check that a single game breaks, without any number, has no margin: more seeds would never repair it.
 */
interface Margin {
  limit: number
  games: number
}
const EXACT: Margin = { limit: 0, games: 0 }
const SCREENING: Margin = { limit: 0.08, games: 0.35 }
const SCREENING_SEEDS = 2

/** Games stopped because they were too late, in place of the day of their end: after any other, but before those that never end. */
const TOO_LATE = 1_000_000

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]
/** What the report says, and the checks that fail clearly. */
let lines: string[] = []
let clearFailures: string[] = []
function check(name: string, passes: (margin: Margin) => boolean, detail: string): void {
  const isPassed = passes(EXACT)
  lines.push(`${isPassed ? 'OK  ' : 'FAIL'} ${name} | ${detail}`)
  if (!isPassed && !passes(SCREENING)) clearFailures.push(name)
}
/** The games that never open the great project come last. */
const endOf = ({ isFinished, day, stopDay }: Result) => (isFinished ? day : stopDay ? TOO_LATE + stopDay : Infinity)
const dayText = (day: number) => (day > TOO_LATE && day < Infinity ? `${day - TOO_LATE}+` : `${day}`)
const describeTown = ({ people, cleared, heaps, kept, given, used, built, demolished, money, moods, hotel }: NonNullable<Result['town']>) => [
  `${people} people`, `${used} % of the cells used`, `${cleared} heaps of ${heaps} cleared`, `finds ${kept} kept ${given} given`, `${demolished} rooms of ${built} demolished`,
  `money every ${CURVE_DAYS} days ${money.map((value) => `${Math.round(value / 1000)}k`).join(' ')}`, `moods ${Object.entries(moods).map(([audience, mood]) => `${audience} ${mood}`).join(' ')}`, `hotels ${hotel.toFixed(1)}`,
].join(', ')
const describe = ({ place, vocation, seed, isFinished, stopDay, day, star, starDays, isDemanding, basement, coolness, cells, below, town }: Result) =>
  `${isDemanding ? 'demanding ' : ''}${place} ${vocation} s${seed}: ${starDays.join('/')} ${isFinished ? `end ${day}` : stopDay ? `too late, stopped on day ${stopDay} at ${star}*` : `stays at ${star}*`}${basement === undefined ? '' : `, basement ${basement} % full, coolness ${coolness} %, ${cells} cells, ${below} foundations/coolings/car parks`}${town ? `, ${describeTown(town)}` : ''}`

/** Days between the star of a great place and its feat, below zero when the feat came first. */
const featDelay = ({ featDays, starDays }: Result, room: FeatRoom) => (featDays[room] ?? Infinity) - starDays[ROOMS[room].star - 2]

/**
 * Where no wall can move, a careful player does without the great place that waits for people whom its vocation does not bring: their homes would take the cells of
 * the others. The same feat is then asked from the collector, who wants it: it must reach it in time and finish all the same.
 */
function isLeftByChoice({ place, vocation }: Result, room: FeatRoom): boolean {
  const feat = featOf(room)!
  return feat.kind === 'people' && PLACES[place].outlines?.every(({ isFixed }) => isFixed) === true && !feat.publics.some((audience) => VOCATION_PUBLICS[vocation].includes(audience))
}

/** How often each trouble comes, and what the wages weigh. */
function reportTroubles(kind: string, games: Result[]): void {
  for (let star = 1; star <= 5; star++) {
    const periods = games.map(({ periods: all }) => all[star - 1]).filter((period) => period?.days > 0)
    if (periods.length === 0) continue
    const sum = (valueOf: (period: Period) => number) => periods.reduce((total, period) => total + valueOf(period), 0)
    const days = sum((period) => period.days)
    const names = [...new Set(periods.flatMap(({ troubles }) => Object.keys(troubles)))].sort()
    const rates = names.map((name) => ({ name, rate: (10 * sum(({ troubles }) => troubles[name] ?? 0)) / days })).filter(({ rate }) => rate > 0)
    const wages = ((100 * sum((period) => period.wages)) / sum(({ revenue }) => revenue)).toFixed(1)
    lines.push(`     ${kind} at ${star}*: ${Math.round(days / periods.length)} days, wages ${wages} %, per 10 days: ${rates.map(({ name, rate }) => `${name} ${rate.toFixed(1)}`).join(', ')}`)
  }
}

type GamesOf = (kind: Kind, isDemanding?: boolean) => Result[]
const percentLater = (value: number, reference: number) => (value === Infinity ? 'never' : value > TOO_LATE ? 'too late' : `${((100 * value) / reference - 100).toFixed(1)} %`)
const ends = (games: Result[]) => games.map(endOf)

/** Each game beside the one of the careful player with the same vocation and the same seed: medians alone may pass on the luck of one seed. */
function duels(games: Result[], careful: Result[]) {
  const pairs = games.flatMap((game) => careful.filter(({ vocation, seed }) => vocation === game.vocation && seed === game.seed).map((usual) => ({ day: endOf(game), usual: endOf(usual) })))
  const medians = VOCATIONS.map((vocation) => ({ vocation, day: median(ends(games.filter((game) => game.vocation === vocation))), usual: median(ends(careful.filter((game) => game.vocation === vocation))) }))
    .filter(({ day }) => day !== undefined)
  const later = pairs.filter(({ day, usual }) => day > usual).length
  const earlier = pairs.filter(({ day, usual }) => day < usual).length
  return {
    medians, isMostlyLater: ({ games: part }: Margin) => later * 3 >= pairs.length * (2 - 3 * part), isMostlyEarlier: ({ games: part }: Margin) => earlier * 2 > pairs.length * (1 + 2 * part),
    text: `${medians.map(({ vocation, day, usual }) => `${vocation} ${usual} to ${dayText(day)} (${percentLater(day, usual)})`).join(', ')}; game by game ${later} later, ${pairs.length - later - earlier} level, ${earlier} earlier: ${pairs.map(({ day, usual }) => `${usual}>${dayText(day)}`).join(' ')}`,
  }
}

/** What a hard place expects of its careful player, then, where it is hot, what each other way to share the basement and the cold costs. */
function reportHardPlaces(of: GamesOf, places: readonly PlaceId[]): void {
  for (const place of places.filter((each) => PLACES[each].isHard)) {
    const here = (kind: Kind, vocation?: Vocation) => of(kind).filter((game) => game.place === place && (!vocation || game.vocation === vocation))
    const careful = here('careful')
    if (careful.length === 0) continue
    const { from, to } = HARD_PLACE_END
    check(`${place}, careful: ends between days ${from} and ${to}`, ({ limit }) => ends(careful).every((day) => day >= from * (1 - limit) && day <= to * (1 + limit)), ends(careful).join(' '))
    const secondStar = (games: Result[]) => median(games.map(({ starDays }) => starDays[0] ?? Infinity))
    const inCity = of('careful').filter((game) => game.place === 'city')
    if (inCity.length > 0) check(`${place}, careful: second star at most 5 days after the city`, ({ limit }) => secondStar(careful) <= (secondStar(inCity) + 5) * (1 + limit), `day ${secondStar(careful)}, city ${secondStar(inCity)}`)
    const towns = careful.flatMap(({ town = [] }) => town)
    if (towns.length > 0) {
      check(`${place}, careful: at most 10 % of the rooms demolished`, ({ limit }) => towns.every(({ demolished, built }) => demolished <= built * (0.1 + limit)), towns.map(({ demolished, built }) => `${demolished}/${built}`).join(' '))
      const used = towns.map((town) => town.used)
      check(`${place}, careful: at least 85 % of the cells used in the end (median)`, ({ limit }) => median(used) >= 85 * (1 - limit), used.join(' '))
    }
    if (PLACES[place].rubble) reportRubble(place, here)
    if (!PLACES[place].heat) continue
    check(`${place}, careful: basement at least 85 % full in the end`, ({ limit }) => careful.every(({ basement = 0 }) => basement >= 85 * (1 - limit)), careful.map(({ basement }) => basement).join(' '))
    check(`${place}, careful: average coolness between 40 and 90 % in the end`, ({ limit }) => careful.every(({ coolness = 0 }) => coolness >= 40 * (1 - limit) && coolness <= 90 * (1 + limit)), careful.map(({ coolness }) => coolness).join(' '))
    const isLaterBy = (percent: number, { limit }: Margin) => ({ day, usual }: { day: number; usual: number }) => day > usual * (1 - limit) && day >= usual * (1 + percent / 100 - limit)
    const [uncooled, carless, switcher] = (['uncooled', 'carless', 'switcher'] as const).map((kind) => duels(here(kind), careful))
    if (here('uncooled').length > 0) check(`${place}, uncooled: at least ${LATER.uncooled} % later, or never`, (margin) => uncooled.medians.every(isLaterBy(LATER.uncooled, margin)), uncooled.text)
    for (const kind of ['chilled', 'even'] as const) {
      const { medians, isMostlyLater, text } = duels(here(kind), careful)
      if (medians.length > 0) check(`${place}, ${kind}: later than careful in the medians, and in two games out of three`, (margin) => isMostlyLater(margin) && medians.every(isLaterBy(LATER[kind], margin)), text)
    }
    if (here('carless', 'business').length > 0) {
      const { medians, isMostlyLater } = duels(here('carless', 'business'), here('careful', 'business'))
      check(`${place}, carless: at least ${LATER.carless} % later in business, or never, and later in two games out of three`, (margin) => isMostlyLater(margin) && medians.every(isLaterBy(LATER.carless, margin)), carless.text)
    }
    if (here('swapped').length > 0) {
      const { medians, isMostlyLater, text } = duels(here('swapped'), careful)
      check(`${place}, swapped: the basement of another vocation is slower everywhere, and in two games out of three`, (margin) => isMostlyLater(margin) && medians.every(isLaterBy(LATER.swapped, margin)), text)
    }
    const low = duels(here('low'), careful)
    if (here('low').length > 0) check(`${place}, low: finishes in two vocations at least, one foundation less`, ({ games: part }) => low.medians.filter(({ day }) => day !== Infinity).length >= 2 - VOCATIONS.length * part, low.text)
    if (here('switcher').length > 0) check(`${place}, switcher: not earlier than careful, in the medians nor in most games`, (margin) => !switcher.isMostlyEarlier(margin) && switcher.medians.every(({ day, usual }) => day >= usual * (1 - margin.limit)), switcher.text)
    const towers = (['tall', 'fresh', 'drivers'] as const).filter((kind) => here(kind).length > 0)
    if (towers.length < 3) continue
    const medians = towers.map((kind) => median(ends(here(kind))))
    check(`${place}, three towers: all finish, the slowest at most 15 % after the fastest`, ({ limit }) => towers.every((kind) => here(kind).every(({ isFinished }) => isFinished)) && Math.max(...medians) <= Math.min(...medians) * (1.15 + limit),
      towers.map((kind, index) => `${kind} ${medians[index]} (${ends(here(kind)).join(' ')})`).join(', '))
    // In the order of `below`: foundations, coolings, car parks.
    const shares = towers.map((kind) => USES.map((_, use) => median(here(kind).map(({ below = '' }) => Number(below.split('/')[use])))))
    check(`${place}, three towers: each has the most of its own use`, ({ limit }) => USES.every((_, use) => shares.every((share, tower) => tower === use || share[use] < shares[use][use] * (1 + limit))), towers.map((kind, index) => `${kind} ${shares[index].join('/')}`).join(', '))
  }
}

/** What each other way to clear, and to choose among the finds, costs: over all the games of the place, whatever their vocation. */
function reportRubble(place: PlaceId, here: (kind: Kind) => Result[]): void {
  const usual = median(ends(here('careful')))
  for (const [kind, percent] of [...(['rowByRow', 'tolerant', 'cheapest', 'homely'] as const).map((each) => [each, LATER[each]] as const), ['keeper', FINDS_LATER], ['giver', FINDS_LATER], ['indifferent', STAFF_LATER]] as const) {
    if (here(kind).length === 0) continue
    const day = median(ends(here(kind)))
    check(`${place}, ${kind}: at least ${percent} % later, or never (median of all)`, ({ limit }) => day >= usual * (1 + percent / 100 - limit), `${usual} to ${dayText(day)} (${percentLater(day, usual)}); ${duels(here(kind), here('careful')).text}`)
  }
  const [keeper, giver] = (['keeper', 'giver'] as const).map((kind) => median(ends(here(kind))))
  if (keeper && giver) check(`${place}, keeper and giver: at most ${FINDS_GAP} % apart (medians of all)`, ({ limit }) => Math.max(keeper, giver) <= Math.min(keeper, giver) * (1 + FINDS_GAP / 100 + limit), `${keeper} and ${giver}`)
}

/** Mistakes must cost more, and nothing else. */
function reportDemanding(of: GamesOf, places: readonly PlaceId[]): void {
  const endIn = (kind: Kind, place: PlaceId, isDemanding: boolean) => median(ends(of(kind, isDemanding).filter((game) => game.place === place)))
  const careful = of('careful', true)
  const hasBoth = careful.length > 0 && of('careful').length > 0
  if (hasBoth) {
    const pairs = places.map((place) => ({ place, usual: endIn('careful', place, false), day: endIn('careful', place, true) }))
    check('demanding, careful: at most 10 % longer', ({ limit }) => pairs.every(({ day, usual }) => day <= usual * (1.1 + limit)), pairs.map(({ place, day, usual }) => `${place} ${usual} to ${day} (${percentLater(day, usual)})`).join(', '))
  }
  // The hesitant player is as fast as the careful one: only the distracted player makes enough mistakes to pay for them.
  const distracted = of('distracted', true)
  if (distracted.length > 0) check('demanding, distracted (in place of hesitant): finishes all the same', () => distracted.every(({ isFinished }) => isFinished), ends(distracted).join(' '))
  // Where rubble makes no mistake dearer than the one of who leaves it beside its rooms, that player is the one to compare: being slow breaks no rule of a demanding game.
  for (const [kind, name] of [['distracted', 'distracted (in place of hesitant)'], ['tolerant', 'tolerant (in place of distracted, where there is rubble)']] as const) {
    const compared = places.filter((place) => (kind === 'tolerant') === (PLACES[place].rubble !== undefined))
    if (compared.length === 0 || !hasBoth || of(kind).length === 0 || of(kind, true).length === 0) continue
    const pairs = compared.map((place) => {
      const [relaxed, demanding] = [false, true].map((isDemanding) => (100 * endIn(kind, place, isDemanding)) / endIn('careful', place, isDemanding) - 100)
      return { place, relaxed, demanding }
    })
    check(`demanding, ${name}: further behind careful than in relaxed`, ({ limit }) => pairs.every(({ relaxed, demanding }) => demanding > relaxed - 100 * limit), pairs.map(({ place, relaxed, demanding }) => `${place} ${relaxed.toFixed(1)} to ${demanding.toFixed(1)} %`).join(', '))
  }
}

/** The checks that fail clearly are listed too. */
function report(results: Result[], places: readonly PlaceId[]): { lines: string[]; clearFailures: string[] } {
  lines = []
  clearFailures = []
  const sorted = results.toSorted((a, b) => `${a.place}${a.vocation}${a.seed}`.localeCompare(`${b.place}${b.vocation}${b.seed}`))
  const of = (kind: Kind, isDemanding = false) => sorted.filter((result) => result.kind === kind && Boolean(result.isDemanding) === isDemanding)
  for (const [kind, isDemanding] of KINDS.flatMap((each) => [[each, false], [each, true]] as const)) {
    const games = of(kind, isDemanding)
    if (games.length === 0) continue
    for (const game of games) lines.push(`     ${kind} ${describe(game)}${game.onlyRoom ? ` ${game.onlyRoom}` : ''}`)
    reportTroubles(isDemanding ? `demanding ${kind}` : kind, games)
  }
  const medianEnd = (kind: Kind, place: PlaceId, vocation: Vocation) => median(of(kind).filter((game) => game.place === place && game.vocation === vocation).map(endOf))
  const pairs = places.flatMap((place) => VOCATIONS.map((vocation) => ({ place, vocation })))
  /** Percent of days more than a careful player. */
  const delaysOf = (kind: Kind) => pairs.map(({ place, vocation }) => Math.round(100 * medianEnd(kind, place, vocation) / medianEnd('careful', place, vocation) - 100))
  const delaysText = (kind: Kind) => delaysOf(kind).map((delay) => (delay === Infinity ? 'never' : delay > TOO_LATE / 1000 ? 'too late' : `${delay} %`)).join(', ')
  const careful = of('careful')
  if (careful.length > 0) {
    const worst = (key: 'poorDays' | 'idleDays' | 'topShare') => {
      const top = careful.toSorted((a, b) => b[key] - a[key])[0]
      return `${top[key].toFixed(1)} (${top.place} ${top.vocation} s${top.seed}${key === 'topShare' ? ` ${top.topRoom}` : ''})`
    }
    const days = ends(careful)
    check('careful: ends between days 120 and 240', ({ limit }) => days.every((day) => day >= 120 * (1 - limit) && day <= 240 * (1 + limit)), `${Math.min(...days)} to ${Math.max(...days)}`)
    const fastest = places.map((place) => {
      const days = VOCATIONS.map((vocation) => medianEnd('careful', place, vocation))
      check(`careful: in ${place}, slowest vocation at most 25 % slower`, ({ limit }) => Math.max(...days) <= Math.min(...days) * (1.25 + limit), days.join(' '))
      return VOCATIONS[days.indexOf(Math.min(...days))]
    })
    const isFastestEverywhere = (vocation: Vocation, limit: number) =>
      places.every((place) => VOCATIONS.every((other) => other === vocation || medianEnd('careful', place, vocation) * (1 + limit) < medianEnd('careful', place, other)))
    if (places.length > 1) check('careful: the fastest vocation changes with the place', ({ limit }) => new Set(fastest).size > 1 || (limit > 0 && !VOCATIONS.some((vocation) => isFastestEverywhere(vocation, limit))), fastest.join(' '))
    check('careful: no room type above 35 %', ({ limit }) => careful.every(({ topShare }) => topShare <= 35 * (1 + limit)), worst('topShare'))
    for (const room of FEAT_ROOMS) {
      const isOnTime = (game: Result, limit: number) => featDelay(game, room) >= 5 * (1 - limit) && featDelay(game, room) <= 40 * (1 + limit)
      const collectors = ({ place, vocation }: Result) => of('collector').filter((game) => game.place === place && game.vocation === vocation)
      const isLeftToCollectors = (game: Result) => featDelay(game, room) === Infinity && isLeftByChoice(game, room)
      const isReached = (game: Result, limit: number) => isOnTime(game, limit) || (isLeftToCollectors(game) && collectors(game).length > 0 && collectors(game).every((other) => other.isFinished && isOnTime(other, limit)))
      check(`careful: feat of the ${room} 5 to 40 days after its star`, ({ limit }) => careful.every((game) => isReached(game, limit)),
        careful.map((game) => (isLeftToCollectors(game) ? `left (collectors ${collectors(game).map((other) => featDelay(other, room)).join(' ') || 'not played'})` : featDelay(game, room) === Infinity ? 'never' : featDelay(game, room))).join(' '))
    }
    const unbuilt = careful.flatMap(({ place, vocation, seed, featDays, placeDays }) =>
      FEAT_ROOMS.filter((room) => featDays[room] && !placeDays[room]).map((room) => `${place} ${vocation} s${seed} ${room}`))
    check('careful: builds each great place that opens', () => unbuilt.length === 0, unbuilt.join(', '))
    check('careful: never poor for more than 3 days', ({ limit }) => careful.every(({ poorDays }) => poorDays <= 3 * (1 + limit)), worst('poorDays'))
    check('careful: never idle for more than 1 day', ({ limit }) => careful.every(({ idleDays }) => idleDays <= 1 + limit), worst('idleDays'))
  }
  reportHardPlaces(of, places)
  reportDemanding(of, places)
  const stackers = of('stacker')
  if (stackers.length > 0 && careful.length > 0) check('stacker: at most 10 % earlier', ({ limit }) => delaysOf('stacker').every((delay) => delay >= -10 - 100 * limit), delaysText('stacker'))
  if (of('enthusiast').length > 0 && careful.length > 0) check('enthusiast: at most 10 % earlier', ({ limit }) => delaysOf('enthusiast').every((delay) => delay >= -10 - 100 * limit), delaysText('enthusiast'))
  if (of('collector').length > 0 && careful.length > 0) check('collector: at most 10 % earlier', ({ limit }) => delaysOf('collector').every((delay) => delay >= -10 - 100 * limit), delaysText('collector'))
  const hesitant = of('hesitant')
  if (hesitant.length > 0) {
    check('hesitant: third star before day 90', ({ limit }) => hesitant.every(({ starDays }) => starDays[1] < 90 * (1 + limit)), hesitant.map(({ starDays }) => starDays[1] ?? 'never').join(' '))
    check('hesitant: ends before day 300', () => hesitant.every(({ isFinished }) => isFinished), hesitant.map(endOf).join(' '))
  }
  const passive = of('passive')
  if (passive.length > 0) check('passive: never 5 stars', () => passive.every(({ star }) => star < 5), passive.map(({ star }) => star).join(' '))
  const payers = of('payer')
  if (payers.length > 0 && careful.length > 0) check(`payer: at least ${LATER.payer} % later, or never`, ({ limit }) => delaysOf('payer').every((delay) => delay >= LATER.payer - 100 * limit), delaysText('payer'))
  if (of('unrepaired').length > 0 && careful.length > 0) check(`unrepaired: at least ${LATER.unrepaired} % later in the median`, ({ limit }) => median(delaysOf('unrepaired')) >= LATER.unrepaired - 100 * limit, delaysText('unrepaired'))
  const countIn = ({ periods }: Result, trouble: string) => periods.reduce((sum, { troubles }) => sum + (troubles[trouble] ?? 0), 0)
  const strikesIn = (game: Result) => countIn(game, 'strike')
  const indifferent = of('indifferent')
  if (indifferent.length > 0) {
    const notices = indifferent.map((game) => countIn(game, 'strikeNotice'))
    check('indifferent: a strike notice in most games', ({ games: part }) => notices.filter((count) => count > 0).length > notices.length * (1 / 2 - part), `${notices.join(' ')} notices, ${indifferent.map(strikesIn).join(' ')} strikes`)
  }
  if (careful.length > 0) check('careful: no strike', () => careful.every((game) => strikesIn(game) === 0), careful.map(strikesIn).join(' '))
  const stingy = of('stingy')
  if (stingy.length > 0) check('stingy: strikes, and never 5 stars', () => stingy.every((game) => strikesIn(game) > 0 && game.star < 5), stingy.map((game) => `${strikesIn(game)} strikes ${game.star}*`).join(', '))
  const careless = of('careless')
  if (careless.length > 0) check('careless: 2 stars at most', () => careless.every(({ star }) => star <= 2), careless.map(({ star }) => star).join(' '))
  const wreckers = of('wrecker')
  if (wreckers.length > 0) check('wrecker, still rich when it reforms: recovers in 45 days', ({ limit }) => wreckers.every(({ money, reputation }) => money > 0 && reputation >= 3 * (1 - limit)), wreckers.map(({ money, reputation }) => `${Math.round(money / 1000)}k ${reputation.toFixed(1)}`).join(', '))
  for (const [mode, days] of Object.entries(RECOVERY_DAYS)) {
    const ruined = of('ruined', mode === 'demanding')
    if (ruined.length === 0) continue
    check(`${mode}, wrecker ruined on day ${WRECK_DAYS} (${RUIN / 1000}k): recovers for good in ${days} days`, ({ limit }) => ruined.every(({ recovery }) => recovery <= days * (1 + limit)),
      ruined.map(({ place, vocation, seed, recovery, loans, money, reputation }) => `${place} ${vocation} s${seed} after ${recovery.toFixed(1)} days, ${loans} loans, ${Math.round(money / 1000)}k ${reputation.toFixed(1)}`).join(', '))
  }
  const monocultures = of('monoculture')
  if (monocultures.length > 0) check('a single room type never exceeds 3 stars, or the star that opens it', () => monocultures.every((game) => isRoomOpened(game) && game.star <= Math.max(3, ROOMS[game.onlyRoom!].star)), monocultures.map((game) => `${game.place} ${game.onlyRoom} ${isRoomOpened(game) ? game.star : 'never opened'}`).join(', '))
  return { lines, clearFailures }
}

/** Has this only room ever opened? Before that, its player is a careful one. */
const isRoomOpened = ({ onlyRoom, featDays }: Result) => featOf(onlyRoom!) === undefined || onlyRoom! in featDays

/** A great place that its feat keeps closed says nothing: another vocation may open it. */
async function playAlone(game: Game, players: Players): Promise<Result> {
  let result = await players.play(game, false)
  for (const vocation of VOCATIONS) if (!isRoomOpened(result)) result = await players.play({ ...game, vocation }, false)
  return result
}

/** The careful games first: the others stop from their ends. */
function playAll(games: Game[], players: Players, isWhole: boolean): Promise<Result[]> {
  const isReference = ({ kind, isDemanding }: Game) => kind === 'careful' && !isDemanding
  const references = games.filter(isReference).map((game) => ({ game, result: players.play(game, true) }))
  /** From this day on, a game is too late for its check, whatever the other seeds give: a check compares medians. */
  const stopDayOf = async (game: Game): Promise<number | undefined> => {
    if (isWhole || game.isDemanding || !(game.kind in LATER)) return undefined
    // It may have to finish in place of the careful player: see isLeftByChoice.
    if (game.kind === 'collector' && PLACES[game.place].outlines) return undefined
    // Those of places with rubble are compared over all the vocations together.
    const careful = await Promise.all(references.filter(({ game: { place, vocation } }) => place === game.place && (isRubbleKind(game.kind) || vocation === game.vocation)).map(({ result }) => result))
    const own = careful.find(({ seed, vocation }) => seed === game.seed && vocation === game.vocation)
    const latest = Math.max(...careful.map(endOf))
    if (!own || latest === Infinity) return undefined
    const percent = 100 + LATER[game.kind as keyof typeof LATER]
    const day = Math.ceil(Math.max(own.day * (percent + LATER_DETAIL), latest * percent) / 100) + 1
    return day < lastDayOf(game) ? day : undefined
  }
  return Promise.all(games.map(async (game) => {
    const reference = references.find((each) => each.game === game)
    if (reference) return reference.result
    if (game.kind === 'monoculture') return playAlone(game, players)
    const stopDay = await stopDayOf(game)
    return players.play(stopDay === undefined ? game : { ...game, stopDay }, false)
  }))
}

const OPTIONS = ['--new', '--screen', '--whole']
const words = process.argv.slice(2)
const options = words.filter((word) => word.startsWith('--'))
const unknown = options.filter((option) => !OPTIONS.includes(option))
if (unknown.length > 0) throw new Error(`${unknown.join(', ')}: the options are ${OPTIONS.join(', ')}`)
const [kindList = KINDS.join(), seedCount = '5', placeList = PLACE_IDS.join(), mode = 'both', firstSeed = '1'] = words.filter((word) => !word.startsWith('--'))
const kinds = kindList.split(',') as Kind[]
const places = placeList.split(',') as PlaceId[]
/** The rooms of the first star that can feed a tower on their own, then the latest ones. */
const basics = ROOM_TYPES.filter((type) => type in DEMAND && (roomSpec(type).star === 1 || LATEST_ROOMS.includes(type)))
const isPlayed = ({ kind, place, isDemanding }: Game) => (!isHotKind(kind) || PLACES[place].heat !== undefined) && (!isRubbleKind(kind) || PLACES[place].rubble !== undefined) && (isDemanding ? mode !== 'relaxed' && DEMANDING_KINDS.includes(kind) : mode !== 'demanding')

function gamesOn(count: number): Game[] {
  const seeds = Array.from({ length: count }, (_, index) => Number(firstSeed) + index)
  return kinds.flatMap((kind) => places.flatMap((place): Game[] => kind === 'monoculture'
    ? basics.map((onlyRoom) => ({ kind, seed: Number(firstSeed), place, vocation: 'business', onlyRoom }))
    : VOCATIONS.flatMap((vocation) => seeds.flatMap((seed) => [{ kind, seed, place, vocation }, { kind, seed, place, vocation, isDemanding: true }])))).filter(isPlayed)
}

const startedAt = performance.now()
const kept = new KeptResults(options.includes('--new'))
const players = new Players(kept)
const play = async (count: number) => report(await playAll(gamesOn(count), players, options.includes('--whole')), places)

/** Is the attempt good enough for all the seeds? */
async function passesScreening(): Promise<boolean> {
  const first = await play(SCREENING_SEEDS)
  const failures = first.lines.filter((line) => line.startsWith('FAIL'))
  const seconds = Math.round((performance.now() - startedAt) / 1000)
  const isPassed = first.clearFailures.length === 0
  console.log((isPassed ? failures : first.lines).join('\n'))
  console.log(`Screening on ${SCREENING_SEEDS} seeds, ${seconds} s: ${failures.length} checks fail, ${first.clearFailures.length} clearly, which means even with each limit ${100 * SCREENING.limit} % looser and ${100 * SCREENING.games} % fewer games where they are counted.`)
  console.log(isPassed ? `Goes on with ${seedCount} seeds.\n` : `Stops here because of:\n${first.clearFailures.map((name) => `     ${name}`).join('\n')}`)
  return isPassed
}

if (!options.includes('--screen') || Number(seedCount) <= SCREENING_SEEDS || await passesScreening()) console.log((await play(Number(seedCount))).lines.join('\n'))
players.close()
console.log(`${players.playedCount + kept.readCount} games in ${Math.round((performance.now() - startedAt) / 1000)} s on ${THREADS} threads: ${players.playedCount} played, ${kept.readCount} read back from ${FOLDER_NAME}`)
