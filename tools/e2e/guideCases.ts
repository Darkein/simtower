/** Around the guide: undoing, stopping and resuming, a game of the published version, no motion, several successes in a row. */
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import type { Page } from '@playwright/test'
import type { Command } from '../../src/sim/commands.ts'
import { loadSave, openGame } from '../bench/openGame.ts'

const CAPTURES = process.env.CAPTURES ?? 'captures/retours-1/guide'
mkdirSync(CAPTURES, { recursive: true })

const { page, errors, close } = await openGame()
const capture = (name: string) => page.screenshot({ path: `${CAPTURES}/x-${name}.png` })
const press = (name: string) => page.locator(`[data-test="${name}"]:visible`).first().click()
const apply = (target: Page, command: Command) => target.evaluate((order) => window.testApi.game.command(order), command)
const guide = () => page.evaluate(() => window.testApi.game.status.value!.guide)
const shownMoney = async () => Number((await page.locator('[data-test="money"]').textContent())!.replace(/\D/g, ''))
const LIFT: Command = { type: 'buildShaft', kind: 'standard', x: 21, bottom: 0, top: 6, cars: 2 }

await press('new-city')
await page.waitForTimeout(600)
await apply(page, LIFT)
await page.waitForTimeout(300)
assert.equal(await shownMoney(), 416_000 + 0, 'the gain has not reached the till yet')
await page.waitForTimeout(900)
await capture('gain-en-vol')
await page.waitForTimeout(1500)
assert.equal(await shownMoney(), 426_000, 'the till has counted up')
await page.keyboard.press('Control+z')
await page.waitForTimeout(300)
assert.equal((await guide())!.step, 'lift', 'undone, the elevator comes first again')
await apply(page, LIFT)
assert.equal((await guide())!.step, 'tenants')

await press('guide-stop')
await page.waitForTimeout(400)
assert.equal(await page.locator('[data-test="odette"]').count(), 0)
await capture('guide-arrete')
await press('open-menu')
await capture('menu')
await press('guide-toggle')
await page.waitForTimeout(400)
assert.equal(await page.locator('[data-test="odette"]').count(), 1, 'the menu brings her back')

for (const x of [17, 13, 9]) await apply(page, { type: 'buildRoom', room: 'office', x, floor: 2 })
await apply(page, { type: 'buildRoom', room: 'cafe', x: 17, floor: 0 })
await apply(page, { type: 'buildRoom', room: 'janitor', x: 17, floor: 3 })
await page.waitForTimeout(3200)
await page.evaluate(() => window.testApi.setTicksPerSecond(120))
await page.waitForFunction(() => window.testApi.game.status.value!.guide!.step === 'sheet', undefined, { timeout: 30_000 })
await page.evaluate(() => window.testApi.setSpeed(0))
await page.waitForTimeout(500)
await capture('trois-etapes-a')
await page.waitForTimeout(2100)
await capture('trois-etapes-b')

await page.evaluate(() => window.testApi.game.openPanel('requests'))
await page.waitForTimeout(300)
await capture('demandes')
await page.keyboard.press('Escape')

await loadSave(page, 'tests/saves/odette-2.json')
await page.waitForTimeout(1200)
await capture('ancienne-partie')
assert.equal((await guide())!.step, 'cafe', 'a game of the published version goes on')
await loadSave(page, 'sauvegardes/avant-2-etoiles.json')
await page.waitForTimeout(500)
assert.equal((await guide())!.isStopped, true)
await press('open-menu')
await press('guide-toggle')
await page.waitForTimeout(700)
await capture('ancienne-partie-reprise-a')
await page.waitForTimeout(2200)
await capture('ancienne-partie-reprise-b')

await page.evaluate(() => window.testApi.setTicksPerSecond(400))
await page.waitForFunction(() => window.testApi.game.status.value!.closedRequests.length > 1, undefined, { timeout: 60_000 })
await page.evaluate(() => window.testApi.setSpeed(0))
await page.evaluate(() => window.testApi.game.openPanel('requests'))
await page.waitForTimeout(500)
await capture('dernieres-demandes')
await page.keyboard.press('Escape')

await page.emulateMedia({ reducedMotion: 'reduce' })
await page.evaluate(() => window.testApi.game.newGame('sea'))
await press('open-menu')
await press('reduce-motion')
await press('close-menu')
await page.waitForTimeout(600)
await apply(page, { ...LIFT, x: 63 } as Command)
await page.waitForTimeout(400)
await capture('sans-mouvement')
assert.equal(await page.locator('[data-test="gain"]').count(), 0)
assert.equal(await shownMoney(), 426_000, 'without motion, the money is there at once')

await page.evaluate(() => window.testApi.game.newGame('desert'))
await page.waitForFunction(() => window.testApi.game.status.value?.place === 'desert')
for (const note of ['heat', 'basement']) {
  await page.waitForTimeout(400)
  assert.equal((await guide())!.note, note, 'the desert opens with what it has of its own')
  await capture(`desert-${note}`)
  await press('guide-close-note')
}
await page.waitForTimeout(400)
assert.equal((await guide())!.note, undefined)
assert.equal(await page.locator('[data-test="guide-show"]').count(), 1, 'then the first step, with its place')

await close()
assert.deepEqual(errors, [])
console.log('passed')
