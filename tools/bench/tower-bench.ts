/** Measures a real 5-star tower, played by the bot, at its busiest time. */
import { goToTime, openGame } from './openGame.ts'

const { page, errors, close } = await openGame()
await page.locator('[data-test="import"]').setInputFiles('sauvegardes/grand-projet.json')
await page.locator('[data-test="money"]').waitFor()
console.log('tick over a working day', await page.evaluate(() => window.testApi.measureDay()))
// The imported game is paused: the page only learns the new time once it runs.
await page.evaluate(() => window.testApi.setSpeed(1))
await page.waitForTimeout(500)
await page.evaluate(() => {
  const { camera, game } = window.testApi
  const { size, slabs } = game.building.value!
  const top = slabs.findLastIndex((slab) => slab && slab.end > slab.start)
  camera.zoom = 1
  camera.centerOn(size.width / 2, Math.round(top / 2))
})
// Both speeds on the same day: the inauguration, soon after, pauses the game.
await goToTime(page, 12 * 60 + 30)
let isPassed = errors.length === 0
for (const speed of [1, 6]) {
  await page.evaluate((value) => {
    window.testApi.setSpeed(value)
    window.testApi.startRecording()
  }, speed)
  await page.waitForTimeout(6000)
  const frames = await page.evaluate(() => window.testApi.stopRecording())
  const intervals = frames.slice(1).map((frame, index) => frame.startedAt - frames[index].startedAt)
  const work = frames.map(({ workMs }) => workMs).sort((a, b) => a - b)
  const p95WorkMs = work[Math.floor(work.length * 0.95)]
  const slowFramePercent = (100 * intervals.filter((interval) => interval > 25).length) / intervals.length
  isPassed &&= p95WorkMs <= 8 && slowFramePercent < 1
  console.log({ speed, framesPerSecond: Math.round((1000 * intervals.length) / intervals.reduce((sum, value) => sum + value, 0)), p95WorkMs, slowFramePercent, fewestVisible: Math.min(...frames.map(({ visible }) => visible)) })
}
await page.screenshot({ path: 'captures/tower-bench.png' })
await close()
console.log({ errors, isPassed })
