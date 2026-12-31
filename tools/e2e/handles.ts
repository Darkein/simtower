/**
 * Lifts pulled by their ends many times, as a hurried player does: any speed, zoom and delay, at x6 in a large tower and in old buildings full of rubble, with a mouse then with a finger.
 * What was drawn at the release is always built, or a question asks to confirm it, or the game says why not.
 * Usage: node tools/e2e/handles.ts. With SEED=<number>, other gestures. With PULLS=<number>, more or fewer of them.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Browser, Page } from '@playwright/test'
import { PLACES, PLACE_IDS } from '../../src/data/places.ts'
import type { PulledShaft } from '../../src/render/viewApi.ts'
import { Rng } from '../../src/sim/rng.ts'
import { saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { openGame } from '../bench/openGame.ts'

const PULLS = Number(process.env.PULLS ?? 25)
const rng = new Rng(Number(process.env.SEED ?? 7))
const pick = <T>(items: readonly T[]): T => items[rng.between(0, items.length - 1)]
const LONGEST_ANSWER_MS = 5000

declare global {
  interface Window {
    /** What was drawn at each release. */
    releases: (PulledShaft | undefined)[]
    /** The simulation answered that rooms would be cut off: the question may have been closed at once. */
    isCuttingOff: boolean
  }
}

/** A lift in each old stairwell, and rubble all around. */
function ruins(): string {
  const id = PLACE_IDS.find((place) => PLACES[place].rubble && PLACES[place].outlines)!
  const simulation = Simulation.create({ ...defaultConfig(5, id), hasTutorial: false, money: 50_000_000 })
  for (const { x, top } of PLACES[id].rubble!.free) {
    if (top > 0) assert.equal(simulation.apply({ type: 'buildShaft', kind: 'standard', x, bottom: 0, top: Math.min(top, 3), cars: 1 }), undefined)
  }
  return toSaveFile(saveWorld(simulation.world), simulation.hash())
}

const TOWERS = { large: readFileSync('sauvegardes/grand-projet.json', 'utf8'), ruins: ruins() }
type Point = { x: number; y: number }

const SCREENS = {
  mouse: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
  finger: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true },
}

async function visit(browser: Browser, address: string, input: keyof typeof SCREENS): Promise<void> {
  const page: Page = await (await browser.newContext(SCREENS[input])).newPage()
  const errors: string[] = []
  page.on('pageerror', ({ message }) => errors.push(message))
  await page.goto(address)
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  await page.evaluate(() => {
    window.releases = []
    const { game } = window.testApi
    const quote = game.quote.bind(game)
    game.quote = async (command) => {
      const answer = await quote(command)
      if (window.releases.length > 0) window.isCuttingOff ||= answer.cutOffRooms > 0
      return answer
    }
    window.addEventListener('pointerup', ({ target }) => {
      if (target instanceof HTMLCanvasElement) window.releases.push(window.testApi.view.pulledShaft.value)
    }, { capture: true })
  })

  const session = await page.context().newCDPSession(page)
  /** Sent one after the other without waiting for the answers: nothing slows down the hand. */
  const hand = {
    down: ({ x, y }: Point) => input === 'mouse'
      ? session.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 })
      : session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }),
    move: ({ x, y }: Point) => input === 'mouse'
      ? session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 })
      : session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }),
    up: ({ x, y }: Point) => input === 'mouse'
      ? session.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 })
      : session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
  }
  const pause = (ms: number) => (ms > 0 ? page.waitForTimeout(ms) : undefined)

  const atRest = async () => {
    const place = () => page.evaluate(() => {
      const { x, y, zoom } = window.testApi.camera
      return `${x} ${y} ${zoom}`
    })
    let before = ''
    await page.waitForTimeout(300)
    for (let now = await place(); now !== before; now = await place()) {
      before = now
      await page.waitForTimeout(150)
    }
  }

  const tally = { built: 0, asked: 0, closed: 0, explained: 0, unchanged: 0 }
  const lost: string[] = []
  let slowest = 0
  for (const [name, save] of Object.entries(TOWERS)) {
    assert.ok(await page.evaluate((text) => window.testApi.game.importText(text), save))
    await page.waitForFunction(() => window.testApi.game.building.value !== undefined && !window.testApi.game.ui.dialog)
    await page.waitForTimeout(700)
    for (let pull = 0; pull < PULLS; pull++) {
      const { shafts, size } = await page.evaluate(() => {
        const { shafts, size } = window.testApi.game.building.value!
        return { shafts: shafts.map(({ id, x, bottom, top }) => ({ id, x, bottom, top })), size: { ...size } }
      })
      const shaft = pick(shafts)
      const end = pick(['top', 'bottom'] as const)
      const zoom = pick([0.5, 1, 1, 2])
      await page.evaluate(([id, x, level, near, speed, isFinger]) => {
        const { game, camera } = window.testApi
        game.openPanel(undefined)
        window.releases = []
        window.isCuttingOff = false
        game.ui.toasts = []
        game.ui.isBack = false
        window.testApi.setSpeed(speed as number)
        if (isFinger) game.select({ kind: 'shaft', id: id as number })
        camera.centerOn((x as number) + 1, level as number, near as number)
      }, [shaft.id, shaft.x, shaft[end], zoom, pick([0, 1, 6, 6]), input === 'finger'] as const)
      // The sheet that opens may bring the view to the other end.
      await atRest()
      await page.evaluate(([x, level, near]) => window.testApi.camera.centerOn(x + 1, level, near), [shaft.x, shaft[end], zoom] as const)
      // The view may still be on its way.
      if (rng.chance(80)) await atRest()
      else await pause(100)
      const box = await page.evaluate(([id, isTop]) => {
        const rect = window.testApi.view.rectOf({ kind: 'shaft', id: id as number })!
        return { x: rect.x + rect.width / 2, y: isTop ? rect.y : rect.y + rect.height, floor: 64 * window.testApi.camera.zoom, height: rect.height }
      }, [shaft.id, end === 'top'] as const)
      // On a lift that looks short, the large handles of a finger are pushed apart.
      const spread = input === 'finger' ? Math.max(0, (44 - box.height) / 2) : 0
      const from = { x: box.x, y: box.y + (end === 'top' ? 3 - spread : spread - 3) }
      const floors = rng.between(1, 6) * pick([1, -1])
      const to = { x: from.x + rng.between(-3, 3), y: Math.max(60, Math.min(SCREENS[input].viewport.height - 60, from.y - floors * box.floor)) }
      const steps = pick([1, 2, 4, 12])
      const gap = pick([0, 0, 4, 16])
      const after = pick(['nothing', 'nothing', 'press', 'same', 'escape', 'wheel'] as const)
      const sent: Promise<unknown>[] = []
      // The zoom settles while the end is pulled.
      if (rng.chance(25) && input === 'mouse') sent.push(session.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...from, deltaX: 0, deltaY: pick([-120, 120]) }))
      sent.push(hand.down(from))
      for (let step = 1; step <= steps; step++) {
        sent.push(hand.move({ x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps }))
        await pause(gap)
      }
      await pause(pick([0, 0, 30, 200]))
      const releasedAt = performance.now()
      sent.push(hand.up(to))
      await pause(pick([0, 0, 15, 60]))
      if (after === 'press') {
        const away = { x: to.x + 160, y: 90 }
        sent.push(hand.down(away), hand.up(away))
      }
      if (after === 'same') sent.push(hand.down(to), hand.up(to))
      if (after === 'escape') {
        // It takes another way than the hand, and would take back what is still pulled.
        await Promise.all(sent)
        sent.push(page.keyboard.press('Escape'))
      }
      if (after === 'wheel' && input === 'mouse') sent.push(session.send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...to, deltaX: 0, deltaY: pick([-120, 120]) }))
      await Promise.all(sent)
      const released = await page.evaluate(() => window.releases[0])
      const told = `${input}, ${name}, pull ${pull}: ${end} of ${shaft.id} by ${floors} floors in ${steps} moves, then ${after}`
      if (!released?.isChanged) {
        tally.unchanged++
        if (released?.limit) assert.ok(await page.evaluate(() => window.testApi.game.ui.toasts.length > 0), `${told}: the limit is told`)
        if (process.env.DEBUG && floors !== 0) console.log(told, 'zoom', zoom, released ? `limit: ${released.limit}` : 'not grabbed', JSON.stringify({ from, to, box }), await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 80), from))
        continue
      }
      const outcome = await page.waitForFunction(({ id, bottom, top, isClosed }) => {
        const { game, view } = window.testApi
        const own = game.building.value!.shafts.find((other) => other.id === id)!
        if (own.bottom === bottom && own.top === top) return 'built'
        if (view.pulledShaft.value?.isConfirming && document.querySelector('[data-test="pull-confirm"]')) return 'asked'
        if (isClosed && window.isCuttingOff && !view.pulledShaft.value) return 'closed'
        return game.ui.toasts.length > 0 ? 'explained' : undefined
      }, { id: released.shaft, bottom: released.bottom + size.basements, top: released.top + size.basements, isClosed: after === 'escape' }, { timeout: LONGEST_ANSWER_MS, polling: 20 })
        .then((handle) => handle.jsonValue())
        .catch(() => undefined)
      if (!outcome) lost.push(told)
      else tally[outcome as keyof typeof tally]++
      slowest = Math.max(slowest, performance.now() - releasedAt)
      if (outcome === 'asked') {
        const button = page.locator(`[data-test="${pick(['pull-confirm', 'pull-cancel'])}"]`)
        if (input === 'mouse') await button.click()
        else await button.tap()
      }
      await page.waitForFunction(() => window.testApi.view.pulledShaft.value === undefined, undefined, { timeout: 2000 }).catch(() => assert.fail(`${told}: something stays drawn`))
      await page.waitForTimeout(100)
    }
  }
  /** Drawn from the ground with a mouse; a finger pulls the end of the one that waits, then confirms at once. */
  async function drawNewLifts(): Promise<void> {
    const empty = Simulation.create({ ...defaultConfig(5, 'city'), hasTutorial: false, money: 50_000_000 })
    assert.ok(await page.evaluate((text) => window.testApi.game.importText(text), toSaveFile(saveWorld(empty.world), empty.hash())))
    for (let draw = 0; draw < 8; draw++) {
      const { hallX } = PLACES.city
      const x = hallX + 14 + draw * 3
      await page.evaluate(([cell, speed]) => {
        const { game, view } = window.testApi
        game.ui.toasts = []
        game.ui.isBack = false
        window.testApi.setSpeed(speed)
        game.openPanel(undefined)
        view.centerOn(cell, game.building.value!.size.basements + 3)
      }, [x, pick([0, 6])] as const)
      await atRest()
      await page.evaluate(() => window.testApi.game.setTool({ kind: 'shaft', shaft: 'standard' }))
      await atRest()
      const floors = rng.between(1, 4)
      const steps = pick([1, 3, 8])
      const count = await page.evaluate(() => window.testApi.game.building.value!.shafts.length)
      const floorPx = 64 * await page.evaluate(() => window.testApi.camera.zoom)
      const start = input === 'mouse'
        ? await page.evaluate((cell) => window.testApi.screenOf(cell, 0), x)
        : await page.evaluate(() => {
          const { x: left, y, width } = window.testApi.view.ghostRect()!
          return { x: left + width / 2, y: y + 6 }
        })
      const before = await page.evaluate(() => window.testApi.view.placement.value?.topFloor ?? 0)
      const to = (share: number) => ({ x: start.x, y: start.y - floors * floorPx * share })
      const sent = [hand.down(start)]
      for (let step = 1; step <= steps; step++) sent.push(hand.move(to(step / steps)))
      sent.push(hand.up(to(1)))
      await Promise.all(sent)
      if (input === 'finger') await page.locator('[data-test="ghost-confirm"]').tap()
      await page.waitForFunction((known) => window.testApi.game.building.value!.shafts.length > known || window.testApi.game.ui.toasts.length > 0, count, { timeout: LONGEST_ANSWER_MS })
      const built = await page.evaluate(() => {
        const { shafts, size } = window.testApi.game.building.value!
        return shafts.at(-1)!.top - size.basements
      })
      assert.equal(built, before + floors, `${input}, new lift ${draw}: ${floors} floors in ${steps} moves`)
      await page.waitForTimeout(150)
    }
  }

  console.log(input, tally, `lost: ${lost.length}`, `slowest answer: ${Math.round(slowest)} ms`)
  for (const each of lost) console.log('  lost:', each)
  await drawNewLifts()
  assert.deepEqual(errors, [])
  assert.ok(tally.built > PULLS / 2, 'many of them build')
  assert.equal(lost.length, 0)
  await page.context().close()
}

const { browser, page, close } = await openGame()
const address = page.url()
await page.close()
const failures: unknown[] = []
for (const input of Object.keys(SCREENS) as (keyof typeof SCREENS)[]) await visit(browser, address, input).catch((error: unknown) => failures.push(error))
await close()
if (failures.length > 0) throw failures[0]
console.log('handles: everything passed')
