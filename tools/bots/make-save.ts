/** Writes two games of a bot: the last morning before the second star, and the great project under way. */
import { writeFileSync } from 'node:fs'
import { saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../../src/sim/time.ts'
import { Bot } from './planner.ts'

const SEED = 7
const STOP_AT = at(8)
const PROJECT_DAY = 4

function play(until: (simulation: Simulation) => boolean): Simulation {
  const simulation = Simulation.create(defaultConfig(SEED))
  const bot = new Bot(simulation, 'tourism')
  while (!until(simulation)) {
    if (simulation.tick % 60 === 30) bot.play()
    simulation.step()
    simulation.world.events.length = 0
  }
  return simulation
}

function save(simulation: Simulation, name: string): void {
  const { tick, star, population, reputation, money } = simulation.world
  writeFileSync(`sauvegardes/${name}.json`, toSaveFile(saveWorld(simulation.world), simulation.hash()))
  console.log(name, { day: Math.floor(tick / TICKS_PER_DAY) + 1, star, population, reputation, money })
}

const starTick = play(({ world }) => world.star === 2).tick
const stopTick = Math.floor((starTick - 1) / TICKS_PER_DAY) * TICKS_PER_DAY + STOP_AT
save(play(({ tick }) => tick === stopTick), 'avant-2-etoiles')
save(play(({ world }) => world.projectDays === PROJECT_DAY && world.tick % TICKS_PER_DAY === STOP_AT), 'grand-projet')
