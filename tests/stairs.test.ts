import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { PLACES } from '../src/data/places.ts'
import { LINKED_ROOMS, ROOMS, STAIRS, roomSpec, type RoomType } from '../src/data/catalog.ts'
import { TowerAtlas, type Body } from '../src/render/atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX, type Atlas } from '../src/render/atlas/types.ts'
import { Layer } from '../src/render/layer.ts'
import { Crowd, climbedShare } from '../src/render/people/crowd.ts'
import { postureOf } from '../src/render/people/postures.ts'
import { placeRooms } from '../src/render/placedRooms.ts'
import { RoomsView } from '../src/render/roomsView.ts'
import { StructureView } from '../src/render/structureView.ts'
import type { Command } from '../src/sim/commands.ts'
import { PersonState } from '../src/sim/people.ts'
import { RoomFlag, Snapshot, lookState, type BuildingView, type GameStatus } from '../src/worker/protocol.ts'
import { writeSnapshot } from '../src/worker/writeSnapshot.ts'
import { buildingView } from '../src/worker/writeStatus.ts'
import { newTower, room, runTo } from './towers.ts'

// Numbers are painted on a canvas, which only a browser has.
vi.mock('../src/render/marks/numbers.ts', () => ({ addNumber: () => {} }))

const atlas = new TowerAtlas(JSON.parse(readFileSync('src/render/atlas/atlas.json', 'utf8')) as Atlas, new Map())
const EVERYWHERE = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 }
const FRAMES_PER_TICK = 15
/** A tick lasts 250 ms, in which people catch up with the simulation by 200 px at most. */
const LONGEST_STEP_PX = 200 / FRAMES_PER_TICK + 0.5
const STACK_X = 30

const flight = (floor: number): Command => ({ type: 'buildStairs', x: STACK_X, floor })
const cafe = (floor: number) => room('cafe', STACK_X, floor)
const stackedTower = (stack: Command[]) => newTower([
  ...stack, ...[1, 2, 3].flatMap((floor) => [room('studio', 34, floor), room('studio', 24, floor), room('apartment', 60, floor), room('apartment', 64, floor)]), room('cafe', 40, 1), room('restaurant', 50, 2),
], { star: 5 })
const FLIGHTS = [flight(0), flight(1), flight(2)]

/** Where one part is drawn, and whether it is mirrored. */
function drawnParts(view: BuildingView, name: string): { x: number; y: number; isMirrored: boolean }[] {
  const { texture, mirrored, offsetX, offsetY, width } = atlas.part(`${name}.day`)!
  const add = vi.spyOn(Layer.prototype, 'add').mockImplementation(() => {})
  new StructureView(atlas).show(view)
  const drawn = add.mock.calls.filter(([picture]) => picture === texture || picture === mirrored).map(([picture, x, y]) => {
    const isMirrored = picture === mirrored
    return { x: x - (isMirrored ? STAIRS.width * CELL_PX - offsetX - width : offsetX), y: y - offsetY, isMirrored }
  })
  add.mockRestore()
  return drawn
}
const placeOf = ({ size }: BuildingView, { x, bottom }: { x: number; bottom: number }) => ({ x: x * CELL_PX, y: (size.floors + size.basements - 2 - bottom) * LEVEL_PX })

it('every other flight is mirrored in its stairwell, and people go the same way', () => {
  expect([0, 0.5, 1, 1.5, 2].map(climbedShare)).toEqual([0, 0.5, 1, 0.5, 0])
  const view = buildingView(stackedTower(FLIGHTS))
  expect(view.stairs.map(({ bottom }) => bottom % 2)).toEqual([0, 1, 0])
  for (const name of ['sea.stairs', 'stairs.rail']) expect(drawnParts(view, name)).toEqual(view.stairs.map((each) => ({ ...placeOf(view, each), isMirrored: each.bottom % 2 === 1 })))
})

describe('two linked floors', () => {
  const pair = (type: RoomType, floor: number, x = 80) => [room(type, x, floor), room(type, x, floor + 1)]

  it('have stairs that nobody takes for a flight to buy, mirrored in the same way', () => {
    const styles: [name: string, type: RoomType][] = [['wood', 'cafe'], ['glass', 'shop'], ['concrete', 'janitor']]
    for (const [style, type] of styles) {
      const view = buildingView(newTower([...pair(type, 1), ...pair(type, 4, 80 + ROOMS[type].width)]))
      expect(view.innerStairs).toHaveLength(2)
      expect(new Set(view.innerStairs.map(({ bottom }) => bottom % 2)).size).toBe(2)
      for (const name of [`stairs.inner.${style}`, `stairs.inner.${style}.rail`]) expect(drawnParts(view, name)).toEqual(view.innerStairs.map((each) => ({ ...placeOf(view, each), isMirrored: each.bottom % 2 === 1 })))
      for (const name of ['sea.stairs', 'stairs.rail', 'greenhouse']) expect(drawnParts(view, name)).toEqual([])
    }
  })

  it('never show the same furniture twice side by side', () => {
    const empty = buildingView(newTower([]))
    for (const type of LINKED_ROOMS) {
      const cells = ROOMS[type].width
      const bottom = empty.size.basements + (roomSpec(type).floors === 'basement' ? -2 : 1)
      const rooms = [0, 1, 2, 3, 4, 5].map((id) => ({ id, type, x: 40 + (id % 3) * cells, level: bottom + Math.floor(id / 3), price: 'normal' as const, isOpenLeft: id % 3 > 0 }))
      const placed = placeRooms({ ...empty, rooms }, atlas, [])
      for (const { cell, level, pictures } of placed) {
        const beside = placed.find((other) => other.level === level && other.cell === cell + cells)
        if (beside) expect(beside.pictures!.art.plan, type).not.toBe(pictures!.art.plan)
      }
    }
  })

  it('of gardens look like one greenhouse, without stairs', () => {
    const view = buildingView(newTower([...pair('garden', 1), ...pair('garden', 1, 80 + ROOMS.garden.width), room('garden', 80, 4)]))
    expect(drawnParts(view, 'greenhouse')).toEqual([80, 80 + ROOMS.garden.width].map((x) => ({ ...placeOf(view, { x, bottom: view.size.basements + 1 }), isMirrored: false })))
    for (const style of ['wood', 'glass', 'concrete']) expect(drawnParts(view, `stairs.inner.${style}`)).toEqual([])
  })
})

it.each([
  ['stacked flights', FLIGHTS],
  ['the stairs of linked rooms, with a flight between them', [cafe(0), cafe(1), flight(1), cafe(2), cafe(3)]],
])('people climb and go down %s without a jump, and never beside them', (_, stack) => {
  const simulation = stackedTower(stack)
  const { people } = simulation.world
  const view = buildingView(simulation)
  const rooms = placeRooms(view, atlas, [])
  const crowd = new Crowd(atlas)
  crowd.showRooms(rooms, view)
  runTo(simulation, 3, 440)
  const layer = { clear() {}, add() {}, addPicture() {}, addRectangle() {}, flush() {} } as unknown as Layer
  const takeSnapshot = () => {
    const snapshot = Snapshot.forCapacity(people.capacity)
    writeSnapshot(simulation.world, snapshot)
    return snapshot
  }
  let previous = takeSnapshot()
  crowd.readTick(previous, people.count, simulation.tick)
  const shown = crowd as unknown as { shownX: Float32Array; shownY: Float32Array }
  const isInStairwell = (person: number) => shown.shownX[person] >= STACK_X * CELL_PX && shown.shownX[person] <= (STACK_X + STAIRS.width) * CELL_PX
  const isOnFloor = (person: number) => (shown.shownY[person] - ROOM_PX) % LEVEL_PX === 0
  const body = vi.spyOn(crowd as unknown as { drawBody(...args: unknown[]): void }, 'drawBody')
  let children = 0
  const seen = { up: new Set<number>(), down: new Set<number>() }
  for (let tick = 0; tick < 700; tick++) {
    simulation.step()
    const current = takeSnapshot()
    crowd.readTick(current, people.count, simulation.tick)
    const isClimbing = (person: number) => [previous, current].some(({ look }) => lookState(look[person]) === PersonState.Climbing)
    const watched = Array.from({ length: people.count }, (_, person) => person).filter(isClimbing)
    for (const person of watched) if (current.y[person] !== previous.y[person]) seen[current.y[person] > previous.y[person] ? 'up' : 'down'].add(person)
    for (let frame = 1; frame <= FRAMES_PER_TICK; frame++) {
      body.mockClear()
      const before = watched.map((person) => [shown.shownX[person], shown.shownY[person]])
      crowd.draw({
        previous, current, progress: frame / FRAMES_PER_TICK, peopleCount: people.count, area: EVERYWHERE, visibleRooms: rooms, night: 0,
        elapsed: 250 / FRAMES_PER_TICK, ticksPerSecond: 4, hasMotion: true, isReduced: false, planes: [layer, layer, layer, layer], marks: layer,
      })
      watched.forEach((person, index) => {
        // Not drawn before: they come out of a room or into the tower.
        if (Number.isNaN(before[index][0]) || Number.isNaN(shown.shownX[person])) return
        const [x, y] = [shown.shownX[person] - before[index][0], shown.shownY[person] - before[index][1]]
        expect(Math.max(Math.abs(x), Math.abs(y)), `${person} at ${simulation.tick}`).toBeLessThanOrEqual(LONGEST_STEP_PX)
        const child = body.mock.calls.find((call) => call[4] === person && call[1] === 3 && (call[3] as string[])[0] === 'trot')
        if (child) {
          children++
          const [childX, childY] = [child[5] as number, child[6] as number]
          expect(Math.abs(childX - shown.shownX[person]), 'right behind the parent').toBeLessThan(CELL_PX / 2)
          expect(Math.abs(childY - shown.shownY[person]), 'on a step next to the one of the parent').toBeLessThan(LEVEL_PX / 4)
        }
        expect(isInStairwell(person) || isOnFloor(person), `${person} at ${simulation.tick}`).toBe(true)
      })
    }
    previous = current
  }
  expect(seen.up.size).toBeGreaterThan(10)
  expect(seen.down.size).toBeGreaterThan(10)
  expect(children, 'a child follows its parent on the stairs').toBeGreaterThan(0)
})

it('no dirt floats over the stairs of a duplex', () => {
  const view = buildingView(newTower([80, 84, 88].map((x) => room('duplex', x, 3)), { star: 3 }))
  const rooms = placeRooms(view, atlas, []).filter(({ type }) => type === 'duplex')
  const roomsView = new RoomsView(atlas)
  roomsView.show(rooms, 'sea')
  roomsView.showStatus({ roomLooks: Uint16Array.from({ length: 9 }, () => RoomFlag.Dirty) } as unknown as GameStatus)
  const cover = vi.spyOn(roomsView.cover, 'addPicture').mockImplementation(() => {})
  roomsView.draw(EVERYWHERE, 0)
  for (const { x, y, width } of rooms) {
    const fromTop = cover.mock.calls.filter(([, left]) => left >= x && left < x + width).map(([, , top]) => (top - y) / LEVEL_PX)
    expect(fromTop.filter((storey) => storey === 1)).toHaveLength(ROOMS.duplex.width)
    expect(fromTop.filter((storey) => storey === 0)).toHaveLength(ROOMS.duplex.width - 1)
  }
})

it('a stopped cooling is dark from the first picture of a loaded game', () => {
  const tower = newTower([{ type: 'buildShaft', kind: 'standard', x: 38, bottom: -2, top: 2, cars: 1 }, { type: 'buildRoom', room: 'cooling', x: 40, floor: -2 }], { place: PLACES.desert })
  const [cooling] = placeRooms(buildingView(tower), atlas, []).filter(({ type }) => type === 'cooling')
  const roomsView = new RoomsView(atlas)
  const lampAfter = (looks: number | undefined): number => {
    roomsView.reset()
    cooling.lamp = 0
    roomsView.show([cooling], 'desert')
    for (let now = 0; now < 3000; now += 16) {
      if (now >= 300 && looks !== undefined) roomsView.showStatus({ roomLooks: Uint16Array.from({ length: 9 }, () => looks) } as unknown as GameStatus)
      roomsView.updateLamps(720, now, 16)
      if (looks) expect(cooling.lamp, `${now} ms`).toBe(0)
    }
    return cooling.lamp
  }
  expect([lampAfter(undefined), lampAfter(RoomFlag.Stopped), lampAfter(0)]).toEqual([0, 0, 1])
})

it('people of a duplex are on one of its floors, day and night, and never on its stairs', () => {
  const x = 80
  const simulation = newTower([{ type: 'buildShaft', kind: 'standard', x: x - 2, bottom: 0, top: 4, cars: 1 }, room('duplex', x, 3), room('duplex', x + ROOMS.duplex.width, 3)], { star: 3 })
  const { people } = simulation.world
  runTo(simulation, 3, 0)
  const view = buildingView(simulation)
  const rooms = placeRooms(view, atlas, [])
  const duplexes = rooms.filter(({ type }) => type === 'duplex')
  const crowd = new Crowd(atlas)
  crowd.showRooms(rooms, view)
  const layer = { clear() {}, add() {}, addPicture() {}, addRectangle() {}, flush() {} } as unknown as Layer
  const body = vi.spyOn(crowd as unknown as { drawBody(...args: unknown[]): void }, 'drawBody')
  const seen = new Set<string>()
  let previous: Snapshot | undefined
  for (let tick = 0; tick < 1440; tick++) {
    simulation.step()
    const current = Snapshot.forCapacity(people.capacity)
    writeSnapshot(simulation.world, current)
    crowd.readTick(current, people.count, simulation.tick)
    body.mockClear()
    crowd.draw({
      previous: previous ?? current, current, progress: 1, peopleCount: people.count, area: EVERYWHERE, visibleRooms: rooms, night: 0, elapsed: 250,
      ticksPerSecond: 4, hasMotion: true, isReduced: false, planes: [layer, layer, layer, layer], marks: layer,
    })
    for (const { y, x: left, width, height, pictures } of duplexes) {
      const upperXs = pictures!.art.spots.filter((spot) => spot.y < LEVEL_PX).map((spot) => left + spot.x)
      for (const [, , drawn, activities, , personX, personY] of body.mock.calls as [unknown, number, Body, string[], number, number, number][]) {
        if (personX < left || personX >= left + width || personY < y || personY >= y + height) continue
        const [feet, posture] = [personY - y, postureOf(activities[0])]
        const isUpper = feet < LEVEL_PX
        const isBed = posture === 'lying'
        expect(isUpper ? feet <= ROOM_PX : feet >= LEVEL_PX + (isBed ? 40 : 50), `${activities[0]} at ${feet}`).toBe(true)
        if (isUpper) expect(personX >= Math.min(...upperXs) && personX <= Math.max(...upperXs), 'nobody comes in from the void').toBe(true)
        seen.add(`${isUpper ? 'above' : 'below'}, ${drawn.art.isChild ? 'child' : isBed ? 'asleep' : 'awake'}`)
      }
    }
    previous = current
  }
  expect([...seen].sort()).toEqual(['above, asleep', 'above, awake', 'above, child', 'below, asleep', 'below, awake', 'below, child'])
})
