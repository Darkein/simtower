/**
 * Plays the balance matrix of the specification and checks its criteria, on several threads.
 * Usage: node tools/bots/balance.ts [specialist,monoculture,passive,wrecker] [seeds, 1-5] [places]
 */
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { DEMAND } from '../../src/data/balance.ts'
import { ROOMS, ROOM_TYPES, roomSpec, type RoomType } from '../../src/data/catalog.ts'
import { PLACE_IDS, type PlaceId } from '../../src/data/places.ts'
import { VOCATIONS, type Vocation } from '../../src/data/policies.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY, dayOf } from '../../src/sim/time.ts'
import { Bot, type BotStyle } from './planner.ts'

const LAST_DAY = 300
const WRECK_DAYS = 60
const RECOVERY_DAYS = 30
const HOUR = 60
/** Leaves a few cores to the rest of the computer. */
const THREADS = Math.max(1, Math.min(8, availableParallelism() - 2))
const KINDS = ['specialist', 'monoculture', 'passive', 'wrecker'] as const
type Kind = (typeof KINDS)[number]

interface Game {
  kind: Kind
  seed: number
  place: PlaceId
  vocation: Vocation
  onlyRoom?: RoomType
}

interface Result extends Game {
  /** Day of the opening, or the last day played. */
  day: number
  isFinished: boolean
  starDays: number[]
  star: number
  money: number
  reputation: number
  topRoom: string
  topShare: number
  /** Longest periods in days. */
  poorDays: number
  idleDays: number
}

function play(game: Game): Result {
  const simulation = Simulation.create({ ...defaultConfig(game.seed, game.place), hasTutorial: false })
  const { world } = simulation
  const style: BotStyle = { ignoresRequests: game.kind === 'passive', onlyRoom: game.onlyRoom }
  let bot = new Bot(simulation, game.vocation, game.kind === 'wrecker' ? { isWrecker: true } : style)
  const lastDay = game.kind === 'wrecker' ? WRECK_DAYS + RECOVERY_DAYS : LAST_DAY
  const starDays: number[] = []
  const incomeRooms = ROOM_TYPES.filter((type) => roomSpec(type).income > 0 && !roomSpec(type).policy)
  const cheapest = Math.min(...incomeRooms.filter((type) => roomSpec(type).star === 1).map((type) => ROOMS[type].cost))
  let [poor, idle, poorest, idlest] = [0, 0, 0, 0]
  while (dayOf(world.tick) < lastDay && world.finishedAt === -1) {
    if (world.tick === WRECK_DAYS * TICKS_PER_DAY && game.kind === 'wrecker') bot = new Bot(simulation, game.vocation)
    if (world.tick % HOUR === HOUR / 2) {
      bot.play()
      poor = world.money < cheapest ? poor + 1 : 0
      idle = world.requests.length === 0 ? idle + 1 : 0
      poorest = Math.max(poorest, poor)
      idlest = Math.max(idlest, idle)
    }
    simulation.step()
    for (const event of world.events) if (event.type === 'star') starDays.push(dayOf(world.tick))
    world.events.length = 0
  }
  const cells: Partial<Record<RoomType, number>> = {}
  let total = 0
  for (const { type, isDemolished } of world.building.rooms) {
    if (isDemolished || roomSpec(type).income === 0) continue
    cells[type] = (cells[type] ?? 0) + ROOMS[type].width
    total += ROOMS[type].width
  }
  const [topRoom, topCells] = Object.entries(cells).sort(([, a], [, b]) => b - a)[0] ?? ['none', 0]
  return {
    ...game, day: dayOf(world.tick), isFinished: world.finishedAt !== -1, starDays, star: world.star, money: world.money, reputation: world.reputation,
    topRoom, topShare: Math.round((100 * topCells) / Math.max(1, total)), poorDays: poorest / 24, idleDays: idlest / 24,
  }
}

function runAll(games: Game[]): Promise<Result[]> {
  const queue = [...games]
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

function report(results: Result[], places: readonly PlaceId[]): void {
  const of = (kind: Kind) => results.filter((result) => result.kind === kind)
  const check = (name: string, isPassed: boolean, detail: unknown) => console.log(isPassed ? 'OK  ' : 'FAIL', name, '|', detail)
  const worst = (games: Result[], key: 'poorDays' | 'idleDays' | 'topShare') => {
    const top = games.toSorted((a, b) => b[key] - a[key])[0]
    return `${top[key].toFixed(1)} (${top.place} ${top.vocation} s${top.seed}${key === 'topShare' ? ` ${top.topRoom}` : ''})`
  }
  const specialists = of('specialist')
  const medianDay = (place: PlaceId, vocation: Vocation) => median(specialists.filter((game) => game.place === place && game.vocation === vocation).map(({ day }) => day))
  if (specialists.length > 0) {
    const fastest: Vocation[] = []
    for (const place of places) {
      const days = VOCATIONS.map((vocation) => medianDay(place, vocation))
      fastest.push(VOCATIONS[days.indexOf(Math.min(...days))])
      for (const vocation of VOCATIONS) {
        const games = specialists.filter((game) => game.place === place && game.vocation === vocation)
        console.log(place, vocation, 'days', games.map(({ day }) => day).join(' '), '| stars', games.map(({ starDays }) => starDays.join('/')).join(' '), '| top', games.map(({ topRoom, topShare }) => `${topRoom} ${topShare}`).join(', '))
      }
      check(`${place}: slowest vocation at most 25 % slower`, Math.max(...days) <= Math.min(...days) * 1.25, days.join(' '))
    }
    const days = specialists.map(({ day }) => day)
    check('finished between days 120 and 240', specialists.every(({ isFinished, day }) => isFinished && day >= 120 && day <= 240), `${Math.min(...days)} to ${Math.max(...days)}`)
    check('the fastest vocation changes with the place', new Set(fastest).size > 1, fastest.join(' '))
    check('no room type above 35 %', specialists.every(({ topShare }) => topShare <= 35), worst(specialists, 'topShare'))
    check('never poor for more than 3 days', specialists.every(({ poorDays }) => poorDays <= 3), worst(specialists, 'poorDays'))
    check('never idle for more than 1 day', specialists.every(({ idleDays }) => idleDays <= 1), worst(specialists, 'idleDays'))
  }
  const monocultures = of('monoculture')
  if (monocultures.length > 0) check('a single room type never exceeds 3 stars', monocultures.every(({ star }) => star <= 3), monocultures.map(({ place, onlyRoom, star }) => `${place} ${onlyRoom} ${star}`).join(', '))
  const passives = of('passive')
  if (passives.length > 0) {
    check('passive: 3 stars before day 240', passives.every(({ starDays }) => starDays[1] < 240), passives.map(({ starDays }) => starDays[1] ?? 'never').join(' '))
    if (specialists.length > 0) {
      const gaps = places.flatMap((place) => VOCATIONS.map((vocation) => median(passives.filter((game) => game.place === place && game.vocation === vocation).map(({ day }) => day)) - medianDay(place, vocation)))
      check('passive: finishes after the specialist', gaps.every((gap) => gap > 0), gaps.join(' '))
    }
  }
  const wreckers = of('wrecker')
  if (wreckers.length > 0) check('wrecker: recovers in 30 days', wreckers.every(({ money, reputation }) => money > 0 && reputation >= 3), wreckers.map(({ money, reputation }) => `${Math.round(money / 1000)}k ${reputation.toFixed(1)}`).join(', '))
}

if (isMainThread) {
  const kinds = (process.argv[2] ?? KINDS.join()).split(',') as Kind[]
  const seeds = Array.from({ length: Number(process.argv[3] ?? 5) }, (_, index) => index + 1)
  const places = (process.argv[4]?.split(',') ?? PLACE_IDS) as PlaceId[]
  /** The rooms of the first star that can feed a tower on their own. */
  const basics = ROOM_TYPES.filter((type) => type in DEMAND && roomSpec(type).star === 1)
  const games: Game[] = kinds.flatMap((kind) => places.flatMap((place): Game[] => kind === 'monoculture'
    ? basics.map((onlyRoom) => ({ kind, seed: 1, place, vocation: 'business', onlyRoom }))
    : VOCATIONS.flatMap((vocation) => seeds.map((seed) => ({ kind, seed, place, vocation })))))
  const startedAt = performance.now()
  report(await runAll(games), places)
  console.log(`${games.length} games in ${Math.round((performance.now() - startedAt) / 1000)} s on ${THREADS} threads`)
} else parentPort!.on('message', (game: Game) => parentPort!.postMessage(play(game)))
