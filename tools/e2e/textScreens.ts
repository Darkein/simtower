/** How to reach each screen of the game, chapter by chapter. Each `show` measures one. */
import { ROOMS } from '../../src/data/catalog.ts'
import { FEAT_ROOMS } from '../../src/data/feats.ts'
import { GUIDE_STEPS, NOVELTIES } from '../../src/data/guide.ts'
import { PLACE_IDS } from '../../src/data/places.ts'
import { TICKS_PER_DAY, at } from '../../src/sim/time.ts'
import type { GameEvent } from '../../src/sim/world.ts'
import { RoomFlag } from '../../src/worker/protocol.ts'
import type { Stage } from './textStage.ts'
import {
  ANGRY_STAFF, BESIDE_RUBBLE, CONFLICTS, DESERT, DESERT_QUOTES, DESERT_ROOMS, FEATS_UNDER_WAY, FIND, FIRST_ROOM, guideFake, HALL_ID, HALL_WITH_QUEUE, HEAP, INCIDENTS, LONG_SHAFT, MONEY, noteFake, poorFake, REPAIRS, RICH, ROOM, ROOMS_TO_OPEN, RUBBLE_QUOTE, STAFF, starFake, STRIKES, troubledFake, WISHES, type Fake,
} from './textValues.ts'

/** The same tower, with everything wrong, then without money either. */
interface Trouble { troubled: Fake; poor: Fake }

export async function visitEveryScreen(stage: Stage, save: string): Promise<void> {
  await visitTitle(stage)
  await visitGuide(stage)
  const trouble = await openRichTower(stage, save)
  await visitTower(stage, trouble)
  await visitGoals(stage, trouble)
  await visitBuilding(stage, trouble)
  await visitSheets(stage, trouble)
  await visitPulledLift(stage)
  await visitDesert(stage)
  await visitRubble(stage)
  await visitPanels(stage, trouble)
  await visitWholeTower(stage, trouble)
  await visitDialogs(stage, trouble)
  await visitNotices(stage)
  await visitArrivals(stage, trouble)
  await visitCelebrations(stage, trouble)
  await visitTitleWithSaves(stage)
  await visitNews(stage)
}

async function visitTitle({ page, isTouch, isPhone, show, press }: Stage): Promise<void> {
  let letPicturesGo = () => {}
  const pictures = new Promise<void>((resolve) => (letPicturesGo = resolve))
  await page.route(/\/art\//, async (route) => {
    await pictures
    await route.continue()
  })
  await page.reload()
  await page.waitForFunction(() => window.testApi !== undefined)
  await show('loading')
  await page.evaluate(() => (window.testApi.view.loadError.value = true))
  await show('loading-failed')
  await page.evaluate(() => (window.testApi.view.loadError.value = false))
  letPicturesGo()
  await page.waitForFunction(() => window.testApi.view.loadProgress.value === 1)
  await page.unrouteAll({ behavior: 'ignoreErrors' })

  if (!isTouch) await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt')))
  await show('title-first')
  if (isTouch) {
    await press('install')
    await show('title-install')
  }
  for (const place of isPhone ? PLACE_IDS.slice(1) : []) {
    await press(`about-${place}`)
    await show(`title-${place}`)
  }
  await press('choose-demanding')
  await show('title-demanding')
  await page.evaluate(() => (window.testApi.game.ui.isSaveDamaged = true))
  await show('title-damaged')
}

/** Odette, from the empty ground. */
async function visitGuide({ page, isPhone, show, press, fake, clear, openPanel, select, installFakes }: Stage): Promise<void> {
  async function showGuide(name: string, status: Fake): Promise<void> {
    await fake(status)
    await show(name)
    if (!isPhone) return
    await press('odette')
    await show(`${name}-unfolded`)
    await press('fold-odette')
  }
  await installFakes()
  await press('new-city')
  await page.waitForFunction(() => window.testApi.game.status.value !== undefined)
  await showGuide('guide-1-lift', guideFake('lift'))
  await openPanel('build')
  await show('guide-1-lift-drawer')
  await press('build-standard')
  await show('guide-1-lift-placed', true)
  await clear()

  await page.evaluate(async () => {
    const { game } = window.testApi
    const { x } = game.building.value!.rooms[0]
    await game.command({ type: 'buildShaft', kind: 'standard', x: x - 2, bottom: 0, top: 4, cars: 2 })
    await game.command({ type: 'buildRoom', room: 'office', x: x - 6, floor: 1 })
    await game.command({ type: 'buildRoom', room: 'cafe', x: x - 6, floor: 0 })
    for (let column = 0; column < 56 && game.building.value!.stairs.length === 0; column++) {
      const stairs = { type: 'buildStairs', x: column, floor: 0 } as const
      if (!(await game.quote(stairs)).error) await game.command(stairs)
    }
  })
  for (const [index, { name }] of GUIDE_STEPS.entries()) if (name !== 'lift') await showGuide(`guide-${index + 1}-${name}`, guideFake(name))
  await page.evaluate(() => {
    const { game } = window.testApi
    const { rooms } = game.building.value!
    game.building.value = { ...game.building.value!, rooms: rooms.map((room) => (room.type === 'cafe' ? { ...room, type: 'bakery' } : room)) }
  })
  await showGuide('guide-4-bakery', guideFake('cafe'))
  await showGuide('guide-stranded', guideFake('tenants', { strandedFloor: 12 }))
  for (const note of NOVELTIES) await showGuide(`guide-note-${note}`, noteFake(note))
  await fake(guideFake('star'))
  await select('room', FIRST_ROOM.id)
  await show('guide-beside-sheet')
  await clear()

  await fake({ guide: undefined })
  await select('stairs', 0)
  await show('stairs')
  await press('demolish-selected')
  await show('stairs-demolish')
  await clear()
}

async function openRichTower({ page, show }: Stage, save: string): Promise<Trouble> {
  await page.evaluate((text) => window.testApi.game.importText(text), save)
  await page.waitForFunction((money) => window.testApi.game.status.value?.money === money, MONEY)
  await show('tower-opened-again')
  await page.evaluate(() => (window.testApi.game.ui.isBack = false))
  const troubled = troubledFake(await page.evaluate(() => [...window.testApi.game.status.value!.roomLooks]))
  return { troubled, poor: poorFake(troubled) }
}

async function visitTower({ page, show, fake }: Stage, { troubled, poor }: Trouble): Promise<void> {
  const NIGHT_TICKS = 15 * 60
  const showSpeed = (speed: number) => page.evaluate((value) => (window.testApi.game.ui.speed = value), speed)
  const { tick } = await page.evaluate(() => window.testApi.state())
  await fake(RICH)
  await show('tower')
  await fake({ ...RICH, tick: tick + NIGHT_TICKS })
  await show('tower-night')
  await showSpeed(6)
  await fake(troubled)
  await show('tower-problems')
  await fake(poor)
  await show('tower-in-debt')
  await showSpeed(0)
  await fake({ ...RICH, canTakeLoan: true, season: 'high' })
  await show('tower-loan')
}

async function visitGoals({ page, isPhone, show, press, fake, clear, openPanel }: Stage, { poor }: Trouble): Promise<void> {
  await fake(poor)
  await openPanel('goals')
  await show('goals')
  if (!isPhone) {
    await fake({ ...RICH, ...starFake(4) })
    await show('goals-star')
    await clear()
    await press('toggle-plan')
    await show('plan-closed')
    await press('toggle-plan')
    return
  }
  await press('fold')
  await show('goals-unfolded')
  await fake({ ...RICH, ...starFake(4) })
  await show('goals-star')
  await clear()
  await press('open-plan')
  await show('plan')
  await press('open-plan')
  await page.evaluate(() => window.testApi.game.setSpeed(1))
  await press('speed')
  await show('speeds')
  await press('speed-0')
}

async function visitBuilding(stage: Stage, { troubled, poor }: Trouble): Promise<void> {
  const { page, isPhone, settle, show, press, fake, clear, openPanel, touch, findRoom } = stage
  await fake(RICH)
  await openPanel('build')
  for (const family of ['move', 'rental', 'client', 'service', 'project']) {
    await press(`tab-${family}`)
    await show(`build-${family}`)
  }
  const unlocked = await page.evaluate(() => window.testApi.game.status.value!.unlocked)
  const withoutFeats: Fake = { ...RICH, star: 4, feats: FEATS_UNDER_WAY, unlocked: unlocked.filter((type) => !FEAT_ROOMS.some((room) => room === type)) }
  await fake({ ...poor, ...starFake(1), feats: FEATS_UNDER_WAY, unlocked: ['hall', 'janitor', 'garden', 'office', 'apartment', 'studio', 'hotelRoom', 'cafe', 'bakery', 'shop'] })
  for (const family of ['move', 'rental', 'client', 'project']) {
    await press(`tab-${family}`)
    await show(`build-${family}-locked`)
  }
  if (isPhone) {
    await press('fold')
    await show('build-large-locked')
    await fake(RICH)
    await show('build-large')
    await press('tab-client')
    await fake(withoutFeats)
    await show('build-large-feats')
    await press('fold')
  }
  await press('tab-client')
  await fake(withoutFeats)
  await show('build-client-feats')
  await fake(RICH)

  /** A finger moves a ghost with the arrows; a mouse shows it where it is. */
  async function place(tab: string, tool: string, name: string): Promise<void> {
    await press(`tab-${tab}`)
    await press(`build-${tool}`)
    await page.evaluate(() => window.testApi.view.placeGhost())
    await settle()
    const free = await page.evaluate(() => window.testApi.view.placement.value)
    if (!isPhone && free) {
      await page.evaluate(() => window.testApi.view.cancelGhost())
      const { x } = free.command as { x: number }
      const point = await page.evaluate(([column, floor]) => window.testApi.screenOf(column, floor), [x + 1, free.bottomFloor] as const)
      await page.mouse.move(point.x, point.y)
    }
    await show(name, true)
  }
  await place('client', 'restaurant', 'place-price')
  await page.evaluate(() => (window.testApi.game.ui.link = { side: 'below', price: 'high' }))
  await show('place-linked', true)
  const [, wish] = WISHES
  await page.evaluate(([base, request]) => {
    const { game, view } = window.testApi
    const floor = view.placement.value?.bottomFloor ?? Number(/\d+/.exec(game.ui.hint!.text)![0])
    window.showStatus({ ...base, requests: [{ ...request, level: floor + game.building.value!.size.basements }] })
  }, [RICH, wish] as const)
  await show('place-linked-answer', true)
  await fake(RICH)
  await page.evaluate(() => {
    const { game, view } = window.testApi
    if (view.placement.value) view.placement.value = { ...view.placement.value, isOutOfReach: true }
    if (game.ui.hint) game.ui.hint.isOutOfReach = true
  })
  await show('place-out-of-reach', true)
  const takeServiceLift = await addServiceLift(page)
  await show('place-staff-only', true)
  await takeServiceLift()
  if (isPhone) await page.evaluate(() => window.testApi.view.placeGhost(window.testApi.game.building.value!.rooms[0].x + 2, 0))
  else {
    const hall = await findRoom(0)
    await page.mouse.move(hall.x, hall.y)
  }
  await show('place-refused', true)
  await press('build-restaurant')
  await place('rental', 'duplex', 'place-tall')
  await page.evaluate(() => {
    const { game, view } = window.testApi
    const text = 'Étages 78 et 79 : 1 234 000 €'
    if (view.placement.value) view.placement.value = { ...view.placement.value, error: undefined, canConfirm: true, isOutOfReach: true, text }
    if (game.ui.hint) Object.assign(game.ui.hint, { isError: false, isOutOfReach: true, text })
  })
  await show('place-tall-out-of-reach', true)
  await press('build-duplex')
  for (const type of FEAT_ROOMS) {
    await place('client', type, `place-${type}`)
    await press(`build-${type}`)
  }
  await place('move', 'standard', 'place-lift')
  await place('move', 'stairs', 'place-stairs')
  await press('build-stairs')
  await fake({ ...RICH, roomLooks: troubled.roomLooks!.map((look) => look | RoomFlag.Unreachable) })
  await place('move', 'service', 'place-service-refused')
  await page.evaluate(() => {
    const { game, view } = window.testApi
    const text = 'Rez-de-chaussée à étage 14 : 108 000 €'
    if (view.placement.value) view.placement.value = { ...view.placement.value, error: undefined, canConfirm: true, text }
    if (game.ui.hint) Object.assign(game.ui.hint, { isError: false, text })
  })
  await show('place-service', true)
  await press('build-service')
  await fake(RICH)
  await press('demolish')
  await show('demolish')
  await touch(await findRoom(ROOM.id))
  await show('demolish-chosen')
  await clear()
}

/** A service elevator beside every floor, only in what the interface sees. Returns the way to take it back. */
async function addServiceLift(page: Stage['page']): Promise<() => Promise<void>> {
  await page.evaluate(() => {
    const { building } = window.testApi.game
    const { shafts, spans } = building.value!
    building.value = { ...building.value!, shafts: [...shafts, { ...shafts[0], id: shafts.length, kind: 'service', served: spans.map(() => true) }] }
  })
  return () => page.evaluate(() => {
    const { building } = window.testApi.game
    building.value = { ...building.value!, shafts: building.value!.shafts.slice(0, -1) }
  })
}

/** Only in what the interface sees: at the price of its neighbour, the room of the sheets would no longer lead to the floor above, where all the others are. */
async function leaveOneWayUp(page: Stage['page'], id: number): Promise<() => Promise<void>> {
  const real = await page.evaluateHandle(() => window.testApi.game.building.value!)
  await page.evaluate((lone) => {
    const { building } = window.testApi.game
    const { rooms, size: { basements } } = building.value!
    const office = (index: number, column: number, floor: number, price: 'normal' | 'high') => ({ id: index, type: 'office' as const, x: column * 4, level: basements + floor, price, isOpenLeft: false })
    const [below, beside, own, above] = [office(1, 1, 0, 'high'), office(2, 1, 1, 'high'), office(lone, 2, 1, 'normal'), office(lone + 1, 2, 2, 'normal')]
    const others = rooms.filter(({ id: other }) => other > lone + 1).map((room) => ({ ...room, type: 'apartment' as const, level: basements + 2 }))
    const stairs = [below, own].map(({ id: room, x, level }) => ({ room, x, bottom: level, type: 'office' as const }))
    building.value = { ...building.value!, shafts: [], stairs: [], rooms: [below, beside, own, above, ...others], innerStairs: stairs }
  }, id)
  return () => page.evaluate((view) => void (window.testApi.game.building.value = view), real)
}

/** What is selected in the tower. */
async function visitSheets({ page, isPhone, settle, show, press, fake, clear, select }: Stage, { troubled, poor }: Trouble): Promise<void> {
  async function showSheet(name: string, kind: 'room' | 'shaft', id: number, status: Fake): Promise<void> {
    await clear()
    await fake(status)
    await select(kind, id)
    await show(name)
    if (!isPhone) return
    const hidden = await page.evaluate(() => [...document.querySelectorAll('.body.still')].map(({ scrollHeight, clientHeight }) => scrollHeight - clientHeight))
    if (hidden.length !== 1 || hidden[0] > 0) throw new Error(`${name}: the folded sheet hides ${hidden} px`)
    await press('fold')
    await show(`${name}-unfolded`)
  }
  for (const [type, details] of ROOMS_TO_OPEN) await showSheet(`room-${type}`, 'room', ROOM.id, { ...RICH, detail: { ...ROOM, type, ...details } })
  const day = Math.floor((await page.evaluate(() => window.testApi.state())).tick / TICKS_PER_DAY)
  await showSheet('room-cinema-show', 'room', ROOM.id, { ...RICH, tick: day * TICKS_PER_DAY + at(ROOMS.cinema.openings[0][1]), detail: { ...ROOM, type: 'cinema', floor: 0, mood: undefined, factors: [], missing: [], audience: undefined, seats: 110, usualSeats: 110, takenSeats: 98 } })
  await showSheet('room-reception', 'room', HALL_ID, { ...RICH, detail: HALL_WITH_QUEUE })
  await showSheet('room-reception-strikes', 'room', HALL_ID, { ...RICH, staff: ANGRY_STAFF, requests: STRIKES, detail: HALL_WITH_QUEUE })
  await showSheet('room-incident', 'room', ROOM.id, { ...poor, detail: { ...ROOM, isReachable: false, closedMinutes: 700 } })
  await press('demolish-selected')
  await show('room-demolish')
  const giveTowerBack = await leaveOneWayUp(page, ROOM.id)
  await showSheet('room-linked', 'room', ROOM.id, { ...RICH, detail: { ...ROOM, linkedRooms: 5 } })
  await press('choose-high')
  await show('room-price-doubt')
  await press('demolish-selected')
  await show('room-demolish-cut-off')
  if (isPhone) {
    await press('fold')
    await press('choose-high')
    await show('room-price-doubt-short')
  }
  await giveTowerBack()
  await showSheet('room-technician', 'room', ROOM.id, { ...RICH, requests: [REPAIRS[1]], detail: { ...ROOM, closedMinutes: 90 } })
  const takeServiceLift = await addServiceLift(page)
  await showSheet('room-staff-only', 'room', ROOM.id, { ...RICH, detail: { ...ROOM, isReachable: false } })
  await takeServiceLift()

  const [LIFT, EXPRESS, LIFT_TO_SHORTEN] = [0, 1, 8]
  await showSheet('lift', 'shaft', LIFT, { ...RICH, detail: LONG_SHAFT })
  await page.evaluate((shaft) => {
    window.testApi.game.ui.advice = { shaft, kind: 'eveningDown', cost: 0, currentMinutes: 12.3, expectedMinutes: 10.1, command: { type: 'configureShaft', shaft, cars: 8 } }
  }, LIFT)
  await show('lift-advice', true)
  await press('demolish-selected')
  await show('lift-demolish')
  await showSheet('lift-broken', 'shaft', LIFT, { ...troubled, detail: { ...LONG_SHAFT, brokenCars: 1 } })
  await showSheet('lift-technician', 'shaft', LIFT, { ...troubled, requests: [{ ...INCIDENTS[0], repair: 'planned' }], detail: { ...LONG_SHAFT, brokenCars: 1 } })
  await showSheet('lift-service', 'shaft', LIFT, { ...RICH, detail: { ...LONG_SHAFT, shaftKind: 'service' } })
  await showSheet('lift-express', 'shaft', EXPRESS, { ...RICH, detail: LONG_SHAFT })
  await clear()
  await fake(RICH)
  await select('shaft', LIFT_TO_SHORTEN)
  await settle()
  if (isPhone) await press('fold')
  await press('move-top-down')
  await show('lift-shortened')
  await clear()
}

/** The label beside an end of a lift that is pulled. */
async function visitPulledLift({ page, show, clear, select, waitForView }: Stage): Promise<void> {
  const pull = (details: object) => page.evaluate((change) => {
    const { view, game } = window.testApi
    const { shafts, size: { basements } } = game.building.value!
    const [{ id, bottom, top }] = shafts
    view.ghostRect = () => view.rectOf({ kind: 'shaft', id })
    view.pulledShaft.value = { shaft: id, end: 'top', bottom: bottom - basements, top: top - basements, isChanged: true, isWithoutHall: false, cost: -123_000, cutOffRooms: 0, ...change }
  }, details)
  await select('shaft', 0)
  await waitForView()
  await page.evaluate(() => {
    const [{ x, top }] = window.testApi.game.building.value!.shafts
    window.testApi.view.centerOn(x, top)
  })
  await pull({})
  await show('pull-refund')
  await pull({ cost: 1_234_000, error: 'not-enough-money', isWithoutHall: true, limit: 'Un ascenseur a 30 étages au plus.' })
  await show('pull-refused')
  await pull({ cutOffRooms: 123, isConfirming: true })
  await show('pull-question')
  await page.evaluate(() => {
    const { view } = window.testApi
    view.pulledShaft.value = undefined
    // Back to the real one, under the one of the test.
    Reflect.deleteProperty(view, 'ghostRect')
  })
  await clear()
}

/** The cold, the ground and the basement, in what the interface receives. */
async function visitDesert({ page, isPhone, settle, show, press, fake, clear, openPanel, select, waitForView }: Stage): Promise<void> {
  await fake(DESERT)
  await openPanel('views')
  await page.evaluate(() => window.testApi.game.setOverlay('cool'))
  await show('view-cool')
  await clear()
  for (const [type, details] of DESERT_ROOMS) {
    await fake({ ...DESERT, detail: { ...ROOM, type, ...details }, ...(type === 'cooling' && { roomLooks: new Uint16Array(ROOM.id + 1).fill(RoomFlag.Stopped) }) })
    await select('room', ROOM.id)
    await show(`desert-${type}`)
    if (isPhone) {
      await press('fold')
      await show(`desert-${type}-unfolded`)
    }
    await clear()
  }
  const unlocked = await page.evaluate(() => window.testApi.game.status.value!.unlocked)
  await fake({ ...DESERT, unlocked: [...unlocked, 'cooling', 'foundation'] })
  await openPanel('build')
  await press('tab-service')
  await show('desert-build', true)
  await waitForView()
  for (const [tool, quoted] of Object.entries(DESERT_QUOTES)) {
    await press(`tab-${tool === 'cooling' ? 'service' : 'client'}`)
    await press(`build-${tool}`)
    await waitForView()
    await page.evaluate(() => window.testApi.view.placeGhost())
    await settle()
    if (!isPhone) {
      await page.evaluate(() => window.testApi.view.cancelGhost())
      await page.mouse.move(380, 280)
      await page.mouse.move(400, 300, { steps: 3 })
      await settle()
    }
    await page.evaluate((quote) => {
      const { game, view } = window.testApi
      const text = 'Sous-sols 4 et 3 : 100 000 €'
      game.ui.quoted = quote
      if (view.placement.value) view.placement.value = { ...view.placement.value, error: undefined, canConfirm: true, isOutOfReach: false, text }
      if (game.ui.hint) Object.assign(game.ui.hint, { isError: false, isOutOfReach: false, text })
    }, quoted)
    await show(`desert-quote-${tool}`, true)
  }
  await page.evaluate(() => (window.testApi.game.ui.quoted = { cost: 0, error: 'needs-foundation', cutOffRooms: 0 }))
  await show('desert-too-high', true)
  await clear()
}

/** Heaps and finds, in a tower that has none: the words are the same everywhere. */
async function visitRubble({ page, isTouch, isPhone, settle, show, press, fake, clear, openPanel, select, waitForView }: Stage): Promise<void> {
  await fake({ detail: { ...ROOM, ...BESIDE_RUBBLE } })
  await select('room', ROOM.id)
  await show('beside-rubble')
  if (isPhone) {
    await press('fold')
    await show('beside-rubble-unfolded')
  }
  await clear()
  await fake(FIND)
  await select('heap', HEAP.id)
  await show('find')
  await clear()

  await openPanel('build')
  await press('demolish')
  await show('demolish-nothing')
  await waitForView()
  for (const find of [undefined, 'fireplace'] as const) {
    const at = await page.evaluate(([heap, kind]) => {
      const { game, view } = window.testApi
      const { rooms, size } = game.building.value!
      // Over the highest room there is only the sky.
      const level = Math.max(...rooms.map((room) => room.level)) + 4
      const x = rooms[0].x
      game.building.value = { ...game.building.value!, heaps: [{ ...heap, x, level, ...(kind && { find: kind, cost: -25_000 }) }] }
      view.centerOn(x + 3, level)
      return { x: x + 3, floor: level - size.basements }
    }, [HEAP, find] as const)
    await waitForView()
    await settle()
    const place = await page.evaluate(({ x, floor }) => window.testApi.screenOf(x, floor), at)
    if (isTouch) await page.touchscreen.tap(place.x, place.y)
    else await page.mouse.move(place.x, place.y, { steps: 3 })
    await show(find ? 'give-find' : 'clear-heap')
  }
  await page.evaluate(() => {
    const { heaps, ...building } = window.testApi.game.building.value!
    window.testApi.game.building.value = building
  })
  await clear()

  await openPanel('build')
  await press('tab-rental')
  await press('build-office')
  await waitForView()
  await page.evaluate(() => window.testApi.view.placeGhost())
  await settle()
  if (!isPhone) {
    await page.evaluate(() => window.testApi.view.cancelGhost())
    await page.mouse.move(380, 280)
    await page.mouse.move(400, 300, { steps: 3 })
    await settle()
  }
  await page.evaluate((quote) => {
    const { game, view } = window.testApi
    const text = 'Étage 47 : 100 000 €'
    game.ui.quoted = quote
    if (view.placement.value) view.placement.value = { ...view.placement.value, error: undefined, canConfirm: true, isOutOfReach: false, text }
    if (game.ui.hint) Object.assign(game.ui.hint, { isError: false, isOutOfReach: false, text })
  }, RUBBLE_QUOTE)
  await show('rubble-quote', true)
  await clear()
}

async function visitPanels({ page, show, has, press, reveal, fake, announce, clear, openPanel }: Stage, { poor }: Trouble): Promise<void> {
  await fake(poor)
  await openPanel('requests')
  await announce([...INCIDENTS, ...WISHES].map(({ id }) => id))
  const canFold = await has('fold')
  await show('requests', canFold)
  if (canFold) {
    await press('fold')
    await show('requests-unfolded')
  }
  await press('toggle-past')
  await reveal('past-requests')
  await show('requests-past')
  for (const { id, template } of [...INCIDENTS, ...WISHES]) {
    await press(`request-${id}`)
    await reveal(`request-${id}`)
    await show(`request-${template}`, true)
  }
  await fake({ ...RICH, requests: REPAIRS })
  await show('requests-technician')
  for (const { id, repair } of REPAIRS) {
    await press(`request-${id}`)
    await reveal(`request-${id}`)
    await show(`request-technician-${repair}`, true)
  }
  await fake({ ...RICH, requests: REPAIRS.slice(0, 1), unlocked: [] })
  await show('requests-technician-locked', true)
  await fake({ ...RICH, answeredRequests: [], requests: INCIDENTS.map((incident) => ({ ...incident, isAccepted: true })) })
  await show('requests-accepted', true)
  await fake(RICH)
  await show('requests-none')
  await fake({ ...RICH, staff: STAFF })
  await openPanel('staff')
  await show('staff')
  await fake({ ...RICH, staff: ANGRY_STAFF, requests: CONFLICTS })
  await show('staff-angry')
  for (const { id, template } of CONFLICTS) {
    if (await has(`request-${id}`)) await press(`request-${id}`)
    await show(`staff-${template}`, true)
  }
  await openPanel('requests')
  await show('requests-conflicts')
  await fake(RICH)
  await openPanel('reviews')
  await show('reviews')
  await page.evaluate((base) => {
    const { reviews } = window.testApi.game.status.value!
    window.showStatus({ ...base, reviews: reviews.map((review) => ({ ...review, cause: 'full', rating: 3 })) })
  }, RICH)
  await show('reviews-full')
  await fake({ ...RICH, reviews: [] })
  await show('reviews-none')
  await fake(RICH)
  await openPanel('views')
  for (const overlay of ['none', 'traffic', 'mood', 'rating', 'profit', 'noise', 'dirt'] as const) {
    await page.evaluate((name) => window.testApi.game.setOverlay(name), overlay)
    await show(`view-${overlay}`)
  }
  await clear()
}

async function visitWholeTower({ page, isPhone, show, press, fake }: Stage, { troubled }: Trouble): Promise<void> {
  await fake(troubled)
  await page.evaluate(() => window.testApi.view.fitTower())
  await show('whole-tower')
  // The longest label: a cut that closes the floor of a room, and nobody to end it.
  const [, , cut] = INCIDENTS
  const level = await page.evaluate((room) => window.testApi.game.building.value!.rooms.find(({ id }) => id === room)!.level, cut.room)
  await fake({ ...RICH, requests: [{ ...cut, level, contractor: undefined }], roomLooks: troubled.roomLooks!.map(() => RoomFlag.Closed) })
  await show('whole-tower-power-cut')
  await fake(troubled)
  if (!isPhone) {
    await press('open-requests')
    await show('whole-tower-requests')
    await press('open-requests')
  }
  const conditions = await page.evaluate(() => window.testApi.game.status.value!.conditions)
  await fake({ ...RICH, project: { room: 'palace', isStarted: false, days: 0 }, conditions: conditions.map((condition) => ({ ...condition, isDone: true })) })
  await show('whole-tower-calm')
  await page.evaluate(() => window.testApi.view.leaveWholeTower())
}

async function visitDialogs({ page, isTouch, show, press, reveal, fake, clear, openDialog }: Stage, { poor }: Trouble): Promise<void> {
  await fake(poor)
  await openDialog('policy')
  await show('policy')
  await press('policy-businessDistrict')
  await show('policy-picked', true)
  await fake(RICH)
  await openDialog('report')
  await show('report')
  await fake({ ...RICH, ledgers: [], establishments: [], debt: 0 })
  await show('report-first-day')
  await page.evaluate(() => Promise.all([window.testApi.game.save('slot1'), window.testApi.game.save('slot2')]))
  await clear()
  await fake(RICH)
  await openDialog('menu')
  await show('menu')
  await press('relax')
  await reveal('relax-about')
  await show('menu-relax', true)
  await press('save-slot1')
  await reveal('save-slot1')
  await show('menu-overwrite', true)
  await press('load-slot1')
  await show('menu-load')
  if (isTouch) {
    await press('install')
    await show('menu-install')
  }
  await clear()
}

async function visitNotices({ page, show, press, clear }: Stage): Promise<void> {
  await page.evaluate(() => {
    window.testApi.game.toast('Tempête annoncée. Demain, moitié moins de visiteurs, mais ceux qui vivent ici dépensent double.', false)
    window.testApi.game.toast('Ce fichier n’est pas une sauvegarde valide. La partie en cours n’a pas changé.', true)
  })
  await show('notices')
  await clear()
  await page.evaluate(() => (window.testApi.game.ui.isElsewhere = true))
  await show('elsewhere')
  await page.evaluate(() => (window.testApi.game.ui.isElsewhere = false))
  await page.evaluate(() => window.announceUpdate())
  await page.locator('[data-test="strip-update"]').waitFor()
  await show('update')
  await press('strip-close')
}

/** Requests that have just come: at rest over the card of Odette, then beside a sheet. */
async function visitArrivals({ show, fake, announce, clear, select }: Stage, { troubled }: Trouble): Promise<void> {
  await fake({ ...troubled, ...guideFake('star') })
  for (const { id, template } of WISHES) {
    await announce([id])
    await show(`arrival-${template}`, true)
  }
  await announce([...WISHES, ...INCIDENTS].map(({ id }) => id))
  await show('arrival-incident', true)
  await fake({ ...RICH, ...guideFake('star'), requests: REPAIRS })
  for (const { id, repair } of REPAIRS) {
    await announce([id])
    await show(`arrival-technician-${repair}`, true)
  }
  await select('room', ROOM.id)
  await show('arrival-beside-sheet', true)
  await clear()
}

async function visitCelebrations({ page, show, fake, clear }: Stage, { poor }: Trouble): Promise<void> {
  /** A new start forgets the celebration before. */
  async function celebrate(name: string, event: GameEvent, status: Fake = RICH): Promise<void> {
    await page.evaluate(() => (window.testApi.game as unknown as { receive(message: object): void }).receive({ type: 'started', isLoaded: false }))
    await fake(status, [event])
    await page.waitForTimeout(60)
    await show(name)
  }
  const stepPassed: GameEvent = { type: 'guideStep', step: 'janitor', money: 15_000, isAlready: false, target: undefined }
  await celebrate('success', { type: 'success', request: WISHES[1], target: undefined })
  await celebrate('expired', { type: 'expired', request: WISHES[1] })
  await celebrate('step-passed', stepPassed, { ...RICH, ...guideFake('stretch') })
  await celebrate('step-passed-alone', stepPassed)
  await celebrate('star', { type: 'star', star: 2, moreWages: 1_234 }, { ...poor, ...starFake(2) })
  await celebrate('star-express', { type: 'star', star: 3, moreWages: 12_345 }, { ...RICH, ...starFake(3) })
  await celebrate('star-great-places', { type: 'star', star: 4, moreWages: 12_345 }, { ...poor, ...starFake(4) })
  for (const room of FEAT_ROOMS) await celebrate(`feat-${room}`, { type: 'feat', rooms: [room] })
  await celebrate('feat-all', { type: 'feat', rooms: [...FEAT_ROOMS] })
  await celebrate('finished', { type: 'finished' }, { ...RICH, bonuses: ['odette', 'malik', 'ines', 'bruno', 'tanaka', 'salome', 'lopes', 'viktor', 'colette', 'nour'], isFinished: true })
  await clear()
}

/** The title again, with games to open. */
async function visitTitleWithSaves({ page, isPhone, show, has, press, openDialog }: Stage): Promise<void> {
  await openDialog('title')
  await show('title-update', true)
  await press('strip-close')
  await show('title-game-open')
  await press('new-city')
  if (isPhone && (await has('open-saves'))) await press('open-saves')
  await press('load-slot1')
  await show('title-leave')
  await page.evaluate(() => (window.testApi.game.status.value = undefined))
  await show('title-saves')
}

/** An older game opened again: the settings of the test browser start anew with the page. */
async function visitNews({ page, show, press }: Stage): Promise<void> {
  await page.reload()
  await page.waitForFunction(() => window.testApi?.view.loadProgress.value === 1)
  await press('continue')
  await page.waitForFunction(() => window.testApi.game.status.value !== undefined)
  await page.evaluate(() => (window.testApi.game.ui.isBack = false))
  await show('news')
  await press('strip-close')
  await show('news-links')
}
