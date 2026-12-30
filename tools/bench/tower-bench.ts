/** A real 5-star tower, played by the bot, at its busiest time: on a computer, then on a phone with a slow processor. SAVE=<file> measures another one. */
import type { Page } from '@playwright/test'
import { goToTime, isSmooth, loadSave, measureFrames, openGame } from './openGame.ts'

const RECORDING_MS = 6000
const PHONE_SLOWDOWN = 4

/** Follows the view through the tower, from the whole of it to a close-up. */
const VIEWS = {
  near: () => window.testApi.camera.centerOn(28, 40, 1),
  smallest: () => window.testApi.camera.centerOn(28, 40, 1 / devicePixelRatio),
  /** The step of phones before the whole tower. */
  overview: () => window.testApi.camera.centerOn(28, 40, 0.5 / devicePixelRatio),
  whole: () => window.testApi.view.fitTower(),
}

async function measureViews(page: Page, screen: string): Promise<boolean> {
  let isPassed = true
  for (const [view, move] of Object.entries(VIEWS)) {
    for (const speed of [1, 6]) {
      // Always from the same hour: the inauguration, soon after, pauses the game.
      await page.evaluate(move)
      await page.evaluate((value) => window.testApi.setSpeed(value), speed)
      await page.waitForTimeout(800)
      const measure = await measureFrames(page, RECORDING_MS)
      isPassed &&= isSmooth(measure)
      console.log({ screen, view, speed, ...measure })
    }
  }
  return isPassed
}

/** Pinching from the whole tower to a close-up and back, without a pause. */
async function measureZoom(page: Page, screen: string): Promise<boolean> {
  await page.evaluate(() => {
    const { camera } = window.testApi as unknown as { camera: { zoomAt(factor: number, x: number, y: number, now: number): void } }
    const start = performance.now()
    const step = () => {
      const now = performance.now()
      camera.zoomAt(1 + 0.03 * Math.sin((now - start) / 700), innerWidth / 2, innerHeight / 2, now)
      if (now - start < 7000) requestAnimationFrame(step)
    }
    step()
  })
  const measure = await measureFrames(page, RECORDING_MS)
  console.log({ screen, view: 'zoom', ...measure })
  return isSmooth(measure)
}

let isPassed = true
for (const screen of ['desktop', 'phone'] as const) {
  const { page, errors, close } = await openGame('', screen)
  await loadSave(page, process.env.SAVE ?? 'sauvegardes/grand-projet.json')
  console.log('tick over a working day', await page.evaluate(() => window.testApi.measureDay()))
  // The imported game is paused: the page only learns the new time once it runs.
  await page.evaluate(() => window.testApi.setSpeed(1))
  await page.waitForTimeout(500)
  await goToTime(page, 12 * 60 + 30)
  if (screen === 'phone') await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: PHONE_SLOWDOWN })
  isPassed = (await measureViews(page, screen)) && isPassed
  isPassed = (await measureZoom(page, screen)) && isPassed
  await page.screenshot({ path: `captures/tower-bench-${screen}.png` })
  await close()
  isPassed &&= errors.length === 0
  if (errors.length > 0) console.log({ errors })
}
console.log({ isPassed })
process.exitCode = isPassed ? 0 : 1
