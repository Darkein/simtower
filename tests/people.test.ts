import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { PUBLICS, SHAFTS } from '../src/data/catalog.ts'
import { FEAT_ROOMS } from '../src/data/feats.ts'
import { JOBS, TEAMS, type Job } from '../src/data/staff.ts'
import { TowerAtlas, type Body } from '../src/render/atlas/loadAtlas.ts'
import { CELL_PX, type Atlas, type Spot } from '../src/render/atlas/types.ts'
import type { Layer } from '../src/render/layer.ts'
import { Casting } from '../src/render/people/casting.ts'
import { Crowd } from '../src/render/people/crowd.ts'
import { gesturesFor, isLying, postureOf } from '../src/render/people/postures.ts'
import { hireStaff, type StaffMember } from '../src/render/people/staff.ts'
import { placeRooms, type PlacedRoom } from '../src/render/placedRooms.ts'
import type { Command } from '../src/sim/commands.ts'
import { isInLine } from '../src/sim/hall.ts'
import { PersonState, Role, UNITS_PER_CELL } from '../src/sim/people.ts'
import { fromSaveFile, loadWorld } from '../src/sim/save.ts'
import { Simulation } from '../src/sim/simulation.ts'
import { NO_MOOD, RoomFlag, Snapshot, Y_UNITS_PER_LEVEL, kindOfJob, packLook, type BuildingView, type GameStatus } from '../src/worker/protocol.ts'
import { writeSnapshot } from '../src/worker/writeSnapshot.ts'
import { buildingView } from '../src/worker/writeStatus.ts'
import { LIFT, newTower, room, runTo } from './towers.ts'

// Numbers are painted on a canvas, which only a browser has.
vi.mock('../src/render/marks/numbers.ts', () => ({ addNumber: () => {} }))

const atlas = new TowerAtlas(JSON.parse(readFileSync('src/render/atlas/atlas.json', 'utf8')) as Atlas, new Map())
const everySpot = atlas.data.rooms.flatMap(({ spots }) => spots)
const isUniform = (group: string) => (JOBS as readonly string[]).includes(group)
/** Cooks, cleaners and the like are only seen in the places of their trade. */
const wheelchair = atlas.bodies.find(({ gestures }) => gestures.has('wheel'))!
const adults = atlas.bodies.filter(({ art }) => !art.isChild && !isUniform(art.group))

let simulation: Simulation
let view: BuildingView
let rooms: PlacedRoom[]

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

/** Keeps what is drawn, without a graphics card. */
class DrawnLayer {
  textures: unknown[] = []
  clear = () => void (this.textures = [])
  add = (texture: unknown) => void this.textures.push(texture)
  addPicture = () => {}
  addRectangle = () => {}
  flush = () => {}
}

const EVERYWHERE = { left: -1e6, right: 1e6, top: -1e6, bottom: 1e6 }

function drawAll(crowd: Crowd, snapshot: Snapshot, elapsed: number, isReduced = false): DrawnLayer[] {
  const layers = [0, 1, 2, 3, 4].map(() => new DrawnLayer())
  const [marks, ...planes] = layers as unknown as Layer[]
  crowd.draw({
    previous: snapshot, current: snapshot, progress: 1, peopleCount: simulation.world.people.count, area: EVERYWHERE, visibleRooms: rooms, night: 0,
    elapsed, ticksPerSecond: elapsed === 0 ? 0 : 4, hasMotion: true, isReduced, planes, marks,
  })
  return layers.slice(1)
}

const picturesOf = (group: string, names: string[]) => new Set(atlas.bodies.filter(({ art }) => art.group === group && !art.room)
  .flatMap(({ gestures }) => names.flatMap((name) => gestures.get(name)!.pictures.flatMap(({ texture, mirrored }): unknown[] => [texture, mirrored]))))

describe('gestures', () => {
  it('keep the posture of the spot, whatever the body knows', () => {
    const nameOf = (body: Body, gesture: unknown) => [...body.gestures].find(([, other]) => other === gesture)![0]
    for (const spot of everySpot) {
      const postures = new Set(spot.activities.map(postureOf))
      for (const body of adults) for (const gesture of gesturesFor(body, spot.activities)) expect(postures.has(postureOf(nameOf(body, gesture))), `${spot.name} ${body.art.id}`).toBe(true)
    }
  })

  it('leave beds, water and games to those who know them', () => {
    const odette = { ...atlas.bodies[0], gestures: new Map([...atlas.bodies[0].gestures].filter(([name]) => name === 'idle' || name === 'sit')) }
    for (const activity of ['sleep', 'sleepFront', 'swim', 'bathe', 'laps', 'splash', 'poolside', 'sauna', 'play']) {
      expect(gesturesFor(odette, [activity], isLying(activity)), activity).toEqual([])
    }
    for (const activity of ['watchFilm', 'watchFromChair']) expect(gesturesFor(odette, [activity]), activity).toEqual([])
    expect(gesturesFor(odette, ['eat'])).toEqual([odette.gestures.get('sit')])
  })
})

describe('casting', () => {
  it('finds somebody else as long as there is a body left, and leaves figures alone', () => {
    const executives = adults.filter(({ art }) => art.group === 'executive')
    const figure = adults.filter(({ art }) => art.group === 'malik')
    const casting = new Casting(atlas.bodies, [executives, figure], adults.filter(({ art }) => (PUBLICS as readonly string[]).includes(art.group)))
    casting.allocate(100)
    const seen = new Set<number>()
    for (let person = 0; person < 40; person++) {
      casting.recast(person, 0, seen, seen)
      expect(seen.has(casting.current(person))).toBe(false)
      seen.add(casting.current(person))
    }
    expect([...seen].slice(0, executives.length).every((index) => atlas.bodies[index].art.group === 'executive')).toBe(true)
    casting.recast(50, 1, new Set([atlas.bodies.indexOf(figure[0])]), new Set([atlas.bodies.indexOf(figure[0])]))
    expect(casting.of(50, 1)).toBe(figure[0])
  })

  it('gives nobody a body that cannot take their place', () => {
    const guest = adults.find(({ gestures }) => gestures.has('watchFilm'))!
    const casting = new Casting(atlas.bodies, [[guest, wheelchair]], [])
    casting.allocate(100)
    const twins = Array.from({ length: 100 }, (_, person) => person).filter((person) => casting.of(person, 0) === guest)
    const taken = new Set([atlas.bodies.indexOf(guest)])
    casting.recast(twins[0], 0, taken, taken, taken, (body) => body.gestures.has('watchFilm'))
    casting.recast(twins[1], 0, taken)
    expect(twins.slice(0, 2).map((person) => casting.of(person, 0))).toEqual([guest, wheelchair])
  })
})

describe('the audience of a cinema', () => {
  const cinemas = atlas.data.rooms.filter(({ type }) => type === 'cinema')

  it('is seen from behind, in seats that everybody knows but who comes in a wheelchair', () => {
    for (const { plan, spots } of cinemas) {
      const seats = spots.filter(({ name }) => /row|balcony/.test(name) && !name.startsWith('wheelchair'))
      expect(seats.length, `${plan}`).toBeGreaterThanOrEqual(23)
      for (const { name, activities } of seats) {
        expect(activities.map(postureOf), name).toEqual(activities.map(() => 'fromBehind'))
        expect(gesturesFor(wheelchair, activities), name).toEqual([])
        const guests = atlas.bodies.filter(({ art }) => (name.startsWith('child') ? art.isChild : !art.isChild && (PUBLICS as readonly string[]).includes(art.group)) && art !== wheelchair.art)
        for (const body of guests) expect(gesturesFor(body, activities).length, `${name} ${body.art.id}`).toBeGreaterThan(0)
      }
    }
  })

  it('has a place for a wheelchair, on the lowest floor', () => {
    for (const { plan, height, spots } of cinemas) {
      const [place, ...others] = spots.filter(({ name }) => name.startsWith('wheelchair'))
      expect([others.length, height - place.y], `${plan}`).toEqual([0, 1])
      expect(gesturesFor(wheelchair, place.activities)).toHaveLength(1)
      expect(atlas.bodies.filter((body) => gesturesFor(body, place.activities).length > 0)).toEqual([wheelchair])
    }
  })
})

/** What the display keeps for itself. */
interface Inside {
  places: Map<number, { staff: StaffMember[]; taken: Int32Array }>
  adults: Casting
  lineExtras: Map<number, number>
}
const inside = (crowd: Crowd) => crowd as unknown as Inside
const hasPosts = ({ type, pictures }: PlacedRoom) => TEAMS[type] !== undefined && pictures!.art.spots.some(({ name }) => name.startsWith('staff'))

describe('staff', () => {
  it('has a different person of the right trade at each place of the rooms without a team', () => {
    const candidates = atlas.bodies.filter(({ art }) => ['guard', 'receptionist', 'server', 'clerk'].includes(art.group))
    const withDecor = atlas.data.rooms.filter(({ type, spots }) => type !== 'opera' && !TEAMS[type] && spots.some(({ name }) => name.startsWith('staff')))
    expect(new Set(withDecor.map(({ type }) => type))).toEqual(new Set(['headquarters', 'worldSeat', 'palace']))
    for (const { type, plan, spots } of withDecor) {
      const team = hireStaff(spots.filter(({ name }) => name.startsWith('staff')), candidates, [], plan)
      expect(new Set(team.map(({ body }) => body)).size, type).toBe(team.length)
      for (const { body, spot } of team) expect(body.gestures.has(spot.activities[0]), `${type} ${body.art.id}`).toBe(true)
    }
  })

  it('is at its places when it is there, one person each, and keeps its look all day', () => {
    const { people } = simulation.world
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const looks = new Map<number, number>()
    const seen = new Set<Job>()
    for (let tick = 0; tick < 2880; tick++) {
      simulation.step()
      if (tick % 15 !== 0) continue
      const snapshot = takeSnapshot()
      crowd.readTick(snapshot, people.count, simulation.world.tick)
      drawAll(crowd, snapshot, 100)
      for (const room of rooms.filter(hasPosts)) {
        const members = inside(crowd).places.get(room.id)!.staff.filter(({ person }) => person !== undefined)
        const present = simulation.world.staff.filter((person) => people.home[person] === room.id && people.destination[person] === room.id && people.state[person] === PersonState.InRoom)
        expect(members.map(({ person }) => person).sort(), `${room.type} ${tick}`).toEqual(present.sort())
        expect(new Set(members.map(({ spot }) => spot)).size).toBe(members.length)
        for (const { person, body } of members) {
          expect(body.art.group).toBe(TEAMS[room.type]!.job)
          looks.set(person!, looks.get(person!) ?? inside(crowd).adults.current(person!))
          seen.add(TEAMS[room.type]!.job)
        }
      }
      for (const [person, look] of looks) if (people.state[person] !== PersonState.Free) expect(inside(crowd).adults.current(person)).toBe(look)
    }
    expect(seen).toEqual(new Set(['guard', 'receptionist', 'server', 'clerk']))
  })

  it('walks to its place, and out from there', () => {
    const cafe = rooms.find(({ type }) => type === 'cafe')!
    const waiter = simulation.world.staff.find((person) => simulation.world.people.home[person] === cafe.id)!
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const show = (state: number, elapsed: number) => {
      const snapshot = takeSnapshot()
      snapshot.look[waiter] = packLook(state, kindOfJob('server'), 0)
      snapshot.x[waiter] = (cafe.cell + 3) * UNITS_PER_CELL
      snapshot.y[waiter] = cafe.level * Y_UNITS_PER_LEVEL
      crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
      drawAll(crowd, snapshot, elapsed)
      return (crowd as unknown as { shownX: Float32Array }).shownX[waiter] - cafe.x
    }
    const member = () => inside(crowd).places.get(cafe.id)!.staff.find(({ person }) => person === waiter)!
    const door = 3 * CELL_PX
    expect(show(PersonState.Walking, 100)).toBe(door)
    show(PersonState.InRoom, 100)
    const { x, spot } = member()
    expect(Math.abs(x - door)).toBeCloseTo(15)
    for (let frame = 0; frame < 30; frame++) show(PersonState.InRoom, 100)
    expect(member().x).toBe(spot.x)
    show(PersonState.Walking, 0)
    expect(member()).toBeUndefined()
    expect(show(PersonState.Walking, 0)).toBe(spot.x)
  })
})

describe('the entrance hall', () => {
  const hall = () => rooms.find(({ type, floor }) => type === 'hall' && floor === 0)!

  it('has a line apart from its places and from the people who wait for an elevator', () => {
    const { people } = simulation.world
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const { id, x, level } = hall()
    let longest = 0
    for (let tick = 0; tick < 1440; tick++) {
      simulation.step()
      if (tick % 10 !== 0) continue
      const snapshot = takeSnapshot()
      crowd.readTick(snapshot, people.count, simulation.world.tick)
      drawAll(crowd, snapshot, 100)
      let inLine = 0
      for (let person = 0; person < people.count; person++) if (people.destination[person] === id && isInLine(people, person)) inLine++
      expect(inside(crowd).lineExtras.get(id) ?? 0).toBe(Math.max(0, inLine - 6))
      expect(crowd.peopleIn(id).length).toBeLessThanOrEqual(1)
      for (const queue of crowd.queues()) if (queue.level === level) expect(queue.right <= x + 4 * CELL_PX || queue.left >= x + 10 * CELL_PX, `${queue.key} ${queue.left} ${queue.right} hall ${x}`).toBe(true)
      longest = Math.max(longest, inLine)
    }
    expect(longest).toBeGreaterThan(6)
  })

  it('shows five strikers at most, of every job that has stopped', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const snapshot = takeSnapshot()
    crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
    const signsOf = (pickets: GameStatus['pickets']) => {
      crowd.showStatus({ roomMoods: new Uint8Array(0), roomLooks: new Uint16Array(0), pickets } as unknown as GameStatus)
      const drawn = drawAll(crowd, snapshot, 0).flatMap(({ textures }) => textures)
      return JOBS.map((job) => drawn.filter((texture) => picturesOf(job, ['picket']).has(texture)).length)
    }
    expect(signsOf([])).toEqual([0, 0, 0, 0, 0, 0])
    expect(signsOf([{ job: 'server', count: 2 }])).toEqual([0, 0, 0, 0, 2, 0])
    expect(signsOf([{ job: 'cleaner', count: 40 }, { job: 'guard', count: 1 }])).toEqual([4, 0, 1, 0, 0, 0])
  })
})

describe('cleaners and technicians', () => {
  it('are at work on the spot, and nobody pretends to in their rooms', () => {
    const { people, building } = simulation.world
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const sweeping = picturesOf('cleaner', ['sweep'])
    let seen = 0
    for (let tick = 0; tick < 1440; tick++) {
      simulation.step()
      if (tick % 20 !== 0) continue
      const snapshot = takeSnapshot()
      crowd.readTick(snapshot, people.count, simulation.world.tick)
      const inRooms = simulation.world.staff.filter((person) => people.role[person] === Role.Cleaner && people.state[person] === PersonState.InRoom)
      const atWork = inRooms.filter((person) => people.destination[person] !== people.home[person])
      const drawn = drawAll(crowd, snapshot, 0).flatMap(({ textures }) => textures).filter((texture) => sweeping.has(texture))
      expect(drawn.length, `${tick}`).toBe(atWork.length)
      seen += drawn.length
      for (const { id } of building.activeRooms('janitor')) expect(crowd.peopleIn(id).length).toBe(inRooms.filter((person) => people.destination[person] === id).length)
    }
    expect(seen).toBeGreaterThan(100)
  })

  it('kneel beside the elevator they repair', () => {
    const { people, building, staff } = simulation.world
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const technician = staff.find((person) => people.role[person] === Role.Technician)!
    const snapshot = takeSnapshot()
    snapshot.look[technician] = packLook(PersonState.Repairing, kindOfJob('technician'), 0)
    snapshot.x[technician] = building.shafts[0].x * UNITS_PER_CELL
    snapshot.y[technician] = building.groundLevel * Y_UNITS_PER_LEVEL
    const repairing = picturesOf('technician', ['repair'])
    const count = (shown: Snapshot) => {
      crowd.readTick(shown, people.count, simulation.world.tick)
      return drawAll(crowd, shown, 0)[2].textures.filter((texture) => repairing.has(texture)).length
    }
    expect(count(snapshot)).toBe(count(takeSnapshot()) + 1)
  })
})

describe('great places', () => {
  it('dress their whole team, whatever its size', () => {
    const tower = newTower([LIFT], { star: 4 })
    const { world } = tower
    world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: [...FEAT_ROOMS] }
    FEAT_ROOMS.forEach((type, index) => expect(tower.apply(room(type, 80, 1 + index * 3))).toBeUndefined())
    const places = placeRooms(buildingView(tower), atlas, []).filter(({ type }) => type !== 'hall')
    const crowd = new Crowd(atlas)
    crowd.showRooms(places, buildingView(tower))
    const present = new Map<string, number>()
    runTo(tower, 2, 0)
    runTo(tower, 3, 0, () => {
      const snapshot = Snapshot.forCapacity(world.people.capacity)
      writeSnapshot(world, snapshot)
      crowd.readTick(snapshot, world.people.count, world.tick)
      for (const { id, type } of places) {
        const { staff } = inside(crowd).places.get(id)!
        for (const { body } of staff) expect(body.art.room, type).toBe(type)
        present.set(type, Math.max(present.get(type) ?? 0, staff.length))
      }
    })
    expect(Object.fromEntries(present)).toEqual(Object.fromEntries(FEAT_ROOMS.map((type) => [type, TEAMS[type]!.usual])))
  })

  it('have nobody who walks from one gallery of a museum to the other, over the void', () => {
    const tower = newTower([LIFT], { star: 4 })
    const { world } = tower
    world.feats = { values: { cinema: 0, pool: 0, departmentStore: 0, museum: 0 }, done: ['museum'] }
    expect(tower.apply(room('museum', 80, 0))).toBeUndefined()
    const [museum] = placeRooms(buildingView(tower), atlas, []).filter(({ type }) => type === 'museum')
    const crowd = new Crowd(atlas)
    crowd.showRooms([museum], buildingView(tower))
    const areaOf = new Map<number, number | undefined>()
    let moves = 0
    runTo(tower, 1, 10 * 60)
    runTo(tower, 1, 17 * 60, () => {
      const snapshot = Snapshot.forCapacity(world.people.capacity)
      writeSnapshot(world, snapshot)
      crowd.readTick(snapshot, world.people.count, world.tick)
      const layers = Array.from({ length: 5 }, () => new DrawnLayer()) as unknown as Layer[]
      crowd.draw({ previous: snapshot, current: snapshot, progress: 1, peopleCount: world.people.count, area: EVERYWHERE, visibleRooms: [museum], night: 0, elapsed: 15_000, ticksPerSecond: 4, hasMotion: true, isReduced: false, planes: layers.slice(1), marks: layers[0] })
      const { taken } = inside(crowd).places.get(museum.id)!
      const there = new Set(taken)
      for (const person of areaOf.keys()) if (!there.has(person)) areaOf.delete(person)
      taken.forEach((person, index) => {
        const { name, area } = museum.pictures!.art.spots[index]
        if (person < 0 || name.startsWith('child')) return
        if (areaOf.has(person)) expect(areaOf.get(person), name).toBe(area)
        areaOf.set(person, area)
        if (area) moves++
      })
    })
    expect(moves).toBeGreaterThan(500)
  })
})

describe('family rooms', () => {
  it('have two parents and two different children, each in their own places, awake then asleep', () => {
    const family = newTower([LIFT, ...[66, 70, 74].map((x) => room('familyRoom', x, 1))], { star: 3 })
    const { world } = family
    const familyRooms = placeRooms(buildingView(family), atlas, []).filter(({ type }) => type === 'familyRoom')
    const crowd = new Crowd(atlas)
    crowd.showRooms(familyRooms, buildingView(family))
    let fullRooms = 0
    runTo(family, 1, 21 * 60)
    for (const [day, hour, isInBed] of [[1, 22, false], [2, 3, true]] as const) {
      runTo(family, day, hour * 60, () => {
        const snapshot = Snapshot.forCapacity(world.people.capacity)
        writeSnapshot(world, snapshot)
        crowd.readTick(snapshot, world.people.count, world.tick)
      })
      for (const { id, pictures } of familyRooms) {
        const { taken } = inside(crowd).places.get(id)!
        const guests = [...taken].flatMap((person, index) => (person < 0 ? [] : [{ spot: pictures!.art.spots[index], body: atlas.bodies[inside(crowd).adults.current(person)] }]))
        if (guests.length < 4) continue
        fullRooms++
        const children = guests.filter(({ body }) => body.art.isChild)
        expect(guests.length).toBe(4)
        expect(new Set(children.map(({ body }) => body)).size).toBe(2)
        for (const { spot, body } of guests) {
          expect(spot.name.startsWith('child')).toBe(body.art.isChild)
          expect(spot.activities.some(isLying)).toBe(isInBed)
        }
      }
    }
    expect(fullRooms).toBeGreaterThan(3)
  })
})

describe('a day in the tower', () => {
  it.each([['out of sight', false], ['under the eyes of the player', true]])('shows nobody twice in a room, beside it or in a car, %s', (_, isWatched) => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    for (let tick = 0; tick < 1440; tick += 1) {
      simulation.step()
      if (tick % 45 !== 0) continue
      const snapshot = takeSnapshot()
      crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
      if (isWatched) drawAll(crowd, snapshot, 100)
      expect(crowd.lookalikes(), `${tick}`).toBe(0)
    }
  })

  it('never changes anything while paused, and somebody walks now and then otherwise', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    while (simulation.world.tick % 1440 !== 13 * 60) simulation.step()
    const snapshot = takeSnapshot()
    crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
    const places = () => rooms.map(({ id }) => crowd.peopleIn(id))
    const before = places()
    const first = drawAll(crowd, snapshot, 0).map(({ textures }) => textures)
    for (let frame = 0; frame < 200; frame++) drawAll(crowd, snapshot, 0)
    expect(places()).toEqual(before)
    expect(drawAll(crowd, snapshot, 0).map(({ textures }) => textures)).toEqual(first)
    for (let frame = 0; frame < 600; frame++) drawAll(crowd, snapshot, 100)
    const after = places()
    const changed = after.filter((people, index) => String(people) !== String(before[index])).length
    const inhabited = before.filter((people) => people.length > 0).length
    expect(changed).toBeGreaterThan(5)
    expect(changed).toBeLessThan(inhabited * 0.7)
    expect(after.map(({ length }) => length)).toEqual(before.map(({ length }) => length))
  })

  it('shows everybody at their place after the far view, even while paused', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    const show = (elapsed: number) => {
      const snapshot = takeSnapshot()
      crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
      drawAll(crowd, snapshot, elapsed)
    }
    while (simulation.world.tick % 1440 !== 21 * 60) simulation.step()
    show(100)
    while (simulation.world.tick % 1440 !== 3 * 60) simulation.step()
    crowd.forgetPositions()
    show(0)
    const { shownX } = crowd as unknown as { shownX: Float32Array }
    let settled = 0
    for (const { id, x, pictures } of rooms) {
      inside(crowd).places.get(id)!.taken.forEach((person, index) => {
        const { name, x: spotX } = pictures!.art.spots[index]
        if (person < 0 || name.startsWith('child')) return
        expect(shownX[person], `${name} ${id}`).toBe(x + spotX)
        settled++
      })
    }
    expect(settled).toBeGreaterThan(100)
  })

  it('shows the same people at the reduced step, where those who sit or stand are not drawn anew', () => {
    const [near, reduced] = [new Crowd(atlas), new Crowd(atlas)]
    for (const crowd of [near, reduced]) crowd.showRooms(rooms, view)
    for (let tick = 0; tick < 400; tick++) {
      simulation.step()
      const snapshot = takeSnapshot()
      const seen = [near, reduced].map((crowd) => {
        crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
        drawAll(crowd, snapshot, 100, crowd === reduced)
        return crowd.visiblePeople
      })
      expect(seen[1], `${tick}`).toBe(seen[0])
    }
    const size = Math.max(...rooms.map(({ id }) => id)) + 1
    for (const crowd of [near, reduced]) crowd.showStatus({ roomMoods: new Uint8Array(size).fill(NO_MOOD), roomLooks: new Uint16Array(size).fill(RoomFlag.Closed), pickets: [] } as unknown as GameStatus)
    const last = takeSnapshot()
    const left = [near, reduced].map((crowd) => {
      drawAll(crowd, last, 0, crowd === reduced)
      return crowd.visiblePeople
    })
    expect(left[1]).toBe(left[0])
  })

  it('lets nobody wait in a shaft', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    let queues = 0
    for (let tick = 0; tick < 1440; tick++) {
      simulation.step()
      if (tick % 45 !== 0) continue
      crowd.readTick(takeSnapshot(), simulation.world.people.count, simulation.world.tick)
      for (const { key, level, left, right } of crowd.queues()) {
        queues++
        const isOver = view.shafts.some(({ x, kind, bottom, top, served }) =>
          !served[level] && level >= bottom && level <= top && x * CELL_PX < right && (x + SHAFTS[kind].width) * CELL_PX > left)
        expect(isOver, key).toBe(false)
      }
    }
    expect(queues).toBeGreaterThan(50)
  })

  it('shows everybody who waits for an elevator, at a lone one too', () => {
    const lone = newTower([LIFT, ...[1, 2, 3, 4].flatMap((floor) => [80, 84, 88].map((x) => room('office', x, floor)))])
    for (const tower of [simulation, lone]) {
      const [building, { people }] = [buildingView(tower), tower.world]
      const crowd = new Crowd(atlas)
      crowd.showRooms(placeRooms(building, atlas, []), building)
      let everybody = 0
      for (let tick = 0; tick < 2 * 1440; tick++) {
        tower.step()
        const waiting = Array.from({ length: people.count }, (_, person) => person).filter((person) => people.state[person] === PersonState.Waiting).length
        if (waiting === 0 || tick % 15 !== 0) continue
        const snapshot = Snapshot.forCapacity(people.capacity)
        writeSnapshot(tower.world, snapshot)
        crowd.readTick(snapshot, people.count, tower.world.tick)
        expect(crowd.queues().reduce((sum, queue) => sum + queue.people, 0)).toBe(waiting)
        everybody += waiting
      }
      expect(everybody).toBeGreaterThan(5)
    }
  })

  it('keeps apart the queues of two elevators that are close', () => {
    let met = 0
    for (const gap of [1, 2, 4]) {
      // Nothing on the left of the first one: its queue has the other one in front of it.
      const lifts = [90, 90 + SHAFTS.standard.width + gap].map((x) => ({ ...LIFT, x, cars: 1 }) as Command)
      const tower = newTower([...lifts, ...[1, 2, 3, 4, 5].flatMap((floor) => [104, 108, 112, 116].map((x) => room('office', x, floor)))])
      const { people } = tower.world
      const crowd = new Crowd(atlas)
      const building = buildingView(tower)
      crowd.showRooms(placeRooms(building, atlas, []), building)
      for (let tick = 0; tick < 1440; tick++) {
        tower.step()
        if (tick % 5 !== 0) continue
        const snapshot = Snapshot.forCapacity(people.capacity)
        writeSnapshot(tower.world, snapshot)
        crowd.readTick(snapshot, people.count, tower.world.tick)
        const queues = crowd.queues()
        for (const one of queues) for (const other of queues) {
          if (one.level !== other.level || one.left >= other.left) continue
          met++
          expect(one.right, `${gap} ${one.key} ${other.key}`).toBeLessThanOrEqual(other.left)
        }
      }
    }
    expect(met).toBeGreaterThan(5)
  })

  it('hides the people of closed rooms', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    while (simulation.world.tick % 1440 !== 13 * 60) simulation.step()
    const snapshot = takeSnapshot()
    crowd.readTick(snapshot, simulation.world.people.count, simulation.world.tick)
    const inRooms = rooms.reduce((sum, { id }) => sum + crowd.peopleIn(id).length, 0)
    drawAll(crowd, snapshot, 0)
    const before = crowd.visiblePeople
    const size = Math.max(...rooms.map(({ id }) => id)) + 1
    crowd.showStatus({ roomMoods: new Uint8Array(size).fill(NO_MOOD), roomLooks: new Uint16Array(size).fill(RoomFlag.Closed), pickets: [] } as unknown as GameStatus)
    drawAll(crowd, snapshot, 0)
    expect(crowd.visiblePeople).toBeLessThanOrEqual(before - inRooms)
  })

  it('has a bed for everybody at home', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    while (simulation.world.tick % 1440 !== 3 * 60) simulation.step()
    crowd.readTick(takeSnapshot(), simulation.world.people.count, simulation.world.tick)
    for (const { id, type } of rooms.filter(({ type }) => type === 'apartment' || type === 'studio')) {
      expect(crowd.peopleIn(id).length, `${type} ${id}`).toBe(simulation.world.building.rooms[id].present)
    }
  })

  it('shows only people in bed in the rooms that sleep', () => {
    const crowd = new Crowd(atlas)
    crowd.showRooms(rooms, view)
    while (simulation.world.tick % 1440 !== 3 * 60) simulation.step()
    crowd.readTick(takeSnapshot(), simulation.world.people.count, simulation.world.tick)
    const isBed = ({ activities }: Spot) => activities.some(isLying)
    let sleepers = 0
    for (const { id, type, pictures } of rooms.filter(({ type }) => ['hotelRoom', 'suite', 'familyRoom', 'hostel', 'apartment', 'studio'].includes(type))) {
      for (const x of crowd.peopleIn(id)) {
        expect(pictures!.art.spots.some((spot) => spot.x === x && isBed(spot)), type).toBe(true)
        sleepers++
      }
    }
    expect(sleepers).toBeGreaterThan(50)
  })
})
