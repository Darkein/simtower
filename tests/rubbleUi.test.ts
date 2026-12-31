import { afterAll, beforeEach, describe, expect, it, test, vi } from 'vitest'
import { ROOMS } from '../src/data/catalog.ts'
import { PLACES, type Place } from '../src/data/places.ts'
import { ERROR_TEXTS, GIVE_FIND, RUBBLE_TEXTS } from '../src/data/texts.ts'
import type { Game, Tool } from '../src/game.ts'
import { CELL_PX, LEVEL_PX } from '../src/render/atlas/types.ts'
import type { Camera } from '../src/render/camera.ts'
import type { BuildCommand, Command, Target } from '../src/sim/commands.ts'
import { Rng } from '../src/sim/rng.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { amountText, designate, freeColumns, isFlightPlaceFree, refusalAt } from '../src/ui/building.ts'
import { hasEmptyBuilding, rubbleToClear, spotFor, spotForNew } from '../src/ui/guide/spots.ts'
import { PointerControls } from '../src/ui/pointer.ts'
import { cutOffWarning } from '../src/ui/reach.ts'
import { findEnd } from '../src/ui/shaftResizer.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { newTower, room } from './towers.ts'

/** An invented place: two old buildings with a free column each, and a tower that grows. */
const RUINS: Place = {
  ...PLACES.sea, hasSeasons: false, hallX: 2, width: 110, floors: 10, basements: 1,
  outlines: [
    { x: 0, width: 40, floors: 6, basements: 1, doorX: 8, standing: { bottom: -1, top: 6 }, isFixed: true },
    { x: 45, width: 20, floors: 4, basements: 0, doorX: 50, standing: { bottom: 0, top: 4 }, isFixed: true },
    { x: 70, width: 40, floors: 9, basements: 1, doorX: 80 },
  ],
  rubble: { width: { min: 4, max: 4 }, costPerCell: 100, costPerFloor: 10, effect: { mood: -3 }, free: [{ x: 12, width: 2, bottom: -1, top: 6 }, { x: 63, width: 2, bottom: 0, top: 4 }, { x: 2, width: 20, bottom: 0, top: 0 }] },
  finds: { count: 6, minPerOutline: 1, nearEntrance: 2, gift: 7_000, effect: { mood: 8 } },
}
const HALL_COLUMN = 12
const OTHER_COLUMN = 63
const lift = (x: number, top = 3): Command & BuildCommand => ({ type: 'buildShaft', kind: 'standard', x, bottom: 0, top, cars: 2 })
const newRuins = (commands: Command[] = [], money = 1_000_000) => newTower(commands, { place: RUINS, money, star: 5 })
const plain = (text = '') => text.replaceAll('\u00a0', ' ')

test('the interface and the simulation refuse a place for the same reason', () => {
  const simulation = newRuins([lift(HALL_COLUMN), room('cafe', 14, 0)])
  const rng = new Rng(4)
  for (const id of simulation.world.building.heaps!.keys()) if (rng.between(0, 2) === 0) simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })
  const view = buildingView(simulation)
  expect(view.heaps!.some(({ find }) => find), 'some finds stand').toBe(true)
  const seen = new Set<string | undefined>()
  for (let floor = -1; floor < 9; floor++) for (let x = 0; x <= 106; x++) {
    const { error } = simulation.quote(room('cafe', x, floor))
    const refusal = refusalAt(view, x, ROOMS.cafe.width, floor, floor)
    seen.add(refusal)
    expect(refusal, `${x} ${floor}`).toBe(error)
    expect(isFlightPlaceFree(view, x, floor), `flight ${x} ${floor}`).toBe(!simulation.world.building.check({ type: 'buildStairs', x, floor }))
  }
  expect(seen).toEqual(new Set(['outside-walls', 'rubble', 'occupied', undefined]))
})

test('the free columns go through a whole building that stood at the start', () => {
  const simulation = newRuins()
  const columns = () => freeColumns(buildingView(simulation), 2).map(({ x, width, bottom, top }) => ({ x, width, floors: [bottom - 1, top - 1] }))
  expect(columns()).toEqual([{ x: HALL_COLUMN, width: 2, floors: [-1, 6] }, { x: OTHER_COLUMN, width: 2, floors: [0, 4] }])
  simulation.apply(lift(HALL_COLUMN))
  expect(columns().map(({ x }) => x), 'taken').toEqual([OTHER_COLUMN])
  expect(freeColumns(buildingView(newTower([])), 2), 'a tower that grows has none').toEqual([])
})

test('an elevator stops where there is rubble, and says so', () => {
  const simulation = newRuins([lift(HALL_COLUMN)])
  const view = buildingView(simulation)
  expect(findEnd(view.shafts[0], 'top', 9, view)).toEqual({ floor: 6, limit: ERROR_TEXTS['outside-walls'] })
  const blocked = { ...view, heaps: [{ id: 0, x: HALL_COLUMN, width: 4, level: 6, cost: 1, neighbours: 0 }] }
  expect(findEnd(view.shafts[0], 'top', 9, blocked)).toEqual({ floor: 4, limit: ERROR_TEXTS.rubble })
})

test('what is demolished has its own words, and its price', () => {
  const view = buildingView(newRuins([lift(HALL_COLUMN)]))
  const [heap] = view.heaps!
  const target: Target = { kind: 'heap', id: heap.id }
  const rubble = designate(target, view)!
  expect([rubble.name, rubble.action, plain(amountText(rubble))]).toEqual(['Déblais', 'Déblayer', '400 €'])
  const find = designate(target, { ...view, heaps: [{ ...heap, cost: -7_000, find: 'vault' }] })!
  expect([find.name, find.action, plain(amountText(find))]).toEqual(['Vieille voûte', 'La céder', '+7 000 €'])
  // Heap 0 is not elevator 0.
  expect(cutOffWarning({ ...view, rooms: [...view.rooms, { id: 1, type: 'office', x: 20, level: 2, price: 'normal', isOpenLeft: false }] }, { kind: 'heap', id: 0 })).toBeUndefined()
})

describe('Odette among the rubble', () => {
  it('shows the free column beside the hall, then what to clear, then where to build', () => {
    const simulation = newRuins()
    expect(spotFor('lift', buildingView(simulation))).toEqual({ x: HALL_COLUMN, width: 2, bottomFloor: 0, topFloor: 3 })
    simulation.apply(lift(HALL_COLUMN))
    const view = buildingView(simulation)
    expect(spotForNew('office', view)).toBeUndefined()
    const heap = rubbleToClear('office', view)!
    expect(heap).toMatchObject({ level: 3, width: 4 })
    expect([HALL_COLUMN - 4, HALL_COLUMN + 2]).toContain(heap.x)
    simulation.apply({ type: 'demolish', target: { kind: 'heap', id: heap.id } })
    const after = buildingView(simulation)
    if (after.heaps!.every(({ id }) => id !== heap.id)) expect(spotForNew('office', after)).toMatchObject({ x: heap.x, bottomFloor: 2 })
  })
  it('never leaves the building of the elevator, and knows when another one waits', () => {
    const simulation = newRuins([lift(OTHER_COLUMN)])
    const view = buildingView(simulation)
    expect(rubbleToClear('cafe', view)!.x).toBeGreaterThanOrEqual(45)
    expect(hasEmptyBuilding(view)).toBe(true)
    expect(hasEmptyBuilding(buildingView(newTower([]))), 'a single tower').toBe(false)
  })
})

describe('the pointer on rubble', () => {
  beforeEach(() => {
    isUnderPanel = false
    vi.stubGlobal('document', Object.assign(new EventTarget(), { elementFromPoint: () => (isUnderPanel ? {} : canvas) }))
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.useFakeTimers({ toFake: ['performance', 'setTimeout'] })
  })
  afterAll(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  let simulation: Simulation
  let ui: Game['ui']
  let canvas: EventTarget
  let pointer: PointerControls
  let sent: Command[]
  let isUnderPanel: boolean
  let centered: number[]
  const settle = async () => {
    for (let turn = 0; turn < 6; turn++) await Promise.resolve()
  }
  function start(commands: Command[] = [], money?: number): void {
    simulation = newRuins(commands, money)
    sent = []
    centered = []
    canvas = Object.assign(new EventTarget(), { style: {}, setPointerCapture() {} })
    ui = { selected: undefined, tool: undefined, hint: undefined } as unknown as Game['ui']
    const building = { value: buildingView(simulation) }
    const status = { value: gameStatus(simulation, undefined, 'none') }
    const game = {
      ui, building, status,
      quote: async (command: BuildCommand) => simulation.quote(command),
      select: (target?: Target) => (ui.selected = target),
      setTool(tool: Tool | undefined) {
        ui.tool = tool
        void Promise.resolve().then(() => pointer.changeTool())
      },
      async command(command: Command) {
        sent.push(command)
        const error = simulation.apply(command)
        building.value = buildingView(simulation)
        status.value = gameStatus(simulation, undefined, 'none')
        pointer.refreshGhost()
        await Promise.resolve()
        return error
      },
    } as unknown as Game
    const camera = { cellAt: (x: number, y: number) => ({ x: Math.floor(x / CELL_PX), floor: y / LEVEL_PX }), screenOf: (x: number, y: number) => ({ x, y }), hold() {}, reveal() {}, place: { x: 0, level: 4 }, centerOn: (x: number, level: number) => centered.push(x, level), freeArea: { x: 0, y: 0, width: 0, height: 0 }, farShare: 0, zoom: 1 } as unknown as Camera
    pointer = new PointerControls(game, camera, canvas as HTMLCanvasElement)
  }
  const at = (type: string, x: number, floor: number, pointerType: string) =>
    canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, pointerType, offsetX: (x + 0.5) * CELL_PX, offsetY: floor * LEVEL_PX, button: 0, buttons: 0 }))
  async function press(x: number, floor: number, pointerType = 'mouse'): Promise<void> {
    for (const type of ['pointerdown', 'pointerup']) at(type, x, floor, pointerType)
    await settle()
  }
  const wait = (ms = 500) => vi.advanceTimersByTime(ms)
  /** Without any find under them, on a floor of the first building, from the left. */
  const row = (floor: number) => {
    const { heaps, groundLevel } = simulation.world.building
    return heaps!.map((heap, id) => ({ ...heap, id })).filter(({ level, x, isCleared }) => level === groundLevel + floor && x < 40 && !isCleared)
  }

  it('takes « Démolir » when a heap is pressed without a tool, and spends nothing yet', async () => {
    start()
    const [, heap] = row(3)
    await press(heap.x, 3)
    expect(ui.tool).toEqual({ kind: 'demolish' })
    expect(ui.hint).toMatchObject({ target: { kind: 'heap', id: heap.id }, text: RUBBLE_TEXTS.bothers(0), isError: false })
    expect(pointer.ghost).toMatchObject({ x: heap.x, width: heap.width, bottomFloor: 3, topFloor: 3 })
    await press(heap.x, 3)
    expect(sent, 'the second click of a double click').toEqual([])
    wait()
    await press(heap.x, 3)
    expect(sent).toEqual([{ type: 'demolish', target: { kind: 'heap', id: heap.id } }])
  })
  it('only goes to a heap pressed from far', async () => {
    start()
    Object.assign(pointer['camera'], { farShare: 1 })
    const [, heap] = row(3)
    await press(heap.x, 3)
    expect(ui.tool).toBeUndefined()
    expect(centered).toEqual([heap.x, 4])
  })
  it('clears a row without moving the mouse, one heap for a double click', async () => {
    start()
    ui.tool = { kind: 'demolish' }
    const [first, second, third] = row(3)
    at('pointermove', first.x, 3, 'mouse')
    await press(first.x, 3)
    await press(first.x, 3)
    expect(sent).toHaveLength(1)
    expect(ui.hint?.target, 'the heap beside it').toEqual({ kind: 'heap', id: second.id })
    wait()
    at('pointermove', first.x, 3, 'mouse')
    expect(ui.hint?.target, 'a mouse that does not move').toEqual({ kind: 'heap', id: second.id })
    await press(first.x, 3)
    wait()
    await press(first.x, 3)
    expect(sent.map((command) => command.type === 'demolish' && command.target.id)).toEqual([first.id, second.id, third.id])
    at('pointermove', 30, 5, 'mouse')
    expect(ui.hint?.target, 'it has moved').toEqual({ kind: 'heap', id: row(5).find(({ x, width }) => 30 >= x && 30 < x + width)!.id })
  })
  it('brings the next heap out from under a panel: money never goes to a heap out of sight', async () => {
    start()
    ui.tool = { kind: 'demolish' }
    const [first, second, third] = row(3)
    await press(first.x, 3)
    expect(centered, 'in sight').toEqual([])
    wait()
    isUnderPanel = true
    await press(first.x, 3)
    expect(sent.map((command) => command.type === 'demolish' && command.target.id)).toEqual([first.id, second.id])
    expect(ui.hint?.target).toEqual({ kind: 'heap', id: third.id })
    expect(centered).toEqual([third.x + third.width / 2, 4])
  })
  it('never goes on in another building, nor on another floor', async () => {
    start()
    ui.tool = { kind: 'demolish' }
    const heaps = row(2)
    for (const { id } of heaps.slice(1)) simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })
    await pointer['game'].command({ type: 'seeSight', sight: 'noise' })
    await press(heaps[0].x, 2)
    expect(sent.at(-1)).toEqual({ type: 'demolish', target: { kind: 'heap', id: heaps[0].id } })
    expect(ui.hint).toBeUndefined()
  })
  it('waits for the button with a finger, which then means the next heap', async () => {
    start([room('cafe', 14, 0)])
    await press(row(3)[1].x, 3, 'touch')
    expect(sent).toEqual([])
    const [, second] = row(3)
    expect(pointer.placement.value).toMatchObject({ target: { kind: 'heap', id: second.id }, canConfirm: true, cost: second.width * 130 })
    wait()
    expect(await pointer.confirmGhost()).toBe(true)
    expect(sent).toHaveLength(1)
    const next = pointer.placement.value!
    expect(next).toMatchObject({ canConfirm: true, bottomFloor: 3 })
    expect(await pointer.confirmGhost(), 'a double tap').toBe(false)
    expect(pointer.placement.value).toEqual(next)
    wait()
    expect(await pointer.confirmGhost()).toBe(true)
    expect(sent).toHaveLength(2)
  })
  it('says how many rooms a heap bothers, and that there is not enough money', async () => {
    start([room('cafe', 18, 0)])
    ui.tool = { kind: 'demolish' }
    const [beside] = row(0).filter(({ x }) => x >= 18)
    const above = row(1).find(({ x, width }) => x < 22 && x + width > 18)!
    for (const [{ x }, floor, rooms] of [[beside, 0, 1], [above, 1, 0]] as const) {
      at('pointermove', x, floor, 'mouse')
      expect(ui.hint?.text, `floor ${floor}`).toBe(RUBBLE_TEXTS.bothers(rooms))
    }
    simulation.world.money = 100
    pointer['game'].status.value = gameStatus(simulation, undefined, 'none')
    at('pointermove', 30, 5, 'mouse')
    expect(ui.hint).toMatchObject({ text: ERROR_TEXTS['not-enough-money'], isError: true })
    pointer['game'].status.value = { ...gameStatus(simulation, undefined, 'none'), money: 9_000 }
    pointer.followMoney(9_000)
    expect(ui.hint?.isError, 'the money has come').toBe(false)
  })
  it('opens the sheet of a find, and asks twice before giving it up with the tool', async () => {
    start()
    const { heaps, groundLevel } = simulation.world.building
    const id = heaps!.findIndex(({ find, level, x }) => find && level > groundLevel && x < 40)
    const { x, level } = heaps![id]
    await pointer['game'].command({ type: 'demolish', target: { kind: 'heap', id } })
    await press(x, level - groundLevel)
    expect([ui.tool, ui.selected]).toEqual([undefined, { kind: 'heap', id }])
    ui.tool = { kind: 'demolish' }
    sent = []
    await press(x, level - groundLevel)
    expect([sent, ui.hint?.text]).toEqual([[], GIVE_FIND.confirm])
    await press(x, level - groundLevel)
    expect(sent).toEqual([{ type: 'demolish', target: { kind: 'heap', id } }])
  })
  it('puts an elevator in the nearest free column, and a room only where it can go', async () => {
    start()
    ui.tool = { kind: 'shaft', shaft: 'standard' }
    at('pointermove', 30, 2, 'mouse')
    await settle()
    expect(pointer.ghost?.x, 'in the building that is pointed').toBe(HALL_COLUMN)
    at('pointermove', 47, 2, 'mouse')
    await settle()
    expect(pointer.ghost?.x).toBe(OTHER_COLUMN)
    pointer.placeGhost()
    expect(pointer.placement.value?.command).toMatchObject({ x: HALL_COLUMN, bottom: 0, top: 3 })
    // The only place that is free is far from the middle of the view.
    const { heaps, groundLevel } = simulation.world.building
    const id = heaps!.findIndex(({ x, level, find }) => x > 28 && level === groundLevel + 5 && !find)
    await pointer['game'].command({ type: 'demolish', target: { kind: 'heap', id } })
    ui.tool = { kind: 'room', room: 'office' }
    pointer.placeGhost()
    expect(pointer.placement.value?.command).toMatchObject({ x: heaps![id].x, floor: 5 })
  })
})
