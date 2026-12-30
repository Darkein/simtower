import { expect, test } from 'vitest'
import type { Command } from '../src/sim/commands.ts'
import { openTrouble } from '../src/sim/requests.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'

const START: Command[] = [
  { type: 'buildShaft', kind: 'standard', x: 17, bottom: -1, top: 6, cars: 2 },
  { type: 'buildShaft', kind: 'standard', x: 19, bottom: -1, top: 6, cars: 2 },
  { type: 'buildRoom', room: 'office', x: 9, floor: 2 },
  { type: 'buildRoom', room: 'apartment', x: 10, floor: 4 },
  { type: 'buildRoom', room: 'hotelRoom', x: 13, floor: 6 },
  { type: 'buildRoom', room: 'cafe', x: 21, floor: 1 },
  { type: 'buildRoom', room: 'cafe', x: 21, floor: 2 },
  { type: 'buildRoom', room: 'janitor', x: 13, floor: -1 },
  { type: 'buildRoom', room: 'technical', x: 21, floor: -1 },
]

/** What sends people away in the middle of the day, by hour of the game. */
const CHANGES: Record<number, Command> = {
  37: { type: 'setTeam', room: 6, size: 4 },
  60: { type: 'demolish', target: { kind: 'shaft', id: 1 } },
  61: { type: 'setTeam', room: 6, size: 1 },
  62: { type: 'resizeShaft', shaft: 0, bottom: -1, top: 5 },
  63: { type: 'undo' },
  81: { type: 'demolish', target: { kind: 'room', id: 1 } },
  85: { type: 'demolish', target: { kind: 'room', id: 5 } },
  108: { type: 'demolish', target: { kind: 'room', id: 7 } },
  120: { type: 'demolish', target: { kind: 'room', id: 2 } },
}

test('passing those who stay still never forgets anybody', () => {
  const play = () => {
    const simulation = Simulation.create({ ...defaultConfig(7), money: 5_000_000, star: 3, demandPercent: 300 })
    for (const command of START) expect(simulation.apply(command)).toBeUndefined()
    return simulation
  }
  const [usual, watchful] = [play(), play()]
  for (let hour = 0; hour < 24 * 6; hour++) {
    const command = CHANGES[hour]
    for (const simulation of [usual, watchful]) {
      if (command) expect(simulation.apply(command), `hour ${hour}`).toBeUndefined()
      if (hour === 36) openTrouble(simulation.world, simulation['traffic'], 'brokenCar', { shaft: 0 })
    }
    for (let minute = 0; minute < 60; minute++) {
      usual.step()
      // This one looks at everybody every minute.
      watchful.world.people.wakesAt.fill(0)
      watchful.step()
    }
    expect(usual.hash(), `hour ${hour}`).toBe(watchful.hash())
  }
  expect(usual.world.stats.trips).toBeGreaterThan(1000)
})
