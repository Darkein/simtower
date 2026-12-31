/** Fingers on a phone, then a wheel on a computer: moving, zooming, selecting and building, and never building by accident. */
import assert from 'node:assert/strict'
import type { Page } from '@playwright/test'
import { loadSave, openGame } from '../bench/openGame.ts'

type Point = { x: number; y: number }

/** Without the tutorial, whose card would hide the hall. */
async function startGame(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.setItem('tower-game-settings', JSON.stringify({ hasTutorial: false })))
  await page.reload()
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  await page.evaluate(() => window.testApi.game.newGame('city'))
  await page.waitForFunction(() => window.testApi.game.building.value !== undefined && window.testApi.game.current !== undefined)
  await page.evaluate(() => window.testApi.setSpeed(0))
  await page.waitForTimeout(300)
}

const state = (page: Page) => page.evaluate(() => {
  const { game, view, camera } = window.testApi
  const { rooms, shafts } = game.building.value!
  const placement = view.placement.value
  return {
    rooms: rooms.length, shafts: shafts.map(({ bottom, top }) => top - bottom), x: camera.x, y: camera.y, zoom: camera.zoom, isWhole: view.isWholeTower.value,
    selected: game.ui.selected ? { ...game.ui.selected } : undefined, input: view.input.value,
    placement: placement && { ...placement, command: placement.command && { ...placement.command } }, ghost: view.ghostRect(),
  }
})

/** The zoom of every frame while something moves the view. */
async function recordZooms(page: Page, move: () => Promise<void>): Promise<number[]> {
  await page.evaluate(() => {
    const zooms: number[] = []
    const follow = () => {
      zooms.push(window.testApi.camera.zoom)
      if (window.recordedZooms === zooms) requestAnimationFrame(follow)
    }
    window.recordedZooms = zooms
    follow()
  })
  await move()
  return page.evaluate(() => {
    const zooms = window.recordedZooms!
    window.recordedZooms = undefined
    return zooms
  })
}
/** How many times a move that starts by zooming out turns back. */
function countReturns(zooms: number[]): number {
  let returns = 0
  let direction = -1
  for (const [index, zoom] of zooms.entries()) {
    const change = zoom / (zooms[index - 1] ?? zoom) - 1
    if (Math.abs(change) < 0.0001 || Math.sign(change) === direction) continue
    direction = -direction
    returns++
  }
  return returns
}

declare global {
  interface Window {
    recordedZooms?: number[]
    taps?: number
  }
}

/** A low and wide tower: the labels around the whole of it change the zoom that fits. */
const WIDE_TOWER = 'sauvegardes/avant-2-etoiles.json'

const { page, errors, close } = await openGame('', 'phone')
const session = await page.context().newCDPSession(page)
const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
  session.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ ...point, id })) })

async function drag(from: Point[], to: Point[], steps = 12): Promise<void> {
  await touch('touchStart', from)
  for (let step = 1; step <= steps; step++) {
    await touch('touchMove', from.map(({ x, y }, index) => ({ x: x + ((to[index].x - x) * step) / steps, y: y + ((to[index].y - y) * step) / steps })))
    await page.waitForTimeout(16)
  }
  await touch('touchEnd', [])
  await page.waitForTimeout(600)
}

/** Without a duration, both ends of the tap are sent together: on a slow machine, any wait between them makes it too long. */
async function press(point: Point, durationMs = 0): Promise<void> {
  if (durationMs === 0) await page.touchscreen.tap(point.x, point.y)
  else {
    await touch('touchStart', [point])
    await page.waitForTimeout(durationMs)
    await touch('touchEnd', [])
  }
  await page.waitForTimeout(400)
}

const cell = (x: number, floor: number): Promise<Point> => page.evaluate(([column, row]) => window.testApi.screenOf(column, row), [x, floor])
const setTool = async (tool: Parameters<typeof window.testApi.game.setTool>[0]) => {
  await page.evaluate((value) => window.testApi.game.setTool(value), tool)
  await page.waitForTimeout(400)
}

await startGame(page)
const start = await state(page)

await drag([{ x: 200, y: 300 }], [{ x: 200, y: 420 }])
const moved = await state(page)
assert.ok(Math.abs((start.y - moved.y) * start.zoom - 120) < 12, 'one finger moves the view with it')
assert.equal(moved.rooms, 1)
await drag([{ x: 200, y: 420 }], [{ x: 200, y: 300 }])

await press(await cell(28, 0), 900)
assert.equal((await state(page)).selected, undefined, 'a long press does nothing')
await press(await cell(28, 0))
assert.equal((await state(page)).selected?.kind, 'room', 'a tap selects')
assert.equal((await state(page)).input, 'touch')

await setTool({ kind: 'shaft', shaft: 'standard' })
// The hint of the first elevator holds the view for a moment.
await page.waitForTimeout(1200)
await page.evaluate(() => {
  const { game, view } = window.testApi
  const command = view.placement.value!.command!
  view.centerOn(command.x + 1, game.building.value!.size.basements + 2)
})
await page.waitForTimeout(700)
const proposed = await state(page)
assert.ok(proposed.placement?.canConfirm && proposed.ghost, 'a ghost waits near the middle')
assert.equal(proposed.placement.bottomFloor, 0, 'an elevator starts from the hall')
assert.equal(proposed.shafts.length, 0, 'choosing a tool builds nothing')
const { x, y, width, height } = proposed.ghost
const span = proposed.placement.topFloor - proposed.placement.bottomFloor
await drag([{ x: x + width / 2, y: y + 6 }], [{ x: x + width / 2, y: y + 6 - (height / (span + 1)) * 2 }])
const stretched = await state(page)
assert.equal(stretched.placement!.topFloor - stretched.placement!.bottomFloor, span + 2, 'dragging the top end adds floors')
assert.equal(stretched.shafts.length, 0, 'dragging the ghost builds nothing')
await page.evaluate(() => window.testApi.view.confirmGhost())
await page.waitForTimeout(300)
assert.deepEqual((await state(page)).shafts, [span + 2], 'confirming builds')

const money = () => page.evaluate(() => window.testApi.game.status.value!.money)
const middleOf = async (end: 'top' | 'bottom'): Promise<Point> => {
  const box = (await page.locator(`[data-test="shaft-${end}"]`).boundingBox())!
  assert.ok(box.width >= 44 && box.height >= 44, 'a handle is large enough for a finger')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
const floorPx = height / (span + 1)
const by = ({ x: left, y: top }: Point, floors: number, across = 0): Point => ({ x: left + across, y: top - floors * floorPx })
await page.waitForTimeout(900)
assert.equal((await state(page)).selected?.kind, 'shaft', 'the new lift is chosen and shows its handles')
let paid = await money()
let knob = await middleOf('top')
await drag([knob], [by(knob, -1.2)])
assert.deepEqual((await state(page)).shafts, [span + 1], 'pulling the top down shortens the lift')
assert.equal(await money(), paid + 1_000, 'half of the price of a floor comes back')
await page.evaluate(() => window.testApi.game.command({ type: 'undo' }))
await page.waitForTimeout(300)
assert.deepEqual([(await state(page)).shafts, await money()], [[span + 2], paid], 'undo gives back the same lift at the same price')
knob = await middleOf('top')
await drag([knob], [by(knob, -2)])
paid = await money()
knob = await middleOf('top')
await drag([knob], [by(knob, 1)])
assert.deepEqual((await state(page)).shafts, [span + 1], 'pulling the top up stretches it')
assert.equal(await money(), paid - 2_000)
knob = await middleOf('top')
await Promise.all([touch('touchStart', [knob]), touch('touchMove', [by(knob, 1)]), touch('touchEnd', [])])
await page.waitForFunction((known) => JSON.stringify(window.testApi.game.building.value!.shafts.map(({ bottom, top }) => top - bottom)) === JSON.stringify([known]), span + 2, { timeout: 3000 }).catch(() => assert.fail('a quick flick is built too'))
const speedButton = page.locator('[data-test="speed"]')
await page.evaluate(() => {
  window.taps = 0
  window.addEventListener('click', () => window.taps!++)
})
await page.touchscreen.tap(...(({ x: left, y: top, width: wide, height: tall }) => [left + wide / 2, top + tall / 2] as const)((await speedButton.boundingBox())!))
await page.waitForTimeout(400)
assert.equal(await page.evaluate(() => window.taps), 1, 'a button hears the tap that follows a flick')
await page.evaluate(() => {
  window.testApi.setSpeed(0)
  void window.testApi.game.command({ type: 'undo' })
  window.testApi.game.openPanel(undefined)
  window.testApi.game.select({ kind: 'shaft', id: 0 })
})
await page.waitForTimeout(1200)
knob = await middleOf('top')
const beforePan = await state(page)
await drag([knob], [by(knob, 0.3, 90)])
const panned = await state(page)
assert.deepEqual([panned.shafts, Math.abs((beforePan.x - panned.x) * panned.zoom - 90) < 12], [[span + 1], true], 'sideways, a finger on a handle moves the view')
await drag([panned.x === beforePan.x ? knob : { x: knob.x - 90, y: knob.y }], [{ x: knob.x, y: knob.y }])
knob = await middleOf('top')
await drag([knob, { x: knob.x, y: knob.y + 160 }], [by(knob, 1), { x: knob.x, y: knob.y + 200 }])
assert.deepEqual((await state(page)).shafts, [span + 1], 'a pinch that starts on a handle does not pull it')
await page.evaluate(() => window.testApi.game.select(undefined))
await page.waitForTimeout(400)
assert.equal(await page.locator('[data-test="shaft-top"]').count(), 0, 'without a choice, no handle')
const top = await page.evaluate(() => window.testApi.view.rectOf({ kind: 'shaft', id: 0 })!)
await drag([{ x: top.x + top.width / 2, y: top.y + 4 }], [{ x: top.x + top.width / 2, y: top.y + 120 }])
assert.deepEqual((await state(page)).shafts, [span + 1], 'moving the view never takes a lift along')

await setTool({ kind: 'room', room: 'office' })
await press(await cell(26, 1))
const office = await state(page)
assert.equal(office.placement?.command?.type === 'buildRoom' && office.placement.command.floor, 1, 'a tap places the ghost')
assert.equal(office.rooms, 1)
await drag([{ x: 330, y: 200 }], [{ x: 200, y: 260 }])
assert.equal((await state(page)).rooms, 1, 'moving the view with a tool builds nothing')
const beforeNudge = (await state(page)).placement!.command as { x: number }
await page.evaluate(() => window.testApi.view.nudgeGhost(-1, 0))
await page.waitForTimeout(200)
const nudged = await state(page)
assert.equal((nudged.placement!.command as { x: number }).x, beforeNudge.x - 1, 'an arrow moves the ghost')
await page.evaluate(() => window.testApi.view.confirmGhost())
await page.waitForTimeout(300)
const built = await state(page)
assert.equal(built.rooms, 2)
assert.ok(built.placement, 'the next one is proposed')
await setTool({ kind: 'demolish' })
const officeCell = (nudged.placement!.command as { x: number }).x + 1
await page.evaluate((column) => window.testApi.view.centerOn(column, window.testApi.game.building.value!.size.basements + 1), officeCell)
await page.waitForTimeout(700)
await press(await cell(officeCell, 1))
assert.ok((await state(page)).placement?.target, 'a tap marks what to demolish')
assert.equal((await state(page)).rooms, 2)
await page.evaluate(() => window.testApi.view.confirmGhost())
await page.waitForTimeout(300)
assert.equal((await state(page)).rooms, 1)
await page.evaluate(() => window.testApi.game.openPanel(undefined))
await page.waitForTimeout(400)

await drag([{ x: 195, y: 250 }, { x: 195, y: 550 }], [{ x: 195, y: 385 }, { x: 195, y: 415 }], 30)
await page.waitForTimeout(700)
const far = await state(page)
assert.ok(far.isWhole, `pinching shows the whole tower, zoom ${far.zoom}`)
await drag([{ x: 195, y: 385 }, { x: 195, y: 415 }], [{ x: 195, y: 250 }, { x: 195, y: 550 }], 30)
await page.waitForTimeout(700)
const close3 = await state(page)
assert.ok(Math.abs(close3.zoom * 3 - Math.round(close3.zoom * 3)) < 0.001, `zoom settles on whole device pixels, ${close3.zoom}`)
assert.equal(close3.selected, undefined, 'a pinch selects nothing')

await page.setViewportSize({ width: 360, height: 645 })
await loadSave(page, WIDE_TOWER)
await page.waitForTimeout(1000)
const fingers = (gap: number): Point[] => [{ x: 180, y: 300 - gap / 2 }, { x: 180, y: 300 + gap / 2 }]
async function spreadFingers(from: number, to: number): Promise<void> {
  for (let step = 1; step <= 40; step++) {
    await touch('touchMove', fingers(from + ((to - from) * step) / 40))
    await page.waitForTimeout(16)
  }
}
const pinchedOut = await recordZooms(page, async () => {
  await touch('touchStart', fingers(440))
  await spreadFingers(440, 140)
  await spreadFingers(140, 40)
  await page.waitForTimeout(400)
})
assert.equal(countReturns(pinchedOut), 0, 'under the fingers, the zoom never goes back by itself')
const released = await recordZooms(page, async () => {
  await touch('touchEnd', [])
  await page.waitForTimeout(1500)
})
assert.equal(countReturns(released), 0, 'the view settles once')
assert.ok((await state(page)).isWhole, 'pinching past the smallest zoom shows the whole tower')
await page.evaluate(() => window.testApi.view.zoomBy(1))
await page.waitForTimeout(900)
const overview = await state(page)
assert.ok(Math.abs(overview.zoom * 3 - 0.5) < 0.001 && !overview.isWhole, `one step before the whole tower, ${overview.zoom}`)
await drag(fingers(200), fingers(190))
assert.equal((await state(page)).zoom, overview.zoom, 'the view stays on this step')
await drag(fingers(200), fingers(400))
assert.ok(Math.abs((await state(page)).zoom * 3 - 1) < 0.001, 'spreading the fingers goes to the next one')
await close()
assert.deepEqual(errors, [])

const desktop = await openGame()
await startGame(desktop.page)
await desktop.page.mouse.move(700, 500)
const under = () => desktop.page.evaluate(() => window.testApi.camera.x + 700 / window.testApi.camera.zoom)
const before = await under()
for (let notch = 0; notch < 3; notch++) {
  await desktop.page.mouse.wheel(0, -120)
  await desktop.page.waitForTimeout(40)
}
await desktop.page.waitForTimeout(700)
const wheeled = await state(desktop.page)
assert.ok(wheeled.zoom > 1 && Number.isInteger(wheeled.zoom), `the wheel settles on a crisp step, ${wheeled.zoom}`)
assert.ok(Math.abs((await under()) - before) < 2, 'the point under the mouse stays there')
/** Events that follow each other: [deltaY, deltaX, the older measure, ctrlKey]. Chrome only sends its own ones here. */
type Turn = [deltaY: number, deltaX: number, wheelDeltaY: number, ctrlKey?: boolean]
const turn = async (turns: Turn[], gap = 12) => {
  const placeOf = async () => {
    const { x, y, zoom } = await state(desktop.page)
    return { x, y, zoom }
  }
  await desktop.page.waitForTimeout(700)
  const from = await placeOf()
  const [zooms, corners] = await desktop.page.evaluate(async ([sent, wait]) => {
    const { camera } = window.testApi
    const canvas = document.querySelector('canvas')!
    const seen: [number[], string[]] = [[], []]
    for (const [deltaY, deltaX, wheelDeltaY, ctrlKey = false] of sent) {
      const event = new WheelEvent('wheel', { deltaY, deltaX, ctrlKey, clientX: 700, clientY: 500, cancelable: true, bubbles: true })
      Object.defineProperty(event, 'wheelDeltaY', { value: wheelDeltaY })
      canvas.dispatchEvent(event)
      seen[0].push(camera.zoom)
      // What stays under the mouse only changes when the view is moved.
      seen[1].push(`${Math.round(camera.x + 700 / camera.zoom)} ${Math.round(camera.y + 500 / camera.zoom)}`)
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
    return seen
  }, [turns, gap] as const)
  return { from, zooms, corners: new Set(corners).size }
}
const mac = (tenths: number): Turn => {
  const ticks = Math.ceil((tenths / 10) * 65536) / 65536
  return [-ticks * 40, 0, Math.trunc(ticks * 120)]
}
const free = await turn([1, 1, 2, 3, 6, 11, 18, 25, 14, 6, 2, 1].map(mac))
assert.ok(free.zooms.at(-1)! > free.from.zoom * 1.3, 'a wheel that spins freely zooms')
assert.equal(free.corners, 1, 'and never moves the view')
await turn([[120, 0, -120], [120, 0, -120], [120, 0, -120]], 100)
const glide = await turn([3, 9, 20, 44, 70, 61, 40, 24, 12, 5, 2, 1].map((delta, index): Turn => [delta, index % 3, -delta * 3]))
assert.deepEqual([...new Set(glide.zooms)], [glide.from.zoom], 'two fingers never zoom, however fast')
assert.ok(glide.corners > 6, 'they move the view')
// Chrome gives a whole notch to each event of a pinch.
const pinched = await turn([-1.2, -3.3, -6.1, -9.4, -7.2, -3.1].map((delta): Turn => [delta, 0, 120, true]))
assert.ok(pinched.zooms.at(-1)! > pinched.from.zoom * 1.2 && pinched.corners === 1, 'a pinch on a trackpad zooms')
assert.ok(pinched.zooms.at(-1)! < pinched.from.zoom * 1.6, 'as much as the fingers spread')
await loadSave(desktop.page, WIDE_TOWER)
await desktop.page.waitForTimeout(1000)
const wheeledOut = await recordZooms(desktop.page, async () => {
  for (let notch = 0; notch < 14; notch++) {
    await desktop.page.mouse.wheel(0, 120)
    await desktop.page.waitForTimeout(notch % 2 ? 60 : 240)
  }
  await desktop.page.waitForTimeout(700)
})
// The tower fits a little larger once the panels leave it more room.
assert.ok(countReturns(wheeledOut) <= 1, 'the wheel does not make the zoom go back and forth')
assert.ok((await state(desktop.page)).isWhole)
await desktop.page.evaluate(() => window.testApi.setSpeed(0))
await desktop.page.waitForTimeout(3500)
const paused = await desktop.page.screenshot()
await desktop.page.waitForTimeout(500)
assert.ok(paused.equals(await desktop.page.screenshot()), 'in pause, the outside stands still too')
await desktop.close()
assert.deepEqual(desktop.errors, [])
console.log('touch and wheel: everything passed')
