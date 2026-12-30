/** Follows Odette from the empty ground to the first policy, with real clicks or touches: node tools/e2e/guide.ts [phone|desktop] [city|sea|mountain]. */
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { openGame } from '../bench/openGame.ts'

const [screen = 'desktop', place = 'city'] = process.argv.slice(2) as ['desktop' | 'phone', string]
const isPhone = screen === 'phone'
const CAPTURES = process.env.CAPTURES ?? 'captures/retours-1/guide'
mkdirSync(CAPTURES, { recursive: true })

const { page, errors, close } = await openGame('', screen)
let captureNumber = 0
const capture = (name: string) => page.screenshot({ path: `${CAPTURES}/${screen}-${place}-${String(++captureNumber).padStart(2, '0')}-${name}.png` })
const tap = async (name: string) => {
  const button = page.locator(`[data-test="${name}"]:visible`).first()
  if (isPhone) await button.tap()
  else await button.click()
}
const has = (name: string) => page.locator(`[data-test="${name}"]:visible`).first().isVisible()
const state = () => page.evaluate(() => {
  const { tick, money, star, population, guide, reviews } = window.testApi.game.status.value!
  return { tick, money, star, population, step: guide?.step, note: guide?.note, isWaiting: guide?.isWaiting, reviews: reviews.length }
})
const log = async (label: string) => {
  const { tick, money, population } = await state()
  const clock = `${String(Math.floor((tick % 1440) / 60)).padStart(2, '0')}:${String(tick % 60).padStart(2, '0')}`
  console.log(label.padEnd(10), `jour ${Math.floor(tick / 1440) + 1} ${clock}`, `${money} €`, `${population} personnes`)
}
const passed = async (step: string) => {
  await page.waitForFunction((before) => window.testApi.game.status.value!.guide!.step !== before, step, { timeout: 60_000 })
  await log(step)
}
/** The middle of the dashed frame that Odette shows in the tower. */
async function markCenter(): Promise<{ x: number; y: number }> {
  await page.waitForTimeout(700)
  const box = await page.locator('[data-test="guide-mark"] i').boundingBox()
  assert.ok(box, 'Odette shows a place')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
const touchTower = async ({ x, y }: { x: number; y: number }) => (isPhone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))

/** On a phone, no place shows in the tower, and the view does not go there, before the player has unfolded the card. */
async function readCard(): Promise<void> {
  if (!isPhone) return
  await page.waitForTimeout(400)
  assert.equal(await page.locator('[data-test="guide-mark"]').count(), 0, 'no place before the card is read')
  await tap('odette')
  await page.waitForTimeout(400)
  await tap('fold-odette')
  await page.waitForTimeout(300)
}

/** Presses the button in the golden ring. */
async function pressRing(): Promise<string> {
  await page.waitForTimeout(500)
  const box = await page.locator('[data-test="guide-ring"]').boundingBox()
  assert.ok(box, 'a button is ringed')
  await touchTower({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
  await page.waitForTimeout(350)
  return 'pressed'
}
async function closePanels(): Promise<void> {
  if (isPhone) for (const name of ['close-sheet', 'close-build', 'close-views']) if (await has(name)) await tap(name)
  if (!isPhone) for (let press = 0; press < 3; press++) await page.keyboard.press('Escape')
  await page.evaluate(() => window.testApi.game.openPanel(undefined))
  await page.waitForTimeout(250)
}
async function buildWhereShown(count: number, step: string): Promise<void> {
  while (!(await page.evaluate(() => window.testApi.game.ui.tool !== undefined))) await pressRing()
  for (let built = 0; built < count; built++) {
    await touchTower(await markCenter())
    await page.waitForTimeout(300)
    if (built === 0) await capture(`${step}-pose`)
    if (isPhone) await tap('ghost-confirm')
    await page.waitForTimeout(350)
  }
}

await capture('accueil')
if (place !== 'city') await page.evaluate((id) => window.testApi.game.newGame(id as 'sea'), place)
else await tap('new-city')
await page.waitForFunction(() => window.testApi.game.building.value !== undefined)
await page.waitForTimeout(1500)
assert.equal((await state()).step, 'lift')
await capture('ascenseur')
await log('début')
if (isPhone) {
  await tap('odette')
  await page.waitForTimeout(250)
  await capture('carte-depliee')
  await tap('fold-odette')
}

await pressRing()
await pressRing()
if (isPhone) await tap('ghost-confirm')
else {
  const box = (await page.locator('[data-test="guide-mark"] i').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 12)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + 12, { steps: 8 })
  await capture('ascenseur-pose')
  await page.mouse.up()
}
await passed('lift')
await page.waitForTimeout(450)
await capture('reussi')
await page.waitForTimeout(700)
await capture('gain')
await page.waitForTimeout(2200)
await capture('locataires')

await buildWhereShown(3, 'locataires')
await passed('tenants')
await closePanels()
await page.waitForTimeout(3000)
await capture('temps')
await pressRing()
await page.evaluate(() => window.testApi.setSpeed(6))
await passed('time')
await page.evaluate(() => window.testApi.setSpeed(0))
await page.waitForTimeout(3200)

await readCard()
await buildWhereShown(1, 'cafe')
await passed('cafe')
await closePanels()
await page.waitForTimeout(3000)
await buildWhereShown(1, 'menage')
await passed('janitor')
await closePanels()
await page.waitForTimeout(3000)
await capture('fiche')
await readCard()
await touchTower(await markCenter())
await page.waitForTimeout(700)
await capture('fiche-ouverte')
await passed('sheet')
await page.waitForTimeout(500)
await capture('fiche-reussie')
await closePanels()
await page.evaluate(() => window.testApi.setSpeed(6))
await page.waitForFunction(() => window.testApi.game.status.value!.reviews.length > 0, undefined, { timeout: 120_000 })
await page.evaluate(() => window.testApi.setSpeed(0))
await page.waitForTimeout(500)
await capture('avis')
await pressRing()
if (!(await has('review'))) await pressRing()
await capture('avis-ouverts')
await passed('reviews')
await closePanels()
await page.waitForTimeout(3200)
await capture('etirer')
await readCard()

if (isPhone) {
  // The elevator itself is framed first; its handles only show once it is chosen.
  await touchTower(await markCenter())
  await page.waitForTimeout(1500)
  await capture('etirer-poignees')
  const handle = (await page.locator('[data-test="shaft-top"]').boundingBox())!
  const [x, from] = [handle.x + handle.width / 2, handle.y + handle.height / 2]
  const to = await page.evaluate(() => window.testApi.screenOf(0, window.testApi.game.status.value!.guide!.progress!.goal).y - 10)
  const touch = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] })
  await send('touchStart', from)
  for (let step = 1; step <= 12; step++) await send('touchMove', from + ((to - from) * step) / 12)
  await page.waitForTimeout(150)
  await capture('etirer-geste')
  await send('touchEnd')
} else {
  const shown = (await page.locator('[data-test="guide-mark"] i').boundingBox())!
  const lift = { x: shown.x + shown.width / 2, bottom: shown.y + shown.height }
  await page.mouse.move(lift.x, lift.bottom + 3)
  await page.mouse.down()
  await page.mouse.move(lift.x, shown.y + 14, { steps: 12 })
  await capture('etirer-geste')
  await page.mouse.up()
}
await passed('stretch')
await closePanels()
await page.waitForTimeout(3200)
await capture('cabine')
await readCard()
await touchTower(await markCenter())
await page.waitForTimeout(600)
if (!(await has('add-car')) && (await has('fold'))) await tap('fold')
await page.waitForTimeout(400)
await capture('cabine-fiche')
await pressRing()
await passed('car')
await page.waitForTimeout(500)
await capture('cabine-reussie')
await closePanels()
await page.waitForTimeout(3000)
await buildWhereShown(3, 'hotel')
await passed('hotel')
await closePanels()
await page.waitForTimeout(3000)
await pressRing()
await pressRing()
await page.waitForTimeout(400)
await capture('bruit')
await passed('noise')
await closePanels()
await page.waitForTimeout(3000)
await readCard()
await touchTower(await markCenter())
await page.waitForTimeout(600)
if (!(await has('price')) && (await has('fold'))) await tap('fold')
await page.waitForTimeout(300)
await capture('prix')
await page.locator('[data-test="price"] button:visible').first().click()
await passed('price')
await closePanels()
await page.waitForTimeout(3000)
await capture('demandes')
await pressRing()
await capture('demandes-ouvertes')
await passed('requests')
await closePanels()
await page.waitForTimeout(3300)
await capture('etoile')
await page.evaluate(() => window.testApi.playBot('tourism', 2))
await page.evaluate(() => window.testApi.setTicksPerSecond(4000))
await page.waitForFunction(() => window.testApi.game.status.value!.star >= 2, undefined, { timeout: 90_000 })
await page.evaluate(() => window.testApi.setSpeed(0))
await page.waitForTimeout(900)
await capture('etoile-gagnee')
await log('star')
await tap('close-moment')
await page.evaluate(() => window.testApi.setSpeed(3))
await page.waitForFunction(() => window.testApi.game.status.value!.guide!.step === 'policy', undefined, { timeout: 20_000 }).catch(() => {})
await page.evaluate(() => window.testApi.setSpeed(0))
while ((await state()).note) await page.evaluate(() => window.testApi.game.command({ type: 'guide', action: 'closeNote' }))
await page.waitForTimeout(3000)
await capture('politique')
await tap('open-policy')
await tap('policy-wellness')
await tap('policy-confirm')
await page.waitForTimeout(3500)
await log('policy')
await capture('fin')
assert.equal((await state()).step, undefined, 'every step is passed')

await close()
assert.deepEqual(errors, [])
console.log('passed')
