import type { RoomType } from '../../src/data/catalog.ts'
import { COOLING_GROUPS, PLACE_IDS, type PlaceId } from '../../src/data/places.ts'
import { VOCATIONS, type Vocation } from '../../src/data/policies.ts'
import { TRADES } from '../../src/data/staff.ts'
import { coolingOf } from '../../src/sim/cooling.ts'
import { featStates } from '../../src/sim/feats.ts'
import { highestFloor } from '../../src/sim/foundations.ts'
import { averageWaitYesterday } from '../../src/sim/goals.ts'
import { groundHalls } from '../../src/sim/hall.ts'
import { averageMorale, forecastMorale } from '../../src/sim/morale.ts'
import { postsOf, teamOf } from '../../src/sim/shifts.ts'
import type { Simulation } from '../../src/sim/simulation.ts'
import { employees } from '../../src/sim/tasks.ts'
import { TICKS_PER_DAY, dayOf } from '../../src/sim/time.ts'
import type { World } from '../../src/sim/world.ts'
import { basementFilling } from './basement.ts'
import { playGame } from './game.ts'
import { STYLES, blockers, type Style } from './planner.ts'

/** One game with its log: node tools/bots/run.ts <seed> <days> <vocation> <place> [days between two logs] [style] [only room], and `demanding` anywhere. */
const [seed = '1', days = '300', vocation = VOCATIONS[0], place = PLACE_IDS[0], interval = '10', style = STYLES[0], onlyRoom] = process.argv.slice(2).filter((word) => word !== 'demanding')
const isDemanding = process.argv.includes('demanding')

const thousands = (value: number) => `${Math.round(value / 1000)}k`

function describeBasement(world: World): string[] {
  const { heat } = world.config.place
  if (!heat) return []
  const { supply, cells, coolness } = coolingOf(world)
  const tomorrow = world.coolingUntilSunrise ? `, then ${world.coolingFirst ?? 'nobody'}` : ''
  const groups = COOLING_GROUPS.map((group) => `${group} ${coolness[group]} % of ${cells[group]}`)
  return [`cold for ${supply} cells, ${(world.coolingUntilSunrise ? world.coolingUntilSunrise.first : world.coolingFirst) ?? 'nobody'} first${tomorrow}: ${groups.join(', ')} | carries floor ${highestFloor(world)}, basement ${basementFilling(world)} % full`]
}

/** In the evening, once the visitors have come. */
function logDay({ world }: Simulation): void {
  const { building, staffing } = world
  if (world.tick % (TICKS_PER_DAY * Number(interval)) !== TICKS_PER_DAY - 30) return
  const [, day = world.ledgers[0]] = world.ledgers
  const counts: Record<string, number> = {}
  for (const { type, isDemolished } of building.rooms) if (!isDemolished) counts[type] = (counts[type] ?? 0) + 1
  const ratings = Object.entries(world.establishments).filter(([key]) => !key.startsWith('room')).map(([key, { rating }]) => `${key} ${rating.toFixed(1)}`)
  const shafts = building.shafts.map((shaft) => `${shaft.kind[0]}${building.toFloor(shaft.bottom)}..${building.toFloor(shaft.top)}x${shaft.carCount}`)
  const wears = [...building.rooms, ...building.shafts].filter(({ isDemolished }) => !isDemolished).map(({ wear = 0 }) => wear)
  const morale = TRADES.map((trade) => {
    const { pay, strike } = staffing!.trades[trade]
    const { morale: expected, factors } = forecastMorale(world, trade)
    const state = !strike ? '' : strike.from > world.tick ? '!' : '!!'
    return `${trade} ${averageMorale(world, trade) ?? '-'}>${expected}${state}${pay === 'normal' ? '' : ` ${pay}`} (${factors.map(({ cause, points }) => `${cause} ${points}`).join(' ')})`
  })
  const halls = groundHalls(world).map((hall) => `${postsOf(hall, teamOf(building, hall)!)}p ${hall.clientsToday} in ${hall.leftToday ?? 0} left ${Math.round(hall.deskWaits?.[0] ?? 0)} min`)
  console.log([
    `J${dayOf(world.tick)} ${world.star}* ${thousands(world.money)} rev ${thousands(day.rents + day.hotel + day.clients)} (${thousands(day.rents)}/${thousands(day.hotel)}/${thousands(day.clients)}) upkeep ${thousands(day.upkeep)} wages ${thousands(day.wages)}`,
    `pop ${world.population} rep ${world.reputation.toFixed(2)} wait ${averageWaitYesterday(world).minutes.toFixed(1)} ${ratings.join(' ')} | ${blockers(world)}`,
    `staff ${employees(world).length}: ${morale.join(', ')}`,
    `reception ${halls.join(' + ')} | wear ${Math.round(wears.reduce((sum, wear) => sum + wear, 0) / wears.length)} max ${Math.round(Math.max(...wears))}, ${world.breakdowns?.length ?? 0} broken, dirty ${building.rooms.filter(({ dirt, isDemolished }) => dirt >= 80 && !isDemolished).length} | ${world.requests.filter(({ kind }) => kind === 'incident').map(({ template }) => template).join(' ')}`,
    ...describeBasement(world),
    `feats ${featStates(world).map(({ room, value, goal, isDone }) => `${room} ${isDone ? 'done' : `${value.toFixed(1)}/${goal}`}`).join(', ')}`,
    `${JSON.stringify(counts)} ${shafts.join(' ')}`,
  ].join('\n   '))
}

const { simulation: { world }, starDays, featDays, placeDays, periods } = playGame({
  seed: Number(seed), place: place as PlaceId, vocation: vocation as Vocation, style: style as Style, onlyRoom: onlyRoom as RoomType | undefined, isDemanding, lastDay: Number(days), onHour: logDay,
})
console.log({ seed, vocation, place, style, isDemanding, starDays, featDays, placeDays, day: dayOf(world.tick), finished: world.finishedAt !== -1, money: world.money, population: world.population, projectDays: world.projectDays, bonuses: world.bonuses })
periods.forEach(({ days: length, revenue, wages, troubles }, index) => {
  const per10Days = Object.entries(troubles).filter(([, count]) => count > 0).map(([name, count]) => `${name} ${((10 * count) / length).toFixed(1)}`)
  console.log(`${index + 1}* ${length} days, wages ${((100 * wages) / revenue).toFixed(1)} % of revenue, per 10 days: ${per10Days.join(', ')}`)
})
