import { SHAFTS } from '../data/catalog.ts'
import type { Command, Priorities } from './commands.ts'
import { worksPrice } from './economy.ts'
import { loadWorld, saveWorld, type SaveData } from './save.ts'
import type { Shaft } from './shaft.ts'
import { Simulation } from './simulation.ts'
import { SLOTS, TICKS_PER_DAY } from './time.ts'

export type Advice = {
  /** Undefined when no tested setting shortens the wait. */
  kind?: 'addCar' | 'morningUp' | 'eveningDown'
  command?: Command
  cost: number
  currentMinutes: number
  expectedMinutes: number
}

const MIN_GAIN = 0.9

/** Plays the next day with each possible setting, on a copy of the game, and keeps the best one. */
export function adviseShaft(simulation: Simulation, shaftId: number): Advice {
  const shaft = simulation.world.building.shafts[shaftId]
  const data = saveWorld(simulation.world)
  const currentMinutes = averageWaitOfNextDay(data, shaftId)
  const nothing: Advice = { cost: 0, currentMinutes, expectedMinutes: currentMinutes }
  return settingsToTry(shaft, simulation.world.star)
    .map((advice) => ({ ...advice, currentMinutes, expectedMinutes: averageWaitOfNextDay(data, shaftId, advice.command) }))
    .filter(({ expectedMinutes }) => expectedMinutes < currentMinutes * MIN_GAIN)
    .reduce<Advice>((best, advice) => (advice.expectedMinutes < best.expectedMinutes ? advice : best), nothing)
}

function settingsToTry(shaft: Shaft, star: number): Pick<Advice, 'kind' | 'command' | 'cost'>[] {
  const withPriority = (slot: number, priority: Priorities[number]): Command => {
    const priorities: Priorities = [...shaft.priorities]
    priorities[slot] = priority
    return { type: 'configureShaft', shaft: shaft.id, priorities }
  }
  const settings: Pick<Advice, 'kind' | 'command' | 'cost'>[] = []
  if (shaft.priorities[0] !== 'up') settings.push({ kind: 'morningUp', command: withPriority(0, 'up'), cost: 0 })
  if (shaft.priorities[2] !== 'down') settings.push({ kind: 'eveningDown', command: withPriority(2, 'down'), cost: 0 })
  if (shaft.carCount < shaft.maxCars) {
    const command: Command = { type: 'configureShaft', shaft: shaft.id, cars: shaft.carCount + 1 }
    settings.push({ kind: 'addCar', command, cost: worksPrice(SHAFTS[shaft.kind].costPerCar, star) })
  }
  return settings
}

function averageWaitOfNextDay(data: SaveData, shaftId: number, command?: Command): number {
  const simulation = new Simulation(loadWorld(data))
  if (command) {
    simulation.world.money += worksPrice(SHAFTS.express.costPerCar, simulation.world.star)
    simulation.apply(command)
  }
  const { slotWait, slotBoardings } = simulation.world.building.shafts[shaftId]
  let minutes = 0
  let boardings = 0
  const start = { minutes: sumToday(slotWait), boardings: sumToday(slotBoardings) }
  for (let tick = 0; tick < TICKS_PER_DAY; tick++) {
    simulation.step()
    const isMidnight = simulation.tick % TICKS_PER_DAY === 0
    if (!isMidnight && tick < TICKS_PER_DAY - 1) continue
    minutes += isMidnight ? sumYesterday(slotWait) : sumToday(slotWait)
    boardings += isMidnight ? sumYesterday(slotBoardings) : sumToday(slotBoardings)
  }
  minutes -= start.minutes
  boardings -= start.boardings
  return boardings === 0 ? 0 : minutes / boardings
}

const sum = (values: Int32Array) => values.reduce((total, value) => total + value, 0)
const sumToday = (values: Int32Array) => sum(values.subarray(0, SLOTS.length))
const sumYesterday = (values: Int32Array) => sum(values.subarray(SLOTS.length))
