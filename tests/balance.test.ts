import { expect, test } from 'vitest'
import { VOCATIONS, type Vocation } from '../src/data/policies.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { dayOf } from '../src/sim/time.ts'
import { Bot } from '../tools/bots/planner.ts'

function play(vocation: Vocation, lastDay: number, isCareless = false, seed = 1) {
  const simulation = Simulation.create({ ...defaultConfig(seed), hasTutorial: false })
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

test('a careless player never gets past 2 stars, without going bankrupt', () => {
  // The reputation asked for the second star is a close call for them: about two games out of three reach it.
  const worlds = [1, 3, 4].map((seed) => play('business', 60, true, seed))
  expect(Math.max(...worlds.map(({ star }) => star))).toBe(2)
  for (const { reputation, money } of worlds) {
    expect(reputation).toBeLessThan(3)
    expect(money).toBeGreaterThan(0)
  }
})
