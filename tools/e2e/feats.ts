/** A great place, with the mouse then with a finger: closed with its feat, open at midnight, placed from its card, taken by its upper floor, saved and opened again. */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { ROOMS } from '../../src/data/catalog.ts'
import { FEATS } from '../../src/data/feats.ts'
import { featProgressText } from '../../src/data/texts.ts'
import type { Command } from '../../src/sim/commands.ts'
import { saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation, defaultConfig } from '../../src/sim/simulation.ts'
import { at } from '../../src/sim/time.ts'
import { openGame } from '../bench/openGame.ts'

const { CAPTURES } = process.env
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true })
const SCREENS = { desktop: { width: 1366, height: 768 }, phone: { width: 360, height: 645 }, landscape: { width: 780, height: 300 } }
const LIFT_X = 34
const COUNTED = 52
const { goal } = FEATS.cinema

/** A tower of three stars, a few minutes before the midnight that opens the cinema. */
function towerBeforeMidnight(): string {
  const simulation = Simulation.create({ ...defaultConfig(1, 'city'), hasTutorial: false, money: 5_000_000, star: 3 })
  const flats: Command[] = [1, 2, 3].flatMap((floor) => [0, 1, 2].map((column) => ({ type: 'buildRoom', room: 'apartment', x: LIFT_X - 4 * (column + 1), floor })))
  for (const command of [{ type: 'buildShaft', kind: 'standard', x: LIFT_X, bottom: 0, top: 4, cars: 2 } satisfies Command, ...flats]) assert.equal(simulation.apply(command), undefined, JSON.stringify(command))
  while (simulation.tick < at(23, 50)) simulation.step()
  const { world } = simulation
  for (const flat of world.building.activeRooms('apartment')) Object.assign(flat, { audience: 'student', occupants: Math.ceil(goal / 9) })
  world.feats = { values: { cinema: COUNTED, pool: 0, departmentStore: 0, museum: 0 }, done: [] }
  return toSaveFile(saveWorld(world), simulation.hash())
}
const save = towerBeforeMidnight()

for (const [screen, size] of Object.entries(SCREENS)) {
  const isTouch = screen !== 'desktop'
  const { page, errors, close } = await openGame('', isTouch ? 'phone' : 'desktop')
  await page.setViewportSize(size)

  const settle = () => page.waitForTimeout(700)
  const part = (name: string) => page.locator(`[data-test="${name}"]`).first()
  const count = (name: string) => page.locator(`[data-test="${name}"]`).count()
  const textOf = async (name: string) => (await part(name).innerText()).replace(/\u2060/g, '').replace(/\s+/g, ' ').trim()
  const capture = async (name: string) => CAPTURES && page.screenshot({ path: `${CAPTURES}/${screen}-${name}.png` })
  const press = async (name: string) => {
    await (isTouch ? part(name).tap() : part(name).click())
    await settle()
  }
  const point = async (x: number, floor: number) => {
    const { x: left, y: top } = await page.evaluate(([cell, height]) => window.testApi.screenOf(cell, height), [x, floor] as const)
    await (isTouch ? page.touchscreen.tap(left, top) : page.mouse.click(left, top))
    await settle()
  }
  const lookAt = async (x: number, floor: number) => {
    await page.evaluate(([cell, height]) => window.testApi.view.centerOn(cell, window.testApi.game.building.value!.size.basements + height), [x, floor] as const)
    await settle()
  }
  const cinemas = () => page.evaluate(() => {
    const { rooms, size: { basements } } = window.testApi.game.building.value!
    return rooms.filter(({ type }) => type === 'cinema').map(({ id, x, level }) => ({ id, x, floor: level - basements }))
  })
  const start = () => page.evaluate(() => {
    window.testApi.game.ui.dialog = undefined
    window.testApi.game.ui.isBack = false
    window.testApi.setSpeed(0)
  })
  const openShops = async () => {
    await page.evaluate(() => window.testApi.game.openPanel('build'))
    await settle()
    await press('tab-client')
    await part('build-cinema').scrollIntoViewIfNeeded()
    await settle()
  }
  /** With a finger, the arrows and the label are all on the screen, and no arrow is under the label. */
  async function checkGhost(name: string): Promise<void> {
    await capture(name)
    if (!isTouch) return
    const { hidden, crossed } = await page.evaluate(() => {
      const boxes = ['ghost-left', 'ghost-right', 'ghost-up', 'ghost-down', 'quote'].map((test) => document.querySelector(`[data-test="${test}"]`)!.getBoundingClientRect())
      const panels = ['decision', 'rail'].flatMap((test) => [...document.querySelectorAll(`[data-test="${test}"]`)]).map((panel) => panel.getBoundingClientRect())
      const areCrossed = (one: DOMRect, two: DOMRect) => Math.min(one.right, two.right) - Math.max(one.left, two.left) > 4 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 4
      return {
        hidden: boxes.flatMap((box, index) => (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 || panels.some((panel) => areCrossed(box, panel)) ? [index] : [])),
        crossed: boxes.slice(0, -1).flatMap((box, index) => (areCrossed(box, boxes.at(-1)!) ? [index] : [])),
      }
    })
    assert.deepEqual({ hidden, crossed }, { hidden: [], crossed: [] }, `${screen}, ${name}: left, right, up, down, label`)
  }

  await page.evaluate(() => localStorage.setItem('tower-game-settings', JSON.stringify({ hasTutorial: false, isStaffPayNewsRead: true, isLinkNewsRead: true })))
  await page.reload()
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  assert.ok(await page.evaluate((text) => window.testApi.game.importText(text), save))
  await start()
  await settle()

  /* ---------- closed: how far the feat is, then the whole condition ---------- */

  await openShops()
  await capture('locked')
  assert.equal(await textOf('build-cinema'), `Cinéma ${featProgressText({ room: 'cinema', value: COUNTED, goal })}`)
  assert.match(await textOf('build-pool'), /^Piscine Dès la 4e étoile Exploit : 0 sur /)
  if (isTouch) {
    await press('fold')
    await part('build-pool').scrollIntoViewIfNeeded()
    await settle()
    await capture('locked-large')
    assert.match(await textOf('build-pool'), new RegExp(`Exploit, compté à minuit : loger ${FEATS.pool.goal} retraités`))
    await press('fold')
  } else assert.match((await part('build-cinema').getAttribute('title'))!, new RegExp(`Exploit, compté à minuit : loger ${goal} étudiants`))
  await page.evaluate(() => window.testApi.game.openPanel(undefined))

  /* ---------- midnight ---------- */

  await page.evaluate(() => window.testApi.setTicksPerSecond(60))
  await part('feat-moment').waitFor({ timeout: 20_000 })
  await page.evaluate(() => window.testApi.setSpeed(0))
  await settle()
  await capture('feat')
  assert.match(await textOf('feat-moment'), new RegExp(`^Exploit réussi ! S’ouvre maintenant Cinéma ${goal} étudiants ou membres de familles logent chez toi\\.`))

  /* ---------- from the card to the tower ---------- */

  await press('moment-build')
  assert.equal(await count('feat-moment'), 0)
  assert.deepEqual(await page.evaluate(() => ({ ...window.testApi.game.ui.tool })), { kind: 'room', room: 'cinema' })
  assert.equal(await part('build-cinema').getAttribute('aria-pressed'), 'true')
  assert.ok(await part('build-cinema').evaluate((card) => {
    const { left, right } = card.getBoundingClientRect()
    return left >= 0 && right <= innerWidth
  }), 'its card is in sight')
  if (isTouch) {
    await checkGhost('ghost-offered')
    for (const name of ['ghost-left', 'ghost-up', 'ghost-down', 'ghost-right']) {
      await press(name)
      await checkGhost(`${name}-pressed`)
    }
    // Its upper floor needs no elevator.
    while (await part('ghost-confirm').isDisabled()) await press('ghost-right')
    await press('ghost-confirm')
  } else {
    await lookAt(LIFT_X + 8, 2)
    await point(LIFT_X + 2 + ROOMS.cinema.width / 2, 1)
  }
  const [built, ...others] = await cinemas()
  assert.ok(built && others.length === 0, 'one cinema is built')
  await page.evaluate(() => window.testApi.game.openPanel(undefined))

  /* ---------- all its floors are the same room ---------- */

  for (const [floor, x] of [[built.floor + 1, built.x + 1], [built.floor, built.x + ROOMS.cinema.width - 1]]) {
    await lookAt(built.x + ROOMS.cinema.width / 2, built.floor)
    await point(x, floor)
    assert.deepEqual(await page.evaluate(() => ({ ...window.testApi.game.ui.selected })), { kind: 'room', id: built.id }, `floor ${floor}`)
    if (floor > built.floor) {
      await capture('sheet')
      assert.equal(await textOf('open-tag'), 'Fermé')
      if (isTouch) await press('fold')
      assert.match(await textOf('sheet'), /On entre par .* Séances à /)
      await capture('sheet-details')
    }
    await page.evaluate(() => window.testApi.game.select(undefined))
    await settle()
  }

  /* ---------- the next day of the same game ---------- */

  await page.evaluate(() => window.testApi.game.saveAuto())
  await page.reload()
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  await press('continue')
  await page.waitForFunction(() => window.testApi.game.status.value !== undefined)
  await start()
  assert.deepEqual(await cinemas(), [built])
  assert.ok(await page.evaluate(() => window.testApi.game.status.value!.unlocked.includes('cinema')))
  assert.equal(await count('feat-moment'), 0, 'it is announced once')
  await openShops()
  await capture('open-again')
  assert.match(await textOf('build-cinema'), /^Cinéma .*€/)

  assert.deepEqual(errors, [])
  await close()
  console.log(`feats, ${screen}: ok`)
}
