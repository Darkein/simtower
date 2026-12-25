import { DIRT_PER_DAY } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import type { Crew } from './building.ts'
import { settleDay } from './economy.ts'
import { advanceProject, starConditions } from './progress.ts'
import { DAYS_PER_CYCLE } from './time.ts'
import { planStorms } from './weather.ts'
import { emptyLedger, type World } from './world.ts'

const LEDGER_DAYS = DAYS_PER_CYCLE * 3

/** At midnight: rents, upkeep, dirt, figures of the day, then what they bring. */
export function closeDay(world: World): void {
  settleDay(world)
  const { rooms, shafts } = world.building
  const settled = rooms.reduce((sum, { occupants }) => sum + occupants, 0)
  world.populations.unshift(settled + world.visitorsToday / 4)
  world.populations.length = Math.min(world.populations.length, DAYS_PER_CYCLE)
  for (const room of rooms) {
    const isUsed = room.occupants > 0 || room.clientsToday > 0
    if (roomSpec(room.type).use === 'rental' && room.occupants > 0) world.establishmentOf(room).attendance[0] += room.occupants
    if (isUsed) room.dirt = Math.min(100, room.dirt + DIRT_PER_DAY)
    room.clientsYesterday = room.clientsToday
    room.revenueYesterday = room.revenueToday
    room.refusedYesterday = room.refusedToday ?? 0
    room.clientsToday = 0
    room.revenueToday = 0
    room.refusedToday = 0
    room.bookedToday = 0
    if (room.crew) room.crew = nextDay(room.crew)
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

const nextDay = ({ jobs, workMinutes, travelMinutes }: Crew): Crew => ({
  jobs: [0, jobs[0]], workMinutes: [0, workMinutes[0]], travelMinutes: [0, travelMinutes[0]],
})

function awardStar(world: World): void {
  const conditions = starConditions(world)
  if (conditions.length === 0 || !conditions.every(({ isDone }) => isDone)) return
  world.star++
  world.events.push({ type: 'star', star: world.star })
}
