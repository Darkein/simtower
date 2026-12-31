import { DEMOLITION_REFUND_PERCENT, LOAN_MAX_DEBT, OVERDRAFT_LIMIT, PRICES, WORKS_PERCENT } from '../data/balance.ts'
import { SHAFTS, STAIRS, roomSpec, type RoomType } from '../data/catalog.ts'
import { rulesOf } from '../data/demanding.ts'
import { FIGURE_BONUS } from '../data/figures.ts'
import { LOCAL_INCOME_PERCENT } from '../data/places.ts'
import { POLICIES } from '../data/policies.ts'
import type { Room } from './building.ts'
import { touchedSalesPercent } from './rubble.ts'
import { employees } from './tasks.ts'
import { TICKS_PER_DAY } from './time.ts'
import { dailyWageOf, dailyWages } from './trades.ts'
import type { LedgerLine, World } from './world.ts'

export function earn(world: World, line: LedgerLine, amount: number, room?: Room): void {
  world.money += amount
  world.ledgers[0][line] += amount
  if (room) {
    room.revenueToday += amount
    const percent = touchedSalesPercent(world, room)
    if (percent !== 100) room.touchedToday = (room.touchedToday ?? 0) + amount - Math.round((amount * 100) / percent)
  }
  const repaid = Math.min(world.debt, Math.floor((amount * rulesOf(world.config).loanRepayPercent) / 100))
  if (repaid === 0) return
  world.debt -= repaid
  world.money -= repaid
  world.ledgers[0].repayment -= repaid
}

export function spend(world: World, line: LedgerLine, amount: number): void {
  world.money -= amount
  world.ledgers[0][line] -= amount
}

/** A room of the vocation that suits the place earns more. */
function localPercent(world: World, type: RoomType): number {
  const { policy } = roomSpec(type)
  return policy && POLICIES[policy].vocation === world.config.place.localVocation ? LOCAL_INCOME_PERCENT : 100
}

export function clientIncome(world: World, room: Room): number {
  return Math.round((roomSpec(room.type).income * PRICES[room.price].income * localPercent(world, room.type) * touchedSalesPercent(world, room)) / 1_000_000)
}

export function dailyRent(world: World, room: Room): number {
  const { income, capacity } = roomSpec(room.type)
  const bonus = room.type === 'office' && world.bonuses.includes('malik') ? 100 + FIGURE_BONUS.officeRentPercent : localPercent(world, room.type)
  return Math.round((income * room.occupants * PRICES[room.price].income * bonus) / (capacity * 10_000))
}

const localUpkeep = (world: World, amount: number) => Math.round((amount * world.config.place.upkeepPercent) / 100)

export function dailyUpkeep(world: World): number {
  const { rooms, shafts, stairs } = world.building
  let total = 0
  for (const room of rooms) if (!room.isDemolished) total += roomSpec(room.type).upkeep
  for (const shaft of shafts) total += shaft.carCount * SHAFTS[shaft.kind].upkeepPerCar
  for (const flight of stairs) if (!flight.isDemolished) total += STAIRS.upkeep
  return localUpkeep(world, total)
}

/** What each room costs in a day: its upkeep and the wages of its own team. */
export function roomCosts(world: World): number[] {
  const { people, building } = world
  const costs = building.rooms.map(({ type, isDemolished }) => (isDemolished ? 0 : localUpkeep(world, roomSpec(type).upkeep)))
  for (const person of employees(world)) costs[people.home[person]] += dailyWageOf(world, person)
  return costs
}

/** The part that would exceed the overdraft is cancelled. Returns false when there is one. */
function payDaily(world: World, line: 'wages' | 'upkeep', amount: number): boolean {
  const affordable = Math.max(0, Math.min(amount, world.money - OVERDRAFT_LIMIT))
  spend(world, line, affordable)
  return affordable === amount
}

/** Collects the rents of the open rooms, then pays the staff, then the upkeep. */
export function settleDay(world: World): void {
  for (const room of world.building.rooms) {
    if (!room.isDemolished && room.closedUntil <= world.tick && roomSpec(room.type).use === 'rental' && room.occupants > 0) {
      earn(world, 'rents', dailyRent(world, room), room)
    }
  }
  const staffing = world.staffing!
  staffing.areWagesUnpaid = !payDaily(world, 'wages', dailyWages(world))
  if (staffing.areWagesUnpaid) world.events.push({ type: 'wagesUnpaid' })
  payDaily(world, 'upkeep', dailyUpkeep(world))
}

export function canTakeLoan(world: World): boolean {
  const isDelayOver = world.lastLoanTick === -1 || world.tick - world.lastLoanTick >= rulesOf(world.config).loanDelayDays * TICKS_PER_DAY
  return world.money < 0 && isDelayOver
}

export function takeLoan(world: World): void {
  const { loanTarget } = rulesOf(world.config)
  const amount = loanTarget - world.money
  world.money = loanTarget
  world.ledgers[0].loan += amount
  world.debt = Math.min(LOAN_MAX_DEBT, world.debt + amount)
  world.lastLoanTick = world.tick
}

export const refundFor = (value: number) => Math.floor((value * DEMOLITION_REFUND_PERCENT) / 100)

/** What a construction of this value costs a tower that has so many stars. */
export const worksPrice = (value: number, star: number) => Math.round((value * WORKS_PERCENT[star - 1]) / 100)
