import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { VOCATIONS, type Vocation } from '../src/data/policies.ts'
import { groundHalls } from '../src/sim/hall.ts'
import { fromSaveFile, loadWorld } from '../src/sim/save.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY } from '../src/sim/time.ts'
import { playGame, type Period } from '../tools/bots/game.ts'
import { Bot, type Style } from '../tools/bots/planner.ts'

/** The whole table of the players is checked by tools/bots/balance.ts: this only catches what breaks it early. */
const play = (style: Style, vocation: Vocation = 'business', seed = 1, lastDay = 60) => playGame({ seed, place: 'city', vocation, style, lastDay })
const countOf = (trouble: string, periods: Period[]) => periods.reduce((sum, { troubles }) => sum + (troubles[trouble] ?? 0), 0)

test.each(VOCATIONS)('a careful %s player reaches 3 stars, without a strike', (vocation) => {
  const { starDays, periods } = play('careful', vocation)
  expect(starDays).toHaveLength(2)
  expect(starDays[1]).toBeGreaterThan(25)
  expect(countOf('strike', periods)).toBe(0)
  expect(countOf('wagesUnpaid', periods)).toBe(0)
})

test('low pay for everybody brings a strike, even with break rooms', () => {
  const { simulation: { world }, periods } = play('stingy', 'business', 1, 75)
  expect(world.building.activeRooms('breakRoom').length).toBeGreaterThan(0)
  expect(countOf('resigned', periods)).toBeGreaterThan(0)
  expect(countOf('strike', periods)).toBeGreaterThan(0)
})

test('a passive player sends away the visitors that the hall cannot receive', () => {
  const { periods } = play('passive', 'tourism', 1, 105)
  expect(countOf('leftReception', periods)).toBeGreaterThan(100)
})

test('on a full ground floor, the second hall takes the place of a shop, and an older game is won', () => {
  const simulation = new Simulation(loadWorld(fromSaveFile(readFileSync('sauvegardes/grand-projet.json', 'utf8'))!.data))
  const { world } = simulation
  const bot = new Bot(simulation, 'tourism')
  const lastTick = world.tick + 15 * TICKS_PER_DAY
  while (world.finishedAt === -1 && world.tick < lastTick) {
    if (world.tick % 60 === 30) bot.play()
    simulation.step()
    world.events.length = 0
  }
  expect(groundHalls(world)).toHaveLength(2)
  expect(world.finishedAt).not.toBe(-1)
})

test('a careless player never gets past 2 stars, without going bankrupt', () => {
  // The reputation asked for the second star is a close call for them: about two games out of three reach it.
  const worlds = [1, 3, 4].map((seed) => play('careless', 'business', seed).simulation.world)
  expect(Math.max(...worlds.map(({ star }) => star))).toBe(2)
  for (const { reputation, money } of worlds) {
    expect(reputation).toBeLessThan(3)
    expect(money).toBeGreaterThan(0)
  }
})
