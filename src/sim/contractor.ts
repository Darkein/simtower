import { CONTRACTOR } from '../data/staff.ts'
import type { ContractorView } from '../worker/protocol.ts'
import type { CommandError, Target } from './commands.ts'
import { spend, worksPrice } from './economy.ts'
import { shaftDestination } from './people.ts'
import { brokenAt, endTroubles, isUnderRepair, repairPlace, wornAt } from './repairs.ts'
import { nextRequestCheck } from './requests.ts'
import type { Request } from './requestTypes.ts'
import { TICKS_PER_DAY, at } from './time.ts'
import type { Breakdown, World } from './world.ts'

const recentCalls = ({ staffing, tick }: World): number[] =>
  staffing?.contractorCalls.filter((call) => call > tick - CONTRACTOR.memoryDays * TICKS_PER_DAY) ?? []

export function contractorView(world: World, broken: Request | Breakdown): ContractorView {
  const calls = recentCalls(world).length
  const base = 'template' in broken ? broken.cost : CONTRACTOR.smallPrice
  const percent = Math.min(CONTRACTOR.maxPercent, 100 + calls * CONTRACTOR.morePerCallPercent)
  return { price: Math.round((worksPrice(base, world.star) * percent) / 100), recentCalls: calls, arrivesAt: broken.contractorAt }
}

/** For what is broken in this room, or in this elevator. */
export function callContractor(world: World, { kind, id }: Target): CommandError | undefined {
  const place = kind === 'shaft' ? shaftDestination(id) : id
  const broken = kind === 'room' || kind === 'shaft' ? brokenAt(world, place) : undefined
  if (!broken || broken.contractorAt !== undefined || isUnderRepair(world, place)) return 'unavailable'
  const { price } = contractorView(world, broken)
  if (price > world.money) return 'not-enough-money'
  spend(world, 'upkeep', price)
  broken.contractorAt = nextRequestCheck(world.tick + at(CONTRACTOR.hours))
  world.staffing!.contractorCalls = [...recentCalls(world), world.tick]
  return undefined
}

/** Called with the requests: those who arrive now start to work. */
export function runContractors(world: World): void {
  for (const broken of [...world.requests, ...(world.breakdowns ?? [])]) {
    if (broken.contractorAt !== world.tick) continue
    const place = 'template' in broken ? repairPlace(broken)! : broken.room
    const worn = wornAt(world, place)
    endTroubles(world, 'technician', place)
    if (worn.wear) worn.wear = (worn.wear * CONTRACTOR.wearLeftPercent) / 100
  }
}
