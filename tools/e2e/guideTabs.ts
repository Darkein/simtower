/** On a phone, while Odette asks for a café: a family the player opens stays open, and the one in the ring leads to the café. */
import assert from 'node:assert/strict'
import { loadSave, openGame } from '../bench/openGame.ts'

const { page, errors, close } = await openGame('', 'phone')
const SETTLED_MS = 1200
/** The success of the step before hides the ring for a moment. */
const CELEBRATED_MS = 4500
const press = (name: string) => page.locator(`[data-test="${name}"]:visible`).first().tap()
/** The family whose cards start at the left of the row, and whether the card of the café is on screen. A long row stops up to 2 px from where it was sent. */
const seen = () => page.evaluate(() => {
  const rail = document.querySelector('[data-test="rail"]')!.getBoundingClientRect()
  const isInRail = (element: Element) => { const { left, right } = element.getBoundingClientRect(); return right > rail.left + 2 && left < rail.right - 2 }
  return {
    first: [...document.querySelectorAll<HTMLElement>('[data-family]')].find(isInRail)!.dataset.family,
    lit: document.querySelector<HTMLElement>('.families [aria-selected="true"]')!.dataset.test,
    isCafeSeen: isInRail(document.querySelector('[data-test="build-cafe"]')!),
  }
})

await loadSave(page, 'tests/saves/odette-2.json')
await page.waitForTimeout(CELEBRATED_MS)
assert.equal(await page.evaluate(() => window.testApi.game.status.value!.guide!.step), 'cafe')
await page.evaluate(() => window.testApi.setSpeed(0))
await press('open-build')
await page.waitForTimeout(SETTLED_MS)
assert.ok((await seen()).isCafeSeen, 'the drawer opens on the café')

async function staysOn(family: string, message: string): Promise<void> {
  await page.waitForTimeout(SETTLED_MS)
  const { first, lit } = await seen()
  assert.deepEqual({ first, lit }, { first: family, lit: `tab-${family}` }, message)
}
for (const family of ['move', 'service', 'move']) {
  await press(`tab-${family}`)
  await staysOn(family, 'the family the player opened stays')
}
const toggleFold = () => page.locator('.advice button').tap()
await toggleFold()
await page.waitForTimeout(SETTLED_MS)
assert.equal(await page.locator('.families [aria-selected="true"]').getAttribute('data-test'), 'tab-move', 'the large drawer opens on the same family')
await toggleFold()
await staysOn('move', 'the small one too')

await press('tab-client')
await page.waitForTimeout(SETTLED_MS)
await press('build-cafe')
await page.waitForTimeout(SETTLED_MS)
await press('tab-move')
await page.waitForTimeout(SETTLED_MS)
await page.evaluate(() => window.testApi.game.setTool(undefined))
await staysOn('move', 'giving up the café does not leave the family')
await press('tab-client')
await page.waitForTimeout(SETTLED_MS)
await press('build-cafe')
await page.waitForTimeout(SETTLED_MS)
await press('ghost-cancel')
await page.waitForTimeout(SETTLED_MS)
assert.equal(await page.locator('[data-test="rail"]').count(), 0, 'one press closes the drawer, with a room in hand')
await press('open-build')
await page.waitForTimeout(SETTLED_MS)
assert.ok((await seen()).isCafeSeen, 'it opens again on the café')

/** The moment when the ring is looked for changes from one time to the next. */
for (const delay of [0, 40, 80, 120, 160]) {
  await press('tab-move')
  await page.waitForTimeout(SETTLED_MS + delay)
  const ring = (await page.locator('[data-test="guide-ring"]').boundingBox())!
  await page.touchscreen.tap(ring.x + ring.width / 2, ring.y + ring.height / 2)
  await page.waitForTimeout(SETTLED_MS)
  assert.equal((await seen()).lit, 'tab-client', 'the ring leads back to the family of the café')
  const card = (await page.locator('[data-test="build-cafe"]').boundingBox())!
  assert.ok(card.x >= 0 && card.x + card.width <= page.viewportSize()!.width, 'and the whole card is on screen')
}

await close()
assert.deepEqual(errors, [])
console.log('passed')
