import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { ROOMS, ROOM_TYPES, type RoomType } from '../src/data/catalog.ts'
import { TICKS_PER_DAY, at } from '../src/sim/time.ts'
import { TowerAtlas } from '../src/render/atlas/loadAtlas.ts'
import type { Atlas, Frame, LightState, Spot } from '../src/render/atlas/types.ts'
import { LIGHT_STATES } from '../src/render/atlas/types.ts'
import { Crowd } from '../src/render/people/crowd.ts'
import { placeRooms, type PlacedRoom } from '../src/render/placedRooms.ts'
import { findProblems } from '../src/render/problems.ts'
import { isShowOn } from '../src/render/roomsView.ts'
import { PersonState } from '../src/sim/people.ts'
import { fromSaveFile, loadWorld } from '../src/sim/save.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { RoomFlag, Snapshot, type BuildingView, type GameStatus, type RequestView } from '../src/worker/protocol.ts'
import { writeSnapshot } from '../src/worker/writeSnapshot.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { newTower, room } from './towers.ts'

const SPOTS = 5
const FRAME: Frame = { page: 'test', x: 0, y: 0, w: 1, h: 1, offsetX: 0, offsetY: 0 }
const everyState = <Value>(value: Value) => Object.fromEntries(LIGHT_STATES.map((state) => [state, value])) as Record<LightState, Value>
const spots = Array.from({ length: SPOTS }, (_, index): Spot => ({ name: `${index}`, x: 10 + index * 15, y: 55, facing: 1, plane: 1, activities: index === 0 ? ['idle', 'sleep'] : ['idle'] }))
const data: Atlas = {
  pages: {}, parts: {},
  people: [{ id: 'one', group: 'retiree', isChild: false, activities: { idle: { frames: [FRAME], durations: [100], anchorX: 0, anchorY: 0 } } }],
  rooms: ROOM_TYPES.flatMap((type) => [0, 1, 2].map((plan) => ({ type, plan, scheme: 0, isBasement: false, width: ROOMS[type].width * 32, height: 58, back: everyState(FRAME), far: everyState(0), light: [], spots }))),
}

let simulation: Simulation
let view: BuildingView
let rooms: PlacedRoom[]
const atlas = new TowerAtlas(data, new Map())

beforeAll(() => {
  simulation = new Simulation(loadWorld(fromSaveFile(readFileSync('sauvegardes/grand-projet.json', 'utf8')).data))
  view = buildingView(simulation)
  rooms = placeRooms(view, atlas, [])
})

const takeSnapshot = () => {
  const snapshot = Snapshot.forCapacity(simulation.world.people.capacity)
  writeSnapshot(simulation.world, snapshot)
  return snapshot
}

/** Back in their own room: those at work elsewhere take nobody's place. */
const staffIn = (room: number) => {
  const { people, staff } = simulation.world
  return staff.filter((person) => people.state[person] === PersonState.InRoom && people.destination[person] === room && people.home[person] === room).length
}

describe('furniture', () => {
  it('differs from the one of the neighbour', () => {
    const besides = rooms.flatMap((room) => rooms.filter((other) => other.type === room.type && other.level === room.level && other.cell === room.cell + room.cells).map((other) => [room, other]))
    expect(besides.length).toBeGreaterThan(20)
    for (const [room, other] of besides) expect(other.pictures!.art.plan).not.toBe(room.pictures!.art.plan)
  })

  it('of a duplex differs from the one beside its upper floor', () => {
    const built = placeRooms(buildingView(newTower([room('duplex', 80, 3), room('duplex', 84, 4)], { star: 3 })), atlas, []).filter(({ type }) => type === 'duplex')
    expect(built[0].pictures!.art.plan).not.toBe(built[1].pictures!.art.plan)
  })

  it('stays the same when something is built', () => {
    const next = Math.max(...rooms.map(({ id }) => id)) + 1
    const later = placeRooms({ ...view, rooms: [...view.rooms, { id: next, type: 'office', x: 0, level: 80, price: 'normal', isOpenLeft: false }] }, atlas, rooms)
    for (const room of rooms) expect(later.find(({ id }) => id === room.id)!.pictures).toBe(room.pictures)
  })
})

describe('walls between rooms', () => {
  const wallsOf = (...built: [type: RoomType, x: number, level: number, isOpenLeft?: boolean][]) =>
    placeRooms({ ...view, rooms: built.map(([type, x, level, isOpenLeft = false], id) => ({ id, type, x, level, price: 'normal', isOpenLeft })) }, atlas, []).map(({ partitions }) => partitions.length > 0)

  it('stand where two rooms touch, unless they are linked', () => {
    expect(wallsOf(['cafe', 20, 80], ['cafe', 24, 80, true], ['office', 28, 80])).toEqual([false, false, true])
    expect(wallsOf(['office', 28, 80], ['cafe', 24, 80])).toEqual([true, false])
    expect(wallsOf(['cafe', 20, 80], ['office', 25, 80])).toEqual([false, false])
  })

  it('stand around a block of two floors, never inside', () => {
    const cafes = [1, 2].flatMap((floor) => [0, 1, 2, 3].map((column) => room('cafe', 80 + column * ROOMS.cafe.width, floor)))
    const built = placeRooms(buildingView(newTower([...cafes, room('office', 80 + 4 * ROOMS.cafe.width, 1)])), atlas, []).filter(({ type }) => type !== 'hall')
    expect(built.map(({ partitions }) => partitions.length > 0)).toEqual([...[1, 2].flatMap(() => [false, false, false, true]), true])
  })

  it('stand on each floor of a tall room where something touches it', () => {
    const partitionsOf = (...built: Parameters<typeof newTower>[0]) =>
      placeRooms(buildingView(newTower([room('duplex', 84, 3), ...built], { star: 3 })), atlas, []).filter(({ type }) => type !== 'hall').map(({ partitions }) => partitions)
    expect(partitionsOf(room('office', 80, 4))).toEqual([[1], []])
    expect(partitionsOf(room('office', 80, 3), room('office', 80, 4))).toEqual([[0, 1], [], []])
    expect(partitionsOf(room('duplex', 80, 2), room('office', 88, 4))).toEqual([[0], [], [0]])
  })

  it('are not made by a room at the other end of the floor below', () => {
    expect(wallsOf(['office', view.size.width - ROOMS.office.width, 80], ['office', 0, 81])).toEqual([false, false])
  })
})

it('a film starts when the doors close, and ends as long after as it lasts', () => {
  const { openings, showMinutes } = ROOMS.cinema
  for (const [from, to] of openings) {
    const moments = [at(from), at(to) - 1, at(to), at(to) + showMinutes - 1, at(to) + showMinutes]
    expect(moments.map((minute) => isShowOn({ type: 'cinema' }, 3 * TICKS_PER_DAY + minute))).toEqual([false, false, true, true, false])
  }
  expect(isShowOn({ type: 'theater' }, at(20))).toBe(false)
})

describe('people on screen', () => {
  it('never share a place, all day long', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    let fullRooms = 0
    for (let tick = 0; tick < 1500; tick++) {
      simulation.step()
      if (tick % 7 !== 0) continue
      crowd.readTick(takeSnapshot(), simulation.world.people.count, simulation.world.tick)
      for (const { id } of rooms) {
        const people = crowd.peopleIn(id)
        expect(new Set(people).size).toBe(people.length)
        expect(people.length).toBeLessThanOrEqual(simulation.world.building.rooms[id].present + staffIn(id))
        if (people.length === SPOTS) fullRooms++
      }
    }
    expect(fullRooms).toBeGreaterThan(100)
  })

  it('keep their place while they stay', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const snapshot = takeSnapshot()
    const read = () => {
      crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
      return rooms.map(({ id }) => crowd.peopleIn(id))
    }
    const first = read()
    expect(read()).toEqual(first)
  })
})

describe('problems', () => {
  const request = (template: RequestView['template'], details: Partial<RequestView>) => ({ kind: 'incident', template, id: 1, room: -1, shaft: -1, level: -1, ...details }) as RequestView
  const problemsWith = (change: (looks: Uint16Array) => RequestView[], queues: Parameters<typeof findProblems>[0]['queues'] = [], receptions: GameStatus['receptions'] = []) => {
    const status = gameStatus(simulation, undefined, 'none')
    status.roomLooks = status.roomLooks.map((look) => look & ~(RoomFlag.Dirty | RoomFlag.Closed | RoomFlag.Neglected | RoomFlag.Understaffed))
    status.requests = change(status.roomLooks)
    status.receptions = receptions
    return findProblems({ status, view, rooms, snapshot: takeSnapshot(), queues, before: [] })
  }

  it('count a leaking room once, under breakdowns', () => {
    const [{ id, level }] = rooms
    const problems = problemsWith((looks) => {
      looks[id] |= RoomFlag.Dirty | RoomFlag.Closed
      return [request('waterLeak', { room: id, level })]
    })
    expect(problems.map(({ kind, target }) => [kind, target?.id])).toEqual([['breakdown', id]])
  })

  it('count a small breakdown only when nobody will come for it', () => {
    const [{ id }] = rooms
    const kindsWith = (flag: number) => problemsWith((looks) => {
      looks[id] |= flag
      return []
    }).map(({ kind, target }) => [kind, target?.id])
    expect(kindsWith(RoomFlag.Neglected)).toEqual([['breakdown', id]])
    expect(kindsWith(RoomFlag.Repairing | RoomFlag.Cleaning)).toEqual([])
  })

  it('keep one calm sign where a technician goes, even for a whole floor and a flooded room', () => {
    const floor = rooms.filter(({ level }) => level === rooms[60].level)
    const [{ id, level }] = floor
    const problems = (template: RequestView['template'], repair: RequestView['repair']) => problemsWith((looks) => {
      for (const { id: dark } of floor) looks[dark] |= RoomFlag.Closed
      looks[id] |= RoomFlag.Dirty
      return [request(template, { room: id, level, repair })]
    }).map(({ target, isInHand }) => [target?.id, isInHand])
    expect(problems('powerCut', 'nobody').length).toBe(floor.length)
    for (const repair of ['planned', 'coming', 'repairing'] as const) {
      expect(problems('powerCut', repair)).toEqual([[id, true]])
      expect(problems('waterLeak', repair)).toEqual([[id, true]])
    }
  })

  it('leave a leak to whoever comes from outside', () => {
    const [{ id, level }] = rooms
    const contractor = { price: 4_000, recentCalls: 0, arrivesAt: 10 }
    expect(problemsWith(() => [request('waterLeak', { room: id, level, repair: 'nobody', contractor })]).map(({ isInHand }) => isInHand)).toEqual([true])
  })

  it('tell a room without enough people from a breakdown, even during a power cut', () => {
    const [{ id, level }, dark, empty] = rooms.filter((room) => room.level === rooms[60].level)
    const problems = problemsWith((looks) => {
      looks[id] |= RoomFlag.Closed
      looks[dark.id] |= RoomFlag.Closed
      looks[empty.id] |= RoomFlag.Closed | RoomFlag.Understaffed | RoomFlag.Dirty
      return [request('powerCut', { room: id, level, repair: 'nobody' })]
    })
    expect(problems.map(({ kind, target }) => [kind, target?.id])).toEqual([['breakdown', id], ['breakdown', dark.id], ['staff', empty.id]])
  })

  it('show a single sign in the hall for every strike, and none for a notice', () => {
    const hall = rooms.find(({ id }) => id === 0)!
    const conflict = (template: RequestView['template'], id: number) => request(template, { kind: 'conflict', id, room: template === 'strike' ? hall.id : -1 })
    const problems = problemsWith(() => [conflict('strikeNotice', 1), conflict('strike', 2), conflict('strike', 3)])
    expect(problems).toMatchObject([{ kind: 'staff', target: { kind: 'room', id: hall.id }, incident: { template: 'strike', request: 2 } }])
  })

  it('show the line of a hall when it is long', () => {
    const { id, x, width } = rooms.find((room) => room.type === 'hall' && room.floor === 0)!
    const reception = { room: id, waiting: 12, waitMinutes: 4, perMinute: 3, perDay: 700, receivedToday: 0, receivedYesterday: 0, leftToday: 0 }
    expect(problemsWith(() => [], [], [reception])).toEqual([])
    const [problem] = problemsWith(() => [], [], [{ ...reception, waitMinutes: 9 }])
    expect(problem).toMatchObject({ key: `reception/${id}`, kind: 'wait', floor: 0, target: { kind: 'room', id }, minutes: 9, people: 12 })
    expect(problem.area.x >= x && problem.area.x + problem.area.width <= x + width).toBe(true)
  })

  it('leave the lost item to the requests: it has no floor', () => {
    expect(problemsWith(() => [request('lostItem', {})])).toEqual([])
  })

  it('show a queue only when several people lose patience', () => {
    const queue = { key: '10/5', level: 10, left: 0, right: 100, people: 4, impatient: 1, longestWait: 8 }
    expect(problemsWith(() => [], [queue])).toEqual([])
    const [problem] = problemsWith(() => [], [{ ...queue, impatient: 3 }])
    expect(problem).toMatchObject({ kind: 'wait', floor: 10 - view.size.basements, minutes: 8 })
  })
})
