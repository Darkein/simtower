/** Captures a tower of each place through the day. Usage: node places.ts <folder> [day] */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { PLACE_IDS, PLACES } from '../../src/data/places.ts'
import type { Vocation } from '../../src/data/policies.ts'
import { saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../../src/sim/time.ts'
import { openGame } from '../bench/openGame.ts'
import { Bot } from '../bots/planner.ts'

const folder = process.argv[2] ?? 'captures/lieux'
const lastDay = Number(process.argv[3] ?? 45)
const VOCATION = { city: 'business', sea: 'tourism', mountain: 'culture', desert: 'business', oldTown: 'culture' } as const satisfies Record<string, Vocation>
const HOURS = [[6, 'aube'], [13, 'midi'], [20, 'soir'], [23, 'nuit']] as const
mkdirSync(folder, { recursive: true })

const { page, errors, close } = await openGame()
for (const place of PLACE_IDS) {
  const simulation = Simulation.create({ ...defaultConfig(3, place), hasTutorial: false })
  const { world } = simulation
  const bot = new Bot(simulation, VOCATION[place])
  const isReady = () => simulation.tick >= lastDay * TICKS_PER_DAY + at(5) && (place !== 'mountain' || world.stormDay === lastDayOf(simulation.tick))
  while (!isReady()) {
    if (simulation.tick % 60 === 30) bot.play()
    simulation.step()
    world.events.length = 0
  }
  await page.locator('[data-test="import"]').first().setInputFiles({
    name: 'partie.json', mimeType: 'application/json', buffer: Buffer.from(toSaveFile(saveWorld(world), simulation.hash())),
  })
  await page.locator('[data-test="money"]').waitFor()
  await page.waitForFunction((id) => window.testApi.game.building.value?.place === id, place)
  await page.waitForTimeout(400)
  const lookAt = (x: number, height = 7) => page.evaluate(([cell, level]) => window.testApi.camera.centerOn(cell, level), [x, PLACES[place].basements + height] as const)
  await lookAt(PLACES[place].hallX + 6)
  for (const [hour, name] of HOURS) {
    await page.evaluate(() => window.testApi.setTicksPerSecond(400))
    await page.waitForFunction((minute) => Math.abs((window.testApi.state().tick % 1440) - minute) < 25, hour * 60, { polling: 5 })
    await page.evaluate(() => window.testApi.setSpeed(1))
    await page.waitForTimeout(500)
    await page.screenshot({ path: `${folder}/${place}-${name}.png` })
    await lookAt(-22, 0)
    await page.waitForTimeout(100)
    await page.screenshot({ path: `${folder}/${place}-${name}-decor.png` })
    await lookAt(PLACES[place].hallX + 6)
  }
  await page.evaluate(() => {
    window.testApi.setSpeed(0)
    window.testApi.game.showTitle()
  })
}
await close()
assert.deepEqual(errors, [])
console.log('passed')

function lastDayOf(tick: number): number {
  return Math.floor(tick / TICKS_PER_DAY)
}
