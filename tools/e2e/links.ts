/** Rooms linked on two floors, with the mouse then with a finger: placing one above another, what its sheet says, and what a demolition or a price would cut off. */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { ROOMS } from '../../src/data/catalog.ts'
import type { Command } from '../../src/sim/commands.ts'
import { saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { openGame } from '../bench/openGame.ts'

const { CAPTURES } = process.env
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true })
const SCREENS = { desktop: { width: 1366, height: 768 }, phone: { width: 360, height: 645 }, landscape: { width: 780, height: 300 } }
const CAFE_X = 34
const CAFE_WIDTH = ROOMS.cafe.width
const FLIGHT_X = 20
const APARTMENT_X = 18

function saveOf(commands: Command[]): string {
  const simulation = Simulation.create({ ...defaultConfig(1, 'city'), hasTutorial: false, money: 5_000_000 })
  for (const command of commands) assert.equal(simulation.apply(command), undefined, JSON.stringify(command))
  return toSaveFile(saveWorld(simulation.world), simulation.hash())
}
const cafe = (column: number, floor: number): Command => ({ type: 'buildRoom', room: 'cafe', x: CAFE_X + column * CAFE_WIDTH, floor })
const apartment: Command = { type: 'buildRoom', room: 'apartment', x: APARTMENT_X, floor: 2 }
/** One café at a high price, on a floor reached on foot. */
const FIRST = 1
const oneCafe = saveOf([{ type: 'buildStairs', x: FLIGHT_X, floor: 0 }, cafe(0, 1), { type: 'setPrice', room: FIRST, price: 'high' }])
/** Floors 0 and 1 are linked at a high price, floors 1 and 2 at the usual one. At the same price, the upper floor would lose its stairs. */
const LONE = 5
const neighbours = saveOf([
  cafe(0, 1), cafe(1, 1), cafe(2, 1), cafe(1, 0), { type: 'setPrice', room: 1, price: 'high' }, cafe(3, 1), cafe(3, 2), apartment,
  { type: 'demolish', target: { kind: 'room', id: 1 } },
])

for (const [screen, size] of Object.entries(SCREENS)) {
  const isTouch = screen !== 'desktop'
  const { page, errors, close } = await openGame('', isTouch ? 'phone' : 'desktop')
  await page.setViewportSize(size)

  const settle = () => page.waitForTimeout(700)
  const part = (name: string) => page.locator(`[data-test="${name}"]`).first()
  const count = (name: string) => page.locator(`[data-test="${name}"]`).count()
  const textOf = async (name: string) => (await part(name).innerText()).replace(/[\s\u2060]+/g, ' ').trim()
  const capture = async (name: string) => CAPTURES && page.screenshot({ path: `${CAPTURES}/${screen}-${name}.png` })
  const press = async (name: string) => {
    await (isTouch ? part(name).tap() : part(name).click())
    await settle()
  }
  /** The first game that this browser opens, with these settings. */
  async function open(save: string, settings: object = { isStaffPayNewsRead: true, isLinkNewsRead: true }): Promise<void> {
    await page.evaluate((stored) => localStorage.setItem('tower-game-settings', JSON.stringify({ hasTutorial: false, ...stored })), settings)
    await page.reload()
    await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
    assert.ok(await page.evaluate((text) => window.testApi.game.importText(text), save))
    await page.evaluate(() => {
      window.testApi.game.ui.dialog = undefined
      window.testApi.game.ui.isBack = false
      window.testApi.setSpeed(0)
    })
    await settle()
  }
  const lookAt = async (x: number, floor: number) => {
    await page.evaluate(([cell, height]) => window.testApi.view.centerOn(cell, window.testApi.game.building.value!.size.basements + height), [x, floor] as const)
    await settle()
  }
  const pointOf = (x: number, floor: number) => page.evaluate(([cell, height]) => window.testApi.screenOf(cell, height), [x, floor] as const)
  const pressAt = async (x: number, floor: number) => {
    const point = await pointOf(x, floor)
    await (isTouch ? page.touchscreen.tap(point.x, point.y) : page.mouse.click(point.x, point.y))
    await settle()
  }
  const select = async (id: number | undefined) => {
    await page.evaluate((room) => window.testApi.game.select(room === undefined ? undefined : { kind: 'room', id: room }), id)
    await settle()
  }
  const setTool = async (tool: Parameters<typeof window.testApi.game.setTool>[0]) => {
    await page.evaluate((one) => {
      window.testApi.game.openPanel(one && 'build')
      window.testApi.game.setTool(one)
    }, tool)
    await settle()
  }
  const state = () => page.evaluate(() => {
    const { innerStairs, rooms, size } = window.testApi.game.building.value!
    const { selected } = window.testApi.game.ui
    return { inner: innerStairs.map(({ x, bottom }) => ({ x, floor: bottom - size.basements })), rooms: rooms.map((room) => ({ ...room, floor: room.level - size.basements })), selected: selected && { ...selected } }
  })
  const chosenPrice = () => page.locator('[data-test="price"] [aria-pressed="true"]').getAttribute('data-test')
  /** Nothing covers it, and it is not further in what scrolls. */
  const isInSight = (name: string) => part(name).evaluate((line) => {
    const { x, y, bottom } = line.getBoundingClientRect()
    return [y + 2, bottom - 2].every((height) => line.contains(document.elementFromPoint(x + 2, height)))
  })

  /* ---------- a café above another ---------- */

  await open(oneCafe)
  await setTool({ kind: 'room', room: 'cafe' })
  await lookAt(CAFE_X + 2, 1)
  const upper = { x: CAFE_X + CAFE_WIDTH / 2 + 1, floor: 2 }
  const point = await pointOf(upper.x, upper.floor)
  await (isTouch ? page.touchscreen.tap(point.x, point.y) : page.mouse.move(point.x, point.y))
  await settle()
  assert.equal(await textOf('link'), 'Relié au café du dessous, prix élevé')
  assert.doesNotMatch(await textOf('quote'), /ascenseur/, 'the stairs of the block will lead there')
  await capture('preview')
  if (isTouch) await press('ghost-confirm')
  else await pressAt(upper.x, upper.floor)
  const { rooms, inner } = await state()
  const second = rooms.at(-1)!
  assert.deepEqual([second.type, second.x, second.floor, second.price], ['cafe', CAFE_X, 2, 'high'], 'pointed one cell beside, it goes right above')
  assert.equal(inner.length, 1)
  await setTool(undefined)

  await select(second.id)
  assert.ok(await isInSight('open-tag'), 'beside the name')
  if (isTouch) {
    assert.equal(await count('linked-price'), 0, 'only in the details')
    await press('fold')
  }
  assert.equal(await textOf('linked-price'), 'Même prix pour les 2 cafés reliés.')
  await capture('sheet')
  await select(undefined)

  /* ---------- inner stairs are part of their rooms ---------- */

  for (const { floor, id } of [{ floor: 1, id: FIRST }, { floor: 2, id: second.id }]) {
    await lookAt(CAFE_X + 2, 1)
    for (let time = 0; time < 2; time++) {
      await pressAt(inner[0].x + time, floor)
      assert.deepEqual((await state()).selected, { kind: 'room', id }, 'a press on the stairs is a press on the room')
      await lookAt(CAFE_X + 2, 1)
    }
    await select(undefined)
  }

  /* ---------- what a demolition would cut off ---------- */

  await page.evaluate((command) => window.testApi.game.command(command), apartment)
  await select(FIRST)
  if (isTouch) await press('fold')
  assert.equal(await count('cut-off'), 0)
  await press('demolish-selected')
  assert.equal(await textOf('cut-off'), '2 pièces ne seraient plus desservies.')
  assert.ok(await isInSight('cut-off'), 'beside the button that confirms')
  await capture('demolish-sheet')
  if (isTouch) {
    await press('fold')
    assert.equal(await count('demolish-confirm'), 0, 'folded, the sheet no longer shows the warning: the question is forgotten')
    await press('fold')
    await press('demolish-selected')
  }
  await select(second.id)
  assert.equal(await count('demolish-confirm'), 0, 'another room: the question is forgotten')
  await setTool({ kind: 'demolish' })
  await lookAt(CAFE_X + 2, 1)
  await pressAt(CAFE_X + CAFE_WIDTH - 1, 1)
  assert.match(await page.locator('#ui').innerText(), /2\s+pièces ne seraient plus desservies\./)
  assert.equal((await state()).rooms.length, 4, 'nothing is demolished yet')
  await capture('demolish-tool')
  if (isTouch) await press('ghost-confirm')
  else await pressAt(CAFE_X + CAFE_WIDTH - 1, 1)
  assert.equal((await state()).rooms.length, 3)
  await setTool(undefined)

  /* ---------- what a price would cut off ---------- */

  await open(neighbours)
  assert.equal((await state()).inner.length, 2)
  await select(LONE)
  await press('choose-high')
  const doubt = `2 pièces ne seraient plus desservies. ${isTouch ? 'Touche' : 'Clique'} encore « Élevé » pour confirmer.`
  assert.equal(await textOf('price-doubt'), doubt)
  assert.ok(await isInSight('price-doubt'), 'under the prices')
  assert.equal(await chosenPrice(), 'choose-normal', 'nothing has changed yet')
  await capture('price')
  await select(LONE + 1)
  await select(LONE)
  assert.equal(await count('price-doubt'), 0, 'another room: the question is forgotten')
  await press('choose-high')
  await press('choose-low')
  assert.deepEqual([await chosenPrice(), await count('price-doubt')], ['choose-low', 0], 'another price: it is chosen at once')
  await press('choose-high')
  await press('choose-high')
  assert.deepEqual([await chosenPrice(), await count('price-doubt'), (await state()).inner.length], ['choose-high', 0, 1])

  /* ---------- told once to those who come back ---------- */

  await open(neighbours, {})
  assert.deepEqual([await count('strip-news'), await count('strip-links')], [1, 0], 'one piece of news at a time')
  await press('strip-close')
  assert.deepEqual([await count('strip-news'), await count('strip-links')], [0, 1])
  await capture('news')
  await press('strip-links-action')
  const { selected } = await state()
  assert.equal(selected?.kind, 'room')
  if (isTouch) await press('fold')
  assert.match(await textOf('linked-price'), /^Même prix pour les \d cafés reliés\.$/)
  await capture('news-room')
  await select(undefined)
  assert.equal(await count('strip-links'), 0)
  await open(oneCafe, { isStaffPayNewsRead: true })
  assert.equal(await count('strip-links'), 0, 'nothing to tell when no floors are linked')

  assert.deepEqual(errors, [])
  await close()
  console.log(`links, ${screen}: ok`)
}
