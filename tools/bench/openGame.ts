import type { Vocation } from '../../src/data/policies.ts'
import type { Game } from '../../src/game.ts'
import type { View } from '../../src/render/view.ts'
import { readFileSync } from 'node:fs'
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
  camera: { x: number; y: number; zoom: number; place: { x: number; level: number; zoom: number }; centerOn(x: number, level: number, zoom?: number): void }
  view: View
}

declare global {
  interface Window {
    testApi: TestApi
  }
}

/** Teams that work side by side build in their own folder and use their own port. */
const OUT_DIR = process.env.TEST_DIST ?? 'dist-test'
const PORT = Number(process.env.TEST_PORT ?? 4179)

const SCREENS = {
  desktop: { viewport: { width: 1600, height: 960 }, deviceScaleFactor: 1 },
  /** Twice as many pixels: one art pixel fits in one of them at half the zoom, with four times as many people. */
  dense: { viewport: { width: 1600, height: 960 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
}

/** Opens the test build in Chrome, without any window, once its pictures are loaded. */
export async function openGame(query = '', screen: keyof typeof SCREENS = 'desktop'): Promise<{ browser: Browser; page: Page; errors: string[]; close(): Promise<void> }> {
  const server = await preview({ build: { outDir: OUT_DIR }, preview: { port: PORT } })
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--window-size=1600,1100'],
  })
  const page = await (await browser.newContext(SCREENS[screen])).newPage()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await page.goto(`${server.resolvedUrls!.local[0]}${query}`)
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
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

export async function loadSave(page: Page, file: string): Promise<void> {
  const isLoaded = await page.evaluate((text) => window.testApi.game.importText(text), readFileSync(file, 'utf8'))
  if (!isLoaded) throw new Error(`${file} was refused`)
  await page.waitForFunction(() => window.testApi.game.status.value !== undefined && window.testApi.state().peopleCount > 0)
}

export interface Measure {
  framesPerSecond: number
  p95WorkMs: number
  slowFramePercent: number
  fewestVisible: number
}

/** Records the frames of the next seconds. A frame is slow when a screen at 60 Hz has shown the previous one twice. */
export async function measureFrames(page: Page, durationMs: number): Promise<Measure> {
  await page.evaluate(() => window.testApi.startRecording())
  await page.waitForTimeout(durationMs)
  const frames = await page.evaluate(() => window.testApi.stopRecording())
  const work = frames.map(({ workMs }) => workMs).sort((a, b) => a - b)
  const intervals = frames.slice(1).map(({ startedAt }, index) => startedAt - frames[index].startedAt)
  return {
    framesPerSecond: +((intervals.length * 1000) / intervals.reduce((sum, value) => sum + value, 0)).toFixed(1),
    p95WorkMs: +work[Math.floor(work.length * 0.95)].toFixed(2),
    slowFramePercent: +((intervals.filter((value) => value > 25).length * 100) / intervals.length).toFixed(2),
    fewestVisible: Math.min(...frames.map(({ visible }) => visible)),
  }
}

export const LIMITS = { p95WorkMs: 8, slowFramePercent: 1, framesPerSecond: 59, visiblePeople: 2000 }

export const isSmooth = ({ p95WorkMs, slowFramePercent, framesPerSecond }: Measure) =>
  p95WorkMs <= LIMITS.p95WorkMs && slowFramePercent < LIMITS.slowFramePercent && framesPerSecond >= LIMITS.framesPerSecond
