/** A whole game in the browser, from the empty ground to the great project. Takes a few minutes. */
import assert from 'node:assert/strict'
import { openGame } from '../bench/openGame.ts'

const { page, errors, close } = await openGame()
await page.locator('[data-test="new-city"]').click()
await page.locator('[data-test="money"]').waitFor()
await page.evaluate(() => {
  window.testApi.playBot('business', 6)
  window.testApi.setTicksPerSecond(20_000)
})
const isFinished = () => page.evaluate(() => window.testApi.game.status.value!.isFinished)
let star = 0
const startedAt = performance.now()
while (!(await isFinished()) && performance.now() - startedAt < 540_000) {
  await page.waitForTimeout(1000)
  const state = await page.evaluate(() => ({ star: window.testApi.game.status.value!.star, day: Math.floor(window.testApi.state().tick / 1440), people: window.testApi.state().peopleCount }))
  if (state.star !== star) console.log(state, `${Math.round((performance.now() - startedAt) / 1000)} s`)
  star = state.star
}
assert.equal(await isFinished(), true)
await page.locator('[data-test="keep-playing"]').click()
await close()
assert.deepEqual(errors, [])
console.log(`passed in ${Math.round((performance.now() - startedAt) / 1000)} s`)
