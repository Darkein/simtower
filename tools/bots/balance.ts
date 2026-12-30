/**
 * Plays every kind of player in every place and checks what the rules expect of them, on several threads.
 * Usage: node tools/bots/balance.ts [kinds of player, monoculture or ruined] [number of seeds, 5] [places] [both | relaxed | demanding] [first seed, 1]
 * BOT_THREADS=4 takes the whole computer: without it, two cores stay free.
 */
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { DEMAND } from '../../src/data/balance.ts'
import { ROOMS, ROOM_TYPES, roomSpec, type RoomType } from '../../src/data/catalog.ts'
import { FEAT_ROOMS, type FeatRoom } from '../../src/data/feats.ts'
import { PLACES, PLACE_IDS, type PlaceId } from '../../src/data/places.ts'
import { VOCATIONS, type Vocation } from '../../src/data/policies.ts'
import { heightOf } from '../../src/sim/building.ts'
import { TICKS_PER_DAY, dayOf } from '../../src/sim/time.ts'
import { averageCoolness, basementFilling, coolnessShared } from './basement.ts'
import { playGame, type GameLog, type Period } from './game.ts'
import { HOT_STYLES, LATEST_ROOMS, STYLES } from './planner.ts'

const WRECK_DAYS = 60
/** The wrecker is rich when it reforms: this one has lost everything, and must borrow. */
const RUIN = -50_000
/** Days to recover, in a relaxed then in a demanding game. */
const RECOVERY_DAYS = { relaxed: 45, demanding: 60 }
/** A tower that no longer grows has nothing more to show. */
const LAST_DAY: Partial<Record<Kind, number>> = { stingy: 150, careless: 120, monoculture: 200, wrecker: WRECK_DAYS + RECOVERY_DAYS.relaxed, ruined: WRECK_DAYS + RECOVERY_DAYS.demanding + 15 }
const LONGEST_DAY = 300
const lastDayOf = ({ kind }: Pick<Game, 'kind'>) => LAST_DAY[kind] ?? LONGEST_DAY
/** When a hard place must let its careful players finish. */
const HARD_PLACE_END = { from: 133, to: 163 }
/** What fights for the basement. */
const USES = ['foundation', 'cooling', 'parking'] as const
/** Leaves a few cores to the rest of the computer. */
const THREADS = Number(process.env.BOT_THREADS) || Math.max(1, Math.min(8, availableParallelism() - 2))
const KINDS = [...STYLES, 'monoculture', 'ruined'] as const
type Kind = (typeof KINDS)[number]
/** Those whose demanding games are compared with the relaxed ones. */
const DEMANDING_KINDS: readonly Kind[] = ['careful', 'distracted', 'ruined']
const isHotKind = (kind: Kind) => HOT_STYLES.some((style) => style === kind)

interface Game {
  kind: Kind
  seed: number
  place: PlaceId
  vocation: Vocation
  onlyRoom?: RoomType
  isDemanding?: boolean
}

interface Result extends Game, Pick<GameLog, 'starDays' | 'featDays' | 'placeDays'> {
  /** Day of the opening, or the last day played. */
  day: number
  isFinished: boolean
  star: number
  money: number
  reputation: number
  topRoom: string
  topShare: number
  /** Longest periods in days. */
  poorDays: number
  idleDays: number
  /** Percents at the end, where it is too hot. */
  basement?: number
  coolness?: number
  /** Of the rooms to cool, and how many coolings, foundations and car parks. */
  cells?: number
  below?: string
  /** From the change of player on: loans, and days until the money and the reputation are back for good. */
  loans: number
  recovery: number
  periods: Period[]
}

function play(game: Game): Result {
  const { kind } = game
  const incomeRooms = ROOM_TYPES.filter((type) => roomSpec(type).income > 0 && !roomSpec(type).policy)
  const cheapest = Math.min(...incomeRooms.filter((type) => roomSpec(type).star === 1).map((type) => ROOMS[type].cost))
  let [poor, idle, poorest, idlest] = [0, 0, 0, 0]
  let ruinedUntil = 0
  const { simulation, starDays, featDays, placeDays, periods, loanDays } = playGame({
    ...game,
    style: kind === 'monoculture' ? 'careful' : kind === 'ruined' ? 'wrecker' : kind,
    lastDay: lastDayOf(game),
    reformedOn: kind === 'wrecker' || kind === 'ruined' ? WRECK_DAYS : undefined,
    ruinedTo: kind === 'ruined' ? RUIN : undefined,
    onHour: ({ world: { money, requests, reputation, tick } }) => {
      if (money <= 0 || reputation < 3) ruinedUntil = tick
      poor = money < cheapest ? poor + 1 : 0
      idle = requests.length === 0 ? idle + 1 : 0
      poorest = Math.max(poorest, poor)
      idlest = Math.max(idlest, idle)
    },
  })
  simulation.refresh()
  const { world } = simulation
  const cells: Partial<Record<RoomType, number>> = {}
  let total = 0
  for (const { type, isDemolished } of world.building.rooms) {
    if (isDemolished || roomSpec(type).income === 0) continue
    const size = ROOMS[type].width * heightOf(type)
    cells[type] = (cells[type] ?? 0) + size
    total += size
  }
  const [topRoom, topCells] = Object.entries(cells).sort(([, a], [, b]) => b - a)[0] ?? ['none', 0]
  return {
    ...game, day: dayOf(world.tick), isFinished: world.finishedAt !== -1, starDays, featDays, placeDays, star: world.star, money: world.money,
    reputation: world.reputation, topRoom, topShare: Math.round((100 * topCells) / Math.max(1, total)), poorDays: poorest / 24, idleDays: idlest / 24, periods,
    loans: loanDays.filter((day) => day >= WRECK_DAYS).length, recovery: ruinedUntil / TICKS_PER_DAY - WRECK_DAYS,
    ...(world.config.place.heat && {
      basement: basementFilling(world), coolness: coolnessShared(world), cells: averageCoolness(world, 0).cells,
      below: USES.map((type) => world.building.activeRooms(type).length).join('/'),
    }),
  }
}

function runAll(games: Game[]): Promise<Result[]> {
  // The longest first: the last thread must not start one when the others are done.
  const queue = games.toSorted((a, b) => lastDayOf(b) - lastDayOf(a))
  const results: Result[] = []
  return new Promise((resolve, reject) => {
    for (let index = 0; index < Math.min(THREADS, games.length); index++) {
      const worker = new Worker(new URL(import.meta.url))
      const next = () => {
        const game = queue.shift()
        if (game) worker.postMessage(game)
        else worker.terminate()
      }
      worker.on('error', reject)
      worker.on('message', (result: Result) => {
        results.push(result)
        if (results.length === games.length) resolve(results)
        next()
      })
      next()
    }
  })
}

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]
const check = (name: string, isPassed: boolean, detail: unknown) => console.log(isPassed ? 'OK  ' : 'FAIL', name, '|', detail)
/** The games that never open the great project come last. */
const endOf = ({ isFinished, day }: Result) => (isFinished ? day : Infinity)
const describe = ({ place, vocation, seed, isFinished, day, star, starDays, isDemanding, basement, coolness, cells, below }: Result) =>
  `${isDemanding ? 'demanding ' : ''}${place} ${vocation} s${seed}: ${starDays.join('/')} ${isFinished ? `end ${day}` : `stays at ${star}*`}${basement === undefined ? '' : `, basement ${basement} % full, coolness ${coolness} %, ${cells} cells, ${below} foundations/coolings/car parks`}`

/** Days between the star of a great place and its feat, below zero when the feat came first. */
const featDelay = ({ featDays, starDays }: Result, room: FeatRoom) => (featDays[room] ?? Infinity) - starDays[ROOMS[room].star - 2]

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
    console.log(`     ${kind} at ${star}*: ${Math.round(days / periods.length)} days, wages ${wages} %, per 10 days: ${rates.map(({ name, rate }) => `${name} ${rate.toFixed(1)}`).join(', ')}`)
  }
}

type GamesOf = (kind: Kind, isDemanding?: boolean) => Result[]
const percentLater = (value: number, reference: number) => (value === Infinity ? 'never' : `${((100 * value) / reference - 100).toFixed(1)} %`)
const ends = (games: Result[]) => games.map(endOf)

/** Each game beside the one of the careful player with the same vocation and the same seed: medians alone may pass on the luck of one seed. */
function duels(games: Result[], careful: Result[]) {
  const pairs = games.flatMap((game) => careful.filter(({ vocation, seed }) => vocation === game.vocation && seed === game.seed).map((usual) => ({ day: endOf(game), usual: endOf(usual) })))
  const medians = VOCATIONS.map((vocation) => ({ vocation, day: median(ends(games.filter((game) => game.vocation === vocation))), usual: median(ends(careful.filter((game) => game.vocation === vocation))) }))
    .filter(({ day }) => day !== undefined)
  const later = pairs.filter(({ day, usual }) => day > usual).length
  const earlier = pairs.filter(({ day, usual }) => day < usual).length
  return {
    medians, isMostlyLater: later * 3 >= pairs.length * 2, isMostlyEarlier: earlier * 2 > pairs.length,
    text: `${medians.map(({ vocation, day, usual }) => `${vocation} ${usual} to ${day} (${percentLater(day, usual)})`).join(', ')}; game by game ${later} later, ${pairs.length - later - earlier} level, ${earlier} earlier: ${pairs.map(({ day, usual }) => `${usual}>${day}`).join(' ')}`,
  }
}

/** The share of the basement and of the cold: what each other way to play costs. */
function reportHardPlaces(of: GamesOf, places: readonly PlaceId[]): void {
  for (const place of places.filter((each) => PLACES[each].heat)) {
    const here = (kind: Kind, vocation?: Vocation) => of(kind).filter((game) => game.place === place && (!vocation || game.vocation === vocation))
    const careful = here('careful')
    if (careful.length === 0) continue
    const { from, to } = HARD_PLACE_END
    check(`${place}, careful: ends between days ${from} and ${to}`, ends(careful).every((day) => day >= from && day <= to), ends(careful).join(' '))
    const secondStar = (games: Result[]) => median(games.map(({ starDays }) => starDays[0] ?? Infinity))
    const inCity = of('careful').filter((game) => game.place === 'city')
    if (inCity.length > 0) check(`${place}, careful: second star at most 5 days after the city`, secondStar(careful) <= secondStar(inCity) + 5, `day ${secondStar(careful)}, city ${secondStar(inCity)}`)
    check(`${place}, careful: basement at least 85 % full in the end`, careful.every(({ basement = 0 }) => basement >= 85), careful.map(({ basement }) => basement).join(' '))
    check(`${place}, careful: average coolness between 40 and 90 % in the end`, careful.every(({ coolness = 0 }) => coolness >= 40 && coolness <= 90), careful.map(({ coolness }) => coolness).join(' '))
    const isLaterBy = (percent: number) => ({ day, usual }: { day: number; usual: number }) => day > usual && day >= usual * (1 + percent / 100)
    const [uncooled, carless, switcher] = (['uncooled', 'carless', 'switcher'] as const).map((kind) => duels(here(kind), careful))
    if (here('uncooled').length > 0) check(`${place}, uncooled: at least 20 % later, or never`, uncooled.medians.every(isLaterBy(20)), uncooled.text)
    for (const kind of ['chilled', 'even'] as const) {
      const { medians, isMostlyLater, text } = duels(here(kind), careful)
      if (medians.length > 0) check(`${place}, ${kind}: later than careful in the medians, and in two games out of three`, isMostlyLater && medians.every(isLaterBy(0)), text)
    }
    if (here('carless', 'business').length > 0) {
      const { medians, isMostlyLater } = duels(here('carless', 'business'), here('careful', 'business'))
      check(`${place}, carless: at least 8 % later in business, or never, and later in two games out of three`, isMostlyLater && medians.every(isLaterBy(8)), carless.text)
    }
    if (here('swapped').length > 0) {
      const { medians, isMostlyLater, text } = duels(here('swapped'), careful)
      check(`${place}, swapped: the basement of another vocation is slower everywhere, and in two games out of three`, isMostlyLater && medians.every(isLaterBy(0)), text)
    }
    const low = duels(here('low'), careful)
    if (here('low').length > 0) check(`${place}, low: finishes in two vocations at least, one foundation less`, low.medians.filter(({ day }) => day !== Infinity).length >= 2, low.text)
    if (here('switcher').length > 0) check(`${place}, switcher: not earlier than careful, in the medians nor in most games`, !switcher.isMostlyEarlier && switcher.medians.every(({ day, usual }) => day >= usual), switcher.text)
    const towers = (['tall', 'fresh', 'drivers'] as const).filter((kind) => here(kind).length > 0)
    if (towers.length < 3) continue
    const medians = towers.map((kind) => median(ends(here(kind))))
    check(`${place}, three towers: all finish, the slowest at most 15 % after the fastest`, towers.every((kind) => here(kind).every(({ isFinished }) => isFinished)) && Math.max(...medians) <= Math.min(...medians) * 1.15,
      towers.map((kind, index) => `${kind} ${medians[index]} (${ends(here(kind)).join(' ')})`).join(', '))
    // In the order of `below`: foundations, coolings, car parks.
    const shares = towers.map((kind) => USES.map((_, use) => median(here(kind).map(({ below = '' }) => Number(below.split('/')[use])))))
    check(`${place}, three towers: each has the most of its own use`, USES.every((_, use) => shares.every((share, tower) => tower === use || share[use] < shares[use][use])), towers.map((kind, index) => `${kind} ${shares[index].join('/')}`).join(', '))
  }
}

/** Mistakes must cost more, and nothing else. */
function reportDemanding(of: GamesOf, places: readonly PlaceId[]): void {
  const endIn = (kind: Kind, place: PlaceId, isDemanding: boolean) => median(ends(of(kind, isDemanding).filter((game) => game.place === place)))
  const careful = of('careful', true)
  const hasBoth = careful.length > 0 && of('careful').length > 0
  if (hasBoth) {
    const pairs = places.map((place) => ({ place, usual: endIn('careful', place, false), day: endIn('careful', place, true) }))
    check('demanding, careful: at most 10 % longer', pairs.every(({ day, usual }) => day <= usual * 1.1), pairs.map(({ place, day, usual }) => `${place} ${usual} to ${day} (${percentLater(day, usual)})`).join(', '))
  }
  // The hesitant player is as fast as the careful one: only the distracted player makes enough mistakes to pay for them.
  const distracted = of('distracted', true)
  if (distracted.length > 0) check('demanding, distracted (in place of hesitant): finishes all the same', distracted.every(({ isFinished }) => isFinished), ends(distracted).join(' '))
  if (distracted.length > 0 && hasBoth && of('distracted').length > 0) {
    const pairs = places.map((place) => {
      const [relaxed, demanding] = [false, true].map((isDemanding) => (100 * endIn('distracted', place, isDemanding)) / endIn('careful', place, isDemanding) - 100)
      return { place, relaxed, demanding }
    })
    check('demanding, distracted (in place of hesitant): further behind careful than in relaxed', pairs.every(({ relaxed, demanding }) => demanding > relaxed), pairs.map(({ place, relaxed, demanding }) => `${place} ${relaxed.toFixed(1)} to ${demanding.toFixed(1)} %`).join(', '))
  }
}

function report(results: Result[], places: readonly PlaceId[]): void {
  const sorted = results.toSorted((a, b) => `${a.place}${a.vocation}${a.seed}`.localeCompare(`${b.place}${b.vocation}${b.seed}`))
  const of = (kind: Kind, isDemanding = false) => sorted.filter((result) => result.kind === kind && Boolean(result.isDemanding) === isDemanding)
  for (const [kind, isDemanding] of KINDS.flatMap((each) => [[each, false], [each, true]] as const)) {
    const games = of(kind, isDemanding)
    if (games.length === 0) continue
    for (const game of games) console.log(`     ${kind} ${describe(game)}${game.onlyRoom ? ` ${game.onlyRoom}` : ''}`)
    reportTroubles(isDemanding ? `demanding ${kind}` : kind, games)
  }
  const medianEnd = (kind: Kind, place: PlaceId, vocation: Vocation) => median(of(kind).filter((game) => game.place === place && game.vocation === vocation).map(endOf))
  const pairs = places.flatMap((place) => VOCATIONS.map((vocation) => ({ place, vocation })))
  /** Percent of days more than a careful player. */
  const delaysOf = (kind: Kind) => pairs.map(({ place, vocation }) => Math.round(100 * medianEnd(kind, place, vocation) / medianEnd('careful', place, vocation) - 100))
  const delaysText = (kind: Kind) => delaysOf(kind).map((delay) => (delay === Infinity ? 'never' : `${delay} %`)).join(', ')
  const careful = of('careful')
  if (careful.length > 0) {
    const worst = (key: 'poorDays' | 'idleDays' | 'topShare') => {
      const top = careful.toSorted((a, b) => b[key] - a[key])[0]
      return `${top[key].toFixed(1)} (${top.place} ${top.vocation} s${top.seed}${key === 'topShare' ? ` ${top.topRoom}` : ''})`
    }
    const days = ends(careful)
    check('careful: ends between days 120 and 240', days.every((day) => day >= 120 && day <= 240), `${Math.min(...days)} to ${Math.max(...days)}`)
    const fastest = places.map((place) => {
      const days = VOCATIONS.map((vocation) => medianEnd('careful', place, vocation))
      check(`careful: in ${place}, slowest vocation at most 25 % slower`, Math.max(...days) <= Math.min(...days) * 1.25, days.join(' '))
      return VOCATIONS[days.indexOf(Math.min(...days))]
    })
    if (places.length > 1) check('careful: the fastest vocation changes with the place', new Set(fastest).size > 1, fastest.join(' '))
    check('careful: no room type above 35 %', careful.every(({ topShare }) => topShare <= 35), worst('topShare'))
    for (const room of FEAT_ROOMS) {
      const delays = careful.map((game) => featDelay(game, room))
      check(`careful: feat of the ${room} 5 to 40 days after its star`, delays.every((delay) => delay >= 5 && delay <= 40), delays.map((delay) => (delay === Infinity ? 'never' : delay)).join(' '))
    }
    const unbuilt = careful.flatMap(({ place, vocation, seed, featDays, placeDays }) =>
      FEAT_ROOMS.filter((room) => featDays[room] && !placeDays[room]).map((room) => `${place} ${vocation} s${seed} ${room}`))
    check('careful: builds each great place that opens', unbuilt.length === 0, unbuilt.join(', '))
    check('careful: never poor for more than 3 days', careful.every(({ poorDays }) => poorDays <= 3), worst('poorDays'))
    check('careful: never idle for more than 1 day', careful.every(({ idleDays }) => idleDays <= 1), worst('idleDays'))
  }
  reportHardPlaces(of, places)
  reportDemanding(of, places)
  const stackers = of('stacker')
  if (stackers.length > 0 && careful.length > 0) check('stacker: at most 10 % earlier', delaysOf('stacker').every((delay) => delay >= -10), delaysText('stacker'))
  if (of('enthusiast').length > 0 && careful.length > 0) check('enthusiast: at most 10 % earlier', delaysOf('enthusiast').every((delay) => delay >= -10), delaysText('enthusiast'))
  if (of('collector').length > 0 && careful.length > 0) check('collector: at most 10 % earlier', delaysOf('collector').every((delay) => delay >= -10), delaysText('collector'))
  const hesitant = of('hesitant')
  if (hesitant.length > 0) {
    check('hesitant: third star before day 90', hesitant.every(({ starDays }) => starDays[1] < 90), hesitant.map(({ starDays }) => starDays[1] ?? 'never').join(' '))
    check('hesitant: ends before day 300', hesitant.every(({ isFinished }) => isFinished), hesitant.map(endOf).join(' '))
  }
  const passive = of('passive')
  if (passive.length > 0) check('passive: never 5 stars', passive.every(({ star }) => star < 5), passive.map(({ star }) => star).join(' '))
  const payers = of('payer')
  if (payers.length > 0 && careful.length > 0) check('payer: at least 15 % later, or never', delaysOf('payer').every((delay) => delay >= 15), delaysText('payer'))
  if (of('unrepaired').length > 0 && careful.length > 0) check('unrepaired: at least 10 % later in the median', median(delaysOf('unrepaired')) >= 10, delaysText('unrepaired'))
  const countIn = ({ periods }: Result, trouble: string) => periods.reduce((sum, { troubles }) => sum + (troubles[trouble] ?? 0), 0)
  const strikesIn = (game: Result) => countIn(game, 'strike')
  const indifferent = of('indifferent')
  if (indifferent.length > 0) {
    const notices = indifferent.map((game) => countIn(game, 'strikeNotice'))
    check('indifferent: a strike notice in most games', notices.filter((count) => count > 0).length > notices.length / 2, `${notices.join(' ')} notices, ${indifferent.map(strikesIn).join(' ')} strikes`)
  }
  if (careful.length > 0) check('careful: no strike', careful.every((game) => strikesIn(game) === 0), careful.map(strikesIn).join(' '))
  const stingy = of('stingy')
  if (stingy.length > 0) check('stingy: strikes, and never 5 stars', stingy.every((game) => strikesIn(game) > 0 && game.star < 5), stingy.map((game) => `${strikesIn(game)} strikes ${game.star}*`).join(', '))
  const careless = of('careless')
  if (careless.length > 0) check('careless: 2 stars at most', careless.every(({ star }) => star <= 2), careless.map(({ star }) => star).join(' '))
  const wreckers = of('wrecker')
  if (wreckers.length > 0) check('wrecker, still rich when it reforms: recovers in 45 days', wreckers.every(({ money, reputation }) => money > 0 && reputation >= 3), wreckers.map(({ money, reputation }) => `${Math.round(money / 1000)}k ${reputation.toFixed(1)}`).join(', '))
  for (const [mode, days] of Object.entries(RECOVERY_DAYS)) {
    const ruined = of('ruined', mode === 'demanding')
    if (ruined.length === 0) continue
    check(`${mode}, wrecker ruined on day ${WRECK_DAYS} (${RUIN / 1000}k): recovers for good in ${days} days`, ruined.every(({ recovery }) => recovery <= days),
      ruined.map(({ place, vocation, seed, recovery, loans, money, reputation }) => `${place} ${vocation} s${seed} after ${recovery.toFixed(1)} days, ${loans} loans, ${Math.round(money / 1000)}k ${reputation.toFixed(1)}`).join(', '))
  }
  const monocultures = of('monoculture')
  if (monocultures.length > 0) check('a single room type never exceeds 3 stars, or the star that opens it', monocultures.every(({ star, onlyRoom }) => star <= Math.max(3, ROOMS[onlyRoom!].star)), monocultures.map(({ place, onlyRoom, star }) => `${place} ${onlyRoom} ${star}`).join(', '))
}

if (isMainThread) {
  const kinds = (process.argv[2] ?? KINDS.join()).split(',') as Kind[]
  const firstSeed = Number(process.argv[6] ?? 1)
  const seeds = Array.from({ length: Number(process.argv[3] ?? 5) }, (_, index) => firstSeed + index)
  const places = (process.argv[4]?.split(',') ?? PLACE_IDS) as PlaceId[]
  /** The rooms of the first star that can feed a tower on their own, then the latest ones. */
  const basics = ROOM_TYPES.filter((type) => type in DEMAND && (roomSpec(type).star === 1 || LATEST_ROOMS.includes(type)))
  const mode = process.argv[5] ?? 'both'
  const isPlayed = ({ kind, place, isDemanding }: Game) => (!isHotKind(kind) || PLACES[place].heat !== undefined) && (isDemanding ? mode !== 'relaxed' && DEMANDING_KINDS.includes(kind) : mode !== 'demanding')
  const games = kinds.flatMap((kind) => places.flatMap((place): Game[] => kind === 'monoculture'
    ? basics.map((onlyRoom) => ({ kind, seed: firstSeed, place, vocation: 'business', onlyRoom }))
    : VOCATIONS.flatMap((vocation) => seeds.flatMap((seed) => [{ kind, seed, place, vocation }, { kind, seed, place, vocation, isDemanding: true }])))).filter(isPlayed)
  const startedAt = performance.now()
  report(await runAll(games), places)
  console.log(`${games.length} games in ${Math.round((performance.now() - startedAt) / 1000)} s on ${THREADS} threads`)
} else parentPort!.on('message', (game: Game) => parentPort!.postMessage(play(game)))
