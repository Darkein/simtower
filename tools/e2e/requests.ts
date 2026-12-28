/** The list of the requests, on a computer then on a phone: its order, what is new, what is over, and the way from a notice to its request. */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import type { RequestView } from '../../src/worker/protocol.ts'
import { loadSave, openGame } from '../bench/openGame.ts'
import { installFakes } from './textStage.ts'
import { INCIDENTS, troubledFake, WISHES } from './textValues.ts'

const { CAPTURES } = process.env
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true })
const SETTLED_MS = 600
const { closedRequests } = troubledFake([])
/** Requests are numbered as they come. */
const [oldest, older, old] = WISHES.map((request, index): RequestView => ({ ...request, id: 2001 + index }))
const breakdown: RequestView = { ...INCIDENTS[0], id: 2004 }
const recent: RequestView = { ...WISHES[3], id: 2005 }
const latest: RequestView = { ...WISHES[1], id: 2006 }

for (const screen of ['desktop', 'phone'] as const) {
  const { page, errors, close } = await openGame('', screen)
  await loadSave(page, 'sauvegardes/avant-2-etoiles.json')
  await page.evaluate(() => {
    window.testApi.game.ui.isBack = false
    window.testApi.setSpeed(0)
  })
  await page.evaluate(installFakes)
  const part = (name: string) => page.locator(`[data-test="${name}"]`).first()
  const press = (name: string) => (screen === 'phone' ? part(name).tap() : part(name).click())
  const settle = () => page.waitForTimeout(SETTLED_MS)
  const capture = async (name: string) => CAPTURES && page.screenshot({ path: `${CAPTURES}/${screen}-${name}.png` })
  const show = async (requests: RequestView[]) => {
    await page.evaluate((status) => window.showStatus(status), { requests, closedRequests })
    await settle()
  }
  const forget = () => page.evaluate(() => window.testApi.game.forgetNewRequests())
  /** What is in the middle of the free part of the screen, and how near. */
  const camera = () => page.evaluate(() => ({ ...window.testApi.camera.place }))
  /** From top to bottom. */
  const list = () => page.locator('.scrolls > [data-test^="request-"], .scrolls .content > [data-test^="request-"]').evaluateAll((tickets) => tickets.map((ticket) => ({
    id: Number((ticket as HTMLElement).dataset.test!.slice('request-'.length)), isOpen: ticket.tagName === 'ARTICLE', isNew: ticket.querySelector('[data-test="new"]') !== null,
  })))
  const idsOf = async (isWanted: (ticket: { isOpen: boolean; isNew: boolean }) => boolean) => (await list()).filter(isWanted).map(({ id }) => id)
  const closeList = () => press(screen === 'phone' ? 'close-sheet' : 'close-register')
  /** Its top is in sight, and all of it when there is room. */
  const isInSight = (id: number) => part(`request-${id}`).evaluate((ticket) => {
    const [box, frame] = [ticket, ticket.closest('.scrolls')!].map((element) => element.getBoundingClientRect())
    return box.top >= frame.top - 1 && (box.bottom <= frame.bottom + 1 || box.top <= frame.top + 20)
  })

  /* ---------- from a notice to its request ---------- */

  await show([])
  await forget()
  await show([oldest, older, old, breakdown])
  await forget()
  await show([oldest, older, old, breakdown, recent, latest])
  const place = await camera()
  await part('arrival').waitFor()
  await capture('arrival')
  await press('arrival')
  await settle()
  await capture('list')
  assert.deepEqual((await list()).map(({ id }) => id), [breakdown, latest, recent, old, older, oldest].map(({ id }) => id), 'what is urgent, then the latest')
  assert.deepEqual(await idsOf(({ isOpen }) => isOpen), [latest.id], 'it opens on the one of the notice')
  assert.ok(await isInSight(latest.id), 'which is in sight')
  assert.deepEqual(await camera(), place, 'the tower stays where it was')
  assert.deepEqual(await idsOf(({ isNew }) => isNew), [recent.id], 'the other new one keeps its mark')
  assert.match((await page.evaluate(() => window.testApi.game.ui.newRequests)).join(), new RegExp(`^${recent.id}$`))

  /* ---------- what is unfolded is read ---------- */

  await press(`request-${recent.id}`)
  await settle()
  assert.deepEqual(await idsOf(({ isOpen }) => isOpen), [recent.id], 'one at a time')
  assert.deepEqual(await idsOf(({ isNew }) => isNew), [])
  await press(`request-${oldest.id}`)
  await settle()
  assert.ok(await isInSight(oldest.id), 'the last one unfolds in sight')
  const another = { ...latest, id: 2007 }
  await show([oldest, older, old, breakdown, recent, latest, another])
  assert.deepEqual([await idsOf(({ isOpen }) => isOpen), await idsOf(({ isNew }) => isNew)], [[oldest.id], [another.id]], 'one that arrives does not close what is being read')
  assert.equal(await part('arrival').count(), 0, 'nor needs a notice')
  await show([another])
  assert.deepEqual([await idsOf(({ isOpen }) => isOpen), await idsOf(({ isNew }) => isNew)], [[], [another.id]], 'a new one never unfolds by itself')

  /* ---------- what is over ---------- */

  const past = page.locator('[data-test="past-requests"] li')
  assert.equal(await past.count(), 0, 'what is over takes one line')
  await capture('past-folded')
  await press('toggle-past')
  await settle()
  assert.equal(await past.count(), closedRequests!.length)
  assert.ok(await page.locator('[data-test="past-requests"] li').first().isVisible())
  await capture('past-unfolded')
  await closeList()
  await settle()

  /* ---------- from the key of the bar ---------- */

  await show([oldest, another, breakdown])
  await press('open-requests')
  await settle()
  assert.deepEqual([await idsOf(({ isOpen }) => isOpen), await idsOf(({ isNew }) => isNew)], [[another.id], []], 'it opens on the new one')
  assert.ok(await isInSight(another.id))

  /* ---------- from a request to its room ---------- */

  const room = await page.evaluate(() => window.testApi.game.building.value!.rooms.find(({ type }) => type === 'office')!)
  await show([{ ...oldest, template: 'smallPrices', kind: 'demand', id: 2050, room: room.id, level: room.level }])
  await press('request-2050')
  await settle()
  await page.evaluate(() => {
    const { view } = window.testApi
    const pointAt = view.pointAt.bind(view)
    view.pointAt = (place) => {
      document.body.dataset.shown = JSON.stringify(place)
      pointAt(place)
    }
  })
  await press('show')
  await settle()
  await capture('shown-room')
  assert.deepEqual(JSON.parse((await page.evaluate(() => document.body.dataset.shown)) ?? 'null'), { kind: 'room', id: room.id }, 'the room is framed')
  assert.equal(Math.round((await camera()).level), room.level, 'and in the middle of the view')

  /* ---------- a full list on a low screen ---------- */

  if (screen === 'desktop') await page.setViewportSize({ width: 1366, height: 768 })
  await show([...INCIDENTS, ...WISHES].map((request, index) => ({ ...request, id: 2101 + index })))
  const boxes = await page.locator('[data-test^="request-"]:is(article, .folded)').evaluateAll((tickets) => tickets.map((ticket) => {
    const { top, bottom } = ticket.getBoundingClientRect()
    return { top, bottom, isCut: ticket.scrollHeight > ticket.clientHeight + 1 }
  }))
  assert.equal(boxes.length, INCIDENTS.length + WISHES.length)
  assert.ok(boxes.every(({ top, isCut }, index) => !isCut && (index === 0 || top >= boxes[index - 1].bottom)), 'the tickets scroll rather than cover each other')
  await capture('full')

  assert.deepEqual(errors, [])
  await close()
  console.log(`requests, ${screen}: ok`)
}
