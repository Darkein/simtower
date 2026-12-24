/** Imports a game whose great project is under way, and plays until the opening. */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { openGame } from '../bench/openGame.ts'

const FAST_TICKS_PER_SECOND = 6000
const CAPTURES = 'captures/m2'
mkdirSync(CAPTURES, { recursive: true })

const { page, errors, close } = await openGame()
const capture = (name: string) => page.screenshot({ path: `${CAPTURES}/${name}.png` })

async function runTo(hour: number): Promise<void> {
  await page.evaluate(() => window.testApi.setTicksPerSecond(400))
  await page.waitForFunction((minute) => Math.abs((window.testApi.state().tick % 1440) - minute) < 25, hour * 60, { polling: 5 })
  await page.evaluate(() => window.testApi.setSpeed(1))
  await page.waitForTimeout(900)
}

await page.locator('[data-test="import"]').setInputFiles('sauvegardes/grand-projet.json')
await page.locator('[data-test="money"]').waitFor()
await runTo(10)
await page.evaluate(() => {
  const { game, camera } = window.testApi
  const site = game.building.value!.rooms.find(({ type }) => type === game.status.value!.project!.room)!
  camera.centerOn(site.x + 5, site.level + 1)
  game.select({ kind: 'room', id: site.id })
})
await page.waitForTimeout(500)
await capture('14-chantier')
await page.evaluate((speed) => {
  window.testApi.game.select(undefined)
  window.testApi.playBot('tourism', 6)
  window.testApi.setTicksPerSecond(speed)
}, FAST_TICKS_PER_SECOND)
await page.locator('[data-test="keep-playing"]').waitFor({ timeout: 60_000 })
await page.waitForTimeout(400)
await capture('15-inauguration')
await page.locator('[data-test="keep-playing"]').click()
for (const [hour, name] of [[13, '16-tour-achevee'], [21, '17-tour-achevee-nuit']] as const) {
  await runTo(hour)
  await capture(name)
}
const { star, isFinished } = await page.evaluate(() => ({ star: window.testApi.game.status.value!.star, isFinished: window.testApi.game.status.value!.isFinished }))
assert.deepEqual({ star, isFinished }, { star: 5, isFinished: true })
await close()
assert.deepEqual(errors, [])
console.log('passed')
