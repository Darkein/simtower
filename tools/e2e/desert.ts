/**
 * The cold and the basement of the desert, with a mouse on a small computer, then with a finger on a phone.
 * Usage: node tools/e2e/desert.ts. With CAPTURES=<folder>, also keeps a few pictures.
 */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import type { Browser } from '@playwright/test'
import { PLACES } from '../../src/data/places.ts'
import type { Command } from '../../src/sim/commands.ts'
import { saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY, at } from '../../src/sim/time.ts'
import type { World } from '../../src/sim/world.ts'
import { loadSave, openGame } from '../bench/openGame.ts'

const { CAPTURES } = process.env
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true })
const { freeFloors, floorsEach } = PLACES.desert.foundations!
const CARRIED = freeFloors + floorsEach

type Room = Extract<Command, { type: 'buildRoom' }>['room']
const room = (type: Room, x: number, floor: number): Command => ({ type: 'buildRoom', room: type, x, floor })
const row = (type: Room, floor: number, count: number, width: number) => Array.from({ length: count }, (_, index) => room(type, 52 + index * width, floor))

/** A tower of its time, one foundation high, with less cold than it needs. */
function desertSave(rooms: Command[], days: number, change?: (world: World) => void): string {
  const simulation = Simulation.create({ ...defaultConfig(3, 'desert'), hasTutorial: false })
  const { world } = simulation
  world.money = 5_000_000
  for (const command of [{ type: 'buildShaft', kind: 'standard', x: 50, bottom: -2, top: 10, cars: 4 } as const, ...rooms]) assert.equal(simulation.apply(command), undefined, JSON.stringify(command))
  while (simulation.tick < days * TICKS_PER_DAY + at(18)) simulation.step()
  change?.(world)
  while (change && simulation.tick < days * TICKS_PER_DAY + at(18) + 10) simulation.step()
  world.events.length = 0
  return toSaveFile(saveWorld(world), simulation.hash())
}
const TOWER = desertSave([
  room('foundation', 0, -2), room('cooling', 52, -2),
  ...[1, 5, 6].flatMap((floor) => row('office', floor, 9, 4)), ...row('apartment', 7, 9, 4), ...row('office', 2, 9, 4), ...row('hotelRoom', 3, 12, 3), ...row('cafe', 4, 4, 5), room('janitor', 40, 1), room('office', 38, freeFloors),
  { type: 'buildShaft', kind: 'standard', x: 36, bottom: 0, top: freeFloors, cars: 2 },
], 3)
/** Three cafés on a hot afternoon: without any cold, then with all they need. */
const CAFES = [...row('cafe', 1, 3, 5), room('janitor', 40, 1)]
const HOT = desertSave(CAFES, 2)
const COOL = desertSave([room('cooling', 52, -2), ...CAFES], 2)
/** Its only cooling has just stopped, and nobody can repair it. */
const BROKEN = desertSave([room('cooling', 52, -2), ...CAFES], 2, (world) => {
  world.breakdowns = [{ room: world.building.activeRooms('cooling')[0].id, kind: 'heating', since: world.tick }]
})
/** Nothing to cool yet. */
const EMPTY = desertSave([], 0)

const SCREENS = {
  desktop: { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true },
}

async function visit(browser: Browser, address: string, screen: keyof typeof SCREENS): Promise<string[]> {
  const isPhone = screen === 'phone'
  const page = await (await browser.newContext(SCREENS[screen])).newPage()
  const errors: string[] = []
  page.on('pageerror', ({ message }) => errors.push(message))
  await page.goto(address)
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)

  const part = (name: string) => page.locator(`[data-test="${name}"]`).first()
  const press = async (name: string) => {
    await part(name)[isPhone ? 'tap' : 'click']()
    await page.waitForTimeout(250)
  }
  const textOf = async (name: string) => (await part(name).innerText()).replaceAll('\u00a0', ' ').replace(/[\u200b\u2060]/g, '')
  const picture = (name: string) => CAPTURES && page.screenshot({ path: `${CAPTURES}/${screen}-${name}.png` })
  const status = () => page.evaluate(() => {
    const { cooling, ground, tick } = window.testApi.game.status.value!
    return JSON.parse(JSON.stringify({ cooling, ground, tick })) as Pick<import('../../src/worker/protocol.ts').GameStatus, 'cooling' | 'ground' | 'tick'>
  })
  const open = async (save: string) => {
    assert.ok(await page.evaluate((text) => window.testApi.game.importText(text), save), 'the save is read')
    await page.waitForFunction(() => window.testApi.game.status.value?.place === 'desert')
    await page.evaluate(() => {
      window.testApi.setSpeed(0)
      window.testApi.game.ui.isBack = false
    })
    await page.waitForTimeout(500)
  }
  const roomOf = (type: Room) => page.evaluate((wanted) => window.testApi.game.building.value!.rooms.find((other) => other.type === wanted)!, type)
  const openViews = () => press('open-views')

  /** With a tool in hand, points a place: under the mouse, or with a tap that leaves the ghost there. */
  async function point(x: number, floor: number): Promise<void> {
    await page.waitForTimeout(1000)
    await page.evaluate(([cell, level]) => window.testApi.view.centerOn(cell, level + window.testApi.game.building.value!.size.basements), [x, floor])
    await page.waitForTimeout(600)
    const place = await page.evaluate(([cell, level]) => window.testApi.screenOf(cell, level), [x, floor])
    if (isPhone) await page.touchscreen.tap(place.x, place.y)
    else await page.mouse.move(place.x, place.y, { steps: 3 })
    await page.waitForTimeout(400)
  }
  async function takeTool(tab: string, tool: string): Promise<void> {
    if (await part('close-sheet').isVisible()) await press('close-sheet')
    await press('open-build')
    await press(`tab-${tab}`)
    await press(`build-${tool}`)
  }
  const dropTool = async () => {
    await page.evaluate(() => window.testApi.game.openPanel(undefined))
    await page.waitForTimeout(250)
  }

  // ---- The view, and who is served first.
  await open(TOWER)
  await openViews()
  await press('view-cool')
  assert.match(await textOf('view-bar'), /Trop chaud : \d+ pièces?/, 'the legend counts the hot rooms')
  const { cooling } = await status()
  const alike = cooling!.coolness.offices
  assert.ok(alike > 0 && alike < 100, 'there is some cold, not enough')
  assert.match(await textOf('cooling-now'), new RegExp(`En ce moment : ${alike} % partout`))
  assert.equal(await part('cool-all').getAttribute('aria-checked'), 'true')
  await press('cool-hotel')
  assert.equal(await part('cool-hotel').getAttribute('aria-checked'), 'true', 'the choice that waits is the selected button')
  const next = (await status()).cooling!.next!.coolness
  assert.match(await textOf('cooling-later'), new RegExp(`Au lever du soleil : Chambres ${next.hotel} %, le reste ${next.offices} %`))
  assert.match(await textOf('cooling-now'), new RegExp(`En ce moment : ${alike} % partout`), 'nothing changes before the sunrise')
  await picture('view')
  await press('cool-all')
  assert.equal(await page.locator('[data-test="cooling-later"]').count(), 0, 'a choice can be taken back')
  await press('cool-hotel')
  await page.evaluate(() => window.testApi.setTicksPerSecond(2000))
  await page.waitForFunction(() => window.testApi.game.status.value!.cooling!.first === 'hotel', undefined, { timeout: 30_000 })
  await page.evaluate(() => window.testApi.setSpeed(0))
  await page.waitForTimeout(300)
  assert.match(await textOf('cooling-now'), /En ce moment : Chambres \d+ %, le reste \d+ %/)
  assert.equal(await page.locator('[data-test="cooling-later"]').count(), 0)

  // ---- The same choice in the sheet of a cooling.
  await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), (await roomOf('cooling')).id)
  await page.waitForTimeout(500)
  assert.equal(await textOf('open-tag'), 'En marche')
  await press('cool-clients')
  assert.match(await textOf('cooling-later'), /Commerces \d+ %/)
  await picture('cooling-sheet')

  // ---- Shops tell who gave up, a foundation what it carries.
  const cafe = (await roomOf('cafe')).id
  await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), cafe)
  await page.waitForTimeout(400)
  if (isPhone) await press('fold')
  assert.match(await textOf('note-heat'), /client.* à cause de la chaleur/)
  assert.match(await textOf('sheet'), /Fraîcheur/)
  await picture('cafe-sheet')
  await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), (await roomOf('foundation')).id)
  await page.waitForTimeout(400)
  await picture('foundation-sheet')
  if (isPhone) await press('fold')
  assert.match(await textOf('sheet'), new RegExp(`La tour ne dépasse pas l’étage ${freeFloors}`))
  assert.equal(await page.locator('[data-test="demolish-refusal"]').count(), 0)

  // ---- Before building: the coolness, the cold that one more cooling gives, the place left.
  await takeTool('rental', 'office')
  await point(60, 8)
  assert.match(await textOf('quote'), /Fraîcheur : \d+ %/)
  await dropTool()
  await takeTool('service', 'cooling')
  await point(70, -2)
  const { basementCellsLeft } = (await status()).ground!
  assert.match(await textOf('quote'), /Fraîcheur : .*de \d+ à \d+ %/)
  assert.match(await textOf('quote'), new RegExp(`Il restera ${basementCellsLeft - 20} cases en sous-sol`))
  await picture('cooling-quote')
  await dropTool()

  // ---- Too high: the line, the floor, and what to build.
  await takeTool('rental', 'office')
  await point(60, CARRIED - 8)
  assert.equal(await page.locator('[data-test="ground-line"]').count(), 0, 'no line far below')
  await point(60, CARRIED - 2)
  assert.match(await textOf('ground-line'), new RegExp(`Étage ${CARRIED}`))
  await point(60, CARRIED + 1)
  assert.match(await textOf('quote'), new RegExp(`jusqu’à l’étage ${CARRIED} : il faut une fondation`))
  await picture('too-high')
  await press('offer-foundation')
  await page.waitForTimeout(700)
  assert.deepEqual(await page.evaluate(() => ({ ...window.testApi.game.ui.tool })), { kind: 'room', room: 'foundation' })
  if (isPhone) {
    assert.ok(await page.evaluate(() => window.testApi.view.placement.value!.canConfirm), 'the foundation finds its place alone')
    await picture('foundation-placed')
    await press('ghost-confirm')
  } else {
    await point(20, -2)
    const place = await page.evaluate(() => window.testApi.screenOf(20, -2))
    await page.mouse.click(place.x, place.y)
  }
  await page.waitForTimeout(500)
  assert.equal((await status()).ground!.highestFloor, CARRIED + floorsEach)
  await dropTool()
  await takeTool('rental', 'office')
  await point(60, CARRIED + 1)
  assert.doesNotMatch(await textOf('quote'), /fondation/, 'the floor refused a moment ago is now allowed')
  await dropTool()

  // ---- An elevator that stops where the ground does.
  const lift = await page.evaluate(() => window.testApi.game.building.value!.shafts[1].id)
  await page.evaluate((id) => window.testApi.game.select({ kind: 'shaft', id }), lift)
  await page.waitForTimeout(1200)
  await page.evaluate(([x, floor]) => window.testApi.view.centerOn(x, floor + window.testApi.game.building.value!.size.basements), [36, -1])
  await page.waitForTimeout(600)
  if (!isPhone) {
    const box = (await part('shaft-bottom').boundingBox())!
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    const floorPx = await page.evaluate(() => window.testApi.screenOf(0, 0).y - window.testApi.screenOf(0, 1).y)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + floorPx, { steps: 6 })
    await page.waitForTimeout(400)
    const { basementCellsLeft: left } = (await status()).ground!
    assert.match(await textOf('basement-left'), new RegExp(`Il restera ${left - 2} cases`))
    await picture('stretched-lift')
    await page.keyboard.press('Escape')
    await page.mouse.up()
  }

  // ---- The same limit in its sheet, with what would raise it.
  await page.evaluate(([id, top]) => window.testApi.game.command({ type: 'resizeShaft', shaft: id, bottom: 10, top }), [lift, CARRIED + floorsEach])
  await page.evaluate((id) => window.testApi.game.select({ kind: 'shaft', id }), lift)
  await page.waitForTimeout(500)
  if (isPhone) await press('fold')
  await part('shaft-foundation').scrollIntoViewIfNeeded()
  await picture('lift-too-high')
  await press('shaft-foundation')
  await page.waitForTimeout(500)
  assert.deepEqual(await page.evaluate(() => ({ ...window.testApi.game.ui.tool })), { kind: 'room', room: 'foundation' })
  await dropTool()

  // ---- A foundation that carries the tower stays.
  await page.evaluate((x) => window.testApi.game.command({ type: 'resizeShaft', shaft: window.testApi.game.building.value!.shafts[1].id, bottom: 0, top: x }), CARRIED + 1)
  await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), (await roomOf('foundation')).id)
  await page.waitForTimeout(500)
  if (isPhone) await press('fold')
  assert.match(await textOf('demolish-refusal'), new RegExp(`redescends d’abord à l’étage ${CARRIED}`))
  await part('demolish-refusal').scrollIntoViewIfNeeded()
  await picture('foundation-needed')

  // ---- An afternoon in a hot café, then in a cool one.
  const heatNotes: number[] = []
  for (const save of [HOT, COOL]) {
    await open(save)
    await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), (await roomOf('cafe')).id)
    await page.waitForTimeout(400)
    if (isPhone) await press('fold')
    heatNotes.push(await page.locator('[data-test="note-heat"]').count())
  }
  assert.deepEqual(heatNotes, [1, 0])

  // ---- A cooling that has stopped says so, and its cold is lost.
  await open(BROKEN)
  assert.equal((await status()).cooling!.coolness.clients, 0)
  await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), (await roomOf('cooling')).id)
  await page.waitForTimeout(500)
  assert.equal(await textOf('open-tag'), 'Arrêtée')
  if (isPhone) await press('fold')
  assert.match(await textOf('sheet'), /Machine en panne/)
  await picture('broken-cooling')

  // ---- Nothing to cool: the preview says it before the money is spent.
  await open(EMPTY)
  assert.equal(await page.evaluate(() => window.testApi.game.ui.overlay), 'none')
  await takeTool('service', 'cooling')
  await point(57, -2)
  assert.match(await textOf('useless'), /ne servirait à rien/)
  await picture('useless')
  await dropTool()

  // ---- Elsewhere, no view of the coolness.
  await openViews()
  await press('view-cool')
  await loadSave(page, 'sauvegardes/avant-2-etoiles.json')
  await page.waitForFunction(() => window.testApi.game.status.value?.place === 'city')
  await page.evaluate(() => (window.testApi.game.ui.isBack = false))
  assert.equal(await page.evaluate(() => window.testApi.game.ui.overlay), 'none', 'back to the normal view')
  await openViews()
  assert.equal(await page.locator('[data-test="view-cool"]').count(), 0)
  assert.equal(await page.locator('[data-test="view-noise"]').count(), 1)
  await page.context().close()
  return errors
}

const { browser, page, close } = await openGame()
const address = page.url()
await page.close()
for (const screen of ['desktop', 'phone'] as const) assert.deepEqual(await visit(browser, address, screen), [])
await close()
console.log('passed')
