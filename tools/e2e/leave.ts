/** Leaving a game on a phone: it waits on the title and opens again where it was, the previous tower is kept, and Back closes what is open. */
import assert from 'node:assert/strict'
import { loadSave, openGame } from '../bench/openGame.ts'

const LONGER_THAN_SAVE_DELAY_MS = 1500
/** Moves of the view are over. */
const ARRIVAL_MS = 600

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

const reopen = async () => {
  await page.reload()
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  assert.equal(await page.evaluate(() => window.testApi.game.ui.dialog), 'title', 'the title comes first')
  await press('continue')
  await page.waitForFunction(() => window.testApi.game.status.value !== undefined)
  await page.waitForTimeout(ARRIVAL_MS)
}
const place = () => page.evaluate(() => {
  const { x, level, zoom } = window.testApi.camera.place
  return [x, level, zoom].map((value) => Math.round(value * 10) / 10)
})
await reopen()
assert.equal((await game()).shafts, 1, 'the first day is saved without waiting for midnight')
assert.equal((await game()).dialog, undefined, 'one touch opens the game again')

await page.evaluate(() => {
  window.testApi.camera.centerOn(20, 14)
  window.testApi.setSpeed(3)
})
await page.waitForTimeout(ARRIVAL_MS)
const seen = await place()
const { tick } = await page.evaluate(() => window.testApi.state())
await reopen()
assert.deepEqual(await place(), seen, 'the view is the same')
assert.ok((await page.evaluate(() => window.testApi.state())).tick >= tick, 'the time played since the last action is kept')
assert.equal(await page.evaluate(() => window.testApi.game.ui.speed), 0, 'the game waits for the player')
await press('strip-back-action')
assert.equal(await page.evaluate(() => window.testApi.game.ui.speed), 3, 'and goes on at the same speed')

// Out of sight, the game waits, without music.
const setHidden = (isHidden: boolean) => page.evaluate((value) => {
  Object.defineProperty(document, 'hidden', { value, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}, isHidden)
const soundState = () => page.evaluate(() => window.testApi.game.sound['context']!.state)
await page.waitForTimeout(ARRIVAL_MS)
assert.equal(await soundState(), 'running')
await setHidden(true)
await page.waitForTimeout(ARRIVAL_MS)
const left = await page.evaluate(() => window.testApi.state().tick)
assert.equal(await soundState(), 'suspended', 'no music while the game is hidden')
await page.waitForTimeout(LONGER_THAN_SAVE_DELAY_MS)
await setHidden(false)
await page.waitForTimeout(ARRIVAL_MS)
assert.equal(await page.evaluate(() => window.testApi.state().tick), left, 'no time passes while the game is hidden')
await press('strip-back-action')
assert.equal(await page.evaluate(() => window.testApi.game.ui.speed), 3, 'it goes on at the same speed')
await page.waitForTimeout(ARRIVAL_MS)
assert.equal(await soundState(), 'running', 'and the music with it')
await page.evaluate(() => window.testApi.setSpeed(0))
await setHidden(true)
await setHidden(false)
assert.equal(await page.evaluate(() => window.testApi.game.ui.isBack), false, 'a game that the player had paused stays as it was')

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

// A second game of a few minutes does not take the place of the real tower.
await page.evaluate(() => window.testApi.game.newGame('city'))
await page.waitForFunction(() => window.testApi.game.status.value!.tick < 1440)
assert.equal(await page.evaluate(() => window.testApi.game.ui.speed), 0)
await page.evaluate(() => window.testApi.game.command({ type: 'buildShaft', kind: 'standard', x: 17, bottom: 0, top: 6, cars: 2 }))
await page.waitForTimeout(300)
await page.evaluate(() => window.testApi.game.togglePause())
assert.equal(await page.evaluate(() => window.testApi.game.ui.speed), 1, 'a new game starts at the normal speed')
await page.evaluate(() => window.testApi.setSpeed(0))
await page.evaluate(() => window.testApi.game.newGame('city'))
await page.waitForTimeout(300)
await page.evaluate(() => window.testApi.game.command({ type: 'buildShaft', kind: 'standard', x: 17, bottom: 0, top: 5, cars: 2 }))
await page.waitForTimeout(LONGER_THAN_SAVE_DELAY_MS)
await press('open-menu')
await page.locator('[data-test="load-previous"]').waitFor()
assert.match(await page.locator('.saves').innerText(), new RegExp(`Partie précédente[^]*jour\\s${old.day + 1},`))
await press('close-sheet')

// The game left behind is saved once more while a new one starts: this is still the same tab.
for (let delay = 0; delay <= 30; delay += 5) {
  await page.evaluate(async (ms) => {
    const { game } = window.testApi
    const isStarted = game.newGame('city')
    await new Promise((resolve) => setTimeout(resolve, ms))
    await game.saveAuto()
    await isStarted
  }, delay)
  await page.waitForTimeout(300)
  await page.evaluate(() => window.testApi.game.command({ type: 'buildShaft', kind: 'standard', x: 17, bottom: 0, top: 5, cars: 2 }))
  await page.waitForTimeout(100)
  await page.evaluate(() => window.testApi.game.saveAuto())
  assert.equal(await page.evaluate(() => window.testApi.game.ui.isElsewhere), false, 'nobody else plays')
}

// Two tabs: the last one opened plays, the other can do nothing until it takes the game back.
const isReady = () => window.testApi?.view.loadProgress.value === 1 && window.testApi.game.status.value !== undefined
const second = await page.context().newPage()
await second.goto(page.url())
await second.locator('[data-test="continue"]').click()
await second.waitForFunction(isReady)
await page.locator('[data-test="elsewhere"]').waitFor()
await second.close()
await page.keyboard.press('Space')
await page.evaluate(() => {
  window.testApi.setSpeed(6)
  void window.testApi.game.command({ type: 'buildRoom', room: 'office', x: 13, floor: 1 })
})
await page.waitForTimeout(300)
assert.deepEqual([(await game()).rooms, await page.evaluate(() => window.testApi.game.ui.speed)], [1, 0], 'nothing can be played there without being saved')
await press('elsewhere-resume')
await page.locator('[data-test="elsewhere"]').waitFor({ state: 'detached' })
await page.evaluate(() => window.testApi.game.command({ type: 'buildRoom', room: 'office', x: 13, floor: 1 }))
await page.waitForTimeout(LONGER_THAN_SAVE_DELAY_MS)
await reopen()
assert.equal((await game()).rooms, 2, 'taken back, the game is saved again')

// Tabs that start together: one of them plays.
for (let round = 0; round < 6; round++) {
  const twins = await Promise.all([page.context().newPage(), page.context().newPage()])
  await Promise.all(twins.map((twin) => twin.goto(page.url())))
  await Promise.all(twins.map((twin) => twin.locator('[data-test="continue"]').click()))
  await Promise.all(twins.map((twin) => twin.waitForFunction(isReady)))
  await twins[0].waitForTimeout(400)
  const areElsewhere = await Promise.all([page, ...twins].map((tab) => tab.evaluate(() => window.testApi.game.ui.isElsewhere)))
  assert.equal(areElsewhere.filter((isElsewhere) => !isElsewhere).length, 1, 'exactly one tab plays')
  await Promise.all(twins.map((twin) => twin.close()))
}

// From the title, a game that is not open yet is not left without asking.
await page.reload()
await press('new-city')
await page.locator('[data-test="new-city"]', { hasText: 'Quitter la partie' }).waitFor()
assert.equal(await page.evaluate(() => window.testApi.game.status.value), undefined, 'nothing has started')

// A game that no longer opens is put aside, and the title says so.
await page.evaluate(() => new Promise<void>((resolve) => {
  const request = indexedDB.open('tower-game', 1)
  request.onsuccess = () => {
    const store = request.result.transaction('saves', 'readwrite').objectStore('saves')
    const saved = store.get('auto')
    saved.onsuccess = () => (store.put({ ...saved.result, checksum: 'x' }, 'auto').onsuccess = () => {
      request.result.close()
      resolve()
    })
  }
}))
await page.reload()
await press('continue')
await page.locator('[data-test="damaged"]').waitFor()
await page.locator('[data-test="continue"]').waitFor({ state: 'detached' })
await press('open-saves')
await page.locator('[data-test="load-unopened"]').waitFor()

await close()
assert.deepEqual(errors, [])
console.log('leaving: everything passed')
