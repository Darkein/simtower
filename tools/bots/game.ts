import type { RoomType } from '../../src/data/catalog.ts'
import { FEAT_ROOMS, type FeatRoom } from '../../src/data/feats.ts'
import type { PlaceId } from '../../src/data/places.ts'
import type { Vocation } from '../../src/data/policies.ts'
import { groundHalls } from '../../src/sim/hall.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY, dayOf } from '../../src/sim/time.ts'
import { Bot, type Style } from './planner.ts'

const HOUR = 60

export interface GameOptions {
  seed: number
  place: PlaceId
  vocation: Vocation
  style: Style
  onlyRoom?: RoomType
  isDemanding?: boolean
  lastDay: number
  /** From this day, the player becomes a careful one. */
  reformedOn?: number
  /** What is left in the cash box on that day, whatever the first player had earned. */
  ruinedTo?: number
  /** Called every hour, after the player. */
  onHour?: (simulation: Simulation) => void
}

/** What happened in the days spent at one star. */
export interface Period {
  days: number
  revenue: number
  wages: number
  /** By kind of trouble. */
  troubles: Record<string, number>
}

export interface GameLog {
  simulation: Simulation
  /** Day of the second star, of the third one… */
  starDays: number[]
  /** Day of each feat, and of the first great place of each kind. */
  featDays: Partial<Record<FeatRoom, number>>
  placeDays: Partial<Record<FeatRoom, number>>
  /** By star, from the first one. */
  periods: Period[]
  /** Day of each loan. */
  loanDays: number[]
}

/** Plays a whole game without Odette, and notes what goes wrong. */
export function playGame({ seed, place, vocation, style, onlyRoom, isDemanding, lastDay, reformedOn, ruinedTo, onHour }: GameOptions): GameLog {
  const simulation = Simulation.create({ ...defaultConfig(seed, place), isDemanding, hasTutorial: false })
  const { world } = simulation
  let bot = new Bot(simulation, vocation, style, onlyRoom)
  const starDays: number[] = []
  const featDays: GameLog['featDays'] = {}
  const placeDays: GameLog['placeDays'] = {}
  const periods: Period[] = []
  const loanDays: number[] = []
  let nextRequestId = 0
  while (dayOf(world.tick) < lastDay && world.finishedAt === -1) {
    if (world.tick === (reformedOn ?? -1) * TICKS_PER_DAY) {
      bot = new Bot(simulation, vocation)
      world.money = ruinedTo ?? world.money
    }
    if (world.tick % HOUR === HOUR / 2) {
      const { lastLoanTick } = world
      bot.play()
      if (world.lastLoanTick !== lastLoanTick) loanDays.push(dayOf(world.tick))
      onHour?.(simulation)
      for (const type of FEAT_ROOMS) {
        if (world.feats?.done.includes(type)) featDays[type] ??= dayOf(world.tick)
        if (world.building.activeRooms(type).length > 0) placeDays[type] ??= dayOf(world.tick)
      }
    }
    const { star } = world
    const calls = world.staffing!.contractorCalls.at(-1)
    simulation.step()
    const period = (periods[star - 1] ??= { days: 0, revenue: 0, wages: 0, troubles: {} })
    const note = (trouble: string, count = 1) => (period.troubles[trouble] = (period.troubles[trouble] ?? 0) + count)
    for (const { id, kind, template } of world.requests) if (id >= nextRequestId && (kind === 'incident' || kind === 'conflict')) note(template)
    nextRequestId = world.nextRequestId
    if (world.staffing!.contractorCalls.at(-1) !== calls) note('contractor')
    if (world.tick % 10 === 0) note('breakdown', world.breakdowns?.filter(({ since }) => since === world.tick).length ?? 0)
    if (world.tick % TICKS_PER_DAY === TICKS_PER_DAY - 1) note('leftReception', groundHalls(world).reduce((sum, { leftToday = 0 }) => sum + leftToday, 0))
    for (const event of world.events) {
      if (event.type === 'star') starDays.push(dayOf(world.tick))
      if (event.type === 'resigned') note('resigned', event.count)
      if (event.type === 'wagesUnpaid') note('wagesUnpaid')
      if (event.type !== 'dayEnd') continue
      const { rents, hotel, clients, wages } = world.ledgers[1]
      period.days++
      period.revenue += rents + hotel + clients
      period.wages -= wages
    }
    world.events.length = 0
  }
  return { simulation, starDays, featDays, placeDays, periods, loanDays }
}
