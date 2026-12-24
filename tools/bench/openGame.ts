import type { Vocation } from '../../src/data/policies.ts'
import type { Game } from '../../src/game.ts'
import { chromium, type Browser, type Page } from '@playwright/test'
import { preview } from 'vite'
import { TICKS_PER_DAY } from '../../src/sim/time.ts'

export interface TestApi {
  setTicksPerSecond(value: number): void
  setSpeed(speed: number): void
  state(): { tick: number; peopleCount: number; inside: number; visiblePeople: number }
  screenOf(x: number, floor: number): { x: number; y: number }
  playBot(vocation: Vocation, untilStar: number): void
  game: Game
  measureDay(): Promise<{ meanMs: number; p95Ms: number; maxMs: number }>
  startRecording(): void
  stopRecording(): { startedAt: number; workMs: number; visible: number }[]
  camera: { x: number; y: number; zoom: number; centerOn(x: number, level: number): void }
}

declare global {
  interface Window {
    testApi: TestApi
  }
}

/** Opens the test build in Chrome, without any window. */
export async function openGame(query = ''): Promise<{ browser: Browser; page: Page; errors: string[]; close(): Promise<void> }> {
  const server = await preview({ build: { outDir: 'dist-test' }, preview: { port: 4179 } })
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--window-size=1600,1100'],
  })
  const page = await browser.newPage({ viewport: { width: 1600, height: 960 } })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.goto(`${server.resolvedUrls!.local[0]}${query}`)
  await page.waitForFunction(() => window.testApi !== undefined)
  return {
    browser,
    page,
    errors,
    async close() {
      await browser.close()
      await server.close()
    },
  }
}

/** Runs fast until the given time of the next working day that follows another working day. */
export async function goToTime(page: Page, minuteOfDay: number): Promise<void> {
  const { tick } = await page.evaluate(() => window.testApi.state())
  let target = TICKS_PER_DAY * 3 + minuteOfDay
  while (target <= tick) target += TICKS_PER_DAY * 3
  await page.evaluate(() => window.testApi.setTicksPerSecond(4000))
  await page.waitForFunction((goal) => window.testApi.state().tick >= goal - 60, target, { polling: 5, timeout: 60_000 })
  await page.evaluate(() => window.testApi.setSpeed(6))
  await page.waitForFunction((goal) => window.testApi.state().tick >= goal, target, { timeout: 60_000 })
}
