import { MORALE, PAY_CHANGE_HOUR, STRIKE, TRADES, type Job, type Trade } from '../data/staff.ts'
import { averageMorale, forecastMorale } from './morale.ts'
import { PersonState, jobOf } from './people.ts'
import { closeConflict, openConflict } from './requests.ts'
import { resign } from './staff.ts'
import { StaffPhase, changePhase, employees } from './tasks.ts'
import { TICKS_PER_DAY, at, timeOfDay } from './time.ts'
import { isOnStrike, membersOf, tradeOf } from './trades.ts'
import type { World } from './world.ts'

/** The only thing that ends a notice or a strike before its date. */
const isAppeased = (world: World, trade: Trade): boolean => forecastMorale(world, trade).morale >= STRIKE.peace

/** Called several times per hour, before the plans of the day: ends, starts, then announces the strikes. */
export function runStrikes(world: World): void {
  const { staffing, tick } = world
  const time = timeOfDay(tick)
  for (const trade of TRADES) {
    const { strike } = staffing!.trades[trade]
    if (!strike) continue
    const isDecisionTime = strike.from > tick || time === at(PAY_CHANGE_HOUR)
    if (isDecisionTime && isAppeased(world, trade)) makePeace(world, trade, 0)
    else if (strike.from === tick) startStrike(world, trade, strike.until)
    else if (strike.until <= tick) makePeace(world, trade, resignTogether(world, trade))
  }
  if (time === at(STRIKE.noticeHour) && tick >= staffing!.calmUntil) giveNotice(world)
}

/** One in an evening: the angriest trade. */
function giveNotice(world: World): void {
  const { staffing, tick } = world
  const moraleOf = (trade: Trade) => averageMorale(world, trade) ?? MORALE.start
  const angry = TRADES.filter((trade) => membersOf(world, trade).length >= STRIKE.minPeople && moraleOf(trade) < MORALE.angry)
  // Even without a notice: what has just been promised to avoid it could otherwise be taken back at once.
  // Not while the wages are unpaid: the player could no longer save the money to pay them.
  if (!staffing!.areWagesUnpaid) for (const trade of angry) staffing!.trades[trade].payLockedUntil = tick + STRIKE.payLockDays * TICKS_PER_DAY
  const [angriest] = angry
    .filter((trade) => {
      const { strike, restUntil } = staffing!.trades[trade]
      return !strike && restUntil <= tick && !isAppeased(world, trade)
    })
    .sort((one, two) => moraleOf(one) - moraleOf(two))
  if (!angriest) return
  const from = tick + at(STRIKE.delayHours)
  staffing!.trades[angriest].strike = { from, until: from + STRIKE.days * TICKS_PER_DAY }
  openConflict(world, 'strikeNotice', angriest, from)
}

function startStrike(world: World, trade: Trade, until: number): void {
  const { people, tick } = world
  closeConflict(world, trade)
  openConflict(world, 'strike', trade, until)
  // Those at work finish what they are doing, then go home like the others.
  for (const person of membersOf(world, trade)) if (people.phase[person] !== StaffPhase.Working) people.nextActionTick[person] = tick
}

/** A notice is called off, or a strike ends and everybody comes back. */
function makePeace(world: World, trade: Trade, left: number): void {
  const { people, staffing, tick } = world
  const state = staffing!.trades[trade]
  const wasStrike = state.strike!.from < tick
  // Not undefined: see setPay().
  delete state.strike
  closeConflict(world, trade)
  world.events.push({ type: 'peace', trade, wasStrike, left })
  if (!wasStrike) return
  state.restUntil = tick + STRIKE.restDays * TICKS_PER_DAY
  for (const person of membersOf(world, trade)) if (people.state[person] === PersonState.Outside) people.nextActionTick[person] = tick
}

/** At the full term of a strike. Returns how many have had enough. */
function resignTogether(world: World, trade: Trade): number {
  const { people, tick } = world
  const leaving = membersOf(world, trade).filter((_, index) => index % STRIKE.resignOneIn === 0)
  for (const person of leaving) {
    resign(world, person)
    changePhase(world, person, StaffPhase.Leaving)
    people.nextActionTick[person] = tick
  }
  return leaving.length
}

/** Those who stand in the entrance hall with their signs. Nobody is really there: they are only drawn. */
export function picketsOf(world: World): { job: Job; count: number }[] {
  const time = timeOfDay(world.tick)
  if (!world.staffing || time < at(STRIKE.picketHours.from) || time >= at(STRIKE.picketHours.to)) return []
  const counts = new Map<Job, number>()
  for (const person of employees(world)) {
    if (!isOnStrike(world, tradeOf(world, person))) continue
    const job = jobOf(world.people.role[person])
    counts.set(job, (counts.get(job) ?? 0) + 1)
  }
  return Array.from(counts, ([job, count]) => ({ job, count }))
}
