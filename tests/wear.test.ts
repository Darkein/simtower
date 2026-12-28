import { describe, expect, it, test } from 'vitest'
import { DIRTY_FROM } from '../src/data/balance.ts'
import { WEAR } from '../src/data/staff.ts'
import { shaftDestination } from '../src/sim/people.ts'
import { repairPlace, type RepairState } from '../src/sim/repairs.ts'
import { openTrouble } from '../src/sim/requests.ts'
import type { Request } from '../src/sim/requestTypes.ts'
import type { Simulation } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY, at, timeOfDay } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { RoomFlag, type RoomDetail } from '../src/worker/protocol.ts'
import { gameStatus } from '../src/worker/writeStatus.ts'
import { LIFT, OFFICES, copyOf, newTower, open, room, roomOf, run, runTo } from './towers.ts'

const TECHNICAL = room('technical', 73, 1)
const SECURITY = room('security', 73, 2)
const JANITOR = room('janitor', 73, 3)
const CAFE = room('cafe', 73, 4)
const tower = (commands = [TECHNICAL], star = 2) => newTower([LIFT, ...OFFICES, ...commands], { star })

const offices = (world: World) => world.building.activeRooms('office')
const status = (simulation: Simulation) => gameStatus(simulation, undefined, 'none')
const detailOf = (simulation: Simulation, id: number) => gameStatus(simulation, { kind: 'room', id }, 'none').detail as RoomDetail
const viewOf = (simulation: Simulation, request: Request) => status(simulation).requests.find(({ id }) => id === request.id)!
const requestOf = (world: World, template: Request['template']) => world.requests.find((request) => request.template === template)
const isClosed = (world: World, id: number) => world.building.rooms[id].closedUntil > world.tick

function trouble(simulation: Simulation, template: Parameters<typeof openTrouble>[2], id: number): Request {
  const { world } = simulation
  openTrouble(world, simulation['traffic'], template, template === 'brokenCar' ? { shaft: id } : { room: id, level: world.building.rooms[id].level })
  return world.requests.at(-1)!
}

/** A small one, since so many days. */
function breakDown({ world }: Simulation, id: number, days = 0): void {
  world.breakdowns = [...(world.breakdowns ?? []), { room: id, kind: 'tap', since: world.tick - days * TICKS_PER_DAY }]
}

/** Nothing else than what the test wants. */
const wearOut = ({ building }: World, wear: number) => {
  for (const item of [...building.rooms, ...building.shafts]) item.wear = wear
}

describe('the wear', () => {
  it('adds four points a day to a room in use, less to a shop without many clients, and follows the trips of an elevator', () => {
    const simulation = tower([CAFE])
    const { world } = simulation
    runTo(simulation, 1, 0)
    const [office] = offices(world)
    const [shaft] = world.building.shafts
    const cafe = roomOf(world, 'cafe')
    wearOut(world, 0)
    runTo(simulation, 1, at(23, 59))
    const { clientsToday } = cafe
    const { boardingsToday } = shaft
    simulation.step()
    expect(office.wear).toBe(4)
    expect(cafe.wear).toBeCloseTo((4 * clientsToday) / 80)
    expect(boardingsToday).toBeGreaterThan(100)
    expect(shaft.wear).toBeCloseTo(boardingsToday / 4 / 90)
    expect([world.building.rooms[0].wear, detailOf(simulation, office.id).wear]).toEqual([0, 4])
  })

  it('waits for the second star and for the end of the calm days', () => {
    const beginner = tower([], 1)
    const calm = tower([])
    calm.world.staffing!.calmUntil = 3 * TICKS_PER_DAY
    for (const simulation of [beginner, calm]) runTo(simulation, 2, at(12))
    expect([beginner, calm].map(({ world }) => offices(world)[0].wear)).toEqual([undefined, undefined])
    wearOut(calm.world, 100)
    runTo(calm, 2, at(23))
    expect(calm.world.breakdowns).toBeUndefined()
    runTo(calm, 3, at(20))
    expect(calm.world.breakdowns!.length).toBeGreaterThan(0)
  })

  it('starts from 0 to 49 in an older game, with neither maintenance nor trouble for six days', () => {
    const simulation = open('sauvegardes/grand-projet.json')
    simulation.step()
    const { world } = simulation
    const wears = world.building.rooms.flatMap(({ wear }) => wear ?? [])
    expect([Math.min(...wears), Math.max(...wears), new Set(wears).size]).toEqual([0, 49, 50])
    expect(world.building.shafts.every(({ isDemolished, wear }) => isDemolished || wear! < 50)).toBe(true)
    const before = new Set(world.requests.map(({ id }) => id))
    const appeared = new Set<string>()
    run(simulation, 5 * TICKS_PER_DAY, ({ requests }) => {
      for (const { id, kind, template } of requests) if (kind === 'incident' && template !== 'inspection' && !before.has(id)) appeared.add(template)
    })
    expect([[...appeared], world.breakdowns ?? []]).toEqual([[], []])
    expect(world.building.rooms.flatMap(({ wear }) => wear ?? [])).toEqual(wears)
  })

  it('breaks nothing up to its limit, then more and more', () => {
    const breakdownsIn = (wear: number, bonuses: World['bonuses'] = []) => {
      const simulation = tower([])
      const { world } = simulation
      world.bonuses.push(...bonuses)
      let count = 0
      runTo(simulation, 1, 0)
      run(simulation, TICKS_PER_DAY * 20, ({ tick, breakdowns = [] }) => {
        wearOut(world, wear)
        world.building.shafts[0].wear = 0
        if (tick % 60 !== 0) return
        count += breakdowns.length
        world.breakdowns = []
      })
      return count
    }
    // Twenty offices for twenty days.
    expect(breakdownsIn(WEAR.breakFrom)).toBe(0)
    const [some, many] = [breakdownsIn(65), breakdownsIn(85)]
    expect(some).toBeGreaterThan(20)
    expect(some).toBeLessThan(60)
    expect(many).toBeGreaterThan(90)
    expect(many).toBeLessThan(150)
    expect(breakdownsIn(85, ['nour'])).toBeLessThan(many * 0.9)
  })

  it('stops a car of an elevator that has another one, never the last', () => {
    const simulation = tower([{ type: 'buildShaft', kind: 'standard', x: 45, bottom: 0, top: 4, cars: 1 }])
    const { world } = simulation
    for (let day = 0; day < 20; day++) {
      wearOut(world, 100)
      for (const each of world.building.rooms) each.wear = 0
      run(simulation, TICKS_PER_DAY)
    }
    expect(world.building.shafts.map(({ brokenCars }) => brokenCars)).toEqual([1, 0])
    expect(world.requests.filter(({ template }) => template === 'brokenCar').length).toBe(1)
  })
})

test('the broken car of an elevator cannot be sold, another one can', () => {
  const simulation = tower([])
  const { world } = simulation
  const [shaft] = world.building.shafts
  const keep = (cars: number) => simulation.apply({ type: 'configureShaft', shaft: 0, cars })
  const request = trouble(simulation, 'brokenCar', 0)
  expect(keep(2)).toBeUndefined()
  const { money } = world
  expect([keep(1), world.money, shaft.carCount, shaft.brokenCars, world.requests.includes(request)]).toEqual(['unavailable', money, 2, 1, true])
})

describe('the technicians', () => {
  it('maintain what is above 50, the most worn first, and leave it as new', () => {
    const simulation = tower()
    const { world } = simulation
    runTo(simulation, 1, at(5))
    wearOut(world, 0)
    const [one, two, three] = offices(world)
    Object.assign(one, { wear: 52 })
    Object.assign(two, { wear: 69 })
    Object.assign(three, { wear: 50 })
    const [shaft] = world.building.shafts
    shaft.wear = 60
    const done: number[] = []
    runTo(simulation, 1, at(12), () => {
      for (const { id, wear } of [one, two]) if (wear === 0 && !done.includes(id)) done.push(id)
      if (shaft.wear === 0 && !done.includes(shaftDestination(0))) done.push(shaftDestination(0))
    })
    expect(done).toEqual([two.id, shaftDestination(0), one.id])
    expect(three.wear).toBe(50)
    expect(roomOf(world, 'technical').crew!.jobs[0]).toBe(3)
    expect(world.stats.strandedTrips).toBe(0)
  })

  it('end an incident first, then a small breakdown', () => {
    const simulation = tower()
    const { world } = simulation
    runTo(simulation, 1, at(7, 30))
    const [worn, broken, flooded] = offices(world)
    worn.wear = 69
    breakDown(simulation, broken.id)
    trouble(simulation, 'waterLeak', flooded.id)
    const ends: string[] = []
    const note = (name: string, isOver: boolean) => isOver && !ends.includes(name) && ends.push(name)
    runTo(simulation, 1, at(13), () => {
      note('leak', !requestOf(world, 'waterLeak'))
      // The worn one may break down in the meantime.
      note('tap', !world.breakdowns!.some(({ room }) => room === broken.id))
      note('wear', worn.wear === 0)
    })
    expect(ends).toEqual(['leak', 'tap', 'wear'])
  })

  it.each(['waterLeak', 'powerCut', 'brokenCar'] as const)('end a trouble for free: %s', (template) => {
    const simulation = tower()
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const [office] = offices(world)
    const worn = template === 'brokenCar' ? world.building.shafts[0] : office
    worn.wear = 90
    const request = trouble(simulation, template, worn.id)
    const upkeep = world.ledgers[0].upkeep
    const states: RepairState[] = []
    while (world.requests.includes(request)) {
      const state = viewOf(simulation, request).repair!
      if (states.at(-1) !== state) states.push(state)
      simulation.step()
    }
    expect(states).toEqual(['planned', 'coming', 'repairing'])
    expect(timeOfDay(world.tick)).toBeLessThan(at(11))
    expect([worn.wear, world.ledgers[0].upkeep, world.building.shafts[0].brokenCars, isClosed(world, office.id)]).toEqual([0, upkeep, 0, false])
  })

  it('leave everything broken for as long as there are none', () => {
    const simulation = tower([])
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const [flooded] = offices(world)
    const leak = trouble(simulation, 'waterLeak', flooded.id)
    run(simulation, TICKS_PER_DAY * 12)
    expect([world.requests.includes(leak), isClosed(world, flooded.id), viewOf(simulation, leak).repair]).toEqual([true, true, 'nobody'])
  })

  it('keep a tower of their size in order', () => {
    const simulation = tower()
    let worst = 0
    run(simulation, TICKS_PER_DAY * 40, ({ building, breakdowns = [] }) => {
      worst = Math.max(worst, ...building.rooms.map(({ wear = 0 }) => wear))
      expect(breakdowns.length).toBe(0)
    })
    expect(worst).toBeGreaterThan(WEAR.maintainFrom)
    expect(worst).toBeLessThan(WEAR.breakFrom)
  })
})

describe('a small breakdown', () => {
  it('weighs a little on the mood, and has its sign only when nobody will come', () => {
    const alone = tower([])
    const helped = tower()
    const flags = [alone, helped].map((simulation) => {
      runTo(simulation, 1, at(12))
      const [office] = offices(simulation.world)
      breakDown(simulation, office.id)
      const { breakdown, factors } = detailOf(simulation, office.id)
      expect(factors).toContainEqual({ cause: 'trouble', points: -4 })
      expect(isClosed(simulation.world, office.id)).toBe(false)
      return [breakdown!.repair, (status(simulation).roomLooks[office.id] & RoomFlag.Neglected) !== 0]
    })
    expect(flags).toEqual([['nobody', true], ['planned', false]])
    const [office] = offices(alone.world)
    alone.apply({ type: 'callContractor', target: { kind: 'room', id: office.id } })
    expect(status(alone).roomLooks[office.id] & RoomFlag.Neglected).toBe(0)
  })

  it('becomes a leak or a power cut after a day alone, three times out of ten, never on a floor in trouble', () => {
    const worsened = (days: number, isTroubled: boolean) => {
      const simulation = tower([])
      const { world } = simulation
      runTo(simulation, 1, at(12))
      const rooms = offices(world)
      if (isTroubled) for (const level of new Set(rooms.map((room) => room.level))) trouble(simulation, 'waterLeak', rooms.find((room) => room.level === level)!.id)
      let count = 0
      for (let attempt = 0; attempt < 100; attempt++) {
        world.breakdowns = []
        breakDown(simulation, rooms[attempt % rooms.length].id, days)
        world.breakdowns[0].kind = attempt % 2 ? 'tap' : 'bulb'
        run(simulation, 10)
        if (world.breakdowns.length > 0) continue
        count++
        expect(requestOf(world, attempt % 2 ? 'waterLeak' : 'powerCut')).toBeDefined()
        world.requests = []
        for (const each of world.building.rooms) each.closedUntil = 0
      }
      return count
    }
    // Looked at ten minutes later: a day is then just over.
    const almost = 1 - 10 / TICKS_PER_DAY
    const count = worsened(almost, false)
    expect(count).toBeGreaterThan(18)
    expect(count).toBeLessThan(45)
    expect(worsened(almost, true)).toBe(0)
    expect(worsened(0, false)).toBe(0)
  })
})

describe('closed rooms', () => {
  it('open again one incident at a time', () => {
    const simulation = tower([])
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const [first] = offices(world)
    const last = offices(world).at(-1)!
    const neighbour = offices(world)[1]
    trouble(simulation, 'powerCut', first.id)
    trouble(simulation, 'powerCut', last.id)
    trouble(simulation, 'waterLeak', neighbour.id)
    expect(simulation.apply({ type: 'callContractor', target: { kind: 'room', id: first.id } })).toBeUndefined()
    run(simulation, 4 * 60)
    expect([first, last, neighbour].map(({ id }) => isClosed(world, id))).toEqual([false, true, true])
  })

  it('open again when the room to repair is demolished, or the broken elevator', () => {
    const simulation = tower([])
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const [first, neighbour] = offices(world)
    trouble(simulation, 'powerCut', first.id)
    trouble(simulation, 'brokenCar', 0)
    expect(isClosed(world, neighbour.id)).toBe(true)
    expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: first.id } })).toBeUndefined()
    expect(isClosed(world, neighbour.id)).toBe(false)
    expect(simulation.apply({ type: 'demolish', target: { kind: 'shaft', id: 0 } })).toBeUndefined()
    expect(world.requests.filter(({ kind }) => kind === 'incident')).toEqual([])
  })

  it('pay no rent, and please their tenants no more than a small breakdown', () => {
    const simulation = tower([])
    const { world } = simulation
    runTo(simulation, 1, at(23))
    const [dark] = offices(world)
    const lit = offices(world).at(-1)!
    trouble(simulation, 'powerCut', dark.id)
    expect(detailOf(simulation, dark.id).factors).toContainEqual({ cause: 'trouble', points: -4 })
    runTo(simulation, 2, 0)
    expect(dark.occupants).toBeGreaterThan(0)
    expect([dark.revenueYesterday, lit.revenueYesterday > 0]).toEqual([0, true])
  })

  it('are also those built on a floor without power, until the repair', () => {
    const simulation = tower([])
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const [first, second] = offices(world)
    trouble(simulation, 'powerCut', first.id)
    expect(simulation.apply({ type: 'demolish', target: { kind: 'room', id: second.id } })).toBeUndefined()
    expect(simulation.apply(room('office', second.x, 1))).toBeUndefined()
    const rebuilt = offices(world).at(-1)!
    run(simulation, 60)
    expect([isClosed(world, rebuilt.id), rebuilt.occupants]).toEqual([true, 0])
    simulation.apply({ type: 'callContractor', target: { kind: 'room', id: first.id } })
    run(simulation, 4 * 60)
    expect(isClosed(world, rebuilt.id)).toBe(false)
  })
})

describe('incidents with a cause', () => {
  /** Everything may be asked at once, again and again. */
  const drawnIn = (simulation: Simulation, days: number, prepare: (world: World) => void) => {
    const seen = new Set<string>()
    // Their stories would come first.
    for (const figure of simulation.world.figures) figure.step = 3
    run(simulation, days * TICKS_PER_DAY, (world) => {
      if (world.tick % 10 !== 9) return
      for (const { kind, template } of world.requests) if (kind === 'incident') seen.add(template)
      world.requests = []
      world.templateReadyAt = {}
      world.nextRequestTick = 0
      for (const each of world.building.rooms) each.closedUntil = 0
      prepare(world)
    })
    return [...seen].sort()
  }
  const LOUD = [CAFE, room('restaurant', 77, 4), room('restaurant', 73, 3)]
  const setDirt = (dirt: number) => ({ building }: World) => {
    for (const each of building.rooms) each.dirt = dirt
    building.rooms[0].deskWaits = [0, 0]
    wearOut({ building } as World, 0)
  }
  const queued = ({ building }: World) => (building.rooms[0].deskWaits = [0, 6])

  it('never come without it', () => {
    expect(drawnIn(newTower([LIFT, ...OFFICES.slice(0, 2)], { star: 2 }), 3, setDirt(DIRTY_FROM - 1))).toEqual([])
    expect(drawnIn(tower([], 1), 3, setDirt(0))).toEqual([])
  })

  it('come from a dirty kitchen, noise, or a queue at the reception the day before', () => {
    const loud = () => tower(LOUD, 2)
    expect(drawnIn(loud(), 3, setDirt(DIRTY_FROM - 1))).toEqual(['noiseComplaint'])
    expect(drawnIn(loud(), 3, setDirt(DIRTY_FROM))).toEqual(['inspection', 'noiseComplaint'])
    expect(drawnIn(loud(), 3, (world) => (setDirt(0)(world), queued(world)))).toEqual(['crowd', 'noiseComplaint'])
  })

  it('are only inspections at the first star and during the calm days', () => {
    const everything = (world: World) => (setDirt(DIRTY_FROM)(world), queued(world))
    const [calm, beginner] = [tower(LOUD), tower(LOUD)]
    calm.world.staffing!.calmUntil = 10 * TICKS_PER_DAY
    beginner.world.star = 1
    expect([beginner, calm].map((simulation) => drawnIn(simulation, 3, everything))).toEqual([['inspection'], ['inspection']])
  })

  it('close a dirty kitchen until an agent has cleaned it', () => {
    const inspected = (commands: Parameters<typeof tower>[0]) => {
      const simulation = tower(commands, 1)
      const { world } = simulation
      runTo(simulation, 1, at(9))
      const { id } = roomOf(world, 'cafe')
      const cafe = world.building.rooms[id]
      while (!requestOf(world, 'inspection')) {
        cafe.dirt = DIRTY_FROM
        world.templateReadyAt = {}
        world.nextRequestTick = 0
        world.requests = []
        run(simulation, 10)
      }
      return { simulation, world, id, request: requestOf(world, 'inspection')! }
    }
    const helped = inspected([CAFE, JANITOR])
    expect(isClosed(helped.world, helped.id)).toBe(true)
    expect(viewOf(helped.simulation, helped.request)).toMatchObject({ contractor: undefined })
    expect(['planned', 'coming']).toContain(viewOf(helped.simulation, helped.request).repair)
    run(helped.simulation, TICKS_PER_DAY)
    expect([isClosed(helped.world, helped.id), helped.world.requests.includes(helped.request)]).toEqual([false, false])
    const alone = inspected([CAFE])
    run(alone.simulation, TICKS_PER_DAY * 4)
    expect([isClosed(alone.world, alone.id), viewOf(alone.simulation, alone.request).repair]).toEqual([true, 'nobody'])
    expect(alone.simulation.apply({ type: 'callContractor', target: { kind: 'room', id: alone.id } })).toBe('unavailable')
  })

  it('keep coming in a tower that nobody cleans: a closed kitchen hides none of them', () => {
    const simulation = tower(LOUD)
    const { world } = simulation
    for (const figure of world.figures) figure.step = 3
    const closed = new Set<number>()
    const seen = new Set<string>()
    run(simulation, 6 * TICKS_PER_DAY, () => {
      for (const { template, room: id } of world.requests) {
        seen.add(template)
        if (template === 'inspection') closed.add(id)
      }
      if (world.tick % 10 !== 9) return
      for (const each of world.building.rooms) each.dirt = DIRTY_FROM
      world.requests = world.requests.filter(({ template }) => template === 'inspection')
      world.templateReadyAt = {}
      world.nextRequestTick = 0
    })
    expect([closed.size, seen.has('noiseComplaint')]).toEqual([3, true])
    expect(world.requests.length, 'one for each kitchen').toBe(3)
  })

  it('end with a guard on the spot for half an hour, otherwise in their time', () => {
    const noisy = (commands: Parameters<typeof tower>[0], isOnStrike = false) => {
      const simulation = tower(commands)
      const { world } = simulation
      runTo(simulation, 1, at(9))
      if (isOnStrike) world.staffing!.trades.front.strike = { from: world.tick, until: world.tick + 3 * TICKS_PER_DAY }
      const [{ id, level }] = offices(world)
      const until = world.tick + TICKS_PER_DAY
      world.requests = [{ ...trouble(simulation, 'waterLeak', id), template: 'noiseComplaint', expiresAt: until, cost: 0 }]
      world.building.rooms[id].closedUntil = 0
      world.loudLevels = [{ level, until, request: world.requests[0].id }]
      const [request] = world.requests
      const start = world.tick
      const { repair, contractor } = viewOf(simulation, request)
      expect(contractor).toBeUndefined()
      expect(repairPlace(request)).toBe(id)
      while (world.requests.includes(request)) simulation.step()
      expect(world.loudLevels).toEqual([])
      return { repair, minutes: world.tick - start }
    }
    const helped = noisy([SECURITY])
    expect(helped.repair).toBe('planned')
    expect(helped.minutes).toBeGreaterThan(30)
    expect(helped.minutes).toBeLessThan(100)
    expect(noisy([])).toEqual({ repair: 'nobody', minutes: TICKS_PER_DAY })
    const stopped = noisy([SECURITY], true)
    expect(stopped.repair).toBe('nobody')
    // The strike is called off the next morning.
    expect(stopped.minutes).toBeGreaterThan(20 * 60)
  })

  it('leave those of an older game end at their date', () => {
    const simulation = tower([CAFE])
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const cafe = roomOf(world, 'cafe')
    const late = trouble(simulation, 'waterLeak', cafe.id)
    const until = world.tick + 60
    Object.assign(late, { template: 'lateDelivery', expiresAt: until })
    cafe.closedUntil = until
    world.requests.push({ ...late, id: 900, template: 'lostItem', room: -1, level: -1, public: 'retiree' })
    run(simulation, 60)
    expect([requestOf(world, 'lateDelivery'), requestOf(world, 'lostItem'), isClosed(world, cafe.id)]).toEqual([undefined, undefined, false])
  })
})

describe('the contractor', () => {
  const call = (simulation: Simulation, id: number) => simulation.apply({ type: 'callContractor', target: { kind: 'room', id } })

  it('comes three hours later, works for half an hour and leaves half of the wear', () => {
    const simulation = tower([])
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const [office] = offices(world)
    office.wear = 80
    breakDown(simulation, office.id)
    const { money } = world
    expect(detailOf(simulation, office.id).breakdown!.contractor).toEqual({ price: 625, recentCalls: 0, arrivesAt: undefined })
    expect(call(simulation, office.id)).toBeUndefined()
    expect([money - world.money, world.ledgers[0].upkeep]).toEqual([625, -625])
    expect(detailOf(simulation, office.id).breakdown!.contractor.arrivesAt).toBe(world.tick + 180)
    expect(call(simulation, office.id), 'once is enough').toBe('unavailable')
    run(simulation, 179)
    expect([office.wear, detailOf(simulation, office.id).breakdown!.repair]).toEqual([80, 'nobody'])
    run(simulation, 1)
    expect([office.wear, detailOf(simulation, office.id).breakdown!.repair]).toEqual([40, 'repairing'])
    run(simulation, 30)
    expect(world.breakdowns).toEqual([])
  })

  it('asks more at each call of the last nine days', () => {
    const simulation = tower([])
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const prices = offices(world).slice(0, 6).map(({ id }) => {
      const { money } = world
      trouble(simulation, 'waterLeak', id)
      expect(call(simulation, id)).toBeUndefined()
      return money - world.money
    })
    expect(prices).toEqual([5_000, 7_500, 10_000, 12_500, 15_000, 17_500])
    run(simulation, 9 * TICKS_PER_DAY)
    breakDown(simulation, 1)
    expect(detailOf(simulation, 1).breakdown!.contractor).toMatchObject({ price: 625, recentCalls: 0 })
    call(simulation, 1)
    expect(world.staffing!.contractorCalls).toEqual([world.tick])
  })

  it('refuses what is not broken, what is being repaired, and a tower without money', () => {
    const simulation = tower()
    const { world } = simulation
    runTo(simulation, 1, at(9))
    const [office] = offices(world)
    expect(call(simulation, office.id)).toBe('unavailable')
    expect(simulation.apply({ type: 'callContractor', target: { kind: 'stairs', id: 0 } })).toBe('unavailable')
    const leak = trouble(simulation, 'waterLeak', office.id)
    world.money = 4_999
    expect(call(simulation, office.id)).toBe('not-enough-money')
    expect(leak.contractorAt).toBeUndefined()
    world.money = 1_000_000
    while (viewOf(simulation, leak).repair !== 'repairing') simulation.step()
    expect(call(simulation, office.id)).toBe('unavailable')
    expect(world.money).toBe(1_000_000)
  })
})

test('a game saved with a leak, a breakdown and a contractor on his way goes on like the original', () => {
  const simulation = tower([TECHNICAL, SECURITY, JANITOR, CAFE])
  const { world } = simulation
  runTo(simulation, 1, at(5))
  wearOut(world, 85)
  runTo(simulation, 1, at(13, 45))
  const [one, two, three] = offices(world)
  trouble(simulation, 'waterLeak', one.id)
  trouble(simulation, 'powerCut', three.id)
  breakDown(simulation, two.id)
  simulation.apply({ type: 'callContractor', target: { kind: 'room', id: one.id } })
  const copy = copyOf(simulation)
  expect(copy.hash()).toBe(simulation.hash())
  for (const each of [simulation, copy]) run(each, 3 * TICKS_PER_DAY)
  expect(copy.hash()).toBe(simulation.hash())
})
