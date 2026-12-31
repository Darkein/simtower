import { expect, test } from 'vitest'
import { HALL_LEVEL_STEP, ROOMS, ROOM_TYPES, SHAFTS, roomSpec, type RoomType, type ShaftKind } from '../src/data/catalog.ts'
import { PLACES, PLACE_IDS, type FloorArea, type Outline, type Place } from '../src/data/places.ts'
import { heightOf, isKeptFind, isRubble, type Room } from '../src/sim/building.ts'
import type { BuildCommand, Command, CommandError, Quote, ResizeCommand } from '../src/sim/commands.ts'
import { isSameOutline, zoneAt } from '../src/sim/outlines.ts'
import { MAX_LEGS, NOBODY, PersonState, UNITS_PER_CELL, isStaff } from '../src/sim/people.ts'
import { Rng } from '../src/sim/rng.ts'
import { Router } from '../src/sim/routing.ts'
import { clearingCost, describeTouched, touchedBy } from '../src/sim/rubble.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import type { Traffic } from '../src/sim/traffic.ts'
import { isAreaFree, isFlightPlaceFree, isRoomPlaceFree, refusalAt } from '../src/ui/building.ts'
import { isPlaceReached, legsFromGround } from '../src/ui/reach.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { copyOf } from './towers.ts'

/**
 * Places drawn at random, with any mix of the bricks, and players who do anything there. What must hold anywhere is checked at each minute and after each command.
 * TOWN_SEED and TOWN_ROUNDS play other ones.
 */
const FIRST_SEED = Number(process.env.TOWN_SEED) || 1
const ROUNDS = Number(process.env.TOWN_ROUNDS) || 12

const pick = <Item>(rng: Rng, items: readonly Item[]): Item => items[rng.next() % items.length]

function randomOutlines(rng: Rng): Outline[] {
  const outlines: Outline[] = []
  let x = rng.between(0, 3)
  for (let count = rng.between(1, 4); count > 0; count--) {
    // The first one has room for the hall and an elevator.
    const width = outlines.length === 0 ? rng.between(14, 40) : rng.between(3, 40)
    const [floors, basements] = [rng.between(1, 20), rng.between(0, 3)]
    const isFixed = rng.chance(50)
    const standing = isFixed || rng.chance(40) ? { bottom: -rng.between(0, basements), top: rng.between(isFixed ? 1 : 0, floors) } : undefined
    const start: Pick<Outline, 'rooms' | 'shafts'> = {}
    if (outlines.length > 0 && width >= 12 && rng.chance(40)) {
      const top = standing?.top || floors
      start.shafts = [{ kind: 'standard', x: x + 5, bottom: 0, top, cars: 2 }]
      start.rooms = [{ room: 'office', x: x + 7, floor: rng.between(1, top) }]
    }
    outlines.push({ x, width, floors, basements, doorX: x + rng.between(0, width - 1), ...(standing && { standing }), ...(isFixed && { isFixed }), ...start })
    x += width + rng.between(1, 8)
  }
  return outlines
}

/** On the rules of any place of the game: heat, seasons, foundations. */
function randomPlace(rng: Rng): Place {
  const base = { ...PLACES[pick(rng, PLACE_IDS)], outlines: undefined, rubble: undefined, finds: undefined }
  const outlines = rng.chance(80) ? randomOutlines(rng) : undefined
  const { x, width } = outlines?.[0] ?? { x: 0, width: base.width }
  const hallX = x + rng.between(0, width - ROOMS.hall.width)
  const size = outlines
    ? { width: outlines.at(-1)!.x + outlines.at(-1)!.width + rng.between(0, 3), floors: Math.max(...outlines.map(({ floors }) => floors)) + rng.between(1, 3), basements: Math.max(...outlines.map(({ basements }) => basements)) }
    : { width: base.width, floors: 25, basements: 2 }
  const place: Place = { ...base, ...size, hallX, ...(outlines && { outlines }) }
  if (!rng.chance(75)) return place
  const min = rng.between(1, 6)
  const free: FloorArea[] = Array.from({ length: rng.between(0, 4) }, () => ({ x: rng.between(-2, size.width), width: rng.between(1, 30), bottom: rng.between(-3, 2), top: rng.between(0, 20) }))
  const effect = { mood: -rng.between(0, 6), ...(rng.chance(60) && { demandPercent: { family: 50 }, salesPercent: 80 }) }
  place.rubble = { width: { min, max: min + rng.between(0, 5) }, costPerCell: rng.between(0, 900), costPerFloor: rng.between(0, 300), effect, free }
  if (rng.chance(75)) {
    place.finds = { count: rng.between(0, 15), minPerOutline: rng.between(0, 3), nearEntrance: rng.between(0, 4), gift: rng.chance(15) ? 0 : rng.between(1, 60_000), effect: { ...(rng.chance(70) && { cells: rng.between(1, 20) }), mood: rng.between(0, 10), demandPercent: { tourist: 140 }, salesPercent: rng.between(100, 250) } }
  }
  return place
}

const errorOf = (quote: Quote) => quote.error

class Player {
  readonly simulation: Simulation
  readonly rng: Rng
  readonly name: string
  readonly place: Place
  commands = 0
  gifts = 0
  constructions = 0
  /** People seen in a street. */
  crossings = 0
  /** Minutes when a room sold more, or less, for what touches it. */
  otherSales = 0

  constructor(seed: number) {
    this.rng = new Rng(seed)
    this.place = randomPlace(this.rng)
    this.name = `seed ${seed}`
    this.simulation = Simulation.create({ ...defaultConfig(seed), place: this.place, money: 40_000_000, star: 5, demandPercent: 400, hasTutorial: this.rng.chance(50), isDemanding: this.rng.chance(50) })
    // Everything can be asked for.
    this.simulation.world.policies.push('innovation', 'connectedTower', 'businessDistrict')
  }

  get building() {
    return this.simulation.world.building
  }

  /** Anywhere, more often inside a building than out of it. */
  private cell(): number {
    const { rng, place } = this
    if (!place.outlines || rng.chance(10)) return rng.between(-2, place.width + 1)
    const { x, width } = pick(rng, place.outlines)
    return rng.between(x - 1, x + width)
  }

  private floor(): number {
    const { rng, place } = this
    return rng.chance(80) ? rng.between(-1, 7) : rng.between(-place.basements - 1, place.floors)
  }

  /** An elevator that is of some use: it stops on the ground floor. */
  liftIn({ x, width, floors, standing, isFixed }: { x: number; width: number; floors: number } & Partial<Outline>): Command {
    const { rng } = this
    const top = Math.max(1, isFixed ? standing!.top : Math.min(floors, rng.between(3, 14)))
    return { type: 'buildShaft', kind: rng.chance(85) ? 'standard' : 'service', x: rng.between(x, x + width - 2), bottom: rng.chance(30) ? -1 : 0, top, cars: rng.between(1, 4) }
  }

  /** A room for clients that they can reach, against a find or a heap, sometimes above or below it: chance alone hardly ever finds one. */
  private shopBeside(): Command | undefined {
    const { rng, building } = this
    const heaps = building.heaps?.filter((heap) => isKeptFind(heap) || (isRubble(heap) && rng.chance(10))) ?? []
    for (let attempt = 0; attempt < 20 && heaps.length > 0; attempt++) {
      const { x, width, level } = pick(rng, heaps)
      const type = pick<RoomType>(rng, ['cafe', 'shop', 'bakery'])
      const own = ROOMS[type].width
      const place = pick(rng, [{ x: x + width, level }, { x: x - own, level }, { x: rng.between(x - own + 1, x + width - 1), level: level + pick(rng, [-1, 1]) }])
      const command = { type: 'buildRoom', room: type, x: place.x, floor: building.toFloor(place.level) } as const
      if (!building.check(command) && routerOf(this.simulation).isReachable({ type, ...place })) return command
    }
    return undefined
  }

  next(): Command {
    const { rng, building, place } = this
    const beside = rng.chance(15) ? this.shopBeside() : undefined
    if (beside) return beside
    const chance = rng.between(0, 99)
    const id = (list: readonly unknown[]) => rng.between(0, Math.max(0, list.length - 1))
    if (chance < 40) return { type: 'buildRoom', room: rng.chance(70) ? pick<RoomType>(rng, ['office', 'apartment', 'hotelRoom', 'cafe', 'cafe', 'duplex', 'janitor', 'technical', 'garden', 'studio']) : pick(rng, ROOM_TYPES), x: this.cell(), floor: rng.chance(5) ? HALL_LEVEL_STEP : this.floor() }
    if (chance < 50) return this.liftIn(pick<Parameters<Player['liftIn']>[0]>(rng, place.outlines ?? [{ x: 0, width: place.width, floors: place.floors - 1 }]))
    if (chance < 54) {
      const bottom = rng.chance(50) ? 0 : this.floor()
      return { type: 'buildShaft', kind: pick<ShaftKind>(rng, ['standard', 'service', 'express']), x: this.cell(), bottom, top: rng.chance(30) ? HALL_LEVEL_STEP : bottom + rng.between(0, 12), cars: rng.between(1, 3) }
    }
    if (chance < 62) return { type: 'buildStairs', x: this.cell(), floor: this.floor() }
    if (chance < 68) {
      const shaft = building.shafts[id(building.shafts)]
      const [bottom, top] = shaft ? [building.toFloor(shaft.bottom), building.toFloor(shaft.top)] : [0, 3]
      return { type: 'resizeShaft', shaft: shaft?.id ?? 0, bottom: bottom + (rng.chance(70) ? 0 : rng.between(-2, 2)), top: top + rng.between(-4, 4) }
    }
    if (chance < 82 && building.heaps) return { type: 'demolish', target: { kind: 'heap', id: rng.between(-1, building.heaps.length) } }
    if (chance < 86) return { type: 'undo' }
    if (chance < 90) return { type: 'demolish', target: { kind: 'room', id: id(building.rooms) } }
    if (chance < 92) return { type: 'demolish', target: { kind: 'shaft', id: id(building.shafts) } }
    if (chance < 94) return { type: 'demolish', target: { kind: 'stairs', id: id(building.stairs) } }
    if (chance < 96) return { type: 'configureShaft', shaft: id(building.shafts), ...(rng.chance(50) ? { cars: rng.between(1, 5) } : { skippedFloors: [rng.between(0, 5)] }) }
    if (chance < 98) return { type: 'setPrice', room: id(building.rooms), price: pick(rng, ['low', 'normal', 'high'] as const) }
    return chance === 98 ? { type: 'takeLoan' } : { type: 'relax' }
  }

  apply(command: Command): void {
    const { simulation, building, name } = this
    const { world } = simulation
    const what = `${name}, command ${++this.commands}: ${JSON.stringify(command)}`
    const { money, loan } = world as typeof world & { loan?: unknown }
    const isQuoted = command.type === 'buildRoom' || command.type === 'buildShaft' || command.type === 'buildStairs' || command.type === 'resizeShaft'
    const quote = isQuoted ? simulation.quote(command as BuildCommand | ResizeCommand) : undefined
    if (command.type === 'demolish' && command.target.kind === 'heap') {
      const heap = building.heaps?.[command.target.id]
      const wasKept = heap && isKeptFind(heap)
      const hidden = heap?.find
      const cost = heap && (isRubble(heap) || wasKept) ? clearingCost(world, heap) : 0
      const error = simulation.apply(command)
      if (!heap || cost > money) expect(error, what).toBeDefined()
      if (error) expect(world.money, what).toBe(money)
      else if (!loan && !world.guide) expect(world.money - money === 0 || world.money - money === -cost || wasKept, what).toBe(true)
      if (!error && wasKept) {
        this.gifts++
        expect(isKeptFind(heap), what).toBe(false)
        expect(simulation.apply(command), what).toBe('invalid-target')
      } else if (!error) expect([isRubble(heap!), heap!.find], what).toEqual([false, hidden])
      if (!error) expect(simulation.apply({ type: 'undo' }), what).toBe('nothing-to-undo')
      return
    }
    const before = this.look()
    const error = simulation.apply(command)
    if (error) expect(this.look(), what).toEqual(before)
    else this.constructions += Number(isQuoted)
    if (!quote) return
    expect(error, what).toBe(errorOf(quote))
    if (error) return
    if (!world.guide) expect(world.money, what).toBe(money - quote.cost)
    if (command.type === 'resizeShaft') return
    const { x } = command as BuildCommand
    if (quote.cellsLeft !== undefined) expect(building.freeCellsOf(x), what).toBe(quote.cellsLeft)
    simulation.refresh()
    if (command.type === 'buildRoom') {
      expect(describeTouched(world, building.rooms.at(-1)!), what).toEqual(quote.touched)
    }
    if (!this.rng.chance(20)) return
    expect(simulation.apply({ type: 'undo' }), what).toBeUndefined()
    // Odette takes back what she gave for it, then may find the step done by something else.
    const now = this.look()
    expect(world.guide ? { ...now, money: before.money } : now, what).toEqual(before)
    expect(errorOf(simulation.quote(command as BuildCommand)), what).toBeUndefined()
    simulation.apply(command)
  }

  /** What the player sees and has. */
  private look() {
    const { rooms, ...view } = buildingView(this.simulation)
    return { ...view, rooms: rooms.map(({ id, ...room }) => ({ ...room, id })), money: this.simulation.world.money, cells: [...cellsOf(this.simulation)] }
  }
}

const cellsOf = ({ world }: Simulation) => (world.building as unknown as { cells: Uint8Array }).cells
const routerOf = (simulation: Simulation) => (simulation as unknown as { traffic: Traffic }).traffic.router

/** Nobody in the air, nobody through a wall, nobody in the elevator of another building. */
function watchPeople(player: Player): (what: string) => void {
  const { simulation, place } = player
  const { outlines } = place
  const { people, building } = simulation.world
  const outlineOf = (cell: number) => (outlines ? outlines.findIndex(({ x, width }) => cell >= x && cell < x + width) : 0)
  let before = new Map<number, { outline: number; level: number }>()
  return (what) => {
    const now = new Map<number, { outline: number; level: number }>()
    for (let person = 0; person < people.count; person++) {
      const state = people.state[person]
      if (state === PersonState.Outside || state === PersonState.Free) continue
      const [cell, level] = [Math.floor(people.x[person] / UNITS_PER_CELL), people.level[person]]
      const outline = outlineOf(cell)
      const who = `${player.name}, ${what}, person ${person} in state ${state} at ${cell} ${level}`
      if (level !== building.groundLevel && outline === -1) throw new Error(`in the air: ${who}`)
      if (level !== building.groundLevel && state === PersonState.Walking && outlineOf(Math.floor(people.targetX[person] / UNITS_PER_CELL)) !== outline) throw new Error(`to another building upstairs: ${who}`)
      if (outline === -1) player.crossings++
      const was = before.get(person)
      const isUpstairs = level !== building.groundLevel && was?.level !== building.groundLevel
      if (was && isUpstairs && was.outline !== outline) throw new Error(`from one building to another upstairs: ${who}`)
      now.set(person, { outline, level })
    }
    for (const shaft of building.shafts) {
      const own = outlineOf(shaft.x)
      for (const head of shaft.queueHead) for (let person = head; person !== NOBODY; person = people.nextInQueue[person]) {
        if (people.level[person] !== building.groundLevel && outlineOf(Math.floor(people.x[person] / UNITS_PER_CELL)) !== own) throw new Error(`waits for the elevator of another building: ${player.name}, ${what}, ${person}`)
      }
    }
    before = now
  }
}

/** What touches a room changes what its clients pay, once by kind, and nothing else: the ledger, the room and its sheet all count the same money. */
function watchSales(player: Player): (what: string) => void {
  const { simulation: { world }, place, name } = player
  const { building } = world
  const look = ({ clientsToday, revenueToday, touchedToday = 0, touchedYesterday = 0 }: Room) => ({ clientsToday, revenueToday, touchedToday, touchedYesterday })
  const nothing = { clientsToday: 0, revenueToday: 0, touchedToday: 0, touchedYesterday: 0 }
  let before = new Map<Room, ReturnType<typeof look>>()
  let [day, sold] = [world.ledgers[0], 0]
  return (what) => {
    const isNewDay = day !== world.ledgers[0]
    if (isNewDay) [day, sold] = [world.ledgers[0], 0]
    const now = new Map(building.rooms.map((room) => [room, look(room)]))
    let sum = 0
    for (const [room, { clientsToday, revenueToday, touchedToday, touchedYesterday }] of now) {
      const who = `${name}, ${what}, ${room.type} ${room.id}`
      const isShop = roomSpec(room.type).use === 'client'
      const was = before.get(room) ?? nothing
      const last = isNewDay ? nothing : was
      if (isNewDay && touchedYesterday !== was.touchedToday) throw new Error(`lost at midnight: ${who}`)
      const [clients, revenue, change] = [clientsToday - last.clientsToday, revenueToday - last.revenueToday, touchedToday - last.touchedToday]
      if (isShop) sum += revenue
      const { heaps = 0, finds = [] } = room.touched ?? {}
      const percent = isShop ? ((heaps > 0 ? (place.rubble!.effect.salesPercent ?? 100) : 100) * (finds.length > 0 ? (place.finds!.effect.salesPercent ?? 100) : 100)) / 100 : 100
      // Each client pays a round price.
      if (Math.abs(revenue - change - (revenue * 100) / percent) > clients || (percent === 100 && change !== 0)) throw new Error(`${revenue} with ${change} for ${percent} %: ${who}`)
      if (change !== 0) player.otherSales++
    }
    if (day.clients !== sold + sum) throw new Error(`${day.clients} in the ledger, ${sold + sum} in the rooms: ${name}, ${what}`)
    sold = day.clients
    before = now
  }
}

/** The sheet of each find counts the rooms on its left and on its right, as far as it reaches inside its walls, cell by cell. */
function checkFinds({ simulation, place, name }: Player): void {
  const { building } = simulation.world
  building.heaps?.forEach((heap, id) => {
    if (!isKeptFind(heap)) return
    const around = new Set<number>()
    for (let away = 0; away < (place.finds!.effect.cells ?? 1); away++) {
      for (const x of [heap.x - 1 - away, heap.x + heap.width + away]) if (!place.outlines || place.outlines.some((outline) => [x, heap.x].every((cell) => cell >= outline.x && cell < outline.x + outline.width))) around.add(heap.level * 1000 + x)
    }
    const beside = building.rooms.filter((room) => {
      const cells = Array.from({ length: ROOMS[room.type].width * heightOf(room.type) }, (_, index) => (room.level + Math.floor(index / ROOMS[room.type].width)) * 1000 + room.x + (index % ROOMS[room.type].width))
      return !room.isDemolished && roomSpec(room.type).income > 0 && cells.some((cell) => around.has(cell))
    })
    const sales = beside.reduce((sum, { touchedYesterday = 0 }) => sum + touchedYesterday, 0)
    expect(gameStatus(simulation, { kind: 'heap', id }, 'none').detail, name).toMatchObject({ kind: 'find', neighbours: beside.length, shops: beside.filter(({ type }) => roomSpec(type).use === 'client').length, moreSalesYesterday: sales })
  })
}

/**
 * Trips from one building to another that end although a way is left, by the interface, which counts the ways on its own.
 * Inside one building, a way may be too long, or change under somebody who is halfway: the towers always had that.
 */
function watchStranded({ simulation, name }: Player, stranded: string[]): void {
  const router = routerOf(simulation)
  const { plan } = router
  router.plan = function (people, person, toLevel, toX, maxLegs = MAX_LEGS) {
    const isPlanned = plan.call(this, people, person, toLevel, toX, maxLegs)
    const view = isPlanned ? undefined : buildingView(simulation)
    const [from, to] = [people.x[person], toX].map((x) => x / UNITS_PER_CELL)
    if (!view || isSameOutline(view, from, to)) return isPlanned
    const legs = legsFromGround(view, isStaff(people.role[person]))
    const isWayLeft = [zoneAt(view, from, people.level[person]), zoneAt(view, to, toLevel)].every((zone) => legs[zone] !== undefined)
    if (isWayLeft) stranded.push(`${name}, tick ${simulation.tick}, person ${person}, from ${from} ${people.level[person]} to ${to} ${toLevel} with ${maxLegs} legs`)
    return isPlanned
  }
}

function checkTown({ simulation, place, name }: Player): void {
  const { building } = simulation.world
  simulation.refresh()
  const view = buildingView(simulation)
  const { outlines = [] } = place
  // What stands is what is marked, floors never cross a street, and those of the start never go.
  const copy = copyOf(simulation)
  expect(cellsOf(simulation), name).toEqual(cellsOf(copy))
  view.spans.forEach((spans, level) => spans.forEach(({ start, end }) => {
    if (place.outlines) expect(outlines.some(({ x, width }) => start >= x && end <= x + width), `${name}, floor from ${start} to ${end}`).toBe(true)
    expect(start < end && level < building.levels).toBe(true)
  }))
  for (const { x, width, standing } of outlines) for (let floor = standing?.bottom ?? 0; floor <= (standing?.top ?? -1); floor++) expect(view.spans[building.toLevel(floor)], name).toContainEqual({ start: x, end: x + width })
  // Nothing tells what is still hidden.
  const hidden = (building.heaps ?? []).flatMap((heap, id) => (isRubble(heap) && heap.find ? [id] : []))
  for (const id of hidden) expect(view.heaps!.find((heap) => heap.id === id), name).not.toHaveProperty('find')
  for (const id of hidden.slice(0, 2)) expect(gameStatus(simulation, { kind: 'heap', id }, 'none').detail, name).toBeUndefined()
  // The same places are served, and free, for the interface and for the simulation.
  const router = new Router(building)
  for (const isForStaff of [false, true]) {
    const legs = legsFromGround(view, isForStaff)
    for (const { x } of place.outlines ?? [{ x: 0 }]) for (let level = 0; level < building.levels; level++) {
      expect(legs[zoneAt(view, x, level)] !== undefined, `${name}, ${x} ${level}, staff ${isForStaff}`).toBe(router.isReachable({ type: isForStaff ? 'janitor' : 'office', x, level }))
    }
  }
  for (const each of building.rooms) if (!each.isDemolished) {
    expect(each.isReachable, name).toBe(router.isReachable(each))
    expect(each.touched, name).toEqual(touchedBy(simulation.world, each))
  }
  for (let level = 0; level <= building.levels; level += 1 + (level % 2)) for (let x = -1; x <= place.width; x += 1 + (level % 3)) {
    const floor = building.toFloor(level)
    const where = `${name}, ${x} ${floor}`
    if (floor > 0) {
      const command: BuildCommand = { type: 'buildRoom', room: 'office', x, floor }
      const refusal = building.check(command)
      expect(isRoomPlaceFree(view, 'office', x, floor), where).toBe(!refusal)
      expect(refusalAt({ ...view, stairs: [] }, x, ROOMS.office.width, floor, floor), where).toBe(refusal === 'out-of-bounds' ? 'outside-walls' : refusal)
      const quote = simulation.quote(command)
      if (!quote.error) expect(isPlaceReached(view, 'office', x, level), where).toBe(quote.cutOffRooms === 0)
    }
    expect(isAreaFree(view, x, SHAFTS.standard.width, floor, floor + 1), where).toBe(!building.check({ type: 'buildShaft', kind: 'standard', x, bottom: floor, top: floor + 1, cars: 1 }))
    expect(isFlightPlaceFree(view, x, floor), where).toBe(!building.check({ type: 'buildStairs', x, floor }))
  }
}

type Call = (simulation: Simulation) => void

/** Notes what is asked of a game from now on, not what it asks of itself. */
function record(simulation: Simulation, calls: Call[]): void {
  let isInside = false
  for (const name of ['apply', 'refresh', 'step'] as const) {
    const method = simulation[name].bind(simulation) as (command?: Command) => CommandError | undefined
    simulation[name] = (command?: Command) => {
      if (isInside) return method(command)
      calls.push((other) => (other[name] as typeof method)(command))
      isInside = true
      const answer = method(command)
      isInside = false
      return answer
    }
  }
}

function playRound(seed: number, stranded: string[]): Player {
  const player = new Player(seed)
  const { simulation, rng, place } = player
  const watches = [watchPeople(player), watchSales(player)]
  const watch = (what: string) => watches.forEach((each) => each(what))
  watchStranded(player, stranded)
  // An elevator in each building, where there is room for one.
  for (const outline of place.outlines ?? [{ x: 0, width: place.width, floors: place.floors - 1 }]) {
    for (let attempt = 0; attempt < 4; attempt++) player.apply(player.liftIn(outline))
  }
  let copy: Simulation | undefined
  const after: Call[] = []
  for (let step = 0; step < 260; step++) {
    const isInPause = rng.chance(50)
    const command = player.next()
    if (step === 130) {
      // An undo is not saved: a copy cannot take back what was done before it.
      simulation.world.lastBuild = undefined
      copy = copyOf(simulation)
      expect(copy.hash(), player.name).toBe(simulation.hash())
      record(simulation, after)
    }
    player.apply(command)
    watch(`after ${JSON.stringify(command)}`)
    if (isInPause) continue
    const minutes = rng.chance(10) ? rng.between(100, 700) : rng.between(1, 40)
    for (let minute = 0; minute < minutes; minute++) {
      simulation.step()
      watch(`tick ${simulation.tick}`)
    }
  }
  checkTown(player)
  checkFinds(player)
  // The saved game goes through the same.
  for (const call of after) call(copy!)
  expect(copy!.hash(), player.name).toBe(simulation.hash())
  return player
}
test('whatever the place and whatever the player does, the town holds together', () => {
  const seen = { trips: 0, crossings: 0, constructions: 0, gifts: 0, otherSales: 0 }
  const stranded: string[] = []
  for (let seed = FIRST_SEED; seed < FIRST_SEED + ROUNDS; seed++) {
    const { simulation, crossings, constructions, gifts, otherSales } = playRound(seed, stranded)
    seen.trips += simulation.world.stats.trips
    seen.crossings += crossings
    seen.constructions += constructions
    seen.gifts += gifts
    seen.otherSales += otherSales
  }
  expect(stranded).toEqual([])
  // Enough has happened for all this to mean something.
  for (const [name, count] of Object.entries(seen)) expect(count, name).toBeGreaterThan({ trips: 300, crossings: 20, constructions: 20, gifts: 0.1, otherSales: 5 }[name]! * ROUNDS)
})
