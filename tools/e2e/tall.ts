/** A room on two floors, with the mouse then with a finger: its preview, its place, a press on its upper floor, its sheet, and its end. */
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
const [LIFT_X, X] = [34, 40]
/** The last floor that the elevator serves. */
const TOP = 3
const MIDDLE = X + ROOMS.duplex.width / 2

const simulation = Simulation.create({ ...defaultConfig(1, 'city'), hasTutorial: false, money: 5_000_000, star: 3 })
const tower: Command[] = [{ type: 'buildShaft', kind: 'standard', x: LIFT_X, bottom: 0, top: TOP, cars: 2 }, { type: 'buildRoom', room: 'office', x: LIFT_X + 2, floor: TOP }]
for (const command of tower) assert.equal(simulation.apply(command), undefined, JSON.stringify(command))
const save = toSaveFile(saveWorld(simulation.world), simulation.hash())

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
  const lookAt = async (x: number, floor: number) => {
    await page.evaluate(([cell, height]) => window.testApi.view.centerOn(cell, window.testApi.game.building.value!.size.basements + height), [x, floor] as const)
    await settle()
  }
  const point = async (x: number, floor: number, isPress = true) => {
    const { x: left, y: top } = await page.evaluate(([cell, height]) => window.testApi.screenOf(cell, height), [x, floor] as const)
    await (isTouch ? page.touchscreen.tap(left, top) : isPress ? page.mouse.click(left, top) : page.mouse.move(left, top))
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
    const { rooms, size } = window.testApi.game.building.value!
    const { selected } = window.testApi.game.ui
    return { duplexes: rooms.filter(({ type }) => type === 'duplex').map(({ id, x, level }) => ({ id, x, floor: level - size.basements })), selected: selected && { ...selected } }
  })
  /** With a finger, the ghost, its arrows and its label are all in sight, one beside the other. */
  async function checkGhost(name: string): Promise<void> {
    if (!isTouch) return
    const { hidden, crossed } = await page.evaluate(() => {
      const { x, y, width, height } = window.testApi.view.ghostRect()!
      const boxes = [new DOMRect(x, y, width, height), ...['ghost-left', 'ghost-right', 'ghost-up', 'ghost-down', 'quote'].map((test) => document.querySelector(`[data-test="${test}"]`)!.getBoundingClientRect())]
      const panels = ['sheet', 'foot', 'sheet-head'].flatMap((test) => [...document.querySelectorAll(`[data-test="${test}"]`)]).map((panel) => panel.getBoundingClientRect())
      const areCrossed = (one: DOMRect, two: DOMRect) => Math.min(one.right, two.right) - Math.max(one.left, two.left) > 4 && Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 4
      return {
        hidden: boxes.flatMap((box, index) => (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 || panels.some((panel) => areCrossed(box, panel)) ? [index] : [])),
        crossed: boxes.slice(0, -1).flatMap((box, index) => (areCrossed(box, boxes.at(-1)!) ? [index] : [])),
      }
    })
    await capture(name)
    assert.deepEqual({ hidden, crossed }, { hidden: [], crossed: [] }, `${screen}, ${name}: ghost, left, right, up, down, label`)
  }

  await page.evaluate(() => localStorage.setItem('tower-game-settings', JSON.stringify({ hasTutorial: false, isStaffPayNewsRead: true, isLinkNewsRead: true })))
  await page.reload()
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  assert.ok(await page.evaluate((text) => window.testApi.game.importText(text), save))
  await page.evaluate(() => {
    window.testApi.game.ui.dialog = undefined
    window.testApi.game.ui.isBack = false
    window.testApi.setSpeed(0)
  })
  await settle()

  /* ---------- the preview names both floors, and the one to serve ---------- */

  await setTool({ kind: 'room', room: 'duplex' })
  await lookAt(MIDDLE, TOP)
  await point(MIDDLE, TOP + 1, false)
  await capture('preview-out-of-reach')
  assert.match(await textOf('quote'), /Étages 4 et 5 .*On entre par l’étage 4 : c’est lui qu’il faut desservir\.$/)
  await checkGhost('ghost-out-of-reach')
  await lookAt(MIDDLE, -1)
  await point(MIDDLE, -1, false)
  assert.match(await textOf('quote'), /Sous-sol 1 .*Jamais en sous-sol\.$/)
  await lookAt(MIDDLE, TOP)
  await point(MIDDLE, TOP, false)
  await capture('preview')
  assert.match(await textOf('quote'), /Étages 3 et 4/)
  assert.doesNotMatch(await textOf('quote'), /desservir/, 'its upper floor needs no elevator')
  await checkGhost('ghost')
  if (isTouch) {
    // Up then down again: with each arrow, all of it stays in sight.
    for (const name of ['ghost-up', 'ghost-down']) {
      await press(name)
      await checkGhost(`${name}-pressed`)
    }
    await press('ghost-confirm')
    assert.equal(await count('quote'), 1, 'the next one is proposed')
  } else await point(MIDDLE, TOP)
  const [built, ...others] = (await state()).duplexes
  assert.deepEqual([built.x, built.floor, others.length], [X, TOP, 0])
  await setTool(undefined)

  /* ---------- both floors are the same room ---------- */

  for (const floor of [TOP + 1, TOP]) {
    await lookAt(MIDDLE, TOP)
    await point(X + 1, floor)
    assert.deepEqual((await state()).selected, { kind: 'room', id: built.id }, `floor ${floor}`)
    if (floor === TOP + 1) {
      await capture('sheet')
      assert.match(await page.locator('[data-test="sheet"] .key-tag').innerText(), /^3-4$/)
      if (isTouch) await press('fold')
      assert.match(await textOf('sheet'), /On entre par l’étage 3 : c’est lui qu’il faut desservir\./)
      await capture('sheet-details')
    }
    await page.evaluate(() => window.testApi.game.select(undefined))
    await settle()
  }

  /* ---------- demolished by its upper floor ---------- */

  await setTool({ kind: 'demolish' })
  await lookAt(MIDDLE, TOP)
  await point(X + 1, TOP + 1)
  assert.match((await page.locator('#ui').innerText()).replace(/\s+/g, ' '), /Duplex.*tages 3 et 4/)
  await capture('demolish')
  if (isTouch) await press('ghost-confirm')
  else await point(X + 1, TOP + 1)
  assert.deepEqual((await state()).duplexes, [])

  assert.deepEqual(errors, [])
  await close()
  console.log(`tall, ${screen}: ok`)
}
