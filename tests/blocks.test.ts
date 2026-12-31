import { describe, expect, it, test } from 'vitest'
import { LINKED_ROOMS, MAX_LINKED_ROOMS, ROOMS, STAIRS, type RoomType } from '../src/data/catalog.ts'
import type { Price } from '../src/data/balance.ts'
import { MAX_ROOMS, isStairwellFree, type Room } from '../src/sim/building.ts'
import { adoptPrice, blocksOf, innerStairsOf } from '../src/sim/links.ts'
import { Phase, PersonState, Role } from '../src/sim/people.ts'
import { Rng } from '../src/sim/rng.ts'
import { Router } from '../src/sim/routing.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { surveyRooms } from '../src/sim/survey.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { copyOf, newTower, room, run, runTo } from './towers.ts'

const WIDTH = ROOMS.cafe.width

/** Cafés named by their column and their floor, in the order in which they were built. */
class Plan {
  readonly rooms: Room[] = []

  build(column: number, level: number, type: RoomType = 'cafe'): Room {
    const added = { id: this.rooms.length, type, x: column * ROOMS[type].width, level, price: 'normal', isDemolished: false } as Room
    this.rooms.push(added)
    adoptPrice(this.rooms, added)
    return added
  }

  /** The columns of each floor of each block, the lower floor first. */
  get blocks(): number[][][] {
    return [...new Set([...blocksOf(this.rooms).values()].map((block) => JSON.stringify(block.map((row) => row.map(({ x }) => x / WIDTH)))))].map((block) => JSON.parse(block) as number[][])
  }

  get stairs() {
    return innerStairsOf(blocksOf(this.rooms).values(), []).map(({ room: id, bottom }) => [this.rooms[id].x / WIDTH, bottom])
  }
}
function planOf(...places: [column: number, level: number][]): Plan {
  const plan = new Plan()
  for (const place of places) plan.build(...place)
  return plan
}

describe('blocks of two floors', () => {
  it('hold three rooms by floor, and one staircase that stays with the first pair', () => {
    const whole = planOf([0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2])
    expect(whole.blocks).toEqual([[[0, 1, 2], [0, 1, 2]]])
    expect(whole.stairs).toEqual([[0, 1]])
    expect(planOf([1, 1], [1, 2], [0, 1], [0, 2]).stairs).toEqual([[1, 1]])
    expect(planOf([0, 1], [0, 2], [1, 2], [2, 2]).blocks).toEqual([[[0], [0, 1, 2]]])
  })

  it('come out the same from the sides or floor by floor', () => {
    expect(planOf([0, 1], [0, 2], [2, 1], [2, 2], [1, 1], [1, 2]).blocks).toEqual([[[0, 1, 2], [0, 1, 2]]])
    expect(planOf([0, 1], [2, 1], [1, 1], [0, 2], [2, 2], [1, 2]).blocks).toEqual([[[0, 1, 2], [0, 1, 2]]])
  })

  it('need the very same place, type and price, and stop at two floors', () => {
    const shifted = new Plan()
    shifted.build(0, 1)
    shifted.rooms.push({ ...shifted.rooms[0], id: 1, x: 1, level: 2 })
    expect(innerStairsOf(blocksOf(shifted.rooms).values(), [])).toEqual([])
    const tower = planOf([0, 1], [0, 2], [0, 3], [0, 4])
    expect(tower.stairs).toEqual([[0, 1], [0, 3]])
    tower.rooms[1].price = 'high'
    expect(tower.stairs).toEqual([[0, 3]])
  })

  it('leave a floor linked to a single other one', () => {
    expect(planOf([0, 1], [2, 2], [0, 2], [2, 3], [1, 2]).stairs).toEqual([[0, 1], [2, 2]])
  })

  it('every type but the garden has stairs', () => {
    for (const type of LINKED_ROOMS) {
      const plan = new Plan()
      plan.build(0, 1, type)
      plan.build(0, 2, type)
      const [stairs] = innerStairsOf(blocksOf(plan.rooms).values(), [])
      if (type === 'garden') expect(stairs).toBeUndefined()
      else expect(stairs).toMatchObject({ room: 0, bottom: 1, type })
      expect((stairs?.x ?? 0) + STAIRS.width).toBeLessThanOrEqual(ROOMS[type].width)
    }
  })
})

test('a new room takes the price below or above it, after the one beside it', () => {
  const plan = planOf([0, 1], [1, 2])
  plan.rooms[0].price = 'low'
  plan.rooms[1].price = 'high'
  expect(plan.build(0, 2).price).toBe('high')
  expect(plan.build(1, 1).price).toBe('low')
  const above = planOf([0, 2])
  above.rooms[0].price = 'low'
  expect(above.build(0, 1).price).toBe('low')
})

test('in random plans, a construction never breaks a block', () => {
  const rng = new Rng(7)
  const prices: Price[] = ['low', 'normal']
  for (let round = 0; round < 400; round++) {
    const plan = new Plan()
    for (let step = 0; step < 40; step++) {
      const before = [...blocksOf(plan.rooms).values()].map((block) => block.flat())
      const linked = plan.stairs
      const [column, level] = [rng.between(0, 5), rng.between(1, 4)]
      const there = plan.rooms.find((each) => !each.isDemolished && each.x === column * WIDTH && each.level === level)
      if (!there) plan.build(column, level)
      else if (rng.between(0, 2) === 0) there.isDemolished = true
      else for (const each of blocksOf(plan.rooms).get(there)!.flat()) each.price = prices[rng.between(0, 1)]
      const blocks = blocksOf(plan.rooms)
      for (const block of blocks.values()) {
        expect(block.length).toBeLessThanOrEqual(2)
        for (const row of block) {
          expect(row.length).toBeLessThanOrEqual(MAX_LINKED_ROOMS)
          row.slice(1).forEach(({ x }, index) => expect(x).toBe(row[index].x + WIDTH))
        }
        if (block.length === 2) expect(block[0].some(({ x }) => block[1].some((other) => other.x === x))).toBe(true)
        expect(new Set(block.flat().map(({ price }) => price)).size).toBe(1)
      }
      if (there) continue
      for (const members of before) expect(members.every((each) => blocks.get(members[0])!.flat().includes(each))).toBe(true)
      // Two blocks may become one, with a single staircase.
      for (const [at, bottom] of linked) expect(blocks.get(plan.rooms.find((each) => !each.isDemolished && each.x === at * WIDTH && each.level === bottom)!)).toHaveLength(2)
    }
  }
})

const cafe = (floor: number, column = 0, type: RoomType = 'cafe') => ({ type: 'buildRoom', room: type, x: 80 + column * ROOMS[type].width, floor }) as const
const flight = (x: number, floor: number) => ({ type: 'buildStairs' as const, x, floor })
const isReachable = ({ world: { building } }: Simulation, type: RoomType, floor: number) => new Router(building).isReachable({ type, x: 0, level: building.toLevel(floor) })
const placesOf = (simulation: Simulation) => buildingView(simulation).innerStairs.map(({ x, bottom }) => [x, simulation.world.building.toFloor(bottom)])

describe('inner stairs', () => {
  it('serve the whole floor for everybody, those of the staff for the staff only', () => {
    const simulation = newTower([cafe(0), cafe(1), room('apartment', 60, 1)])
    expect(isReachable(simulation, 'apartment', 1)).toBe(true)
    const staff = newTower([cafe(0, 0, 'janitor'), cafe(1, 0, 'janitor')])
    expect([isReachable(staff, 'janitor', 1), isReachable(staff, 'apartment', 1)]).toEqual([true, false])
  })

  it('count in the three flights of a trip', () => {
    const simulation = newTower([flight(60, 0), flight(60, 1), cafe(2), cafe(3), cafe(4), room('apartment', 90, 4), flight(60, 3)])
    expect([2, 3, 4].map((floor) => isReachable(simulation, 'apartment', floor))).toEqual([true, true, false])
  })

  it('step aside for a flight, or leave it the work when it links the same floors', () => {
    const crossed = newTower([flight(80, -1), cafe(0), cafe(1)])
    const [[x]] = placesOf(crossed)
    expect(isStairwellFree(crossed.world.building.stairs, x, crossed.world.building.toLevel(0))).toBe(true)
    const linked = newTower([flight(82, 0), cafe(0), cafe(1)])
    expect(placesOf(linked)).toEqual([])
    expect(linked.apply({ type: 'demolish', target: { kind: 'stairs', id: 0 } })).toBeUndefined()
    expect(placesOf(linked)).toHaveLength(1)
    expect(isReachable(linked, 'cafe', 1)).toBe(true)
  })

  it('leave their place to a new flight, which never takes the last way up', () => {
    const simulation = newTower([cafe(1), cafe(2)])
    expect(placesOf(simulation)).toEqual([[80, 1]])
    expect(simulation.apply(flight(81, 0))).toBeUndefined()
    expect(placesOf(simulation)).toEqual([[81, 1]])
    // Between the flights below and above, no place would be left.
    expect(simulation.quote(flight(82, 2)).error).toBe('occupied')
    expect(simulation.quote(flight(81, 2)).error).toBeUndefined()
    expect(simulation.apply(flight(82, 1))).toBeDefined()
    const linked = newTower([cafe(1), cafe(2)])
    expect(linked.apply(flight(80, 1))).toBeUndefined()
    expect(placesOf(linked)).toEqual([])
  })

  it('make no noise', () => {
    const simulation = newTower([cafe(1, 0, 'office'), cafe(2, 0, 'office')])
    surveyRooms(simulation.world, new Router(simulation.world.building))
    expect(simulation.world.building.rooms.slice(1).map(({ noise }) => noise)).toEqual(['low', 'low'])
  })

  it('people take them, and a game saved on the way goes on the same', () => {
    const simulation = newTower([cafe(0), cafe(1), room('apartment', 60, 1), room('apartment', 64, 1)])
    const { people } = simulation.world
    // The day before a possible inspection, which would close one of them.
    runTo(simulation, 1, 12 * 60)
    let copy: Simulation | undefined
    run(simulation, 600, () => {
      const isClimbing = Array.from(people.state.subarray(0, people.count)).includes(PersonState.Climbing)
      if (isClimbing && !copy) copy = copyOf(simulation)
    })
    expect(copy).toBeDefined()
    run(copy!, simulation.tick - copy!.tick)
    expect(copy!.hash()).toBe(simulation.hash())
    expect(simulation.world.building.rooms[2].clientsToday).toBeGreaterThan(0)
  })

  it('taken away while people climb them, they leave nobody behind', () => {
    const simulation = newTower([cafe(0), cafe(1), room('apartment', 60, 1), room('apartment', 64, 1)])
    const { people } = simulation.world
    runTo(simulation, 2, 9 * 60)
    for (let tick = 0; tick < 900 && !people.state.subarray(0, people.count).includes(PersonState.Climbing); tick++) simulation.step()
    expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: 1 } })).toBeUndefined()
    expect(placesOf(simulation)).toEqual([])
    run(simulation, 60)
    const moving: number[] = [PersonState.Climbing, PersonState.Walking]
    const lost = Array.from({ length: people.count }, (_, person) => person).filter((person) => moving.includes(people.state[person]) && people.role[person] === Role.Resident && people.phase[person] !== Phase.Out)
    expect(lost).toEqual([])
  })

  it('fit in the memory of a trip for the last room of the largest tower', () => {
    const links = new Int16Array([-20_480 - (MAX_ROOMS - 1)])
    expect(links[0]).toBe(-20_480 - (MAX_ROOMS - 1))
  })
})

describe('in the game', () => {
  it('the preview tells the link, its price and that people will come', () => {
    const simulation = newTower([cafe(0)])
    const hash = simulation.hash()
    const { version } = simulation.world.building
    expect(simulation.quote(cafe(1))).toMatchObject({ cutOffRooms: 0, link: { side: 'below', price: 'normal' } })
    expect(simulation.quote(cafe(0, 1))).toMatchObject({ cutOffRooms: 0, link: { side: 'beside' } })
    expect(simulation.quote(room('cafe', 81, 1))).toMatchObject({ cutOffRooms: 1, link: undefined })
    expect(simulation.quote(room('office', 80, 1))).toMatchObject({ cutOffRooms: 1, link: undefined })
    expect([simulation.hash(), simulation.world.building.version]).toEqual([hash, version])
  })

  it('one price for the whole block, which routes and walls follow at once', () => {
    const simulation = newTower([cafe(0), cafe(1), cafe(0, 1), cafe(1, 1)])
    expect(simulation.apply({ type: 'setPrice', room: 4, price: 'high' })).toBeUndefined()
    expect(simulation.world.building.rooms.slice(1).map(({ price }) => price)).toEqual(['high', 'high', 'high', 'high'])
    expect(gameStatus(simulation, { kind: 'room', id: 1 }, 'none').detail).toMatchObject({ linkedRooms: 3 })
    expect(buildingView(simulation).rooms.slice(1).map(({ isOpenLeft }) => isOpenLeft)).toEqual([false, false, true, true])
  })

  it('a price that moves a room to another block may take the way to its old one, at once', () => {
    const simulation = newTower([flight(60, 0), cafe(2), cafe(1), cafe(2, 1), cafe(3, 1)])
    const { building } = simulation.world
    const [, beside, , moved, above] = building.rooms
    for (const each of [moved, above]) each.price = 'high'
    building.version++
    expect(simulation.apply({ type: 'setPrice', room: beside.id, price: 'normal' })).toBeUndefined()
    simulation.refresh()
    expect(above.isReachable).toBe(true)
    expect(simulation.apply({ type: 'setPrice', room: moved.id, price: 'normal' })).toBeUndefined()
    simulation.refresh()
    expect([moved.isReachable, above.isReachable]).toEqual([true, false])
  })

  it('two gardens become a greenhouse, without a way up', () => {
    const simulation = newTower([cafe(1, 0, 'garden'), cafe(2, 0, 'garden')])
    const view = buildingView(simulation)
    expect(view.innerStairs).toEqual([])
    expect(view.greenhouses).toEqual([{ x: 80, bottom: simulation.world.building.toLevel(1) }])
  })
})

/** By the sea, with many clients. */
function busyTower(...rooms: [type: RoomType, x: number, floor: number][]): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(3, 'sea'), hasTutorial: false, demandPercent: 1000, money: 100_000_000, star: 5 })
  simulation.world.building.rooms[0].teamSize = 2
  for (const command of rooms) expect(simulation.apply({ type: 'buildRoom', room: command[0], x: command[1], floor: command[2] })).toBeUndefined()
  return simulation
}

test('looking at a place changes nothing for those who walk in the tower', () => {
  const [plain, watched] = [0, 1].map(() => {
    const simulation = busyTower(['cafe', 80, 0], ['cafe', 80, 1], ['cafe', 88, 0], ['cafe', 88, 1], ['cafe', 84, 0], ['apartment', 100, 1], ['apartment', 104, 1])
    while (simulation.tick < 1440 + 600) simulation.step()
    simulation.apply({ type: 'setPrice', room: 6, price: 'low' })
    return simulation
  })
  // The two blocks would become one, with one staircase.
  expect(watched.quote({ type: 'buildRoom', room: 'cafe', x: 84, floor: 1 }).link).toBeDefined()
  for (let tick = 0; tick < 1440; tick++) for (const simulation of [plain, watched]) simulation.step()
  expect(watched.hash()).toBe(plain.hash())
})

test('those who walk to inner stairs follow them when a flight pushes them aside', () => {
  const simulation = busyTower(['restaurant', 80, 1], ['restaurant', 80, 2], ['apartment', 92, 2], ['apartment', 96, 2], ['apartment', 100, 2], ['apartment', 104, 2])
  expect(simulation.apply({ type: 'buildShaft', kind: 'standard', x: 63, bottom: 0, top: 1, cars: 3 })).toBeUndefined()
  const { building, people } = simulation.world
  const stairsX = () => [...building.innerStairs.values()][0].x
  const [cells, before] = [4, stairsX()]
  const isOnTheWay = (person: number) => people.legIndex[person] < people.legCount[person] && people.targetX[person] === before * cells && people.x[person] !== before * cells
  const findWalkers = () => Array.from({ length: people.count }, (_, person) => person).filter(isOnTheWay)
  while (findWalkers().length === 0 && simulation.tick < 8 * 1440) simulation.step()
  const [walker] = findWalkers()
  expect(simulation.apply({ type: 'buildStairs', x: before + 1, floor: 0 })).toBeUndefined()
  expect(stairsX()).not.toBe(before)
  for (let tick = 0; tick < 60 && people.state[walker] !== PersonState.Climbing; tick++) simulation.step()
  expect(people.state[walker]).toBe(PersonState.Climbing)
  expect([stairsX(), before + 1]).toContain(people.x[walker] / cells)
})
