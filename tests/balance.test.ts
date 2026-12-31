import { LAST_STAR } from '../src/data/balance.ts'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { ROOMS, SHAFTS } from '../src/data/catalog.ts'
import { FEATS, FEAT_ROOMS } from '../src/data/feats.ts'
import { PLACES } from '../src/data/places.ts'
import { PROJECTS, VOCATIONS, type Vocation } from '../src/data/policies.ts'
import type { Command } from '../src/sim/commands.ts'
import { isKeptFind, isRubble, type Heap } from '../src/sim/building.ts'
import { groundHalls } from '../src/sim/hall.ts'
import { clearingCost } from '../src/sim/rubble.ts'
import { fromSaveFile, loadWorld } from '../src/sim/save.ts'
import type { Shaft } from '../src/sim/shaft.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY } from '../src/sim/time.ts'
import type { WorldConfig } from '../src/sim/world.ts'
import { planBasement } from '../tools/bots/basement.ts'
import { playGame, type Period } from '../tools/bots/game.ts'
import { Bot, type Style } from '../tools/bots/planner.ts'
import { Town, type Habits } from '../tools/bots/town.ts'
import { LIFT, newTower, room } from './towers.ts'

/** The whole table of the players is checked by tools/bots/balance.ts: this only catches what breaks it early. */
const play = (style: Style, vocation: Vocation = 'business', seed = 1, lastDay = 60) => playGame({ seed, place: 'city', vocation, style, lastDay })
const countOf = (trouble: string, periods: Period[]) => periods.reduce((sum, { troubles }) => sum + (troubles[trouble] ?? 0), 0)

test.each(VOCATIONS)('a careful %s player reaches 3 stars, without a strike, with a bakery and a quiet surgery', (vocation) => {
  const { simulation: { world: { building } }, starDays, periods } = play('careful', vocation)
  expect(starDays).toHaveLength(2)
  expect(starDays[1]).toBeGreaterThan(25)
  expect(countOf('strike', periods)).toBe(0)
  expect(countOf('wagesUnpaid', periods)).toBe(0)
  expect(building.activeRooms('bakery').length).toBeGreaterThan(0)
  const surgeries = building.activeRooms('clinic').map(({ noise }) => noise)
  expect(surgeries.length).toBeGreaterThan(0)
  expect(new Set(surgeries)).toEqual(new Set(['low']))
})

test('a careful player does the four feats, and builds each great place', () => {
  // Four stars and a fortune from the first day: what takes a hundred days comes in three weeks.
  const simulation = newTower([], { star: 4, demandPercent: 100, money: 20_000_000 })
  const { world } = simulation
  const { building } = world
  const bot = new Bot(simulation, 'tourism')
  const places = () => FEAT_ROOMS.flatMap((type) => building.activeRooms(type))
  while (new Set(places().map(({ type }) => type)).size < FEAT_ROOMS.length && world.tick < 30 * TICKS_PER_DAY) {
    if (world.tick % 60 === 30) bot.play()
    simulation.step()
    world.events.length = 0
  }
  simulation.refresh()
  expect(world.feats?.done.toSorted()).toEqual(FEAT_ROOMS.toSorted())
  for (const { type, isReachable } of places()) expect(isReachable, type).toBe(true)
  expect(new Set(building.activeRooms('museum').map(({ noise }) => noise))).toEqual(new Set(['low']))
  // No more shops than what the feat of the department store asks.
  expect(building.activeRooms('shop').length).toBeLessThan((FEATS.departmentStore.goal * 1.3) / ROOMS.shop.capacity)
})

test('a stacker starts without any elevator, then has them skip the floors that the stairs of the blocks serve', () => {
  let hasStartedOnFoot = false
  let skippedFloors = 0
  const { simulation: { world }, starDays, periods } = playGame({
    seed: 1, place: 'sea', vocation: 'culture', style: 'stacker', lastDay: 60,
    onHour: ({ world: { building, star } }) => {
      hasStartedOnFoot ||= star === 2 && building.shafts.length === 0
      skippedFloors = Math.max(skippedFloors, ...building.shafts.map(({ skippedLevels }) => skippedLevels.length))
    },
  })
  expect(hasStartedOnFoot).toBe(true)
  expect(skippedFloors).toBeGreaterThan(2)
  expect(starDays[1]).toBeGreaterThan(25)
  expect(world.stats.strandedTrips).toBeLessThan(20)
  expect(countOf('strike', periods)).toBe(0)
})

test('in the desert, a careful player digs for the cold and the foundations, and builds the rest above', () => {
  const { simulation, starDays } = playGame({ seed: 1, place: 'desert', vocation: 'business', style: 'careful', isDemanding: true, lastDay: 114 })
  const { building, coolingFirst, config } = simulation.world
  simulation.refresh()
  expect(config.isDemanding).toBe(true)
  expect(starDays).toHaveLength(3)
  expect(building.activeRooms('foundation').length).toBeGreaterThan(0)
  expect(building.activeRooms('cooling').length).toBeGreaterThan(1)
  expect(building.activeRooms('cooling').every(({ isReachable }) => isReachable)).toBe(true)
  expect(coolingFirst).toBe('clients')
  const below = building.rooms.filter(({ level, isDemolished }) => level < building.groundLevel && !isDemolished).map(({ type }) => type)
  expect(new Set(below)).toEqual(new Set(['cooling', 'foundation', 'parking']))
})

test.each([[3, 11], [5, 9]])('the basement of the desert holds %i foundations and %i coolings, apart from each other and from the elevators', (foundations, coolings) => {
  const shafts = [36, 38, 50, 52].map((x) => ({ x, width: SHAFTS.standard.width }))
  const plan = planBasement(PLACES.desert, [...shafts, { x: 34, width: SHAFTS.service.width }], foundations)
  expect(plan.foundation).toHaveLength(foundations)
  expect(plan.cooling).toHaveLength(coolings)
  const cells = (['foundation', 'cooling'] as const).flatMap((type) => plan[type].flatMap(({ x, floor }) => Array.from({ length: ROOMS[type].width }, (_, index) => `${floor} ${x + index}`)))
  expect(new Set(cells).size).toBe(cells.length)
  for (const { x } of shafts) for (const floor of [-2, -4]) for (const cell of [x, x + 1]) expect(cells).not.toContain(`${floor} ${cell}`)
})

test('low pay for everybody brings a strike, even with break rooms', () => {
  const { simulation: { world }, periods } = play('stingy', 'business', 1, 75)
  expect(world.building.activeRooms('breakRoom').length).toBeGreaterThan(0)
  expect(countOf('resigned', periods)).toBeGreaterThan(0)
  expect(countOf('strike', periods)).toBeGreaterThan(0)
})

test('a passive player sends away the visitors that the hall cannot receive', () => {
  const { periods } = play('passive', 'tourism', 1, 105)
  expect(countOf('leftReception', periods)).toBeGreaterThan(100)
})

test('on a full ground floor, the second hall takes the place of a shop, and an older game is won', () => {
  const simulation = new Simulation(loadWorld(fromSaveFile(readFileSync('sauvegardes/grand-projet.json', 'utf8'))!.data))
  const { world } = simulation
  const bot = new Bot(simulation, 'tourism')
  const lastTick = world.tick + 15 * TICKS_PER_DAY
  while (world.finishedAt === -1 && world.tick < lastTick) {
    if (world.tick % 60 === 30) bot.play()
    simulation.step()
    world.events.length = 0
  }
  expect(groundHalls(world)).toHaveLength(2)
  expect(world.finishedAt).not.toBe(-1)
})

test('a careless player never gets past 2 stars, without going bankrupt', () => {
  // The reputation asked for the second star is a close call for them: about two games out of three reach it.
  const worlds = [1, 3, 4].map((seed) => play('careless', 'business', seed).simulation.world)
  expect(Math.max(...worlds.map(({ star }) => star))).toBe(2)
  for (const { reputation, money } of worlds) {
    expect(reputation).toBeLessThan(3)
    expect(money).toBeGreaterThan(0)
  }
})

test('a player who wants duplexes finds two free floors for each, away from the noise', () => {
  // Right above the upper floor of the first ones, where the lower floor would not hear it.
  const simulation = newTower([LIFT, room('restaurant', 66, 22)], { star: 3 })
  const { world } = simulation
  const bot = new Bot(simulation, 'culture', 'careful', 'duplex')
  for (let hour = 8; hour < 20; hour++) {
    world.tick = hour * 60
    bot.play()
  }
  simulation.refresh()
  const duplexes = world.building.activeRooms('duplex')
  expect(duplexes.length).toBeGreaterThan(5)
  for (const { noise, isReachable } of duplexes) expect({ noise, isReachable }).toEqual({ noise: 'low', isReachable: true })
})

test('while the player saves for another express, no other elevator is bought', () => {
  const simulation = newTower([])
  const { world } = simulation
  const { building } = world
  world.star = 3
  for (const command of [
    { type: 'buildShaft', kind: 'standard', x: 63, bottom: 0, top: 15, cars: SHAFTS.standard.maxCars },
    room('hall', 65, 15),
    { type: 'buildShaft', kind: 'express', x: 57, bottom: 0, top: 15, cars: SHAFTS.express.maxCars },
  ] as const) expect(simulation.apply(command)).toBeUndefined()
  const [standard, express] = building.shafts
  const setWait = ({ slotWait, slotBoardings }: Shaft, minutes: number) => {
    slotWait.fill(100 * minutes)
    slotBoardings.fill(100)
  }
  const bot = new Bot(simulation, 'business')
  const playAt = (hour: number) => {
    world.tick = hour * 60
    bot.play()
    return building.shafts.map(({ kind }) => kind)
  }
  world.money = 400_000
  setWait(standard, 1)
  setWait(express, 5)
  expect(playAt(10)).toEqual(['standard', 'express'])
  setWait(standard, 9)
  expect(playAt(11)).toEqual(['standard', 'express'])
  expect(world.money).toBe(400_000)
  world.money = 5_000_000
  expect(playAt(12)).toEqual(['standard', 'express', 'express'])
})

test('in a high tower, the staff gets a second elevator right above the first one', () => {
  const simulation = newTower([], { ...defaultConfig(1, 'city'), hasTutorial: false, money: 100_000_000, star: 3 })
  const { building } = simulation.world
  for (const command of [
    ...[0, 15, 30, 45].map((floor): Command => ({ type: 'buildShaft', kind: 'standard', x: 21, bottom: floor && floor + 1, top: floor + 15, cars: 4 })),
    ...[15, 30, 45].map((floor) => room('hall', 23, floor)),
    { type: 'buildShaft', kind: 'express', x: 15, bottom: 0, top: 45, cars: 4 } as const,
    ...[2, 3, 4, 5].map((floor) => room('janitor', 35, floor)),
  ]) expect(simulation.apply(command)).toBeUndefined()
  simulation.world.tick = 8 * 60
  const bot = new Bot(simulation, 'business')
  for (let hour = 0; hour < 3; hour++) bot.play()
  const lifts = building.shafts.filter(({ kind }) => kind === 'service').map(({ x, bottom, top }) => [x, building.toFloor(bottom), building.toFloor(top)])
  expect(lifts).toEqual([[5, 0, 45], [5, 46, 60]])
})

/** Two small buildings in ruin around a street. The rubble has a price of its own: the balance of a place of the game must not change where these players build. */
function ruins(config: Partial<WorldConfig> = {}): Simulation {
  const ruin = (x: number, doorX: number) => ({ x, width: 30, floors: 5, basements: 1, doorX, standing: { bottom: -1, top: 5 }, isFixed: true })
  const { rubble, finds } = PLACES.oldTown
  const place = { ...PLACES.oldTown, width: 65, floors: 6, basements: 1, hallX: 2, finds: { ...finds!, count: 6 }, rubble: { ...rubble!, costPerCell: 1_700, costPerFloor: 300, free: [] }, outlines: [ruin(0, 6), ruin(35, 40)] }
  return Simulation.create({ ...defaultConfig(3), place, money: 20_000_000, hasTutorial: false, ...config })
}

/** The elevators of the two buildings, where a player starts to clear. */
function openRuins(habits: Habits): { simulation: Simulation; town: Town; heaps: readonly Heap[]; floorOf: (heap: Heap) => number } {
  const simulation = ruins()
  const { building } = simulation.world
  const town = new Town(simulation, 'culture', habits)
  for (let next = town.nextHouse(); next; next = town.nextHouse()) {
    // Who keeps a find there has to put the elevator elsewhere.
    if (town.clearFor(town.planOfShaft(next.x, next.bottom, next.top), true)) expect(simulation.apply({ type: 'buildShaft', kind: 'standard', ...next, cars: 1 })).toBeUndefined()
  }
  return { simulation, town, heaps: building.heaps!, floorOf: ({ level }) => building.toFloor(level) }
}

test('one player clears a whole row after another, from the ground up, and builds only where it is clear', () => {
  const { town, heaps, floorOf } = openRuins({ order: 'rows' })
  const rows = () => new Set(heaps.filter(isRubble).map((heap) => `${heap.x < 30 ? 'left' : 'right'} ${floorOf(heap)}`))
  const order: string[] = []
  while (rows().size > 0) {
    const before = rows()
    expect(town.find('cafe', [0, 1, 2, 3, 4, 5], '', () => true)?.heaps ?? []).toEqual([])
    expect(town.clearInOrder(Infinity)).toBe(true)
    order.push(...[...before].filter((row) => !rows().has(row)))
  }
  expect(order).toEqual(['left', 'right'].flatMap((side) => [0, -1, 1, 2, 3, 4, 5].map((floor) => `${side} ${floor}`)))
  expect(town.clearInOrder(Infinity)).toBe(false)
})

test('a row that costs too much is cleared to its end the next day', () => {
  const { simulation: { world }, town, heaps, floorOf } = openRuins({ order: 'rows' })
  const row = heaps.filter((heap) => isRubble(heap) && heap.x < 30 && floorOf(heap) === 0)
  const leftInRow = () => row.filter(isRubble).length
  expect(town.clearInOrder(clearingCost(world, row[0]))).toBe(true)
  expect(leftInRow()).toBe(row.length - 1)
  town.tidy(1_000_000)
  expect(leftInRow()).toBe(0)
  const rubble = heaps.filter(isRubble).length
  town.tidy(1_000_000)
  expect(heaps.filter(isRubble).length, 'no other row before it is needed').toBe(rubble)
})

test('another one always clears the cheapest heap', () => {
  const { simulation: { world }, town, heaps } = openRuins({ order: 'cheapest' })
  let last = 0
  for (let index = 0; index < 20; index++) {
    const before = heaps.filter(isRubble)
    const costs = new Map(before.map((heap) => [heap, clearingCost(world, heap)]))
    town.clearInOrder(Infinity)
    const cleared = before.filter((heap) => !isRubble(heap))
    expect(cleared).toHaveLength(1)
    expect(costs.get(cleared[0])).toBe(Math.min(...costs.values()))
    expect(costs.get(cleared[0])).toBeGreaterThanOrEqual(last)
    last = costs.get(cleared[0])!
  }
})

test.each([['keep', 6], ['give', 0]] as const)('who wants to %s every find has %i of them in the end, and place for the great project', (finds, count) => {
  const { town, heaps } = openRuins({ order: 'rows', finds })
  while (town.clearInOrder(Infinity));
  expect(heaps.filter(isKeptFind)).toHaveLength(count)
  const project = town.placeReservedFor('opera')!
  expect(project.heaps).toEqual([])
})

test('the careful player keeps a find where its shops will earn more than the gift, and gives it when they no longer will', () => {
  const uncovered = () => {
    const { simulation, ...rest } = openRuins({})
    rest.heaps.forEach((heap, id) => {
      if (isRubble(heap)) simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })
    })
    const finds = rest.heaps.filter(isKeptFind)
    expect(finds.length).toBeGreaterThan(2)
    return { simulation, finds, ...rest }
  }
  // On the first days there is nothing around, and hardly any shop to come.
  const early = uncovered()
  early.town.tidy(0)
  expect(early.finds.filter(isKeptFind)).toEqual([])
  const { simulation, town, finds, floorOf } = uncovered()
  const { world } = simulation
  world.star = 3
  world.tick = 70 * TICKS_PER_DAY
  const rich = finds.filter((heap) => [heap.x - ROOMS.cafe.width, heap.x + heap.width].filter((x) => !simulation.apply({ type: 'buildRoom', room: 'cafe', x, floor: floorOf(heap) })).length > 0)
  town.tidy(0)
  // Some of them stand where an elevator or the great project will.
  expect(rich.some(isKeptFind)).toBe(true)
  // The great project can be paid: nothing more is worth earning.
  world.star = LAST_STAR
  town.tidy(0)
  expect(finds.filter(isKeptFind)).toEqual([])
})

test('the careful player puts the rooms with clients within the reach of the finds that it keeps, before anywhere else', () => {
  const { simulation: { world: { building } }, simulation, town, heaps, floorOf } = openRuins({ finds: 'keep' })
  heaps.forEach((heap, id) => {
    if (isRubble(heap)) simulation.apply({ type: 'demolish', target: { kind: 'heap', id } })
  })
  const floors = [-1, 0, 1, 2, 3, 4, 5]
  const kept = heaps.filter(isKeptFind)
  const { cells } = PLACES.oldTown.finds!.effect
  const farAway = ({ x, width }: Heap, left: number) => Math.max(x - left - ROOMS.cafe.width, left - x - width)
  const plans = []
  for (let plan = town.findNearFind('cafe', floors, () => true); plan; plan = town.findNearFind('cafe', floors, () => true)) {
    const { x, floor } = plan
    expect(kept.some((find) => floorOf(find) === floor && find.x < 35 === x < 35 && farAway(find, x) < cells!)).toBe(true)
    expect(simulation.apply({ type: 'buildRoom', room: 'cafe', x, floor })).toBeUndefined()
    plans.push(plan)
  }
  simulation.refresh()
  expect(plans.length).toBeGreaterThan(kept.length)
  // Not only right beside them.
  expect(plans.some(({ x, floor }) => kept.every((find) => floorOf(find) !== floor || farAway(find, x) > 0))).toBe(true)
  expect(building.activeRooms('cafe').map(({ touched }) => (touched?.finds.length ?? 0) > 0)).toEqual(plans.map(() => true))
  expect(town.findNearFind('cafe', floors, () => false)).toBeUndefined()
})

test('once the great project is under way, the prices stay low until its people are clearly happy', () => {
  const { simulation, town, heaps } = openRuins({ finds: 'give' })
  const { world, world: { building, people } } = simulation
  world.star = LAST_STAR
  world.policies.push('innovation', 'connectedTower')
  town.clearFor({ heaps: heaps.map((_, id) => id) })
  const [office, site] = (['office', 'worldSeat'] as const).map((type, index) => ({ type: 'buildRoom', room: type, x: 15, floor: 1 + index }) as const)
  expect(simulation.apply(office)).toBeUndefined()
  /** The price of the offices for this player, when everybody is in this mood in the morning. */
  const priceFor = (mood: number) => {
    do simulation.step()
    while (world.tick % TICKS_PER_DAY !== 6 * 60 + 30)
    people.mood.fill(mood)
    for (const establishment of Object.values(world.establishments)) establishment.rating = 5
    // Nothing else can be built.
    world.money = 0
    new Bot(simulation, 'business').play()
    expect(building.activeRooms('office')[0].occupants).toBeGreaterThan(0)
    return building.activeRooms('office')[0].price
  }
  while (world.tick < 2 * TICKS_PER_DAY) simulation.step()
  const goal = PROJECTS.business.mood!
  expect([goal - 1, goal + 2].map(priceFor)).toEqual(['low', 'normal'])
  world.money = 20_000_000
  expect(simulation.apply(site)).toBeUndefined()
  expect([goal - 1, goal + 2, goal + 12].map(priceFor)).toEqual(['low', 'low', 'normal'])
})

test('in several buildings, a stacker links floors in each one, and the elevators only skip those of their building', () => {
  const simulation = ruins({ star: 3, demandPercent: 200 })
  const { world, world: { building } } = simulation
  const bot = new Bot(simulation, 'culture', 'stacker')
  const linked = new Set<boolean>()
  let skipped = 0
  while (world.tick < 25 * TICKS_PER_DAY) {
    if (world.tick % 60 === 30) bot.play()
    simulation.step()
    world.events.length = 0
    if (world.tick % 60 !== 31) continue
    for (const { x, skippedLevels } of building.shafts) {
      const isLeft = x < 30
      const climbed = [...building.innerStairs.values()].filter((stairs) => stairs.x < 30 === isLeft).map(({ bottom }) => bottom + 1)
      for (const level of skippedLevels) expect(climbed).toContain(level)
      if (climbed.length > 0) linked.add(isLeft)
      skipped += skippedLevels.length
    }
  }
  expect(linked.size).toBe(2)
  expect(skipped).toBeGreaterThan(0)
  expect(world.stats.strandedTrips).toBe(0)
})

test('the careful player finds its way in buildings that it has never seen', () => {
  // Rubble from the first day, no old stairwell, a building that stops before its last floor, one as wide as a corridor, and a tower that grows.
  const { rubble, finds } = PLACES.oldTown
  const place = {
    ...PLACES.oldTown, width: 100, floors: 12, basements: 1, hallX: 4, finds: { ...finds!, count: 6 }, rubble: { ...rubble!, free: [] },
    outlines: [
      { x: 0, width: 36, floors: 11, basements: 1, doorX: 8, standing: { bottom: 0, top: 6 }, isFixed: true },
      { x: 40, width: 1, floors: 3, basements: 0, doorX: 40 },
      { x: 45, width: 55, floors: 11, basements: 1, doorX: 60 },
    ],
  }
  const simulation = Simulation.create({ ...defaultConfig(2), place })
  const { world } = simulation
  const bot = new Bot(simulation, 'culture')
  while (world.tick < 40 * TICKS_PER_DAY) {
    if (world.tick % 60 === 30) bot.play()
    simulation.step()
    world.events.length = 0
  }
  expect(world.star).toBeGreaterThan(1)
  expect(world.stats.strandedTrips).toBe(0)
  const shafts = world.building.shafts.map(({ x, top }) => [x < 36, world.building.toFloor(top)])
  expect(shafts, 'the whole height that stands').toContainEqual([true, 6])
  expect(shafts, 'then the other building').toContainEqual([false, 11])
})
