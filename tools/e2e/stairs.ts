/** Stairs in front of the rooms, with the mouse then with a finger: stacking, choosing and demolishing each. Then a café that takes the price of its neighbour. */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { openGame } from '../bench/openGame.ts'

const { CAPTURES } = process.env
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true })
/** The office, the first café and the stack stand there. */
const COLUMN = 24
const FLIGHT_X = COLUMN + 1
const CAFE_FLOOR = 1
const CAFE_WIDTH = 4
const SCREENS = {
  desktop: { width: 1366, height: 768 },
  phone: { width: 360, height: 645 },
  landscape: { width: 844, height: 390 },
}

async function startGame(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.setItem('tower-game-settings', JSON.stringify({ hasTutorial: false })))
  await page.reload()
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  await page.evaluate(() => window.testApi.game.newGame('city'))
  await page.waitForFunction(() => window.testApi.game.building.value !== undefined && window.testApi.game.current !== undefined)
  await page.evaluate(async ([x, floor]) => {
    const { game, setSpeed } = window.testApi
    setSpeed(0)
    await game.command({ type: 'buildRoom', room: 'cafe', x, floor })
    await game.command({ type: 'buildRoom', room: 'office', x, floor: floor + 1 })
  }, [COLUMN, CAFE_FLOOR] as const)
}

for (const [screen, size] of Object.entries(SCREENS)) {
  const isTouch = screen !== 'desktop'
  const { page, errors, close } = await openGame('', isTouch ? 'phone' : 'desktop')
  await page.setViewportSize(size)
  await startGame(page)

  const settle = () => page.waitForTimeout(700)
  const part = (name: string) => page.locator(`[data-test="${name}"]`).first()
  const capture = async (name: string) => CAPTURES && page.screenshot({ path: `${CAPTURES}/${screen}-${name}.png` })
  const pressPart = async (name: string) => {
    await (isTouch ? part(name).tap() : part(name).click())
    await settle()
  }
  const lookAt = async (floor: number) => {
    await page.evaluate(([x, height]) => window.testApi.view.centerOn(x, window.testApi.game.building.value!.size.basements + height), [FLIGHT_X + 1, floor] as const)
    await settle()
  }
  const pointOf = (x: number, floor: number) => page.evaluate(([cell, height]) => window.testApi.screenOf(cell, height), [x, floor] as const)
  const pressAt = async ({ x, y }: { x: number; y: number }) => {
    await (isTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y))
    await settle()
  }
  const press = async (x: number, floor: number) => pressAt(await pointOf(x, floor))
  const setTool = async (tool: Parameters<typeof window.testApi.game.setTool>[0]) => {
    await page.evaluate((one) => {
      window.testApi.game.openPanel(one && 'build')
      window.testApi.game.setTool(one)
    }, tool)
    await settle()
  }
  const state = () => page.evaluate(() => {
    const { stairs, rooms, size } = window.testApi.game.building.value!
    const { selected, hint } = window.testApi.game.ui
    return {
      flights: stairs.map(({ x, bottom }) => [x, bottom - size.basements]), cafes: rooms.filter(({ type }) => type === 'cafe'), rooms: rooms.length,
      selected: selected && { ...selected }, marked: (window.testApi.view.placement.value?.target ?? hint?.target)?.kind,
    }
  })
  const chosenPrice = () => page.locator('[data-test="price"] [aria-pressed="true"]').getAttribute('data-test')

  // A stack that passes in front of a café and of an office. The mouse points one cell beside.
  await lookAt(1)
  await setTool({ kind: 'stairs' })
  await press(FLIGHT_X + 1, 0)
  if (isTouch) for (let flight = 0; flight < 3; flight++) await pressPart('ghost-confirm')
  else for (const [x, floor] of [[FLIGHT_X + 2, 1], [FLIGHT_X, 2]]) await press(x, floor)
  assert.deepEqual((await state()).flights, [[FLIGHT_X, 0], [FLIGHT_X, 1], [FLIGHT_X, 2]], 'three flights, one above the other')
  assert.equal((await state()).rooms, 3, 'the rooms behind are still there')
  await capture('stack-tool')
  const fourth = await pointOf(FLIGHT_X + 1, 3)
  await (isTouch ? page.touchscreen.tap(fourth.x, fourth.y) : page.mouse.move(fourth.x, fourth.y))
  await settle()
  assert.match(await part('quote').innerText(), /3 volées d’escalier au plus/, 'a fourth flight says that nobody would come')
  await capture('fourth-flight')
  await setTool(undefined)

  for (const [flight, floor] of [CAFE_FLOOR, CAFE_FLOOR + 1].entries()) {
    await lookAt(1)
    const kinds: (string | undefined)[] = []
    // The sheet moves the view: the finger and the mouse stay where they are.
    const point = await pointOf(FLIGHT_X + 0.5, floor)
    for (let time = 0; time < 3; time++) {
      await pressAt(point)
      const { selected } = await state()
      kinds.push(selected?.kind)
      if (time === 1) {
        assert.equal(selected?.id, flight + 1, 'a level gives the flight that leaves from it')
        await capture(`stairs-sheet-${floor}`)
      }
    }
    assert.deepEqual(kinds, ['room', 'stairs', 'room'])
    await page.evaluate(() => window.testApi.game.select(undefined))
    await settle()
  }

  await setTool({ kind: 'demolish' })
  await lookAt(1)
  await press(FLIGHT_X + 0.5, CAFE_FLOOR)
  assert.equal((await state()).marked, 'stairs', 'what is in front goes first')
  await capture('demolish')
  if (isTouch) await pressPart('ghost-confirm')
  else await press(FLIGHT_X + 0.5, CAFE_FLOOR)
  assert.deepEqual((await state()).flights, [[FLIGHT_X, 0], [FLIGHT_X, 2]], 'only the middle flight goes')
  assert.equal((await state()).rooms, 3)

  // A second café, beside one at a high price.
  await setTool(undefined)
  const [{ id: first }] = (await state()).cafes
  await page.evaluate((room) => window.testApi.game.command({ type: 'setPrice', room, price: 'high' }), first)
  await setTool({ kind: 'room', room: 'cafe' })
  await lookAt(1)
  await press(COLUMN + CAFE_WIDTH * 1.5, CAFE_FLOOR)
  if (isTouch) await pressPart('ghost-confirm')
  await setTool(undefined)
  const [, second] = (await state()).cafes
  assert.deepEqual([second.x, second.isOpenLeft], [COLUMN + CAFE_WIDTH, true], 'no wall between the two cafés')
  await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), second.id)
  await part('sheet').waitFor()
  await settle()
  assert.equal(await chosenPrice(), 'choose-high', 'it takes the price of its neighbour')
  assert.match(await part('linked-price').innerText(), isTouch ? /^Prix des 2$/ : /^Même prix pour les 2\scafés reliés\.$/)
  const isInSight = await part('linked-price').evaluate((line) => {
    const { x, bottom } = line.getBoundingClientRect()
    return line.contains(document.elementFromPoint(x + 2, bottom - 2))
  })
  assert.ok(isInSight, 'without unfolding nor scrolling the sheet')
  await capture('linked-price')
  await pressPart('choose-low')
  await page.evaluate((id) => window.testApi.game.select({ kind: 'room', id }), first)
  await settle()
  assert.equal(await chosenPrice(), 'choose-low', 'one price for both')

  assert.deepEqual(errors, [])
  await close()
  console.log(screen, 'passed')
}
