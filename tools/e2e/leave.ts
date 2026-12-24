/** Leaving a game on a phone: nothing built is lost, the previous tower is kept, and Back closes what is open. */
import assert from 'node:assert/strict'
import { loadSave, openGame } from '../bench/openGame.ts'

const LONGER_THAN_SAVE_DELAY_MS = 3500

const { page, errors, close } = await openGame('', 'phone')
const game = () => page.evaluate(() => {
  const { status, building, ui } = window.testApi.game
  return { day: Math.floor(status.value!.tick / 1440), shafts: building.value!.shafts.length, rooms: building.value!.rooms.length, dialog: ui.dialog, panel: ui.panel }
})
const press = (name: string) => page.locator(`[data-test="${name}"]`).click()

await loadSave(page, 'sauvegardes/avant-2-etoiles.json')
const old = await game()
await page.evaluate(() => window.testApi.game.showTitle())
await press('new-city')
await press('new-city')
await page.waitForFunction(() => window.testApi.game.status.value!.tick < 1440 && window.testApi.game.ui.dialog === undefined)
await page.evaluate(() => window.testApi.game.command({ type: 'buildShaft', kind: 'standard', x: 17, bottom: 0, top: 6, cars: 2 }))
await page.waitForTimeout(LONGER_THAN_SAVE_DELAY_MS)

await page.reload()
await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
await press('continue')
await page.waitForFunction(() => window.testApi.game.building.value !== undefined)
assert.equal((await game()).shafts, 1, 'the first day is saved without waiting for midnight')

await press('open-build')
assert.equal((await game()).panel, 'build')
await page.goBack()
assert.equal((await game()).panel, undefined, 'Back closes the panel')
await page.goBack()
assert.equal((await game()).dialog, 'menu', 'Back opens the menu')
await press('load-previous')
await press('load-previous')
await page.waitForFunction((day) => Math.floor(window.testApi.game.status.value!.tick / 1440) === day, old.day)
assert.equal((await game()).rooms, old.rooms, 'the tower left for a new game is still there')

await close()
assert.deepEqual(errors, [])
console.log('leaving: everything passed')
