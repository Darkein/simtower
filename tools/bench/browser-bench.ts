import { mkdirSync } from 'node:fs'
import { goToTime, openGame } from './openGame.ts'

const RECORDING_MS = 10_000
const LIMITS = { meanTickMs: 1, p95TickMs: 4, p95WorkMs: 8, slowFramePercent: 1, visiblePeople: 2000 }

mkdirSync('captures', { recursive: true })
const { browser, page, errors, close } = await openGame('?scene=stress')
await page.waitForFunction(() => window.testApi.state().peopleCount > 0)
const gpu = await page.evaluate(() => {
  const context = document.createElement('canvas').getContext('webgl')!
  return context.getParameter(context.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL) as string
})
console.log({ chrome: browser.version(), gpu })

const day = await page.evaluate(() => window.testApi.measureDay())
console.log('tick over a working day', day)
let passed = day.meanMs <= LIMITS.meanTickMs && day.p95Ms <= LIMITS.p95TickMs

for (const speed of [1, 6]) {
  await goToTime(page, 11 * 60)
  await page.evaluate(({ value }) => {
    window.testApi.camera.zoom = 1
    window.testApi.camera.centerOn(window.testApi.game.building.value!.size.width / 2, 35)
    window.testApi.setSpeed(value)
    window.testApi.startRecording()
  }, { value: speed })
  await page.waitForTimeout(RECORDING_MS)
  const frames = await page.evaluate(() => window.testApi.stopRecording())
  await page.screenshot({ path: `captures/stress-x${speed}.png` })

  const work = frames.map((frame) => frame.workMs).sort((a, b) => a - b)
  const intervals = frames.slice(1).map((frame, index) => frame.startedAt - frames[index].startedAt)
  const result = {
    speed,
    framesPerSecond: +((intervals.length * 1000) / intervals.reduce((sum, value) => sum + value, 0)).toFixed(1),
    p95WorkMs: +work[Math.floor(work.length * 0.95)].toFixed(2),
    slowFramePercent: +((intervals.filter((value) => value > 25).length * 100) / intervals.length).toFixed(2),
    fewestVisible: Math.min(...frames.map((frame) => frame.visible)),
  }
  console.log(result)
  passed &&=
    result.p95WorkMs <= LIMITS.p95WorkMs &&
    result.slowFramePercent < LIMITS.slowFramePercent &&
    result.framesPerSecond >= 59 &&
    result.fewestVisible >= LIMITS.visiblePeople
}
await close()
console.log({ errors, passed: passed && errors.length === 0 })
process.exitCode = passed && errors.length === 0 ? 0 : 1
