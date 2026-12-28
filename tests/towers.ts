import { readFileSync } from 'node:fs'
import { expect } from 'vitest'
import type { RoomType } from '../src/data/catalog.ts'
import type { BuildCommand, Command } from '../src/sim/commands.ts'
import { fromSaveFile, loadWorld, saveWorld, toSaveFile } from '../src/sim/save.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { employees } from '../src/sim/tasks.ts'
import { TICKS_PER_DAY } from '../src/sim/time.ts'
import type { World, WorldConfig } from '../src/sim/world.ts'

export const LIFT: Command = { type: 'buildShaft', kind: 'standard', x: 63, bottom: -1, top: 20, cars: 4 }
export const room = (type: RoomType, x: number, floor: number): BuildCommand => ({ type: 'buildRoom', room: type, x, floor })
export const OFFICES = [1, 2, 3, 4].flatMap((floor) => [51, 55, 59, 65, 69].map((x) => room('office', x, floor)))

export function newTower(commands: Command[], options: Partial<WorldConfig> = {}): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(3, 'sea'), hasTutorial: false, demandPercent: 1_000, money: 100_000_000, ...options })
  // One in each shift of the reception, whatever the usual team is.
  simulation.world.building.rooms[0].teamSize = 2
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  return simulation
}

export function run(simulation: Simulation, ticks: number, watch: (world: World) => void = () => {}): void {
  for (let tick = 0; tick < ticks; tick++) {
    simulation.step()
    watch(simulation.world)
  }
}

export const runTo = (simulation: Simulation, day: number, minute: number, watch?: (world: World) => void) =>
  run(simulation, day * TICKS_PER_DAY + minute - simulation.tick, watch)

export const roomOf = ({ building }: World, type: RoomType) => building.rooms.findLast((each) => each.type === type)!
export const teamAt = (world: World, id: number) => employees(world).filter((person) => world.people.home[person] === id)

export function open(path: string): Simulation {
  const { data, checksum } = fromSaveFile(readFileSync(path, 'utf8'))
  const simulation = new Simulation(loadWorld(data))
  expect(simulation.hash()).toBe(checksum)
  return simulation
}

/** Written in a file, then read again. */
export const copyOf = ({ world }: Simulation) => new Simulation(loadWorld(fromSaveFile(toSaveFile(saveWorld(world), 'unused')).data))
