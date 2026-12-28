/** Plays from 1 to 3 stars in Chrome: the key actions with the mouse, the routine by the bot. */
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import type { Page } from '@playwright/test'
import { openGame } from '../bench/openGame.ts'

const FAST_TICKS_PER_SECOND = 6000
const CAPTURES = 'captures/m2'
mkdirSync(CAPTURES, { recursive: true })

const { page, errors, close } = await openGame()
const capture = (name: string) => page.screenshot({ path: `${CAPTURES}/${name}.png` })
const press = (name: string) => page.locator(`[data-test="${name}"]`).click()
const status = () => page.evaluate(() => {
  const { star, money, population, reputation, policies } = window.testApi.game.status.value!
  return { star, money, population, reputation, policies: [...policies], rooms: window.testApi.game.building.value!.rooms.length }
})

async function clickCell(target: Page, x: number, floor: number): Promise<void> {
  const point = await target.evaluate(([column, row]) => window.testApi.screenOf(column, row), [x, floor])
  await target.mouse.move(point.x, point.y)
  await target.mouse.click(point.x, point.y)
  await target.waitForTimeout(80)
}

async function runTo(hour: number): Promise<void> {
  await page.evaluate((value) => window.testApi.setTicksPerSecond(value), 900)
  await page.waitForFunction((minute) => Math.abs((window.testApi.state().tick % 1440) - minute) < 25, hour * 60, { polling: 5 })
  await page.evaluate(() => window.testApi.setSpeed(1))
  await page.waitForTimeout(900)
}

async function playUntilStar(star: number): Promise<void> {
  await page.evaluate(([until, speed]) => {
    window.testApi.playBot('tourism', until)
    window.testApi.setTicksPerSecond(speed)
  }, [star, FAST_TICKS_PER_SECOND])
  await page.waitForFunction((goal) => window.testApi.game.status.value!.star >= goal, star, { timeout: 40_000 })
  await page.evaluate(() => window.testApi.setSpeed(0))
}

await capture('01-accueil')
await press('new-city')
await page.waitForFunction(() => window.testApi.game.building.value !== undefined)
await page.waitForTimeout(300)

const start = await status()
await press('open-build')
await press('build-standard')
await page.waitForTimeout(700)
const [from, to] = await page.evaluate(() => [window.testApi.screenOf(21, 0), window.testApi.screenOf(21, 6)])
await page.mouse.move(from.x, from.y)
await page.mouse.down()
await page.mouse.move(to.x, to.y, { steps: 6 })
await page.waitForTimeout(200)
await capture('02-ascenseur')
await page.mouse.up()
await page.waitForTimeout(300)
assert.ok((await status()).money < start.money, 'the elevator is paid')
await page.keyboard.press('Escape')
await page.waitForTimeout(700)

const lift = () => page.evaluate(() => {
  const { game, view } = window.testApi
  const { bottom, top } = game.building.value!.shafts[0]
  const { x, y, width, height } = view.rectOf({ kind: 'shaft', id: 0 })!
  return { floors: top - bottom + 1, x: x + width / 2, y, bottomY: y + height, floorPx: height / (top - bottom + 1), money: game.status.value!.money }
})
const cursor = () => page.evaluate(() => document.querySelector('canvas')!.style.cursor)
async function pull(fromY: number, floors: number): Promise<void> {
  const { x, floorPx } = await lift()
  await page.mouse.move(x, fromY)
  assert.equal(await cursor(), 'ns-resize', 'the cursor announces the end of a lift')
  await page.mouse.down()
  await page.mouse.move(x, fromY - floors * floorPx, { steps: 6 })
  await page.waitForTimeout(200)
}
const built = await lift()
await pull(built.y + 4, 2)
assert.match(await page.locator('[data-test="resize-quote"]').innerText(), /€/, 'the price shows while the lift is pulled')
await capture('02b-ascenseur-etire')
await page.mouse.up()
await page.waitForTimeout(300)
const taller = await lift()
assert.deepEqual([taller.floors, taller.money < built.money], [built.floors + 2, true], 'pulling the top adds floors')
await page.keyboard.press('Control+z')
await page.waitForTimeout(200)
assert.deepEqual([(await lift()).floors, (await lift()).money], [built.floors, built.money], 'undo gives the same lift and the same money')
await pull((await lift()).y + 4, -3)
await page.keyboard.press('Escape')
await page.mouse.up()
await page.waitForTimeout(200)
assert.equal((await lift()).floors, built.floors, 'Escape leaves the lift as it was')
await page.mouse.move(built.x, built.y + built.floorPx * 2)
assert.equal(await cursor(), '')
await page.mouse.click(built.x, (await lift()).y + 4)
await page.waitForTimeout(700)
await press('move-top-down')
await page.waitForFunction((floors) => { const [shaft] = window.testApi.game.building.value!.shafts; return shaft.top - shaft.bottom + 1 === floors }, built.floors - 1)
await press('move-top-up')
await page.waitForFunction((floors) => { const [shaft] = window.testApi.game.building.value!.shafts; return shaft.top - shaft.bottom + 1 === floors }, built.floors)
await page.keyboard.press('Escape')
await page.waitForTimeout(700)

await press('open-build')
await press('tab-rental')
await page.waitForTimeout(700)
await press('build-office')
await clickCell(page, 25, 2)
await clickCell(page, 25, 3)
await page.keyboard.press('Control+z')
await page.waitForTimeout(100)
assert.equal((await status()).rooms, start.rooms + 1, 'one office is left after undo')
await clickCell(page, 25, 3)
await press('tab-client')
await press('build-cafe')
await clickCell(page, 17, 0)
const { x, y } = await page.evaluate(() => window.testApi.screenOf(28, 4))
await page.mouse.move(x, y)
await page.waitForTimeout(150)
await capture('03-construction')
await page.keyboard.press('Escape')
assert.equal((await status()).rooms, start.rooms + 3)

await press('demolish')
await clickCell(page, 25, 3)
assert.equal((await status()).rooms, start.rooms + 3, 'the first click only names what would be demolished')
await clickCell(page, 25, 3)
assert.equal((await status()).rooms, start.rooms + 2, 'the second click demolishes it')
await page.keyboard.press('Escape')

const whole = await lift()
await pull(whole.y - 20, 2 - whole.floors)
await page.mouse.up()
await page.locator('[data-test="pull-confirm"]').waitFor()
assert.equal((await lift()).floors, whole.floors, 'pulled by its machinery, the lift waits for a word before it cuts off a room')
await press('pull-cancel')
assert.equal(await page.locator('[data-test="resize-quote"]').count(), 0)
await pull(whole.y - 20, 2 - whole.floors)
await page.mouse.up()
await press('pull-confirm')
await page.waitForTimeout(200)
assert.equal((await lift()).floors, 2)
await page.keyboard.press('Control+z')
await page.waitForTimeout(200)
assert.equal((await lift()).floors, whole.floors)

await page.keyboard.press('2')
await page.waitForTimeout(600)
await runTo(10)
await capture('04-premier-matin')
await playUntilStar(2)
console.log('2 stars', await status())
await capture('04-etoile')
await press('close-moment')

for (const [width, height] of [[1280, 720], [1366, 768], [1440, 800], [1536, 864], [1440, 900], [1600, 960], [1920, 1080]]) {
  await page.setViewportSize({ width, height })
  await page.locator('[data-test="open-policy"]').click({ trial: true, timeout: 2000 })
  await press('open-goals')
  const aims = (await page.locator('[data-test="aims"]').boundingBox())!
  assert.ok(aims.x + aims.width <= width && aims.y + aims.height <= height, `the aims fit on the screen at ${width} × ${height}`)
  const hiddenPx = await page.locator('[data-test="top-bar"] > div').evaluate((line) => line.scrollWidth - line.clientWidth)
  assert.ok(hiddenPx <= 0, `the bar fits at ${width} × ${height}`)
  await press('open-goals')
}
await page.setViewportSize({ width: 1600, height: 960 })

await press('open-policy')
await capture('05-politique')
await press('policy-wellness')
await press('policy-confirm')
await page.waitForTimeout(150)
assert.deepEqual((await status()).policies, ['wellness'])

await clickCell(page, 21, 3)
const cars = Number(await page.locator('[data-test="cars"]').textContent())
await press('add-car')
await page.waitForFunction((expected) => document.querySelector('[data-test="cars"]')?.textContent === String(expected), cars + 1)
await page.locator('[data-test="priority-0"]').selectOption('up')
await page.getByRole('button', { name: 'Étudier cet ascenseur' }).click()
await page.locator('.advice').waitFor()
await capture('06-ascenseur-reglage')
console.log('advice:', await page.locator('.advice').textContent())
await page.keyboard.press('Escape')

await runTo(13)
await capture('07-midi')
await playUntilStar(3)
console.log('3 stars', await status())
for (const [hour, name] of [[9, '08-matin'], [20, '09-soir'], [23.6, '10-nuit']] as const) {
  await runTo(hour)
  await capture(name)
}
await press('open-views')
for (const overlay of ['traffic', 'mood', 'rating', 'profit', 'noise', 'dirt']) {
  await press(`view-${overlay}`)
  await page.waitForTimeout(400)
  await capture(`11-vue-${overlay}`)
}
await press('close-views')
await press('open-report')
await capture('12-bilan')
await page.keyboard.press('Escape')

await page.evaluate(() => window.testApi.setSpeed(0))
await press('open-menu')
await press('save-slot1')
await page.locator('[data-test="load-slot1"]').waitFor()
assert.match(await page.locator('[data-test="version"]').innerText(), /^Version \d+$/)
await capture('13-menu')
const saved = await status()
const download = page.waitForEvent('download')
await page.getByRole('button', { name: 'Exporter en fichier' }).click()
const file = await (await download).path()

await page.reload()
await press('continue')
await page.waitForFunction(() => window.testApi?.game.status.value !== undefined)
await press('open-menu')
await page.locator('[data-test="import"]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"game":"tower-game","checksum":"x","content":"{}"}') })
await page.getByText("n’est pas une sauvegarde valide").waitFor()
await page.locator('[data-test="import"]').setInputFiles(file)
await page.locator('[data-test="money"]').waitFor()
assert.deepEqual(await status(), saved, 'the imported game is the exported one')

await close()
assert.deepEqual(errors, [])
console.log('passed')
