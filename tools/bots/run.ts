import { PLACE_IDS, type PlaceId } from '../../src/data/places.ts'
import { VOCATIONS, type Vocation } from '../../src/data/policies.ts'
import { averageWaitYesterday } from '../../src/sim/goals.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY, dayOf } from '../../src/sim/time.ts'
import { Bot } from './planner.ts'

/** One game with its daily log: node tools/bots/run.ts <seed> <days> <vocation> <place> [log interval]. */
const [seed = '1', days = '300', vocation = VOCATIONS[0], place = PLACE_IDS[0], interval = '10'] = process.argv.slice(2)

const simulation = Simulation.create({ ...defaultConfig(Number(seed), place as PlaceId), hasTutorial: false })
const { world } = simulation
const bot = new Bot(simulation, vocation as Vocation)
const starDays: Record<number, number> = {}
const counters: Record<string, number> = {}

while (dayOf(world.tick) < Number(days) && world.finishedAt === -1) {
  if (world.tick % 60 === 30) bot.play()
  simulation.step()
  for (const event of world.events) {
    counters[event.type] = (counters[event.type] ?? 0) + 1
    if (event.type === 'star') starDays[event.star] = dayOf(world.tick)
  }
  world.events.length = 0
  if (world.tick % (TICKS_PER_DAY * Number(interval)) !== 0) continue
  const [, day] = world.ledgers
  const rooms: Record<string, number> = {}
  for (const room of world.building.rooms) if (!room.isDemolished) rooms[room.type] = (rooms[room.type] ?? 0) + 1
  const ratings = Object.entries(world.establishments).filter(([key]) => !key.startsWith('room')).map(([key, { rating }]) => `${key} ${rating.toFixed(1)}`)
  const shafts = world.building.shafts.map((shaft) => `${shaft.kind[0]}${world.building.toFloor(shaft.bottom)}..${world.building.toFloor(shaft.top)}x${shaft.carCount}`)
  console.log(
    `J${dayOf(world.tick)} ${world.star}* ${Math.round(world.money / 1000)}k`,
    `rev ${Math.round((day.rents + day.hotel + day.clients) / 1000)}k (${Math.round(day.rents / 1000)}/${Math.round(day.hotel / 1000)}/${Math.round(day.clients / 1000)}) upk ${Math.round(day.upkeep / 1000)}k`,
    `pop ${world.population} rep ${world.reputation.toFixed(2)} wait ${averageWaitYesterday(world).minutes.toFixed(1)}`,
    ratings.join(' '), JSON.stringify(rooms), shafts.join(' '), `| ${bot.blockers()}`,
  )
}
console.log({ seed, vocation, place, starDays, day: dayOf(world.tick), finished: world.finishedAt !== -1, money: world.money, population: world.population, projectDays: world.projectDays, bonuses: world.bonuses, counters })
