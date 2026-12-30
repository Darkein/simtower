import { afterAll, beforeEach, describe, expect, it, test, vi } from 'vitest'
import type { Game } from '../src/game.ts'
import { CELL_PX, LEVEL_PX } from '../src/render/atlas/types.ts'
import type { Camera } from '../src/render/camera.ts'
import type { Command, Quote, Target } from '../src/sim/commands.ts'
import { alignFlight, alignRoom, isFlightPlaceFree, isRoomPlaceFree } from '../src/ui/building.ts'
import { spotForNew } from '../src/ui/guide/spots.ts'
import { PointerControls } from '../src/ui/pointer.ts'
import { cutOffWarning, isPlaceReached, legsFromGround, priceWarning } from '../src/ui/reach.ts'
import { buildingView } from '../src/worker/writeStatus.ts'
import type { Price } from '../src/data/balance.ts'
import { ROOMS, type RoomType } from '../src/data/catalog.ts'
import { FEAT_ROOMS } from '../src/data/feats.ts'
import { PLACES } from '../src/data/places.ts'
import { cutOffText } from '../src/data/texts.ts'
import { Rng } from '../src/sim/rng.ts'
import { Router } from '../src/sim/routing.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { LIFT, copyOf, newTower, room } from './towers.ts'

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
      for (let level = 0; level < view.slabs.length; level++) expect(reached[level] !== undefined, `tower ${index}, ${type}, level ${level}`).toBe(router.isReachable({ type, x: 0, level }))
    }
  }
})

test('demolishing warns about the rooms that nobody could reach any more', () => {
  const view = buildingView(newTower([...[0, 1, 2].map((floor) => flight(80, floor)), room('apartment', 84, 1), room('apartment', 84, 2), room('apartment', 84, 3), room('apartment', 84, 6)]))
  const warnings = view.stairs.map(({ id }) => cutOffWarning(view, { kind: 'stairs', id }))
  expect(warnings).toEqual(['3\u00a0pièces ne seraient plus desservies.', '2\u00a0pièces ne seraient plus desservies.', '1 pièce ne serait plus desservie.'])
  const withLift = buildingView(newTower([LIFT, flight(80, 0), room('office', 84, 1)]))
  expect(cutOffWarning(withLift, { kind: 'stairs', id: 0 })).toBeUndefined()
  expect(cutOffWarning(withLift, { kind: 'shaft', id: 0 }), 'the stairs still lead there').toBeUndefined()
})

describe('floors linked by inner stairs', () => {
  const [FLOOR, CAFE] = [2, ROOMS.cafe.width]

  it('a demolition warns about the rooms that they serve, wherever they are', () => {
    const view = buildingView(newTower([flight(80, 0), room('cafe', 90, 1), room('cafe', 90, 2), room('apartment', 70, 2), room('apartment', 70, 3)]))
    expect(cutOffWarning(view, { kind: 'room', id: 1 })).toBe(cutOffText(2))
    expect(cutOffWarning(view, { kind: 'room', id: 2 }), 'the room to demolish does not count').toBe(cutOffText(1))
    expect(cutOffWarning(view, { kind: 'room', id: 3 })).toBeUndefined()
  })

  /** Three cafés at a high price hold floors 0 and 1, and two others floors 1 and 2. Without the first one, there is room between them for a link. */
  function neighbours(): Simulation {
    const row = [0, 1, 2].map((column) => room('cafe', 80 + column * CAFE, 1))
    const simulation = newTower([...row, room('cafe', 80 + CAFE, 0), { type: 'setPrice', room: 1, price: 'high' }, room('cafe', 80 + 3 * CAFE, 1), room('cafe', 80 + 3 * CAFE, 2), room('apartment', 70, 2)])
    expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: 1 } })).toBeUndefined()
    return simulation
  }

  it('a price warns when it links a floor to another one instead', () => {
    const view = buildingView(neighbours())
    expect(view.innerStairs.map(({ room: id }) => id)).toEqual([4, 5])
    expect(priceWarning(view, 5, 'high')).toBe(cutOffText(2))
    expect(priceWarning(view, 6, 'high'), 'the same from the other floor').toBe(cutOffText(2))
    expect([priceWarning(view, 5, 'low'), priceWarning(view, 5, 'normal'), priceWarning(view, 2, 'low')]).toEqual([undefined, undefined, undefined])
  })

  it('without the paid flight in front of them, they come back', () => {
    const view = buildingView(newTower([flight(80, 0), room('cafe', 90, 1), flight(90, 1), room('cafe', 90, 2), room('apartment', 70, 2)]))
    expect(view.innerStairs).toEqual([])
    expect(cutOffWarning(view, { kind: 'stairs', id: 1 })).toBeUndefined()
    expect(cutOffWarning(view, { kind: 'stairs', id: 0 })).toBe(cutOffText(3))
  })

  it('without its hall, an express no longer stops', () => {
    const express: Command = { type: 'buildShaft', kind: 'express', x: 58, bottom: 0, top: 15, cars: 2 }
    const view = buildingView(newTower([express, room('hall', 70, 15), room('cafe', 90, 15)], { star: 5 }))
    expect(cutOffWarning(view, { kind: 'room', id: 1 })).toBe(cutOffText(1))
  })

  it('a room pointed one cell beside its twin goes right above, below or beside it', () => {
    const view = buildingView(newTower([room('cafe', 90, FLOOR), room('hotelRoom', 100, FLOOR)]))
    const at = (x: number, floor: number, type: RoomType = 'cafe') => alignRoom(view, type, x, floor)
    for (const floor of [FLOOR - 1, FLOOR + 1]) expect([88, 89, 90, 91, 92].map((x) => at(x, floor))).toEqual([undefined, 90, 90, 90, undefined])
    expect([90 - CAFE - 2, 90 - CAFE - 1, 90 + CAFE, 90 + CAFE + 1, 90 + CAFE + 2].map((x) => at(x, FLOOR))).toEqual([undefined, 90 - CAFE, 90 + CAFE, 90 + CAFE, undefined])
    expect([at(91, FLOOR + 1, 'shop'), at(101, FLOOR + 1, 'hotelRoom'), at(91, FLOOR + 2)]).toEqual([undefined, undefined, undefined])
    const crowded = buildingView(newTower([room('cafe', 90, FLOOR), room('shop', 86, FLOOR + 1)]))
    expect(alignRoom(crowded, 'cafe', 91, FLOOR + 1), 'the exact place is taken').toBeUndefined()
  })
})

describe('the interface and the simulation agree on random towers', () => {
  const TYPES = ['cafe', 'office', 'janitor', 'apartment', 'garden', 'security', 'duplex'] as const
  const COLUMNS = 24
  const TOP = 7
  const isReached = ({ world }: Simulation) => {
    const router = new Router(world.building)
    return new Set(world.building.rooms.filter((each) => !each.isDemolished && router.isReachable(each)).map(({ id }) => id))
  }
  /** Rooms that lose their way when a command goes through. */
  function lostBy(simulation: Simulation, command: Command): number {
    const [before, after] = [isReached(simulation), copyOf(simulation)]
    expect(after.apply(command)).toBeUndefined()
    const still = isReached(after)
    return [...before].filter((id) => !still.has(id) && !after.world.building.rooms[id].isDemolished).length
  }
  const warningFor = (lost: number) => (lost > 0 ? cutOffText(lost) : undefined)
  function randomTower(rng: Rng): Simulation {
    const simulation = newTower([], { star: 5 })
    const type = () => TYPES[rng.between(0, TYPES.length - 1)]
    const x = () => 80 + rng.between(0, COLUMNS)
    if (rng.between(0, 1) === 0) simulation.apply({ type: 'buildShaft', kind: rng.between(0, 1) === 0 ? 'service' : 'standard', x: 76, bottom: 0, top: rng.between(1, 3), cars: 1 })
    for (let step = 0; step < 60; step++) {
      const floor = rng.between(0, TOP)
      const chance = rng.between(0, 9)
      const { rooms } = simulation.world.building
      const twin = rooms[rng.between(0, rooms.length - 1)]
      if (chance < 2) simulation.apply(flight(x(), floor))
      else if (chance < 5 && twin.id > 0) simulation.apply(room(twin.type, twin.x, simulation.world.building.toFloor(twin.level) + (rng.between(0, 1) === 0 ? 1 : -1)))
      else if (chance === 5 && twin.id > 0) simulation.apply({ type: 'setPrice', room: twin.id, price: 'high' })
      else simulation.apply(room(type(), x(), floor))
    }
    return simulation
  }

  it('about what can be reached, what would be cut off, and where flights and rooms fit', () => {
    const rng = new Rng(11)
    let warnings = 0
    let crossings = 0
    for (let round = 0; round < 40; round++) {
      const simulation = randomTower(rng)
      const { building } = simulation.world
      const view = buildingView(simulation)
      const router = new Router(building)
      for (const type of ['office', 'janitor'] as const) {
        const legs = legsFromGround(view, type === 'janitor')
        for (let level = 0; level < view.slabs.length; level++) expect(legs[level] !== undefined, `round ${round}, ${type}, level ${level}`).toBe(router.isReachable({ type, x: 0, level }))
      }
      for (const { id, type } of view.rooms.slice(1)) {
        const target = { kind: 'room', id } as const
        const lost = lostBy(simulation, { type: 'demolish', target })
        warnings += Math.min(lost, 1)
        expect(cutOffWarning(view, target), `round ${round}, room ${id}`).toBe(warningFor(lost))
        if (ROOMS[type].income === 0) continue
        for (const price of ['normal', 'high'] satisfies Price[]) expect(priceWarning(view, id, price), `round ${round}, room ${id}, ${price}`).toBe(warningFor(lostBy(simulation, { type: 'setPrice', room: id, price })))
      }
      for (const { id } of view.stairs) expect(cutOffWarning(view, { kind: 'stairs', id }), `round ${round}, flight ${id}`).toBe(warningFor(lostBy(simulation, { type: 'demolish', target: { kind: 'stairs', id } })))
      for (let floor = 0; floor <= TOP + 1; floor++) for (let x = 78; x < 82 + COLUMNS; x++) {
        const isAllowed = !building.check(flight(x, floor) as Parameters<typeof building.check>[0])
        expect(isFlightPlaceFree(view, x, floor), `round ${round}, flight at ${x} ${floor}`).toBe(isAllowed)
        crossings += Number(!isAllowed && isFlightPlaceFree({ ...view, innerStairs: [] }, x, floor))
        for (const type of ['cafe', 'janitor', 'duplex'] as const) {
          const quote = simulation.quote(room(type, x, floor))
          expect(isRoomPlaceFree(view, type, x, floor)).toBe(!quote.error)
          if (!quote.error) expect(isPlaceReached(view, type, x, building.toLevel(floor)), `round ${round}, ${type} at ${x} ${floor}`).toBe(quote.cutOffRooms === 0)
        }
      }
    }
    expect(warnings, 'some demolitions cut rooms off').toBeGreaterThan(20)
    expect(crossings, 'some flights would take the only place of inner stairs').toBeGreaterThan(0)
  })
})

/** With every great place open. */
function greatTower(commands: Command[]): Simulation {
  const simulation = newTower([], { star: 5 })
  simulation.world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: [...FEAT_ROOMS] }
  for (const one of commands) expect(simulation.apply(one)).toBeUndefined()
  return simulation
}

it('the interface and the simulation agree on where a great place fits, and on who can come', () => {
  const simulation = greatTower([LIFT, flight(75, 2), room('departmentStore', 90, 0), room('cinema', 76, 5), room('museum', 100, 4), room('pool', 65, 9), room('office', 65, 7)])
  const view = buildingView(simulation)
  const { building } = simulation.world
  for (const type of FEAT_ROOMS) for (let floor = -2; floor < 30; floor++) for (let x = 40; x < 125; x++) {
    const { error, cutOffRooms } = simulation.quote(room(type, x, floor))
    // The interface has its own words for the floors where such a room never goes.
    if (error === 'invalid-floor' || error === 'out-of-bounds') continue
    expect(isRoomPlaceFree(view, type, x, floor), `${type} ${x} ${floor}`).toBe(!error)
    if (!error) expect(isPlaceReached(view, type, x, building.toLevel(floor)), `${type} ${x} ${floor}`).toBe(cutOffRooms === 0)
  }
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
  let link: Quote['link']
  let price: number
  let money: number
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
    link = undefined
    ;[price, money] = [0, 0]
    building = { value: buildingView(simulation) }
    const game = {
      ui, building, status: { value: undefined },
      quote: async () => ({ cost: price, error: price > money ? 'not-enough-money' : undefined, cutOffRooms: 0, link }),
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
  it.each(['hotelRoom', 'suite', 'cafe', 'hostel'] as const)('proposes the next room against the last one, whatever its width (%s)', async (type) => {
    const tower = newTower([LIFT, flight(80, 0), room('office', 84, 1)], { star: 3 })
    tower.world.policies.push('grandStanding')
    building.value = buildingView(tower)
    ui.tool = { kind: 'room', room: type }
    command = (one) => {
      expect(tower.apply(one)).toBeUndefined()
      building.value = buildingView(tower)
    }
    pointer.placeGhost(100, 1, true)
    for (let count = 0; count < 3; count++) {
      await Promise.resolve()
      const { x } = pointer.placement.value!.command as { x: number }
      await pointer.confirmGhost()
      expect(pointer.placement.value?.command).toMatchObject({ x: x + ROOMS[type].width, floor: 1 })
    }
  })
  it('proposes a place against a room rather than one that leaves a gap where nothing fits', () => {
    building.value = buildingView(newTower([LIFT, room('office', 80, 1)]))
    ui.tool = { kind: 'room', room: 'hotelRoom' }
    camera.freeArea.y = LEVEL_PX
    for (const gap of [0, 1, 2]) {
      // The middle of the view is the middle cell of a room placed this far from the office.
      shift = 84 + gap + 1
      pointer.placeGhost()
      expect(pointer.placement.value?.command).toMatchObject({ x: 84, floor: 1 })
    }
  })
  it('follows the money while the ghost stays in place', async () => {
    const answer = () => new Promise((resolve) => setTimeout(resolve))
    ;[price, money] = [500, 400]
    const receive = async (amount: number) => {
      pointer.followMoney((money = amount))
      await answer()
    }
    ui.tool = { kind: 'room', room: 'office' }
    pointer.placeGhost(90, 1, true)
    await answer()
    expect(pointer.placement.value).toMatchObject({ canConfirm: false, error: 'not-enough-money' })
    await receive(500)
    expect(pointer.placement.value).toMatchObject({ canConfirm: true, error: undefined })
    expect(pointer.ghost?.isAllowed).toBe(true)
    await receive(499)
    expect(pointer.placement.value).toMatchObject({ canConfirm: false, error: 'not-enough-money' })
    pointer.clearGhost()
    at('pointermove', 90, 1, 'mouse')
    await answer()
    expect(ui.hint?.isError).toBe(true)
    await receive(600)
    expect(ui.hint?.isError, 'under a mouse that does not move').toBe(false)
    expect(pointer.ghost?.isAllowed).toBe(true)
  })
  it.each(['mouse', 'touch'])('puts a tall room of the basements just under the ground floor (%s)', async (type) => {
    const answer = () => new Promise((resolve) => setTimeout(resolve))
    const tower = newTower([], { place: PLACES.desert })
    building.value = buildingView(tower)
    for (const tool of ['cooling', 'foundation'] as const) {
      ui.tool = { kind: 'room', room: tool }
      for (const [pointed, floor] of [[-1, -2], [-2, -2], [-4, -4]]) {
        pointer.clearGhost()
        if (type === 'mouse') at('pointermove', 20, pointed, 'mouse')
        else pointer.placeGhost(20, pointed, true)
        await answer()
        expect(pointer.ghost, `${tool} on ${pointed}`).toMatchObject({ bottomFloor: floor, topFloor: floor + 1 })
      }
    }
    pointer.clearGhost()
    at('pointermove', 20, 0, 'mouse')
    await answer()
    expect(pointer.ghost, 'refused above the ground').toMatchObject({ bottomFloor: 0 })
  })
  it('never turns an elevator upside down at the highest floor that the sand carries', async () => {
    building.value = buildingView(newTower([], { place: PLACES.desert }))
    const { freeFloors } = PLACES.desert.foundations!
    ui.tool = { kind: 'shaft', shaft: 'standard' }
    for (const [pointed, bottom, isCarried] of [[1, 1, true], [freeFloors, freeFloors - 1, true], [freeFloors + 1, freeFloors + 1, false], [freeFloors + 4, freeFloors + 4, false]] as const) {
      pointer.placeGhost(60, pointed, true)
      await Promise.resolve()
      const { bottom: from, top } = pointer.placement.value!.command as { bottom: number; top: number }
      expect(from).toBe(bottom)
      expect(top).toBeGreaterThan(from)
      expect(top <= freeFloors, `asked on floor ${pointed}`).toBe(isCarried)
    }
  })
  it('finds the last place for a foundation at the other end of the basement', async () => {
    const row = [-1, -3].flatMap((floor) => [0, 1].flatMap((layer) => Array.from({ length: 19 }, (_, index) => room('parking', 14 + index * ROOMS.parking.width, floor - layer))))
    const tower = newTower([], { place: PLACES.desert, star: 3 })
    for (const command of row) expect(tower.apply(command), JSON.stringify(command)).toBeUndefined()
    building.value = buildingView(tower)
    ui.tool = { kind: 'room', room: 'foundation' }
    camera.freeArea.y = 0
    shift = 60
    pointer.placeGhost()
    await Promise.resolve()
    const { x, floor } = pointer.placement.value!.command as { x: number; floor: number }
    expect(isRoomPlaceFree(building.value, 'foundation', x, floor)).toBe(true)
  })
  it('selects the room behind inner stairs, never them', () => {
    building.value = buildingView(newTower([room('cafe', 80, 1), room('cafe', 80, 2)]))
    const [{ x }] = building.value.innerStairs
    ui.tool = undefined
    for (const [floor, id] of [[1, 1], [2, 2], [1, 1]]) {
      for (const cell of [x, x + 1]) {
        click(cell, floor)
        expect(ui.selected).toEqual({ kind: 'room', id })
      }
    }
  })
  it('proposes to a finger a floor that only the new room would link', () => {
    // Floor 1 is reached on foot, but full near the middle of the view.
    const offices = [-3, -2, -1, 1, 2, 3].map((column) => room('office', 74 + column * ROOMS.office.width, 1))
    building.value = buildingView(newTower([flight(70, 0), room('cafe', 74, 1), ...offices]))
    ui.tool = { kind: 'room', room: 'cafe' }
    camera.freeArea.y = 4 * LEVEL_PX
    shift = 76
    pointer.placeGhost()
    expect(pointer.placement.value?.command).toEqual({ type: 'buildRoom', room: 'cafe', x: 74, floor: 2 })
  })
  it.each(['mouse', 'touch'])('takes a tall room by either of its floors (%s)', (type) => {
    building.value = buildingView(newTower([room('office', 90, 1), room('duplex', 80, 1)], { star: 3 }))
    for (const floor of [1, 2]) {
      ui.selected = undefined
      click(82, floor, type)
      expect(ui.selected).toEqual({ kind: 'room', id: 2 })
    }
    click(82, 3, type)
    expect(ui.selected).toBeUndefined()
    ui.tool = { kind: 'demolish' }
    click(82, 2, type)
    expect(pointer.ghost).toMatchObject({ x: 80, bottomFloor: 1, topFloor: 2 })
  })
  it.each(FEAT_ROOMS)('takes a great place by any of its floors, up to its last cell (%s)', (type) => {
    building.value = buildingView(greatTower([room(type, 80, 1), room('office', 80 + ROOMS[type].width, 1)]))
    for (let floor = 1; floor <= ROOMS[type].height; floor++) for (const x of [80, 79 + ROOMS[type].width]) {
      ui.selected = undefined
      click(x, floor)
      expect(ui.selected, `${x} ${floor}`).toEqual({ kind: 'room', id: 1 })
    }
    for (const [x, floor] of [[79, 1], [80, ROOMS[type].height + 1]]) {
      click(x, floor)
      expect(ui.selected).toBeUndefined()
    }
  })
  it('finds a free place for the widest one beside a full tower', () => {
    const columns = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4]
    const offices = columns.flatMap((column) => Array.from({ length: 14 }, (_, floor) => room('office', 85 + column * ROOMS.office.width, floor + 1)))
    building.value = buildingView(greatTower([LIFT, ...offices]))
    ui.tool = { kind: 'room', room: 'museum' }
    camera.freeArea.y = 6 * LEVEL_PX
    shift = 85
    pointer.placeGhost()
    const { x, floor } = pointer.placement.value!.command as { x: number; floor: number }
    expect(isRoomPlaceFree(building.value, 'museum', x, floor)).toBe(true)
  })
  it('proposes to a finger the next tall room beside the last one, on the floor that people reach', async () => {
    const tower = newTower([flight(80, 0), room('duplex', 84, 1)], { star: 3 })
    building.value = buildingView(tower)
    ui.tool = { kind: 'room', room: 'duplex' }
    pointer.placeGhost(82, 1, true)
    await Promise.resolve()
    expect(pointer.placement.value).toMatchObject({ bottomFloor: 1, topFloor: 2, text: 'Étages 1 et 2 : 0\u00a0€' })
    await pointer.confirmGhost()
    expect(pointer.placement.value?.command).toMatchObject({ type: 'buildRoom', room: 'duplex', floor: 1 })
  })
  it('puts a tall room pointed at the very top just under it, and slides it past what is on its upper floor', () => {
    const { floors } = building.value.size
    ui.tool = { kind: 'room', room: 'duplex' }
    pointer.placeGhost(90, floors - 1, true)
    expect(pointer.placement.value).toMatchObject({ bottomFloor: floors - 2, topFloor: floors - 1 })
    // Its middle is on cell 78, and the office of floor 1 starts at 80.
    pointer.placeGhost(79, 0, true)
    expect(pointer.placement.value?.command).toMatchObject({ x: 76, floor: 0 })
  })
  it('says how the room would be linked, until the tool goes', async () => {
    ui.tool = { kind: 'room', room: 'cafe' }
    link = { side: 'below', price: 'high' }
    at('pointermove', 90, 1, 'mouse')
    await Promise.resolve()
    expect(ui.link).toEqual(link)
    pointer.changeTool()
    expect(ui.link).toBeUndefined()
    pointer.placeGhost(90, 1, true)
    await Promise.resolve()
    expect(ui.link).toEqual(link)
  })
  it('leaves a room where it is pointed when only stairs are there', () => {
    ui.tool = { kind: 'room', room: 'office' }
    pointer.placeGhost(82, 3, true)
    expect(pointer.placement.value?.command).toEqual({ type: 'buildRoom', room: 'office', x: 80, floor: 3 })
  })
})
