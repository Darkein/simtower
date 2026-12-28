import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { STAIRS } from '../src/data/catalog.ts'
import { TowerAtlas } from '../src/render/atlas/loadAtlas.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX, type Atlas } from '../src/render/atlas/types.ts'
import { Layer } from '../src/render/layer.ts'
import { Crowd, climbedShare } from '../src/render/people/crowd.ts'
import { placeRooms } from '../src/render/placedRooms.ts'
import { StructureView } from '../src/render/structureView.ts'
import { PersonState } from '../src/sim/people.ts'
import { Snapshot, lookState } from '../src/worker/protocol.ts'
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

const stackedTower = () => newTower([
  ...[0, 1, 2].map((floor) => ({ type: 'buildStairs' as const, x: STACK_X, floor })),
  ...[1, 2, 3].flatMap((floor) => [room('office', 34, floor), room('office', 24, floor), room('apartment', 60, floor), room('apartment', 64, floor)]), room('cafe', 40, 1), room('restaurant', 50, 2),
], { star: 5 })

it('every other flight is mirrored in its stairwell, and people go the same way', () => {
  expect([0, 0.5, 1, 1.5, 2].map(climbedShare)).toEqual([0, 0.5, 1, 0.5, 0])
  const view = buildingView(stackedTower())
  const structure = new StructureView(atlas)
  const add = vi.spyOn(Layer.prototype, 'add').mockImplementation(() => {})
  structure.show(view)
  const { texture, mirrored, offsetX, width } = atlas.part('sea.stairs.day')!
  const left = STACK_X * CELL_PX
  const drawn = add.mock.calls.filter(([picture]) => picture === texture || picture === mirrored).map(([picture, x]) => ({ picture, x }))
  add.mockRestore()
  expect(drawn).toEqual(view.stairs.map(({ bottom }) => (bottom % 2 === 0
    ? { picture: texture, x: left + offsetX }
    : { picture: mirrored, x: left + STAIRS.width * CELL_PX - offsetX - width })))
})

it('people climb and go down stacked flights without a jump, and never beside them', () => {
  const simulation = stackedTower()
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
