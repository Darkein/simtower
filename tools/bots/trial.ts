/**
 * One game of the balance run, and what is kept of it. Its result depends on this file, on all that it imports and on the game asked, on nothing else:
 * kept.ts relies on it. What only checks or prints belongs to balance.ts, where a change does not make the games be played again.
 */
import { PUBLICS, ROOMS, ROOM_TYPES, roomSpec, type Public, type RoomType } from '../../src/data/catalog.ts'
import type { PlaceId } from '../../src/data/places.ts'
import type { Vocation } from '../../src/data/policies.ts'
import { heightOf } from '../../src/sim/building.ts'
import { tenantMood, tenantsOf } from '../../src/sim/progress.ts'
import { TICKS_PER_DAY, dayOf } from '../../src/sim/time.ts'
import { averageCoolness, basementFilling, coolnessShared } from './basement.ts'
import { playGame, type GameLog, type Period } from './game.ts'
import { STYLES } from './planner.ts'
import { reportTown, type TownReport } from './town.ts'

export const WRECK_DAYS = 60
/** The wrecker is rich when it reforms: this one has lost everything, and must borrow. */
export const RUIN = -50_000
/** Days to recover, in a relaxed then in a demanding game. */
export const RECOVERY_DAYS = { relaxed: 45, demanding: 60 }
/** A tower that no longer grows has nothing more to show. */
const LAST_DAY: Partial<Record<Kind, number>> = { stingy: 150, careless: 120, monoculture: 200, wrecker: WRECK_DAYS + RECOVERY_DAYS.relaxed, ruined: WRECK_DAYS + RECOVERY_DAYS.demanding + 15 }
const LONGEST_DAY = 300
export const CURVE_DAYS = 20
export const lastDayOf = ({ kind, stopDay = Infinity }: Pick<Game, 'kind' | 'stopDay'>) => Math.min(stopDay, LAST_DAY[kind] ?? LONGEST_DAY)
/** What fights for the basement. */
export const USES = ['foundation', 'cooling', 'parking'] as const
export const KINDS = [...STYLES, 'monoculture', 'ruined'] as const
export type Kind = (typeof KINDS)[number]

export interface Game {
  kind: Kind
  seed: number
  place: PlaceId
  vocation: Vocation
  onlyRoom?: RoomType
  isDemanding?: boolean
  /** A game still in progress on this day is surely too late, and stops. */
  stopDay?: number
}

/** Without `stopDay` when the game was over before: it is then the same as a whole game. */
export interface Result extends Game, Pick<GameLog, 'starDays' | 'featDays' | 'placeDays'> {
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
  /** Where several buildings stand, with the money every CURVE_DAYS, and the mood of the tenants at the end. */
  town?: TownReport & { money: number[]; moods: Partial<Record<Public, number>>; hotel: number }
  /** From the change of player on: loans, and days until the money and the reputation are back for good. */
  loans: number
  recovery: number
  periods: Period[]
}

export function play({ stopDay, ...game }: Game): Result {
  const { kind } = game
  const incomeRooms = ROOM_TYPES.filter((type) => roomSpec(type).income > 0 && !roomSpec(type).policy)
  const cheapest = Math.min(...incomeRooms.filter((type) => roomSpec(type).star === 1).map((type) => ROOMS[type].cost))
  let [poor, idle, poorest, idlest] = [0, 0, 0, 0]
  let ruinedUntil = 0
  const curve: number[] = []
  const { simulation, starDays, featDays, placeDays, periods, loanDays } = playGame({
    ...game,
    style: kind === 'monoculture' ? 'careful' : kind === 'ruined' ? 'wrecker' : kind,
    lastDay: lastDayOf({ kind, stopDay }),
    reformedOn: kind === 'wrecker' || kind === 'ruined' ? WRECK_DAYS : undefined,
    ruinedTo: kind === 'ruined' ? RUIN : undefined,
    onHour: ({ world: { money, requests, reputation, tick } }) => {
      if (money <= 0 || reputation < 3) ruinedUntil = tick
      if (dayOf(tick) >= (curve.length + 1) * CURVE_DAYS) curve.push(money)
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
    ...game, ...(world.finishedAt === -1 && stopDay !== undefined && { stopDay }), day: dayOf(world.tick), isFinished: world.finishedAt !== -1, starDays, featDays, placeDays, star: world.star, money: world.money,
    reputation: world.reputation, topRoom, topShare: Math.round((100 * topCells) / Math.max(1, total)), poorDays: poorest / 24, idleDays: idlest / 24, periods,
    loans: loanDays.filter((day) => day >= WRECK_DAYS).length, recovery: ruinedUntil / TICKS_PER_DAY - WRECK_DAYS,
    ...(world.config.place.outlines && {
      town: {
        ...reportTown(world), money: curve, hotel: world.establishments.hotel?.rating ?? 0,
        moods: Object.fromEntries(PUBLICS.filter((audience) => tenantsOf(world, audience) > 0).map((audience) => [audience, Math.round(tenantMood(world, audience))])),
      },
    }),
    ...(world.config.place.heat && {
      basement: basementFilling(world), coolness: coolnessShared(world), cells: averageCoolness(world, 0).cells,
      below: USES.map((type) => world.building.activeRooms(type).length).join('/'),
    }),
  }
}
