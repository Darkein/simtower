import { computed } from 'vue'
import type { RoomType } from '../data/catalog.ts'
import { JOBS, MORALE, NORMAL_WORK, PAYS, PAY_CHANGE_HOUR, PAY_LEVELS, STRIKE, TEAMS, TRADE_OF_JOB, wageOf, type Job, type Pay, type Trade } from '../data/staff.ts'
import {
  LOAD_REMEDIES, MORALE_REMEDIES, NORMAL_WORK_NAMES, PAY_NAMES, PEACE_TEXTS, TRADE_TEXTS, UNPAID_TEXT, dayWord, formatCount, formatHour, formatMoney, formatSigned, moraleCauseName, newPayText, payLockText, plural, teamLockText, teamMoodText, workerName,
} from '../data/texts.ts'
import { at, dayOf, timeOfDay } from '../sim/time.ts'
import type { BuildingView, GameStatus, MoraleFactor, RoomDetail, TradeView } from '../worker/protocol.ts'
import { useStatus, useUi } from './context.ts'

/** « demain à 6 h ». */
export const whenText = (date: number, tick: number) => `${dayWord(dayOf(date) - dayOf(tick))} à ${formatHour(timeOfDay(date) / 60)}`

/** Why a trade threatens to stop working, and what would change its mind. */
export interface ConflictView {
  trade: Trade
  causes: { name: string; points: string; remedy?: string }[]
  /** Points still to win elsewhere: « une paie haute (+12) ». */
  levers?: string
  expected: number
  isWon: boolean
  outcome: string
}

function remedyFor(trade: Trade, { cause }: MoraleFactor): string | undefined {
  if (cause === 'load') return LOAD_REMEDIES[trade]
  return cause === 'breakRoom' ? undefined : MORALE_REMEDIES[cause]
}

export function describeConflict({ trade, factors, expectedMorale, pay, conflict }: TradeView, { tick, unlocked }: Pick<GameStatus, 'tick' | 'unlocked'>): ConflictView {
  const pointsOf = (cause: MoraleFactor['cause']) => factors.find((factor) => factor.cause === cause)?.points ?? 0
  const missing = { pay: pay === 'normal' ? PAY_LEVELS.high.morale : 0, breakRoom: unlocked.includes('breakRoom') ? MORALE.breakRoom - pointsOf('breakRoom') : 0 }
  const levers = [missing.pay > 0 && `une paie haute (+${missing.pay})`, missing.breakRoom > 0 && `une salle de repos (+${missing.breakRoom})`].filter(Boolean)
  const isWon = expectedMorale >= STRIKE.peace
  const isStrike = conflict?.kind === 'strike'
  return {
    trade,
    causes: factors.filter(({ points }) => points < 0).map((factor) => ({ name: moraleCauseName(factor), points: formatSigned(factor.points), remedy: remedyFor(trade, factor) })),
    levers: !isWon && levers.length > 0 ? `Aideraient aussi : ${levers.join(', ')}.` : undefined,
    expected: expectedMorale,
    isWon,
    outcome: isStrike ? (isWon ? PEACE_TEXTS.won : PEACE_TEXTS.strike(whenText(conflict.until, tick))) : isWon ? PEACE_TEXTS.calledOff : PEACE_TEXTS.notice,
  }
}

export interface TradeLine {
  trade: Trade
  name: string
  people: string
  hasVacancies: boolean
  morale: number
  isAngry: boolean
  /** Missing when the morale stays where it is. */
  expected?: { value: number; isAngry: boolean; isBetter: boolean }
  cause: string
  pay: Pay
  pays: { value: Pay; name: string; detail: string; isDisabled: boolean }[]
  payNote?: string
}

/** What the posts will cost, before anybody is hired. The front has two jobs, and its guards always come as a whole team. */
function wagesOfPosts({ trade, posts }: TradeView, star: number, rooms: BuildingView['rooms'], pay: Pay): number {
  const guards = trade === 'front' ? rooms.filter(({ type }) => type === 'security').length * TEAMS.security!.usual : 0
  const job = JOBS.find((other) => other !== 'guard' && TRADE_OF_JOB[other] === trade)!
  return guards * wageOf('guard', star, pay) + (posts - guards) * wageOf(job, star, pay)
}

function toLine(view: TradeView, { tick, star }: GameStatus, rooms: BuildingView['rooms']): TradeLine {
  const { trade, hired, posts, morale, expectedMorale, factors, pay, isPayNew, wages, payLockDays } = view
  const [heaviest] = factors
  const notes = [isPayNew && newPayText(timeOfDay(tick) >= at(PAY_CHANGE_HOUR)), payLockDays > 0 && pay !== 'low' && payLockText(payLockDays)].filter(Boolean)
  return {
    trade, morale, pay,
    name: TRADE_TEXTS[trade].name,
    people: hired < posts ? `${formatCount(hired)} sur ${plural(posts, 'poste')}` : plural(hired, 'employé'),
    hasVacancies: hired < posts,
    isAngry: morale < MORALE.angry,
    expected: expectedMorale === morale ? undefined : { value: expectedMorale, isAngry: expectedMorale < MORALE.angry, isBetter: expectedMorale > morale },
    cause: heaviest ? `${moraleCauseName(heaviest)}, ${formatSigned(heaviest.points)}` : 'Rien à signaler',
    pays: PAYS.map((value) => ({ value, name: PAY_NAMES[value], detail: formatMoney(hired === 0 ? wagesOfPosts(view, star, rooms, value) : wages[value]), isDisabled: payLockDays > 0 && PAYS.indexOf(value) < PAYS.indexOf(pay) })),
    payNote: notes.length > 0 ? `${notes.join('. ')}.` : undefined,
  }
}

/** What one person of this job costs in a day, at the pay chosen for the trade. */
function dailyWage(job: Job, { star, staff }: GameStatus): number {
  const pay = staff.trades.find(({ trade }) => trade === TRADE_OF_JOB[job])?.pay ?? 'normal'
  return wageOf(job, star, pay)
}

/** « Équipe : 2 serveurs, 360 € par jour. », before the room is built. */
export function teamText(type: RoomType, status: GameStatus): string | undefined {
  const team = TEAMS[type]
  if (!team) return undefined
  const cost = formatMoney(team.usual * dailyWage(team.job, status))
  return `${type === 'hall' ? 'Équipe en bas' : 'Équipe'} : ${plural(team.usual, workerName(team.job, type))}, ${cost} par jour.`
}

/** The staff of the whole tower, trade by trade. */
export function useStaff() {
  const { game } = useUi()
  const status = useStatus()
  const staff = computed(() => status.value.staff)
  return {
    lines: computed(() => staff.value.trades.map((trade) => toLine(trade, status.value, game.building.value?.rooms ?? []))),
    payroll: computed(() => formatMoney(staff.value.payroll)),
    employees: computed(() => plural(staff.value.employees, 'employé')),
    /** « 42 employés, moral 63 », for a menu. */
    summary: computed(() => `${plural(staff.value.employees, 'employé')}, moral ${staff.value.morale}`),
    unpaid: computed(() => (staff.value.areWagesUnpaid ? UNPAID_TEXT : undefined)),
    withoutBreakRoom: computed(() => {
      const { withoutBreakRoom } = staff.value
      if (withoutBreakRoom === 0 || !status.value.unlocked.includes('breakRoom')) return undefined
      return `${plural(withoutBreakRoom, 'employé')} sans salle de repos. Elle donnerait +${MORALE.breakRoom} de moral.`
    }),
    setPay: (trade: Trade, pay: Pay) => game.command({ type: 'setPay', trade, pay }),
    setTeam: (room: number, size: number) => game.command({ type: 'setTeam', room, size }),
    open: () => game.openPanel('staff'),
    /** Straight to the row of a trade, where its pay is. */
    openTrade(trade: Trade): void {
      game.ui.staffTrade = trade
      game.openPanel('staff')
    },
  }
}

/** The team of a room, shift by shift. */
export function useCrew(detail: () => RoomDetail) {
  const status = useStatus()
  const crew = computed(() => detail().crew!)
  const word = computed(() => workerName(crew.value.job, detail().type))
  const tradeView = computed(() => status.value.staff.trades.find(({ trade }) => trade === TRADE_OF_JOB[crew.value.job]))
  return {
    word,
    count: computed(() => plural(crew.value.posts, word.value)),
    shifts: computed(() => crew.value.shifts.map(({ from, to, hired, present }) => {
      const hour = timeOfDay(status.value.tick) / 60
      const isNow = hour >= from && hour < to
      const people = hired === 0 ? 'personne' : `${plural(hired, word.value)}${isNow ? `, ${present} en poste` : ''}`
      return { hours: `${formatHour(from)} à ${formatHour(to)}`, people, isNow }
    })),
    vacancy: computed(() => {
      const { size, posts, hiringHours, isAwaited } = crew.value
      if (size >= posts || isAwaited || hiringHours === undefined) return undefined
      const delay = hiringHours > 24 ? plural(Math.ceil(hiringHours / 24), 'jour') : `${Math.max(1, Math.ceil(hiringHours))} h`
      return `${plural(posts - size, 'poste vacant', 'postes vacants')}, embauche dans ${delay}.`
    }),
    effect: computed(() => {
      const { seats, usualSeats, reception } = detail()
      const { job, posts, isAwaited } = crew.value
      const state = job === 'server' ? 'servie' : 'ouverte'
      if (reception) return `Accueille ${plural(reception.perMinute, 'visiteur')} par minute.`
      if (seats !== undefined && usualSeats !== undefined && !isAwaited) return `${plural(seats, `place ${state}`, `places ${state}s`)} sur ${usualSeats}.`
      return job === 'cleaner' || job === 'technician' ? `Travail normal : ${plural(posts * NORMAL_WORK[job], ...NORMAL_WORK_NAMES[job])} par jour.` : undefined
    }),
    /** Its reasons are with the whole staff. */
    morale: computed(() => {
      const { morale } = crew.value
      return morale === undefined ? undefined : { value: morale, word: teamMoodText(morale), isAngry: morale < MORALE.angry }
    }),
    pay: computed(() => `${formatMoney(dailyWage(crew.value.job, status.value))} par jour chacun`),
    /** Why the team cannot get smaller, once the morale of its trade has been too low. */
    lock: computed(() => {
      const { posts, limits } = crew.value
      const days = tradeView.value?.payLockDays ?? 0
      return limits && posts > limits.min && days > 0 ? teamLockText(days) : undefined
    }),
  }
}
