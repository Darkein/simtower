/** The page during the visit: prepares the browser, puts the game in a given state, then measures what is on screen. */
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import type { GameEvent } from '../../src/sim/world.ts'
import type { GameStatus } from '../../src/worker/protocol.ts'
import { measureTexts, type Fault } from './textRules.ts'
import type { Fake } from './textValues.ts'

export type Measure = Fault & { screen: string; size: string }
type Point = { x: number; y: number }

declare global {
  interface Window {
    showStatus(fake: Fake, events?: GameEvent[]): void
    announceUpdate(): void
  }
}

/* ---------- in the page ---------- */

/** Runs before the game: no motion, and a browser that has just found a new version. */
export function prepareBrowser(): void {
  localStorage.setItem('tower-game-settings', JSON.stringify({ reduceMotion: true, demandingPlaces: ['city'] }))
  // Labels that follow the panels a few times per second are in place at once.
  const setSlowInterval = window.setInterval.bind(window)
  window.setInterval = ((action: () => void, delay: number) => setSlowInterval(action, delay < 1000 ? 20 : delay)) as typeof window.setInterval
  document.addEventListener('readystatechange', () => document.querySelector('meta[name="version"]')?.setAttribute('content', 'test'), { once: true })
  const worker = Object.assign(new EventTarget(), { state: 'installed', postMessage: (_: string, [port]: MessagePort[] = []) => port?.postMessage('newer') })
  const registration = Object.assign(new EventTarget(), { active: worker, waiting: undefined, installing: undefined as unknown, update: async () => {} })
  Object.defineProperty(navigator, 'serviceWorker', { value: Object.assign(new EventTarget(), { controller: worker, register: async () => registration }) })
  window.announceUpdate = () => {
    registration.installing = worker
    registration.dispatchEvent(new Event('updatefound'))
    worker.dispatchEvent(new Event('statechange'))
  }
}

/** Every status that comes from the simulation is completed by the fake one, until the next fake. */
export function installFakes(): void {
  const game = window.testApi.game as unknown as { receive(message: { type: string; status: GameStatus }): void; status: { value: GameStatus | undefined } }
  const receive = game.receive.bind(game)
  // A paused game may send nothing more.
  let real = game.status.value
  let shown: Fake = {}
  const show = (events: GameEvent[]) => {
    const { detail, ...fake } = shown
    if (real) receive({ type: 'status', status: { ...real, ...fake, events, detail: (real.detail || detail) && ({ ...real.detail, ...detail } as GameStatus['detail']) } })
  }
  game.receive = (message) => {
    if (message.type !== 'status') return receive(message)
    real = message.status
    show([])
  }
  window.showStatus = (fake, events = []) => {
    shown = fake
    show(events)
  }
}

/** Waits until nothing moves any more. */
async function waitForCalm(): Promise<void> {
  const STEP_MS = 30
  const LONGEST_WAIT = 40
  const picture = () => {
    const { x, y, zoom } = window.testApi?.camera ?? {}
    return `${x} ${y} ${zoom} ${document.querySelector('#ui')!.innerHTML}`
  }
  await document.fonts.ready
  for (let before = '', now = picture(), tries = 0; before !== now && tries < LONGEST_WAIT; tries++) {
    await new Promise((resolve) => setTimeout(resolve, STEP_MS))
    ;[before, now] = [now, picture()]
  }
}

/** One page further, in all that scrolls. False at the end. */
function scrollFurther(): boolean {
  const moved = [...document.querySelectorAll('#ui *')].filter((part) => {
    if (!/auto|scroll/.test(getComputedStyle(part).overflow)) return false
    const { scrollTop, scrollLeft } = part
    const forward = getComputedStyle(part).flexDirection === 'row-reverse' ? -1 : 1
    const step = part.matches('.scrolls') ? { top: part.clientHeight * 0.8 } : { left: forward * part.clientWidth * 0.8 }
    part.scrollBy({ ...step, behavior: 'instant' })
    return part.scrollTop > scrollTop + 1 || forward * (part.scrollLeft - scrollLeft) > 1
  })
  return moved.length > 0
}
function scrollBack(): void {
  for (const part of document.querySelectorAll('#ui *')) if (part.scrollTop || part.scrollLeft) part.scrollTo({ top: 0, left: 0, behavior: 'instant' })
}

/* ---------- from the test ---------- */

export type Stage = Awaited<ReturnType<typeof openStage>>

/** `captures` is the folder of the pictures. Without it, the visit is quicker. */
export async function openStage(page: Page, { size, isTouch, components, captures }: { size: string; isTouch: boolean; components: Record<string, string>; captures: string | undefined }) {
  const devtools = await page.context().newCDPSession(page)
  if (captures) mkdirSync(captures, { recursive: true })
  const measures: Measure[] = []

  const settle = () => page.evaluate(waitForCalm)
  /** Measures what is on screen, then what comes when it scrolls, unless the rest is shown elsewhere. */
  async function show(screen: string, isFirstPartOnly = false): Promise<void> {
    const LAST_PART = isFirstPartOnly ? 1 : 12
    await settle()
    for (let part = 1; part <= LAST_PART; part++) {
      const faults = await page.evaluate(measureTexts, { isTouch, components })
      measures.push(...faults.map((fault) => ({ ...fault, screen, size })))
      if (captures) {
        const { data } = await devtools.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })
        writeFileSync(`${captures}/${screen}${part > 1 ? `-${part}` : ''}.png`, data, 'base64')
      }
      if (part === LAST_PART || !(await page.evaluate(scrollFurther))) break
      await settle()
    }
    if (!isFirstPartOnly) await page.evaluate(scrollBack)
  }

  const part = (name: string) => page.locator(`[data-test="${name}"]`).first()
  const has = async (name: string) => (await page.locator(`[data-test="${name}"]`).count()) > 0
  const press = (name: string) => part(name).evaluate((button: HTMLElement) => button.click(), undefined, { timeout: 5000 })
  /** Scrolls a panel to one of its parts. scrollIntoView would also push the whole page. */
  const reveal = (name: string) => part(name).evaluate((element) => {
    const panel = element.closest('.scrolls')!
    panel.scrollTop += element.getBoundingClientRect().top - panel.getBoundingClientRect().top
  })

  /** The tower looks for its problems at this pace. */
  const PROBLEMS_MS = 200
  let shownRequests: Fake['requests']
  async function fake(status: Fake, events: GameEvent[] = []): Promise<void> {
    await page.evaluate(([value, news]) => {
      window.showStatus(value, news)
      window.testApi.game.forgetNewRequests()
    }, [status, events] as const)
    if (status.requests !== shownRequests) await page.waitForTimeout(PROBLEMS_MS)
    shownRequests = status.requests
  }
  /** As if these requests of the status had just arrived. */
  const announce = (ids: number[]) => page.evaluate((news) => Object.assign(window.testApi.game.ui, { newRequests: [...news], announcedRequests: [...news] }), ids)
  const clear = () => page.evaluate(() => {
    const { game } = window.testApi
    game.ui.dialog = undefined
    game.ui.toasts = []
    game.setOverlay('none')
    game.openPanel(undefined)
  })
  const openPanel = (panel: 'build' | 'requests' | 'reviews' | 'views' | 'goals' | 'staff') => page.evaluate((name) => window.testApi.game.openPanel(name), panel)
  const openDialog = (dialog: 'menu' | 'report' | 'policy' | 'title') => page.evaluate((name) => (window.testApi.game.ui.dialog = name), dialog)
  async function select(kind: 'room' | 'shaft' | 'stairs' | 'heap', id: number): Promise<void> {
    await page.evaluate((target) => window.testApi.game.select(target), { kind, id })
    await part('sheet').waitFor()
  }

  /** After a panel opens, the view keeps coming back to its aim for this long. */
  const waitForView = () => page.waitForTimeout(950)
  const touch = ({ x, y }: Point) => (isTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
  /** Brings a room to the middle, then says where it is. */
  async function findRoom(id: number): Promise<Point> {
    await waitForView()
    await page.evaluate((wanted) => {
      const { x, level } = window.testApi.game.building.value!.rooms.find((room) => room.id === wanted)!
      window.testApi.view.centerOn(x + 1, level)
    }, id)
    await settle()
    const { x, y, width, height } = await page.evaluate((wanted) => window.testApi.view.rectOf({ kind: 'room', id: wanted })!, id)
    return { x: x + width / 2, y: y + height / 2 }
  }

  /** A small window on a computer has the interface of a phone too. */
  const isPhone = await page.evaluate(() => document.documentElement.classList.contains('phone'))
  return {
    page, isTouch, isPhone, measures, settle, show, has, press, reveal, fake, announce, clear, openPanel, openDialog, select, waitForView, touch, findRoom,
    installFakes: () => page.evaluate(installFakes),
  }
}
