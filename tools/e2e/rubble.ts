/**
 * Several old buildings full of rubble: where the first elevator goes, how a row is cleared, what a find becomes. With a mouse, then with a finger.
 * Usage: node tools/e2e/rubble.ts. With CAPTURES=<folder>, also keeps pictures. No rule here is about a place: it only takes one that has rubble, finds and several buildings.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import type { Browser, Page } from '@playwright/test'
import { ROOMS } from '../../src/data/catalog.ts'
import { PLACES, PLACE_IDS } from '../../src/data/places.ts'
import type { Command } from '../../src/sim/commands.ts'
import { saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { spanAround } from '../../src/sim/outlines.ts'
import type { World } from '../../src/sim/world.ts'
import type { HeapView } from '../../src/worker/protocol.ts'
import { buildingView } from '../../src/worker/writeStatus.ts'
import { openGame } from '../bench/openGame.ts'

const { CAPTURES } = process.env
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true })
const place = PLACE_IDS.map((id) => PLACES[id]).find(({ rubble, finds, outlines = [] }) => rubble && finds && outlines.length > 1)!
const { basements } = place
const outlines = place.outlines!
const home = outlines.findIndex(({ x, width }) => place.hallX >= x && place.hallX < x + width)
const stairwells = place.rubble!.free.filter(({ top }) => top > 0)
const ownStairwell = stairwells.find(({ x }) => x >= outlines[home].x && x < outlines[home].x + outlines[home].width)!

/** The first game where the rows cleared here, on floors 2 and 3 beside the hall, hide nothing: a find would stay in the way. */
const SEED = Array.from({ length: 100 }, (_, seed) => seed).find((seed) => {
  const { x: left, width } = outlines[home]
  const { heaps } = Simulation.create({ ...defaultConfig(seed, place.id), maxPeople: 10 }).world.building
  return heaps!.every(({ find, x, level }) => !find || x < left || x >= left + width || ![2, 3].includes(level - basements))
})!

/** Without Odette, unless she is asked for. The heap that hides a find is only known here: the game never tells. */
function newTown(commands: Command[] = [], money = 5_000_000, hasTutorial = false, prepare?: (world: World) => void): { save: string; hidden: HeapView } {
  const simulation = Simulation.create({ ...defaultConfig(SEED, place.id), hasTutorial, money })
  for (const command of commands) assert.equal(simulation.apply(command), undefined, JSON.stringify(command))
  prepare?.(simulation.world)
  const { heaps } = simulation.world.building
  const id = heaps!.findIndex(({ find, isCleared, x, level }) => find && !isCleared && level > basements && x > outlines[home].x && x < outlines[home].x + outlines[home].width)
  const hidden = buildingView(simulation).heaps!.find((heap) => heap.id === id)!
  return { save: toSaveFile(saveWorld(simulation.world), simulation.hash()), hidden }
}

const SCREENS = {
  desktop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
  small: { viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
}
type Screen = keyof typeof SCREENS

async function visit(browser: Browser, address: string, screen: Screen): Promise<string[]> {
  const isTouch = screen !== 'desktop'
  const page: Page = await (await browser.newContext(SCREENS[screen])).newPage()
  const errors: string[] = []
  page.on('pageerror', ({ message }) => errors.push(message))
  await page.goto(address)
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)

  const part = (name: string) => page.locator(`[data-test="${name}"]:visible`).first()
  const press = async (name: string) => {
    await part(name)[isTouch ? 'tap' : 'click']()
    await page.waitForTimeout(250)
  }
  const textOf = async (name: string) => (await part(name).innerText()).replaceAll('\u00a0', ' ').replaceAll('\u202f', ' ').replaceAll('\u200b', '')
  const picture = (name: string) => CAPTURES && page.screenshot({ path: `${CAPTURES}/${screen}-${name}.png` })
  const building = () => page.evaluate(() => JSON.parse(JSON.stringify(window.testApi.game.building.value!)) as NonNullable<import('../../src/game.ts').Game['building']['value']>)
  const heaps = async () => (await building()).heaps!
  const money = () => page.evaluate(() => window.testApi.game.status.value!.money)
  const tool = () => page.evaluate(() => window.testApi.game.ui.tool?.kind)
  const placement = () => page.evaluate(() => JSON.parse(JSON.stringify(window.testApi.view.placement.value ?? {})) as Partial<import('../../src/render/viewApi.ts').Placement>)
  const open = async (save: string) => {
    assert.ok(await page.evaluate((text) => window.testApi.game.importText(text), save), 'the save is read')
    await page.waitForFunction((id) => window.testApi.game.status.value?.place === id, place.id)
    await page.evaluate(() => {
      window.testApi.setSpeed(0)
      window.testApi.game.ui.isBack = false
    })
    await page.waitForTimeout(500)
  }
  const onScreen = (x: number, floor: number) => page.evaluate(([cell, level]) => window.testApi.screenOf(cell, level), [x, floor])
  /** Points a cell: under the mouse, or with a tap. */
  async function point(x: number, floor: number): Promise<{ x: number; y: number }> {
    await page.waitForTimeout(400)
    await page.evaluate(([cell, level]) => window.testApi.view.centerOn(cell, level), [x, floor + basements])
    await page.waitForTimeout(900)
    const at = await onScreen(x, floor)
    if (isTouch) await page.touchscreen.tap(at.x, at.y)
    else await page.mouse.move(at.x, at.y, { steps: 3 })
    await page.waitForTimeout(400)
    return at
  }
  async function takeTool(tab: string, item: string): Promise<void> {
    await press('open-build')
    if (item !== 'demolish') await press(`tab-${tab}`)
    await press(item)
    await page.waitForTimeout(300)
  }
  const dropTool = async () => {
    await page.evaluate(() => window.testApi.game.openPanel(undefined))
    await page.waitForTimeout(250)
  }
  const middleOf = ({ x, width, level }: HeapView) => [x + Math.floor(width / 2), level - basements] as const

  // ---- The free columns light up, and the preview goes to the nearest.
  await open(newTown().save)
  await picture('ruins')
  await takeTool('move', 'build-standard')
  assert.equal(await page.locator('[data-test="free-column"]').count(), stairwells.length, 'one light in each building')
  if (isTouch) {
    const { command } = await placement()
    assert.equal((command as { x: number }).x, ownStairwell.x, 'the ghost waits in the stairwell')
    assert.equal(await page.locator('[data-test="aimed-building"]').count(), 1)
    await picture('elevator')
    await press('ghost-confirm')
  } else {
    // Away from it, on rubble: the elevator goes where it can.
    const from = await point(ownStairwell.x + 6, 0)
    const floorPx = (await onScreen(0, 0)).y - (await onScreen(0, 1)).y
    assert.match(await textOf('quote'), /Clique, puis glisse/)
    await picture('elevator')
    await page.mouse.down()
    await page.mouse.move(from.x, from.y - 3 * floorPx, { steps: 6 })
    await page.waitForTimeout(300)
    await page.mouse.up()
  }
  await page.waitForTimeout(500)
  const [shaft] = (await building()).shafts
  assert.equal(shaft.x, ownStairwell.x)
  assert.equal(await page.locator('[data-test="free-column"]').count(), 0, 'nothing in hand')
  await page.evaluate(() => window.testApi.game.select(undefined))

  // ---- A room is refused on rubble, and out of the walls.
  await takeTool('rental', 'build-office')
  const [bothered] = (await heaps()).filter(({ level, x }) => level === basements + 2 && x > ownStairwell.x).toSorted((one, two) => one.x - two.x)
  await point(bothered.x + 2, 2)
  assert.match(await textOf('quote'), /Déblaie d’abord/)
  await picture('on-rubble')
  const street = outlines[home].x + outlines[home].width + 1
  await point(street, 2)
  assert.match(await textOf('quote'), /Hors des murs/)
  await picture('out-of-walls')
  await dropTool()

  // ---- Pressed without a tool, a heap takes « Démolir », with its price. Nothing is spent yet.
  const before = await heaps()
  const start = await money()
  const first = await point(...middleOf(bothered))
  if (!isTouch) await page.mouse.click(first.x, first.y)
  await page.waitForTimeout(500)
  assert.equal(await tool(), 'demolish')
  assert.equal(await money(), start)
  const price = new RegExp(`${bothered.cost.toLocaleString('fr-FR').replace(/\s/g, ' ')} €`)
  const shownPlace = isTouch ? 'decision' : 'quote'
  assert.match(await textOf(shownPlace), /Déblayer/)
  assert.match(await textOf(shownPlace), price)
  assert.match(await textOf(isTouch ? 'sheet' : 'quote'), /Ne gêne aucune pièce/)
  await picture('heap')

  // ---- The same place clears the row, heap after heap. A double click clears a single one.
  const pressAgain = () => (isTouch ? part('ghost-confirm').tap() : page.mouse.click(first.x, first.y))
  if (isTouch) await pressAgain()
  else await page.mouse.dblclick(first.x, first.y)
  await page.waitForTimeout(700)
  assert.equal((await heaps()).length, before.length - 1, 'one heap, not two')
  assert.equal(await money(), start - bothered.cost)
  assert.ok(!(await heaps()).some(({ id }) => id === bothered.id))
  assert.equal(await tool(), 'demolish', 'the tool stays in hand')
  await picture('next-heap')
  await pressAgain()
  await page.waitForTimeout(700)
  const cleared = before.filter(({ id }) => id !== bothered.id && !(before.length === 0))
  const after = await heaps()
  assert.equal(after.length, before.length - 2, 'the next one goes with the same gesture')
  const second = cleared.find(({ id }) => !after.some((heap) => heap.id === id))!
  assert.equal(second.level, bothered.level)
  assert.equal(second.x, bothered.x + bothered.width, 'the heap beside it')
  await dropTool()

  // ---- Then a room goes there, against the next heap, and says what is beside it and the place left.
  const cell = second.x + second.width - 2
  await takeTool('rental', 'build-office')
  await point(cell, 2)
  assert.match(await textOf('quote'), /Déblais à côté : humeur −/)
  assert.match(await textOf('quote'), /Il restera \d+ cases libres dans ce bâtiment/)
  await picture('room-preview')
  if (isTouch) await press('ghost-confirm')
  else {
    const at = await onScreen(cell, 2)
    await page.mouse.click(at.x, at.y)
  }
  await page.waitForTimeout(500)
  const office = (await building()).rooms.find(({ type }) => type === 'office')!
  assert.equal(office.level, bothered.level)
  await dropTool()
  const bothers = (await heaps()).filter(({ neighbours }) => neighbours > 0)
  assert.deepEqual(bothers.map(({ x, level }) => [x, level]), [[office.x + ROOMS.office.width, office.level]], 'the one beside it, none above nor below')
  const [beside] = bothers
  await takeTool('move', 'demolish')
  await point(...middleOf(beside))
  assert.match(await textOf(isTouch ? 'sheet' : 'quote'), /Gêne 1 pièce à côté/)
  await dropTool()

  // ---- A find is kept without a question. Its sheet gives it up, now or later.
  const lift: Command = { type: 'buildShaft', kind: 'standard', x: ownStairwell.x, bottom: 0, top: 3, cars: 2 }
  const { save, hidden } = newTown([lift])
  await open(save)
  assert.ok((await heaps()).every(({ find }) => !find), 'nothing tells where the finds are')
  await takeTool('move', 'demolish')
  const at = await point(...middleOf(hidden))
  if (isTouch) await press('ghost-confirm')
  else await page.mouse.click(at.x, at.y)
  await page.waitForTimeout(600)
  const found = (await heaps()).find(({ id }) => id === hidden.id)!
  assert.ok(found.find, 'it is there')
  assert.ok(await page.getByText('sous les déblais !').first().isVisible(), 'and it is told')
  await picture('found')
  await dropTool()
  const openSheet = async () => {
    const where = await point(...middleOf(found))
    if (!isTouch) await page.mouse.click(where.x, where.y)
    await page.waitForTimeout(500)
  }
  await openSheet()
  assert.match(await textOf('sheet'), /La garder/)
  assert.match(await textOf('sheet'), new RegExp(`La céder, \\+${place.finds!.gift.toLocaleString('fr-FR').replace(/\s/g, ' ')} €`))
  // How far it reaches is lit, and said.
  const reach = spanAround(await building(), { x: found.x, width: found.width, bottom: found.level, top: found.level }, place.finds!.effect.cells)
  const litCells = async () => {
    await page.waitForTimeout(200)
    const areas = await page.locator('[data-test="find-reach"]').evaluateAll((all) => all.map((light) => light.getBoundingClientRect().toJSON() as DOMRect))
    const [{ x, y }, next] = [await onScreen(0, 0), await onScreen(1, 1)]
    return areas.map((area) => ({ x: Math.round((area.x - x) / (next.x - x) + 0.5), width: Math.round(area.width / (next.x - x)), level: Math.round((y - area.y) / (y - next.y) - 0.5) + basements }))
  }
  const lit = [{ x: reach.x, width: reach.width, level: found.level }]
  assert.deepEqual(await litCells(), lit)
  const edges = await part('find-reach').evaluate((light) => {
    const { borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth } = getComputedStyle(light)
    return [borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth].map(parseFloat)
  })
  assert.ok(Math.min(...edges) >= 2, 'a whole frame: a tint alone is lost on the pale wall of a repaired floor')
  assert.match(await textOf('sheet'), new RegExp(`pièces de son étage, jusqu’à ${place.finds!.effect.cells} cases à gauche et à droite`))
  await picture('find-sheet')
  await press('find-keep')
  assert.deepEqual(await litCells(), [])
  assert.equal((await heaps()).filter(({ find }) => find).length, 1, 'kept')
  // A room some cells away is near it, and one right above is not.
  // The second time gives up what was found there: this one stays alone.
  const others = (await heaps()).filter(({ find, level }) => !find && [found.level, found.level + 1].includes(level)).flatMap(({ id }) => [id, id])
  for (const other of others) await page.evaluate((id) => window.testApi.game.command({ type: 'demolish', target: { kind: 'heap', id } }), other)
  const isRight = reach.x + reach.width - found.x - found.width > found.x - reach.x
  const away = isRight ? reach.x + reach.width - 2 : reach.x + 1
  await takeTool('client', 'build-cafe')
  await point(away, found.level - basements)
  assert.match(await textOf('quote'), /Près d’une [a-z ûé]+ : humeur \+\d+, revenus \+\d+ %/)
  assert.deepEqual(await litCells(), lit)
  await picture('near-find')
  await point(found.x + 2, found.level - basements + 1)
  assert.doesNotMatch(await textOf('quote'), /Près d’/)
  assert.deepEqual(await litCells(), [])
  await dropTool()
  const rich = await money()
  await openSheet()
  await press('find-give')
  await page.waitForTimeout(400)
  assert.equal(await money(), rich + place.finds!.gift)
  assert.equal((await heaps()).filter(({ find }) => find).length, 0)
  assert.equal(await page.locator('[data-test="sheet"]:visible').count(), 0, 'its sheet goes with it')
  // ---- The card of Odette hides a part of the floor: the heap that the next press clears still shows.
  if (!isTouch) {
    await open(newTown([], 5_000_000, true).save)
    const row = (await heaps()).filter(({ level, x }) => level === basements + 3 && x > ownStairwell.x && x < outlines[home].x + outlines[home].width).toSorted((one, two) => one.x - two.x)
    assert.ok(await part('odette').isVisible())
    const where = await point(...middleOf(row[0]))
    for (let count = 0; count < row.length; count++) {
      await page.mouse.click(where.x, where.y)
      await page.waitForTimeout(900)
      const front = await page.evaluate(() => {
        const { target } = window.testApi.game.ui.hint ?? {}
        const area = target && window.testApi.view.rectOf({ ...target })
        return area && document.elementFromPoint(area.x + area.width / 2, area.y + area.height / 2)?.tagName
      })
      if (front !== undefined) assert.equal(front, 'CANVAS', `heap ${count + 1} of the row is in sight`)
      if (count === 3) await picture('row-beside-odette')
    }
    assert.ok((await heaps()).filter(({ level, find }) => level === basements + 3 && !find).length < before.filter(({ level }) => level === basements + 3).length)
    // On a low screen, the tray does not hide the buttons of her card.
    await page.setViewportSize({ width: 1100, height: 600 })
    await page.waitForTimeout(400)
    const [card, tray] = [(await part('odette').boundingBox())!, (await part('build-tray').boundingBox())!]
    assert.ok(card.y + card.height <= tray.y, `above the tray: ${JSON.stringify([card, tray])}`)
    await page.setViewportSize(SCREENS.desktop.viewport)
    await dropTool()
  }
  // ---- A finger: « Défaire » leaves the label of the next room alone.
  else {
    await open(newTown().save)
    assert.equal(await page.evaluate((command) => window.testApi.game.command(command), lift), undefined)
    await takeTool('rental', 'build-office')
    for (const cell of [place.hallX + 1, outlines[home].x + outlines[home].width + 1]) {
      await point(cell, 2)
      await picture(`label-${cell}`)
      const [label, undo] = [await part('quote').boundingBox(), await part('undo').boundingBox()]
      assert.ok(label && undo && (label.x + label.width <= undo.x || label.y + label.height <= undo.y), `the label is clear: ${JSON.stringify([label, undo])}`)
    }
  }
  // ---- From far, a label is over its own building, and the great project still has its own.
  if (!isTouch) {
    const { save: asked } = newTown([], 5_000_000, false, ({ requests }) => {
      const base = { template: 'bakeryNearFlats', kind: 'demand', public: 'family', createdAt: 0, expiresAt: 20_000, isAccepted: false, room: 0, shaft: -1, level: 0, amount: 10, cost: 0, reward: { money: 1000, mood: 0, attendance: 0, days: 0 } } as const
      requests.push({ ...base, id: 1 }, { ...base, id: 2 })
    })
    await open(asked)
    await press('open-requests')
    await page.waitForTimeout(1200)
    const tickets = await page.locator('[data-test="ticket"]').evaluateAll((all) => all.map((ticket) => ticket.getBoundingClientRect().toJSON() as DOMRect))
    const { x, width, floors } = outlines[home]
    const [left, right, roof] = [(await onScreen(x, 0)).x, (await onScreen(x + width, 0)).x, (await onScreen(x, floors)).y]
    assert.equal(tickets.length, 2)
    for (const ticket of tickets) assert.ok(ticket.left >= left - 8 && ticket.right <= right + 8 && ticket.bottom <= roof, `over its building: ${JSON.stringify([ticket, left, right, roof])}`)
    assert.ok(Math.abs(tickets[0].y - tickets[1].y) >= tickets[0].height, 'one above the other')
    await picture('requests-from-far')
    await press('open-requests')
    await page.evaluate(([cell, level]) => {
      const { game } = window.testApi
      const [hall] = game.building.value!.rooms
      game.building.value = { ...game.building.value!, rooms: [...game.building.value!.rooms, { ...hall, id: 999, type: 'opera', x: cell, level }] }
      game.status.value = { ...game.status.value!, project: { room: 'opera', isStarted: true, days: 2 } }
    }, [outlines[0].x, basements + 1])
    await press('whole-tower')
    await page.waitForTimeout(1200)
    const flag = (await part('flag-project').boundingBox())!
    assert.ok(flag.x >= 0 && flag.x + flag.width <= SCREENS.desktop.viewport.width, `the project is told on the screen: ${JSON.stringify(flag)}`)
    await picture('project-from-far')
  }

  await page.context().close()
  return errors
}

const { browser, page, close } = await openGame()
const address = page.url()
await page.close()
const wanted = process.argv.slice(2) as Screen[]
for (const screen of wanted.length > 0 ? wanted : (Object.keys(SCREENS) as Screen[])) {
  assert.deepEqual(await visit(browser, address, screen), [], screen)
  console.log(screen, 'passed')
}
await close()
