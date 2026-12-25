import { expect, test } from 'vitest'
import { VOCATIONS, type Vocation } from '../src/data/policies.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { dayOf } from '../src/sim/time.ts'
import { Bot } from '../tools/bots/planner.ts'

function play(vocation: Vocation, lastDay: number, isCareless = false) {
  const simulation = Simulation.create({ ...defaultConfig(1), hasTutorial: false })
  const bot = new Bot(simulation, vocation, { isCareless })
  const { world } = simulation
  while (dayOf(world.tick) < lastDay && world.star < 3) {
    if (world.tick % 60 === 30) bot.play()
    simulation.step()
  }
  return world
}

test.each(VOCATIONS)('a careful %s player reaches 3 stars', (vocation) => {
  const world = play(vocation, 60)
  expect(world.star).toBe(3)
  expect(dayOf(world.tick)).toBeGreaterThan(25)
})

test('a careless player keeps 2 stars, without going bankrupt', () => {
  const world = play('business', 60, true)
  expect(world.star).toBe(2)
  expect(world.reputation).toBeLessThan(3)
  expect(world.money).toBeGreaterThan(0)
})
