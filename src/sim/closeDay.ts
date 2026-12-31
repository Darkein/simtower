import { DIRT_PER_DAY } from '../data/balance.ts'
import { roomSpec, type RoomType } from '../data/catalog.ts'
import { CALM_DAYS, TRADE_OF_JOB } from '../data/staff.ts'
import type { Crew } from './building.ts'
import { countDirty } from './cleaning.ts'
import { roomCosts, settleDay } from './economy.ts'
import { advanceProject, reachableRooms, starConditions } from './progress.ts'
import { reviewFeats } from './feats.ts'
import { countWorn } from './repairs.ts'
import { teamOf } from './shifts.ts'
import { DAYS_PER_CYCLE, TICKS_PER_DAY } from './time.ts'
import { dailyWages, isOnStrike } from './trades.ts'
import { planStorms } from './weather.ts'
import { addWear } from './wear.ts'
import { emptyLedger, type World } from './world.ts'

const LEDGER_DAYS = DAYS_PER_CYCLE * 3

/** At midnight: rents, wages, upkeep, wear, dirt, figures of the day, then what they bring. */
export function closeDay(world: World): void {
  const workLeft = shareWorkLeft(world)
  settleDay(world)
  reviewFeats(world)
  addWear(world)
  const { rooms, shafts } = world.building
  const costs = roomCosts(world)
  const settled = rooms.reduce((sum, { occupants }) => sum + occupants, 0)
  world.populations.unshift(settled + world.visitorsToday / 4)
  world.populations.length = Math.min(world.populations.length, DAYS_PER_CYCLE)
  for (const room of rooms) {
    const { use } = roomSpec(room.type)
    // The people received in a hall only pass through it.
    const isUsed = use !== 'hall' && (room.occupants > 0 || room.clientsToday > 0)
    if (use === 'rental' && room.occupants > 0) world.establishmentOf(room).attendance[0] += room.occupants
    if (isUsed) room.dirt = Math.min(100, room.dirt + DIRT_PER_DAY)
    room.clientsYesterday = room.clientsToday
    room.revenueYesterday = room.revenueToday
    if (!room.isDemolished && roomSpec(room.type).income > 0) room.costYesterday = costs[room.id]
    room.refusedYesterday = room.refusedToday ?? 0
    room.clientsToday = 0
    room.revenueToday = 0
    room.refusedToday = 0
    room.bookedToday = 0
    if (room.leftToday) room.leftToday = 0
    if (room.lostToHeatToday !== undefined) {
      room.lostToHeatYesterday = room.lostToHeatToday
      room.lostToHeatToday = 0
    }
    if (room.touchedToday !== undefined) {
      room.touchedYesterday = room.touchedToday
      room.touchedToday = 0
    }
    if (room.deskWaits) room.deskWaits = [0, room.deskWaits[0]]
    const team = teamOf(world.building, room)
    const trade = team && TRADE_OF_JOB[team.job]
    // Those on strike keep their last day of work.
    if (room.crew && trade && !isOnStrike(world, trade)) {
      // From the notice on, the load they complain about stays the same: neither a rest nor a lighter day is a cure, and a new room shares it.
      const isLoadKept = world.staffing!.trades[trade].strike !== undefined
      room.crew = { ...nextDay(room.crew), load: isLoadKept ? (room.crew.load ?? 0) : room.crew.jobs[0] + (workLeft[room.type] ?? 0) }
    }
  }
  for (const { attendance } of Object.values(world.establishments)) {
    attendance.unshift(0)
    attendance.length = DAYS_PER_CYCLE + 1
  }
  for (const shaft of shafts) shaft.closeDay()
  world.visitorsToday = 0
  awardStar(world)
  advanceProject(world)
  planStorms(world)
  world.ledgers.unshift(emptyLedger())
  world.ledgers.length = Math.min(world.ledgers.length, LEDGER_DAYS + 1)
  world.events.push({ type: 'dayEnd' })
}

/** What nobody had the time to do, for each room of those who should have. */
function shareWorkLeft(world: World): Partial<Record<RoomType, number>> {
  const share = (count: number, type: RoomType) => count / Math.max(1, reachableRooms(world, type).length)
  return { janitor: share(countDirty(world), 'janitor'), technical: share(countWorn(world), 'technical') }
}

const nextDay = ({ jobs, workMinutes, travelMinutes }: Crew): Crew => ({
  jobs: [0, jobs[0]], workMinutes: [0, workMinutes[0]], travelMinutes: [0, travelMinutes[0]],
})

function awardStar(world: World): void {
  const conditions = starConditions(world)
  if (conditions.length === 0 || !conditions.every(({ isDone }) => isDone)) return
  const wages = dailyWages(world)
  world.star++
  if (world.star === 2) world.staffing!.calmUntil = world.tick + CALM_DAYS * TICKS_PER_DAY
  world.events.push({ type: 'star', star: world.star, moreWages: dailyWages(world) - wages })
}
