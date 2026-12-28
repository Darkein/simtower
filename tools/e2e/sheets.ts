/** On a small phone, with a real finger: the row of the drawer, the sheets that follow the finger, the reviews and the notice of a request. */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import type { RequestView } from '../../src/worker/protocol.ts'
import { openGame } from '../bench/openGame.ts'
import { installFakes } from './textStage.ts'
import { INCIDENTS, noteFake, REPAIRS, WISHES } from './textValues.ts'

type Point = { x: number; y: number }
const { CAPTURES } = process.env
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true })
const SCREEN = { width: 360, height: 645 }
const SETTLED_MS = 450
/** Between the finger and the edge of the sheet. A pull starts after 8 pixels. */
const FOLLOW_PX = 2

const { browser, page: first, close } = await openGame()
const context = await browser.newContext({ viewport: SCREEN, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
const page = await context.newPage()
const errors: string[] = []
page.on('pageerror', ({ message }) => errors.push(message))
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
await page.goto(first.url())
await first.close()
await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
await page.evaluate((text) => window.testApi.game.importText(text), readFileSync('sauvegardes/avant-2-etoiles.json', 'utf8'))
await page.waitForFunction(() => window.testApi.game.status.value !== undefined)
await page.evaluate(() => (window.testApi.game.ui.isBack = false))

const session = await context.newCDPSession(page)
const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) => session.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ ...point, id })) })
const part = (name: string) => page.locator(`[data-test="${name}"]`).first()
const press = (name: string) => part(name).tap()
const settle = () => page.waitForTimeout(SETTLED_MS)
const capture = async (name: string) => CAPTURES && page.screenshot({ path: `${CAPTURES}/${name}.png` })
const ui = () => page.evaluate(() => {
  const { panel, selected, tool, dialog, newRequests, announcedRequests } = window.testApi.game.ui
  return { panel, selected: selected && { ...selected }, tool: tool && { ...tool }, dialog, newRequests: [...newRequests], announcedRequests: [...announcedRequests] }
})
const height = () => part('sheet').evaluate((sheet) => sheet.getBoundingClientRect().height)
const isOpen = async () => (await part('sheet').count()) > 0
const camera = () => page.evaluate(() => [window.testApi.camera.x, window.testApi.camera.y].map(Math.round).join())

/** Pulls from the middle of the head by these steps, and stays down. `stepMs` makes it slow or fast. */
async function pull(from: Point, distances: number[], stepMs = 16): Promise<void> {
  await touch('touchStart', [from])
  for (const distance of distances) {
    await touch('touchMove', [{ x: from.x, y: from.y + distance }])
    await page.waitForTimeout(stepMs)
  }
}
const release = async () => {
  await touch('touchEnd', [])
  await settle()
}
const headOf = async (): Promise<Point> => {
  const { x, y, width } = (await part('sheet-head').boundingBox())!
  return { x: x + width / 2, y: y + 14 }
}
const along = (distance: number, steps = 20) => Array.from({ length: steps }, (_, index) => (distance * (index + 1)) / steps)
/** Slowly, then still: only the place counts. */
async function dragTo(distance: number): Promise<void> {
  await pull(await headOf(), along(distance))
  await page.waitForTimeout(150)
  await release()
}
/** The dates are the ones of a real finger, even where the browser is slow to answer. */
async function flick(distance: number): Promise<void> {
  const STEP_MS = 10
  const { x, y } = await headOf()
  const start = Date.now()
  const steps = [0, ...along(distance, 3)]
  const send = (type: string, step: number, touchPoints: Point[]) => session.send('Input.dispatchTouchEvent', { type: type as 'touchStart', timestamp: (start + step * STEP_MS) / 1000, touchPoints })
  for (const [step, moved] of steps.entries()) await send(step === 0 ? 'touchStart' : 'touchMove', step, [{ x, y: y + moved }])
  await send('touchEnd', steps.length, [])
  await settle()
}
const openRoom = async () => {
  await page.evaluate(() => {
    const { game } = window.testApi
    game.openPanel(undefined)
    game.select({ kind: 'room', id: game.building.value!.rooms.find(({ type }) => type === 'cafe')!.id })
  })
  await part('sheet').waitFor()
  await page.waitForTimeout(1000)
}

/* ---------- at rest ---------- */

await page.waitForTimeout(600)
const towerShare = await page.evaluate(() => (document.querySelector('[data-test="bar"]')!.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom) / window.innerHeight)
assert.ok(towerShare >= 0.78, `the tower keeps its place, ${Math.round(towerShare * 100)} %`)

/* ---------- a sheet follows the finger ---------- */

await openRoom()
const short = await height()
assert.equal(await part('handle').count(), 1, 'a sheet with two sizes has a handle')
const place = await camera()
const head = await headOf()
await touch('touchStart', [head])
let jumpiest = 0
let last = short
for (const distance of along(-300, 60)) {
  await touch('touchMove', [{ x: head.x, y: head.y + distance }])
  await page.evaluate(() => new Promise(requestAnimationFrame))
  const now = await height()
  jumpiest = Math.max(jumpiest, Math.abs(now - last))
  last = now
}
assert.ok(jumpiest < 5 + 2 * FOLLOW_PX, `no jump on the way up, ${jumpiest} px at most`)
assert.ok(Math.abs(last - (short + 300 - 10)) <= FOLLOW_PX, `the edge stays under the finger, ${last} for ${short} + 290`)
assert.equal(await camera(), place, 'the tower does not move during the pull')
await capture('pulled')
await page.waitForTimeout(150)
await release()
const large = await height()
const strip = await page.evaluate(() => document.querySelector('[data-test="sheet"]')!.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom)
assert.ok(large > last && strip > 40 && strip < 80, `large, only a strip of the tower is left, ${strip} px`)
assert.equal(await part('fold').getAttribute('aria-expanded'), 'true')
await capture('large')

await dragTo(large - short - 30)
assert.ok(Math.abs((await height()) - short) < 2, 'pulled down slowly, it goes back to its short size')
await dragTo(-40)
assert.ok(Math.abs((await height()) - short) < 2, 'a small pull changes nothing')
await flick(-90)
assert.equal(await height(), large, 'a fast one opens it')
await flick(90)
assert.ok(Math.abs((await height()) - short) < 2, 'a fast one down only folds a large sheet')
await pull(await headOf(), [...along(-250), ...along(248).map((distance) => distance - 250)])
await page.waitForTimeout(150)
await release()
assert.ok(Math.abs((await height()) - short) < 2, 'there and back')

await pull(await headOf(), along(-120))
await touch('touchStart', [{ x: head.x, y: head.y - 120 }, { x: 60, y: 200 }])
await touch('touchMove', [{ x: head.x, y: head.y - 260 }, { x: 60, y: 300 }])
await page.waitForTimeout(150)
assert.ok(Math.abs((await height()) - (short + 250)) <= 3, 'a second finger does not disturb the first')
await touch('touchEnd', [])
await settle()
assert.equal(await height(), large)

/* What a sheet holds answers at the first touch after a pull. */
await dragTo(large - short - 30)
await part('sheet').getByText('Élevé').first().tap()
await page.waitForFunction(() => (window.testApi.game.status.value!.detail as { price: string }).price === 'high')
await dragTo(-300)
assert.equal(await height(), large)

/* The content scrolls, and folds the sheet only from its very top. */
const body = { x: 180, y: 420 }
await pull(body, along(-150))
await release()
assert.equal(await height(), large, 'reading further leaves the sheet as it is')
assert.ok(await page.evaluate(() => document.querySelector('[data-test="sheet"] .scrolls')!.scrollTop > 60), 'and scrolls')
await pull(body, along(100))
await release()
assert.equal(await height(), large, 'reading back too')
await page.evaluate(() => (document.querySelector('[data-test="sheet"] .scrolls')!.scrollTop = 0))
await page.waitForTimeout(100)
await pull({ x: 180, y: 180 }, along(420, 30))
await page.waitForTimeout(150)
await release()
assert.ok((await isOpen()) && Math.abs((await height()) - short) < 2, 'from the top it folds, and never closes')

/* Buttons stay buttons, with a finger or a keyboard. */
await press('fold')
await settle()
assert.equal(await height(), large)
await part('fold').focus()
await page.keyboard.press('Enter')
await settle()
assert.ok(Math.abs((await height()) - short) < 2, 'the keyboard folds it')
const button = (await part('fold').boundingBox())!
await pull({ x: button.x + 20, y: button.y + 20 }, along(-30, 6))
await page.waitForTimeout(150)
await release()
assert.ok(Math.abs((await height()) - short) < 2, 'a pull that starts on a button does not press it')

/* The screen turns under the finger, then Back closes. */
await pull(await headOf(), along(-200))
await page.setViewportSize({ width: 740, height: 340 })
await settle()
assert.ok((await isOpen()) && (await height()) <= 340, 'turned while pulled, the sheet settles in the new screen')
await release()
if ((await part('fold').getAttribute('aria-expanded')) === 'false') await press('fold')
await settle()
assert.equal(await height(), 340, 'on its side, the large sheet takes the whole height')
await press('fold')
await settle()
await page.setViewportSize(SCREEN)
await page.waitForTimeout(700)
await pull(await headOf(), along(-60))
await page.goBack()
await page.waitForTimeout(300)
assert.equal(await isOpen(), false, 'Back closes a sheet, even pulled')
await release()
assert.equal((await ui()).selected, undefined)
await openRoom()
await dragTo(short - 20)
assert.equal(await isOpen(), false, 'pulled to the bottom, it closes')

/* One size only: no handle, and it still closes. */
await press('open-menu')
await settle()
assert.equal(await part('handle').count(), 0)
await dragTo(120)
assert.equal((await ui()).dialog, 'menu')
await dragTo(420)
assert.equal((await ui()).dialog, undefined, 'the menu is pulled away')

/* Without motion, it is there at once. */
await page.emulateMedia({ reducedMotion: 'reduce' })
await openRoom()
await press('fold')
assert.equal(await page.evaluate(() => document.querySelector('[data-test="sheet"]')!.getAnimations().length), 0)
assert.equal(await height(), large)
await page.emulateMedia({ reducedMotion: 'no-preference' })
await page.evaluate(() => window.testApi.game.openPanel(undefined))

/* ---------- the row of the drawer ---------- */

const TABS = ['move', 'rental', 'client', 'service', 'project']
/** The way to a family is smooth: over when nothing has moved for a moment. */
const waitForRow = () => page.evaluate(async () => {
  const place = () => document.querySelector('[data-family]')!.getBoundingClientRect()
  for (let before = '', now = JSON.stringify(place()); before !== now; [before, now] = [now, JSON.stringify(place())]) await new Promise((resolve) => setTimeout(resolve, 150))
})
const chosenTab = () => page.evaluate(() => document.querySelector('.families [aria-selected="true"]')!.getAttribute('data-test'))
await press('open-build')
await settle()
const row = (await part('rail').boundingBox())!
const seenTabs = new Set<string | null>()
for (let swipe = 0; swipe < 40; swipe++) {
  await pull({ x: 330, y: row.y + 30 }, [0])
  for (const x of [250, 170, 90, 30]) {
    await touch('touchMove', [{ x, y: row.y + 30 }])
    await page.waitForTimeout(16)
  }
  await page.waitForTimeout(120)
  await touch('touchEnd', [])
  await page.waitForTimeout(120)
  seenTabs.add(await chosenTab())
  if (await part('rail').evaluate((rail) => rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1)) break
}
assert.deepEqual([...seenTabs], TABS.map((tab) => `tab-${tab}`), 'one row goes through every family, and the tab follows')
for (const tab of ['service', 'move', 'client']) {
  await press(`tab-${tab}`)
  await waitForRow()
  assert.equal(await chosenTab(), `tab-${tab}`)
  const start = await page.evaluate((id) => document.querySelector(`[data-family="${id}"]`)!.getBoundingClientRect().left, tab)
  assert.ok(Math.abs(start) < 2, `the tab leads to its family, ${start} px`)
}
await capture('drawer')
const order = await page.evaluate(() => [...document.querySelectorAll('[data-family="client"] button')].map((card) => card.getAttribute('data-test')))
assert.deepEqual(order.slice(0, 4), ['build-cafe', 'build-bakery', 'build-shop', 'build-restaurant'], 'what is open comes first')
const left = () => part('rail').evaluate((rail) => rail.scrollLeft)
await pull({ x: 300, y: row.y + 30 }, [0])
await touch('touchMove', [{ x: 240, y: row.y + 30 }])
await touch('touchMove', [{ x: 200, y: row.y + 30 }])
await page.waitForTimeout(150)
await release()
const before = await left()
await press('close-sheet')
await press('open-build')
await settle()
assert.deepEqual([await chosenTab(), Math.round(await left())], ['tab-client', Math.round(before)], 'the drawer opens where it was left')

await page.setViewportSize({ width: 412, height: 780 })
await settle()
assert.equal(await chosenTab(), 'tab-client', 'another width changes nothing')
await page.setViewportSize(SCREEN)
await settle()
await dragTo(-300)
assert.equal(await height(), large, 'the drawer opens in large')
assert.equal(await chosenTab(), 'tab-client')
await capture('drawer-large')
await press('tab-service')
await waitForRow()
const heading = await page.evaluate(() => document.querySelector('[data-family="service"]')!.getBoundingClientRect().top - document.querySelector('[data-test="sheet"] .scrolls')!.getBoundingClientRect().top)
assert.ok(Math.abs(heading) < 2, `its tabs lead to the families too, ${heading} px`)
await press('build-garden')
await settle()
assert.equal(((await ui()).tool as { room: string }).room, 'garden')
assert.ok((await height()) < 220, 'a chosen piece needs the tower: the drawer folds')
assert.ok(await page.evaluate(() => window.testApi.view.placement.value !== undefined))
await page.evaluate(() => window.testApi.game.setTool(undefined))
await settle()
await dragTo(-20)
await press('build-janitor')
assert.equal(((await ui()).tool as { room: string } | undefined)?.room, 'janitor', 'a card can be chosen just after a small pull')
await press('demolish')
await settle()
assert.equal(await part('handle').count(), 0, 'nothing more to show while demolishing')
await press('tab-rental')
await waitForRow()
assert.deepEqual([(await ui()).tool, await chosenTab()], [undefined, 'tab-rental'])
await press('close-sheet')

/* ---------- reviews ---------- */

for (const name of ['open-goals', 'open-reviews']) {
  const { width, height: tall } = (await part(name).boundingBox())!
  assert.ok(width >= 44 && tall >= 44, `${name} is large enough for a finger, ${width} × ${tall}`)
}
await press('open-goals')
assert.equal((await ui()).panel, 'goals')
await press('close-sheet')
await press('open-reviews')
assert.equal((await ui()).panel, 'reviews', 'the reputation opens the reviews')
await settle()
/** The words of a review that are really on screen, above the foot. */
const isWhole = (chosen: string) => page.evaluate((selector) => {
  const [review, box] = [document.querySelector(selector)!, document.querySelector('[data-test="sheet"] .scrolls')!].map((element) => element.getBoundingClientRect())
  return review.top >= box.top - 1 && review.bottom <= box.bottom
}, chosen)
assert.ok(await isWhole('[data-test="review"]'), 'the first review is there in full')
await press('fold')
await settle()
const count = await page.locator('[data-test="review"]').count()
await page.locator('[data-test="review"]').nth(count - 2).tap()
await page.waitForTimeout(1200)
assert.equal((await ui()).selected?.kind, 'room', 'a touch shows the room')
assert.ok((await height()) < 230 && (await isWhole('[data-test="review"][aria-pressed="true"]')), 'and the review can still be read')
await capture('review-and-room')
await press('close-sheet')
await press('open-menu')
await press('open-reviews')
assert.equal((await ui()).panel, 'reviews', 'so does the menu')
await press('close-sheet')
await press('open-menu')
await press('open-goals')
assert.deepEqual([(await ui()).panel, (await ui()).dialog], ['goals', undefined], 'the header leaves the menu')
await press('close-sheet')
const reviewed = await page.evaluate(() => {
  const { game } = window.testApi
  const { room } = game.status.value!.reviews.find((review) => game.building.value!.rooms.some(({ id }) => id === review.room))!
  game.select({ kind: 'room', id: room })
  return room
})
await part('fold').waitFor()
await press('fold')
await part('room-reviews').waitFor()
assert.ok((await part('room-reviews').locator('[data-test="review"]').count()) > 0, `room ${reviewed} shows its reviews`)
await part('room-reviews').scrollIntoViewIfNeeded()
await capture('room-reviews')
await press('close-sheet')

/* ---------- a request arrives ---------- */

await page.evaluate(installFakes)
const show = (requests: RequestView[], extra: object = {}) => page.evaluate(([news, more]) => window.showStatus({ requests: news, ...more }), [requests, extra] as const)
const [wish, second, third] = WISHES.slice(1, 4)
/** Requests are numbered as they come. */
const incident = { ...INCIDENTS[1], id: 920 }
const forget = () => page.evaluate(() => window.testApi.game.forgetNewRequests())
await show([])
await forget()
await show([wish])
await part('arrival').waitFor()
await settle()
const text = await part('arrival').innerText()
assert.match(text, /Dîner sans traverser la tour[^]*touristes[^]*Voir/, 'who, what and how to see it')
await capture('arrival')
await show([wish, second])
await page.waitForTimeout(200)
assert.equal(await page.locator('[data-test="arrival"]').count(), 1, 'two requests share one notice')
assert.match(await part('arrival').innerText(), /et 1\sautre/)
await show([wish, second, incident], noteFake('dirt'))
await page.waitForTimeout(400)
assert.match(await part('arrival').innerText(), /Inspection/, 'an incident speaks first')
const [notice, odette] = [(await part('arrival').boundingBox())!, (await part('odette').boundingBox())!]
assert.ok(notice.y + notice.height <= odette.y, 'the card of Odette is not covered')
assert.equal(await part('arrival').evaluate((element) => element.classList.contains('pressing')), true)
await capture('arrival-incident')
assert.match((await part('open-requests').getAttribute('aria-label'))!, /dont 3\snouvelles/)

await page.evaluate(() => window.testApi.game.setTool({ kind: 'room', room: 'office' }))
await page.waitForTimeout(300)
assert.equal(await part('arrival').count(), 0, 'nothing comes over what is being placed')
await page.evaluate(() => window.testApi.game.openPanel(undefined))
await part('arrival').waitFor()
await press('odette')
await settle()
const [above, unfolded] = [(await part('arrival').boundingBox())!, (await part('odette').boundingBox())!]
assert.ok(above.y < 140 && above.y + above.height < unfolded.y, 'unfolded, Odette shows a place above her card: the notice leaves it free')
await press('fold-odette')
await part('arrival').tap()
await page.waitForTimeout(500)
assert.equal((await ui()).panel, 'requests')
assert.equal(await page.locator(`article[data-test="request-${incident.id}"]`).count(), 1, 'it opens on the most pressing one')
assert.deepEqual([(await ui()).newRequests, (await ui()).announcedRequests], [[wish.id, second.id], []], 'the others stay new')
await show([wish, second, incident, { ...third, id: 930 }])
await press('close-sheet')
await page.waitForTimeout(300)
assert.equal(await part('arrival').count(), 0, 'no notice for what arrived under the eyes of the player')

await openRoom()
await show([wish, second, third, ...INCIDENTS.slice(0, 2)].map((request, index) => ({ ...request, id: 1000 + index })))
await part('arrival').waitFor()
await capture('arrival-over-sheet')
await press('fold')
await settle()
assert.equal(await part('arrival').count(), 0, 'a large sheet is read in peace')
await press('close-sheet')
await part('arrival').waitFor()
await page.waitForTimeout(8300)
assert.equal(await part('arrival').count(), 0, 'it leaves by itself')
assert.equal((await ui()).newRequests.length, 5, 'and the key keeps its mark')
await capture('mark')

/* ---------- the keys of the problems ---------- */

const dirty = { ...incident, id: 940, room: await page.evaluate(() => window.testApi.game.building.value!.rooms.find(({ type }) => type === 'cafe')!.id) }
const floorOnScreen = () => page.evaluate(() => window.testApi.view.screenOf(28, 5).y)
await show([])
await page.waitForTimeout(900)
const still = await floorOnScreen()
await show([dirty])
await part('keys').waitFor()
await page.waitForTimeout(900)
assert.equal(await floorOnScreen(), still, 'a key that appears does not move the tower')
await show([])
await part('keys').waitFor({ state: 'detached' })
await page.waitForTimeout(900)
assert.equal(await floorOnScreen(), still, 'nor when it goes')

/* ---------- a technician takes care of an incident ---------- */

for (const { id, repair } of REPAIRS) {
  await show([])
  await forget()
  await show([{ ...REPAIRS[0], id: id + 1000, repair }])
  await part('arrival').waitFor()
  const isAlone = repair === 'nobody'
  assert.equal(await part('arrival').evaluate((element) => element.classList.contains('pressing')), isAlone, `red only when nobody comes: ${repair}`)
  await part('arrival').tap()
  await part('technician').waitFor()
  assert.match(await part('technician').innerText(), isAlone ? /Personne ne s’en occupe\. .*un local technique/ : /rien de plus à payer|en cours/)
  if (repair === 'repairing') assert.equal(await part('contractor').count(), 0, 'at work, he cannot be hurried')
  else assert.equal(await part('contractor').evaluate((button) => button.classList.contains('urgent')), isAlone, 'paying is no longer the obvious choice, but stays possible')
  await press('close-sheet')
}

await close()
assert.deepEqual(errors, [])
console.log('sheets: everything passed')
