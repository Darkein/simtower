import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Game, Tool } from '../src/game.ts'
import { CELL_PX, LEVEL_PX } from '../src/render/atlas/types.ts'
import { Camera } from '../src/render/camera.ts'
import type { BuildCommand, Command, Target } from '../src/sim/commands.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { PointerControls } from '../src/ui/pointer.ts'
import { buildingView } from '../src/worker/writeStatus.ts'
import { newTower, room } from './towers.ts'

/** The simulation answers in its own time, one question after the other. */
const ANSWER_MS = 80
const LIFT_X = 40
const LIFT: Command = { type: 'buildShaft', kind: 'standard', x: LIFT_X, bottom: 0, top: 6, cars: 1 }

let simulation: Simulation
let canvas: EventTarget
let camera: Camera
let pointer: PointerControls
let sent: Command[]
let toasts: string[]
let ui: Game['ui']
let building: { value: ReturnType<typeof buildingView> }
let questions: number

function start(commands: Command[] = [LIFT], options: Parameters<typeof newTower>[1] = {}): void {
  simulation = newTower(commands, options)
  building = { value: buildingView(simulation) }
  sent = []
  toasts = []
  questions = 0
  ui = { selected: undefined, tool: undefined, hint: undefined } as unknown as Game['ui']
  canvas = Object.assign(new EventTarget(), { style: {}, setPointerCapture() {} })
  let last: Promise<unknown> = Promise.resolve()
  const answer = <T>(work: () => T): Promise<T> => {
    const answered = last.then(() => new Promise<T>((resolve) => setTimeout(() => resolve(work()), ANSWER_MS)))
    last = answered
    return answered
  }
  const game = {
    ui, building, status: { value: { money: simulation.world.money } },
    quote: (command: BuildCommand) => {
      questions++
      return answer(() => simulation.quote(command))
    },
    toast: (text: string) => toasts.push(text),
    select: (target?: Target) => (ui.selected = target),
    setTool: (tool?: Tool) => (ui.tool = tool),
    command: (command: Command) => answer(() => {
      sent.push(command)
      const error = simulation.apply(command)
      building.value = buildingView(simulation)
      pointer.refreshGhost()
      if (error) toasts.push(error)
      return error
    }),
  } as unknown as Game
  camera = new Camera(1366, 768, 1)
  camera.setBuilding(building.value)
  camera.hasMotion = false
  camera.centerOn(LIFT_X, building.value.size.basements + 4, 1)
  camera.update(0)
  pointer = new PointerControls(game, camera, canvas as HTMLCanvasElement)
}

const lift = () => {
  const { bottom, top } = simulation.world.building.shafts[0]
  const { groundLevel } = simulation.world.building
  return [bottom - groundLevel, top - groundLevel]
}
/** Under the slab of a floor, in the middle of the lift: its lower end is there, and its upper end one floor higher. */
const slab = (floor: number) => camera.screenOf((LIFT_X + 1) * CELL_PX, (building.value.size.floors - floor) * LEVEL_PX)
const topEnd = () => slab(lift()[1] + 1)
const bottomEnd = () => slab(lift()[0])

type Point = { x: number; y: number }
let hand: Point
function fire(type: string, { x, y }: Point, options: object = {}): void {
  const [movementX, movementY] = [x - (hand?.x ?? x), y - (hand?.y ?? y)]
  hand = { x, y }
  canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, pointerType: 'mouse', offsetX: x, offsetY: y, movementX, movementY, button: 0, buttons: type === 'pointerup' ? 0 : 1, ...options }))
}
/** Holds an end and pulls it by some floors, without letting go. */
function hold(from: Point, floors: number, options: object = {}): void {
  fire('pointerdown', from, options)
  for (let step = 1; step <= 6; step++) fire('pointermove', { x: from.x, y: from.y - (floors * LEVEL_PX * step) / 6 }, options)
}
const release = (options: object = {}) => fire('pointerup', hand, options)
const wait = (ms = 2000) => vi.advanceTimersByTimeAsync(ms)
const resized = () => sent.filter(({ type }) => type === 'resizeShaft')

beforeEach(() => {
  vi.stubGlobal('document', Object.assign(new EventTarget(), { elementFromPoint: () => canvas }))
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('an end that is pulled then released is built, up and down', async () => {
  start()
  hold(topEnd(), 3)
  expect(pointer.resizer.pulled.value).toMatchObject({ top: 9, isChanged: true })
  release()
  await wait()
  expect(lift()).toEqual([0, 9])
  hold(bottomEnd(), -1)
  release()
  await wait()
  expect(lift()).toEqual([-1, 9])
  expect(pointer.resizer.pulled.value).toBeUndefined()
  expect(pointer.ghost).toBeUndefined()
})

test('another press while the simulation is thinking does not take the order back', async () => {
  start()
  hold(topEnd(), 3)
  release()
  await wait(20)
  fire('pointerdown', { x: 200, y: 300 })
  release()
  await wait()
  expect(lift()).toEqual([0, 9])
})

test('another pull while the simulation is thinking: both are built', async () => {
  start()
  hold(topEnd(), 3)
  release()
  await wait(20)
  hold(bottomEnd(), -1)
  release()
  await wait()
  expect(lift()).toEqual([-1, 9])
})

test('a tool, the Escape key or a new view of the tower in between do not take it back either', async () => {
  for (const interrupt of [() => pointer.changeTool(), () => window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Escape' })), () => pointer.refreshGhost(), () => fire('pointercancel', hand)]) {
    vi.stubGlobal('HTMLInputElement', EventTarget.bind(null))
    for (const name of ['HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLElement']) vi.stubGlobal(name, class {})
    start()
    hold(topEnd(), 3)
    release()
    await wait(20)
    interrupt()
    await wait()
    expect(lift(), String(interrupt)).toEqual([0, 9])
  }
})

test('the hand goes further between the last move and the release: the end follows it', async () => {
  start()
  const from = topEnd()
  hold(from, 1)
  fire('pointerup', { x: from.x, y: from.y - 3 * LEVEL_PX })
  await wait()
  expect(lift()).toEqual([0, 9])
  const flick = topEnd()
  fire('pointerdown', flick)
  fire('pointerup', { x: flick.x, y: flick.y - 2 * LEVEL_PX })
  await wait()
  expect(lift(), 'without any move in between').toEqual([0, 11])
})

test('a release that the page never hears of counts at the next move', async () => {
  start()
  const from = topEnd()
  hold(from, 2)
  fire('pointermove', { x: 300, y: 100 }, { buttons: 0 })
  await wait()
  expect(lift()).toEqual([0, 8])
  expect(pointer.resizer.pulled.value).toBeUndefined()
})

test('what is pulled stays drawn when the tower changes, and the question too', async () => {
  start([LIFT, room('office', 42, 4), room('office', 42, 5)])
  hold(topEnd(), -3)
  pointer.refreshGhost()
  expect(pointer.ghost, 'still pulled').toMatchObject({ topFloor: 3 })
  release()
  await wait()
  expect(pointer.resizer.pulled.value).toMatchObject({ isConfirming: true, cutOffRooms: 2 })
  pointer.refreshGhost()
  expect(pointer.ghost, 'the question').toMatchObject({ topFloor: 3 })
  expect(resized()).toEqual([])
  await Promise.all([pointer.resizer.answer(true), wait()])
  expect(lift()).toEqual([0, 3])
})

test('rooms would be cut off, and the player is already elsewhere: the game says why nothing is built', async () => {
  start([LIFT, room('office', 42, 5)])
  hold(topEnd(), -3)
  release()
  await wait(20)
  fire('pointerdown', { x: 200, y: 300 })
  await wait()
  release()
  await wait()
  expect(resized()).toEqual([])
  expect(toasts).toHaveLength(1)
})

test('a press beside the question closes it, and says that nothing has changed', async () => {
  start([LIFT, room('office', 42, 5)])
  hold(topEnd(), -3)
  release()
  await wait()
  fire('pointerdown', { x: 200, y: 300 })
  release()
  await wait()
  expect([resized(), toasts.length]).toEqual([[], 1])
  hold(topEnd(), -3)
  release()
  await wait()
  await pointer.resizer.answer(false)
  expect([resized(), toasts.length], '« Annuler » needs no more words').toEqual([[], 1])
})

test('a limit that lets nothing change is told after the release', async () => {
  start([LIFT, room('office', LIFT_X, 7)])
  hold(topEnd(), 3)
  release()
  await wait()
  expect(lift()).toEqual([0, 6])
  expect(toasts).toHaveLength(1)
  hold(topEnd(), 0.3)
  release()
  await wait()
  expect(toasts, 'nothing was asked for').toHaveLength(1)
})

test('a gesture taken away by the system says so', async () => {
  start()
  pointer.resizer.endAt(topEnd().x, topEnd().y, 'mouse')
  hold(topEnd(), 3)
  fire('pointercancel', hand)
  await wait()
  expect(lift()).toEqual([0, 6])
  expect(toasts).toHaveLength(1)
})

test('a long pull does not leave a queue of questions in front of the order', async () => {
  start()
  hold(topEnd(), 5)
  release()
  await wait(ANSWER_MS * 4)
  expect(questions).toBeLessThanOrEqual(3)
  expect(sent).toHaveLength(1)
})

test('the end follows the hand while the view still moves under it', async () => {
  start()
  hold(topEnd(), 2)
  camera.moveBy(0, -2 * LEVEL_PX)
  pointer.moveView(16)
  expect(pointer.resizer.pulled.value?.top).toBe(10)
  release()
  await wait()
  expect(lift()).toEqual([0, 10])
})

test('with a finger, a chosen lift', async () => {
  start()
  ui.selected = { kind: 'shaft', id: 0 }
  const finger = { pointerType: 'touch' }
  const from = topEnd()
  hold(from, 1, finger)
  fire('pointerup', { x: from.x, y: from.y - 3 * LEVEL_PX }, finger)
  await wait(20)
  fire('pointerdown', { x: 200, y: 300 }, finger)
  release(finger)
  await wait()
  expect(lift()).toEqual([0, 9])
})

/* ---- A lift about to be built ---- */

test('a new lift is drawn as far as the release, even when no move tells it', async () => {
  start([])
  ui.tool = { kind: 'shaft', shaft: 'standard' }
  const from = slab(0.5)
  fire('pointerdown', from)
  fire('pointermove', { x: from.x, y: from.y - LEVEL_PX })
  fire('pointerup', { x: from.x, y: from.y - 4 * LEVEL_PX })
  await wait()
  expect(sent).toMatchObject([{ type: 'buildShaft', bottom: 0, top: 4 }])
  sent = []
  ui.tool = { kind: 'shaft', shaft: 'standard' }
  const beside = { x: from.x + 6 * CELL_PX, y: from.y }
  fire('pointerdown', beside)
  fire('pointermove', { x: beside.x, y: beside.y - 3 * LEVEL_PX })
  fire('pointermove', { x: beside.x + 300, y: 40 }, { buttons: 0 })
  await wait()
  expect(sent, 'a release that the page never hears of').toMatchObject([{ type: 'buildShaft', bottom: 0, top: 3 }])
})

test('the ghost of a new lift stops at the edge of the ground and comes back with the finger', async () => {
  start([])
  ui.tool = { kind: 'shaft', shaft: 'standard' }
  pointer.input.value = 'touch'
  pointer.placeGhost(LIFT_X, 0)
  await wait()
  const { floors, basements } = building.value.size
  pointer.stretchGhost('bottom', -basements - 5)
  expect(pointer.placement.value).toMatchObject({ bottomFloor: -basements, topFloor: 3 })
  pointer.stretchGhost('top', floors * 2)
  expect(pointer.placement.value).toMatchObject({ topFloor: floors - 1 })
  await wait()
  expect(pointer.placement.value!.canConfirm, 'too tall, and it says so').toBe(false)
  expect(pointer.placement.value!.text).toMatch(/étages/)
  // Five floors too low under the finger, then back by two: the end has not moved.
  pointer.placeGhost(LIFT_X, 0)
  await wait()
  const finger = { pointerType: 'touch' }
  const foot = slab(0)
  fire('pointerdown', foot, finger)
  fire('pointermove', { x: foot.x, y: foot.y + (basements + 5) * LEVEL_PX }, finger)
  expect(pointer.placement.value!.bottomFloor).toBe(-basements)
  fire('pointermove', { x: foot.x, y: foot.y + (basements + 3) * LEVEL_PX }, finger)
  expect(pointer.placement.value!.bottomFloor).toBe(-basements)
  fire('pointerup', { x: foot.x, y: foot.y + 2 * LEVEL_PX }, finger)
  await wait()
  expect(pointer.placement.value).toMatchObject({ bottomFloor: -2, topFloor: 3, canConfirm: true })
})

test('« Construire » pressed before the price has come waits for it', async () => {
  start([])
  ui.tool = { kind: 'shaft', shaft: 'standard' }
  pointer.input.value = 'touch'
  pointer.placeGhost(LIFT_X, 0)
  await wait()
  pointer.stretchGhost('top', 2)
  const built = pointer.confirmGhost()
  await wait()
  expect(await built).toBe(true)
  expect(sent).toMatchObject([{ type: 'buildShaft', bottom: 0, top: 5 }])
})
