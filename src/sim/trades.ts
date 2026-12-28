import { PAY_LEVELS, TRADES, TRADE_OF_JOB, wageOf, type Pay, type Trade } from '../data/staff.ts'
import { jobOf } from './people.ts'
import { employees } from './tasks.ts'
import type { Staffing, TradeState, World } from './world.ts'

export function newStaffing(calmUntil: number): Staffing {
  const trades = Object.fromEntries(TRADES.map((trade): [Trade, TradeState] => [trade, { pay: 'normal', payLockedUntil: 0, restUntil: 0 }]))
  return { trades: trades as Record<Trade, TradeState>, calmUntil, areWagesUnpaid: false, contractorCalls: [] }
}

export const tradeOf = ({ people }: World, person: number): Trade => TRADE_OF_JOB[jobOf(people.role[person])]

export const membersOf = (world: World, trade: Trade): number[] => employees(world).filter((person) => tradeOf(world, person) === trade)

export const isOnStrike = ({ staffing, tick }: World, trade: Trade): boolean => (staffing?.trades[trade].strike?.from ?? Infinity) <= tick

/** What the trade will be paid from the next morning. */
export const nextPayOf = ({ staffing }: World, trade: Trade): Pay => {
  const { pay, nextPay } = staffing!.trades[trade]
  return nextPay ?? pay
}

/** From the next morning. Returns false when the pay may not go down yet. */
export function setPay(world: World, trade: Trade, pay: Pay): boolean {
  const state = world.staffing?.trades[trade]
  if (!state) return false
  const isLower = PAY_LEVELS[pay].percent < PAY_LEVELS[nextPayOf(world, trade)].percent
  if (isLower && state.payLockedUntil > world.tick) return false
  // A missing field and an undefined one are the same in a file, not in the checksum of the game: hence `delete`.
  if (pay === state.pay) delete state.nextPay
  else state.nextPay = pay
  return true
}

export function applyPays({ staffing }: World): void {
  for (const state of Object.values(staffing!.trades)) {
    state.pay = state.nextPay ?? state.pay
    delete state.nextPay
  }
}

/** Wages of a day at this pay, for a whole trade. */
export const wagesOf = (world: World, trade: Trade, pay: Pay): number =>
  employees(world).reduce((sum, person) => (tradeOf(world, person) === trade ? sum + wageOf(jobOf(world.people.role[person]), world.star, pay) : sum), 0)

/** Wage of a day for one person, none during a strike. */
export function dailyWageOf(world: World, person: number): number {
  const trade = tradeOf(world, person)
  return isOnStrike(world, trade) ? 0 : wageOf(jobOf(world.people.role[person]), world.star, world.staffing!.trades[trade].pay)
}

/** Wages of a day for everybody. Those on strike get none. */
export const dailyWages = (world: World): number =>
  TRADES.reduce((sum, trade) => (isOnStrike(world, trade) ? sum : sum + wagesOf(world, trade, world.staffing!.trades[trade].pay)), 0)
