import { afterAll, beforeEach, describe, expect, it, test, vi } from 'vitest'
import type { Game } from '../src/game.ts'
import { CELL_PX, LEVEL_PX } from '../src/render/atlas/types.ts'
import type { Camera } from '../src/render/camera.ts'
import type { Command, Target } from '../src/sim/commands.ts'
import { alignFlight, isFlightPlaceFree } from '../src/ui/building.ts'
import { spotForNew } from '../src/ui/guide/spots.ts'
import { PointerControls } from '../src/ui/pointer.ts'
import { cutOffWarning, legsFromGround } from '../src/ui/reach.ts'
import { buildingView } from '../src/worker/writeStatus.ts'
import { Router } from '../src/sim/routing.ts'
import { LIFT, newTower, room } from './towers.ts'

const flight = (x: number, floor: number): Command => ({ type: 'buildStairs', x, floor })

test('a flight pointed almost in line goes on the stack', () => {
  const view = buildingView(newTower([flight(80, 0), flight(80, 1), room('office', 78, 2)]))
  expect([79, 80, 81].map((x) => alignFlight(view, x, 2))).toEqual(Array(3).fill({ x: 80, floor: 2 }))
  expect(alignFlight(view, 81, 3)).toEqual({ x: 80, floor: 2 })
  expect([alignFlight(view, 82, 2), alignFlight(view, 80, 4), alignFlight(view, 80, 0)]).toEqual([undefined, undefined, undefined])
  expect([isFlightPlaceFree(view, 80, 1), isFlightPlaceFree(view, 82, 1), isFlightPlaceFree(view, 81, 2)]).toEqual([false, true, false])
})

test('the interface and the simulation agree on every place of a flight', () => {
  const simulation = newTower([LIFT, flight(80, 1), flight(80, 3), room('office', 78, 1), room('garden', 90, 2)], { star: 5 })
  simulation.world.building.build({ type: 'buildRoom', room: 'worldSeat', x: 100, floor: 3 }, 0)
  const view = buildingView(simulation)
  for (let floor = -2; floor < 29; floor++) for (let x = -1; x < 140; x++) {
    expect(isFlightPlaceFree(view, x, floor), `${x} ${floor}`).toBe(!simulation.world.building.check({ type: 'buildStairs', x, floor }))
  }
})

test('Odette never advises a room behind stairs', () => {
  const quiet = newTower([LIFT])
  const spot = spotForNew('office', buildingView(quiet))!
  const crossed = newTower([LIFT, flight(spot.x + 1, spot.bottomFloor)])
  const other = spotForNew('office', buildingView(crossed))!
  expect(other.x + other.width <= spot.x + 1 || other.x >= spot.x + 3 || other.bottomFloor !== spot.bottomFloor).toBe(true)
})

test('the interface and the simulation agree on the levels that can be reached', () => {
  const lift = (kind: 'standard' | 'service' | 'express', x: number, bottom: number, top: number): Command => ({ type: 'buildShaft', kind, x, bottom, top, cars: 2 })
  const towers: Command[][] = [
    [0, 1, 2, 3].map((floor) => flight(80, floor)),
    [flight(80, -1), flight(80, 5), LIFT],
    [lift('standard', 63, 0, 5), ...[5, 6, 7].map((floor) => flight(80, floor))],
    [lift('express', 58, 0, 15), room('hall', 70, 15), lift('standard', 90, 15, 20), ...[14, 20, 21].map((floor) => flight(80, floor))],
    [lift('standard', 63, 0, 5), lift('standard', 90, 6, 12), lift('standard', 95, 5, 9), flight(80, 5)],
    [lift('service', 63, 0, 5), flight(80, 0), flight(80, 5), lift('standard', 90, 1, 3)],
    [lift('standard', 63, 2, 9), flight(80, 0)],
  ]
  for (const [index, commands] of towers.entries()) {
    const simulation = newTower(commands, { star: 5 })
    const view = buildingView(simulation)
    const router = new Router(simulation.world.building)
    for (const type of ['office', 'janitor'] as const) {
      const reached = legsFromGround(view, type === 'janitor')
      for (let level = 0; level < view.slabs.length; level++) expect(reached[level] !== undefined, `tower ${index}, ${type}, level ${level}`).toBe(router.isReachable({ type, level }))
    }
  }
})

test('demolishing warns about the rooms that nobody could reach any more', () => {
  const view = buildingView(newTower([...[0, 1, 2].map((floor) => flight(80, floor)), room('office', 84, 1), room('office', 84, 2), room('office', 84, 3), room('office', 84, 6)]))
  const warnings = view.stairs.map(({ id }) => cutOffWarning(view, { kind: 'stairs', id }))
  expect(warnings).toEqual(['3\u00a0pièces ne seraient plus desservies.', '2\u00a0pièces ne seraient plus desservies.', '1 pièce ne serait plus desservie.'])
  const withLift = buildingView(newTower([LIFT, flight(80, 0), room('office', 84, 1)]))
  expect(cutOffWarning(withLift, { kind: 'stairs', id: 0 })).toBeUndefined()
  expect(cutOffWarning(withLift, { kind: 'shaft', id: 0 }), 'the stairs still lead there').toBeUndefined()
})

describe('what is under the pointer', () => {
  beforeEach(() => {
    vi.stubGlobal('document', new EventTarget())
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
  })
  afterAll(() => vi.unstubAllGlobals())
  // Room 1 is behind flights 0 and 1; flight 1 ends on the bare floor 3.
  const simulation = newTower([room('office', 80, 1), room('office', 80, 2), flight(81, 1), flight(81, 2)])
  let canvas: EventTarget
  let ui: Game['ui']
  let pointer: PointerControls
  let camera: Camera
  let command: (one: Command) => void
  let demolished: Target[]
  /** How far a sheet has moved the view. */
  let shift: number
  let building: { value: ReturnType<typeof buildingView> }
  /** As on screen, a cell is 32 pixels wide and a floor 64 pixels high. */
  const at = (type: string, x: number, floor: number, pointerType: string) =>
    canvas.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, pointerType, offsetX: x * CELL_PX, offsetY: floor * LEVEL_PX, button: 0, buttons: 0 }))
  const click = (x: number, floor: number, pointerType = 'mouse') => ['pointerdown', 'pointerup'].forEach((type) => at(type, x, floor, pointerType))
  beforeEach(() => {
    canvas = Object.assign(new EventTarget(), { style: {}, setPointerCapture() {} })
    ui = { selected: undefined, tool: undefined, hint: undefined } as unknown as Game['ui']
    demolished = []
    command = (one) => void (one.type === 'demolish' && demolished.push(one.target))
    shift = 0
    building = { value: buildingView(simulation) }
    const game = {
      ui, building, status: { value: undefined },
      quote: async () => ({ cost: 0, error: undefined, cutOffRooms: 0 }),
      select: (target?: Target) => (ui.selected = target),
      command: async (one: Command) => command(one),
    } as unknown as Game
    camera = { cellAt: (x: number, y: number) => ({ x: x / CELL_PX + shift, floor: y / LEVEL_PX }), screenOf: (x: number, y: number) => ({ x, y }), hold() {}, reveal() {}, freeArea: { x: 0, y: 0, width: 0, height: 0 }, farShare: 0, zoom: 1 } as unknown as Camera
    pointer = new PointerControls(game, camera, canvas as HTMLCanvasElement)
  })

  it.each(['mouse', 'touch'])('selects the room, then the stairs, then the room again (%s)', (type) => {
    const seen = [1, 2, 3].map(() => (click(82, 1, type), ui.selected))
    expect(seen).toEqual([{ kind: 'room', id: 1 }, { kind: 'stairs', id: 0 }, { kind: 'room', id: 1 }])
    click(80, 1, type)
    click(80, 1, type)
    expect(ui.selected, 'beside the stairs, only the room').toEqual({ kind: 'room', id: 1 })
    click(82, 3, type)
    expect(ui.selected, 'on a bare floor, the stairs at once').toEqual({ kind: 'stairs', id: 1 })
    click(70, 9, type)
    expect(ui.selected).toBeUndefined()
  })
  it.each(['mouse', 'touch'])('takes the stairs with a second press at the same place, though a sheet has moved the view (%s)', (type) => {
    click(82, 1, type)
    shift = 40
    click(82.1, 1, type)
    expect(ui.selected).toEqual({ kind: 'stairs', id: 0 })
    click(82, 1, type)
    expect(ui.selected).toEqual({ kind: 'room', id: 1 })
    window.dispatchEvent(new Event('pointerdown'))
    click(82, 1, type)
    expect(ui.selected, 'a button may have moved the view').toBeUndefined()
  })
  it('chooses what is now under the pointer when the first press had no stairs in front', () => {
    click(80, 1)
    shift = 1
    click(80, 1)
    expect(ui.selected).toEqual({ kind: 'stairs', id: 0 })
  })
  it('gives each flight of a stack', () => {
    const stairs = [1, 2].map((floor) => (ui.selected = undefined, click(81, floor), click(81, floor), ui.selected))
    expect(stairs).toEqual([{ kind: 'stairs', id: 0 }, { kind: 'stairs', id: 1 }])
  })
  it('demolishes with two clicks what is in front', async () => {
    ui.tool = { kind: 'demolish' }
    click(82, 1)
    expect(ui.hint?.target).toEqual({ kind: 'stairs', id: 0 })
    click(82, 1)
    click(80, 1)
    click(80, 1)
    await Promise.resolve()
    expect(demolished).toEqual([{ kind: 'stairs', id: 0 }, { kind: 'room', id: 1 }])
  })
  it('lets a finger choose before it confirms', () => {
    ui.tool = { kind: 'demolish' }
    const marked = [1, 2, 3].map(() => (click(82, 1, 'touch'), pointer.placement.value?.target))
    expect(marked.map((target) => target?.kind)).toEqual(['stairs', 'room', 'stairs'])
  })
  it('offers the next flight on top of the one that a finger has just built', async () => {
    ui.tool = { kind: 'stairs' }
    pointer.placeGhost(90, 1, true)
    await Promise.resolve()
    await pointer.confirmGhost()
    expect(pointer.placement.value?.command).toEqual({ type: 'buildStairs', x: 89, floor: 2 })
  })
  it('proposes the first flight from the ground, then never one that is too far on foot', async () => {
    const tower = newTower([])
    building.value = buildingView(tower)
    const hall = building.value.rooms[0]
    ui.tool = { kind: 'stairs' }
    // The middle of the view is on floor 1, above the hall.
    shift = hall.x + 3
    camera.freeArea.y = LEVEL_PX
    pointer.placeGhost()
    command = (one) => {
      expect(tower.apply(one)).toBeUndefined()
      building.value = buildingView(tower)
    }
    for (const floor of [0, 1, 2]) {
      await Promise.resolve()
      expect(pointer.placement.value?.command).toMatchObject({ type: 'buildStairs', floor })
      await pointer.confirmGhost()
    }
    expect(pointer.placement.value, 'a fourth flight would lead nowhere').toBeUndefined()
  })
  it('proposes the next room beside the last one on a floor reached by stairs', async () => {
    const tower = newTower([flight(80, 0), room('cafe', 84, 1)])
    building.value = buildingView(tower)
    ui.tool = { kind: 'room', room: 'cafe' }
    pointer.placeGhost(90, 1, true)
    await Promise.resolve()
    await pointer.confirmGhost()
    expect(pointer.placement.value?.command).toMatchObject({ type: 'buildRoom', floor: 1 })
  })
  it('leaves a room where it is pointed when only stairs are there', () => {
    ui.tool = { kind: 'room', room: 'office' }
    pointer.placeGhost(82, 3, true)
    expect(pointer.placement.value?.command).toEqual({ type: 'buildRoom', room: 'office', x: 80, floor: 3 })
  })
})
