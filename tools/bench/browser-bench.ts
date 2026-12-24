/** The benchmark tower: 10 000 people, at least 2 000 of them on screen. */
import { mkdirSync } from 'node:fs'
import { LIMITS, goToTime, isSmooth, measureFrames, openGame } from './openGame.ts'

const RECORDING_MS = 10_000
const TICK_LIMITS = { meanMs: 1, p95Ms: 4 }

mkdirSync('captures', { recursive: true })
const { browser, page, errors, close } = await openGame('?scene=stress', 'dense')
await page.waitForFunction(() => window.testApi.state().peopleCount > 0)
const gpu = await page.evaluate(() => {
  const context = document.createElement('canvas').getContext('webgl')!
  return context.getParameter(context.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL) as string
})
console.log({ chrome: browser.version(), gpu })

const day = await page.evaluate(() => window.testApi.measureDay())
console.log('tick over a working day', day)
let isPassed = day.meanMs <= TICK_LIMITS.meanMs && day.p95Ms <= TICK_LIMITS.p95Ms

/** In the evening every room fades from one light to another: up to four pictures each. */
for (const { name, hour } of [{ name: 'day', hour: 11 }, { name: 'dusk', hour: 19 }]) {
  for (const speed of [1, 6]) {
    await goToTime(page, hour * 60)
    await page.evaluate((value) => {
      const { camera, game } = window.testApi
      camera.centerOn(game.building.value!.size.width / 2, 35, 1 / devicePixelRatio)
      window.testApi.setSpeed(value)
    }, speed)
    await page.waitForTimeout(1000)
    const measure = await measureFrames(page, RECORDING_MS)
    await page.screenshot({ path: `captures/stress-${name}-x${speed}.png` })
    console.log({ name, speed, ...measure })
    isPassed &&= isSmooth(measure) && (name === 'dusk' || measure.fewestVisible >= LIMITS.visiblePeople)
  }
}
await close()
console.log({ errors, isPassed })
process.exitCode = isPassed && errors.length === 0 ? 0 : 1
