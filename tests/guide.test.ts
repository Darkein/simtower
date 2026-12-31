import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { DESERT_ADVICE, GUIDE_GOALS, GUIDE_STEPS, NOVELTIES, guideStepIndex, type GuideStep } from '../src/data/guide.ts'
import { ADVISED_ROOM_NAMES, BAKERY_TEXTS, CLEAR_FIRST, GUIDE_TEXTS, NOVELTY_TEXTS, STAR_ADVICE } from '../src/data/guideTexts.ts'
import { ROOM_TYPES, type RoomType } from '../src/data/catalog.ts'
import { PLACES, PLACE_IDS, type PlaceId } from '../src/data/places.ts'
import type { PolicyId } from '../src/data/policies.ts'
import type { Request } from '../src/sim/requestTypes.ts'
import { Parking, Role } from '../src/sim/people.ts'
import { employees } from '../src/sim/tasks.ts'
import type { Command } from '../src/sim/commands.ts'
import { adoptGuide, guideView } from '../src/sim/guide.ts'
import { fromSaveFile, loadWorld, saveWorld, toSaveFile } from '../src/sim/save.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { TICKS_PER_DAY } from '../src/sim/time.ts'
import type { World } from '../src/sim/world.ts'
import { floorToRaise, roomToAdvise, rubbleToClear, spotFor, spotForNew } from '../src/ui/guide/spots.ts'
import { requestAnsweredBy } from '../src/ui/requests.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { GuidePlayer, totalGain } from './guidePlayer.ts'

const LIFT: Command = { type: 'buildShaft', kind: 'standard', x: 21, bottom: 0, top: 6, cars: 2 }
const OFFICES = [9, 13, 17].map((x): Command => ({ type: 'buildRoom', room: 'office', x, floor: 2 }))

const newGame = () => Simulation.create(defaultConfig(7))
const stepOf = ({ world }: Simulation) => guideView(world)?.step
const guideEvents = (world: World) => world.events.filter((event) => event.type === 'guideStep')
const run = (simulation: Simulation, ticks: number) => {
  for (let tick = 0; tick < ticks; tick++) simulation.step()
}

/** What the worker does when a file is opened. */
function open(path: string): Simulation {
  const { data, checksum } = fromSaveFile(readFileSync(path, 'utf8'))
  const simulation = new Simulation(loadWorld(data))
  expect(simulation.hash()).toBe(checksum)
  adoptGuide(simulation.world)
  return simulation
}

test('the gains of the whole path stay under 90 000 €', () => {
  expect(GUIDE_STEPS.length).toBeGreaterThanOrEqual(12)
  expect(GUIDE_STEPS.length).toBeLessThanOrEqual(15)
  expect(totalGain).toBeLessThanOrEqual(90_000)
})

test.each(PLACE_IDS)('a beginner who follows Odette reaches the first policy, %s', (place) => {
  const player = new GuidePlayer(place)
  player.playAll()
  expect(player.log.map(({ step }) => step)).toEqual(GUIDE_STEPS.map(({ name }) => name))
  expect(player.log.reduce((sum, { gain }) => sum + gain, 0)).toBe(totalGain)
  expect(Math.min(...player.log.map(({ money }) => money))).toBeGreaterThan(25_000)
  // Everything up to the star fits in the first day; the star itself asks for a few more.
  expect(player.log[guideStepIndex('requests')].tick).toBeLessThan(TICKS_PER_DAY)
  expect(player.log[guideStepIndex('star')].tick).toBeLessThan(TICKS_PER_DAY * 8)
})

test('a step passes at once in pause, pays, and the next one opens', () => {
  const simulation = newGame()
  const { world } = simulation
  const { tick } = world
  expect(stepOf(simulation)).toBe('lift')
  expect(simulation.apply(LIFT)).toBeUndefined()
  expect(stepOf(simulation)).toBe('tenants')
  expect(guideEvents(world)).toEqual([{ type: 'guideStep', step: 'lift', money: 10_000, isAlready: false, target: { kind: 'shaft', id: 0 } }])
  expect(world.ledgers[0].rewards).toBe(10_000)
  simulation.apply(OFFICES[0])
  expect(gameStatus(simulation, undefined, 'none').guide?.progress).toEqual({ value: 1, goal: 3 })
  simulation.apply(OFFICES[1])
  simulation.apply(OFFICES[2])
  expect(stepOf(simulation)).toBe('time')
  expect(world.tick).toBe(tick)
})

test('undoing takes back the step it had passed, and its gain', () => {
  const simulation = newGame()
  const { world } = simulation
  simulation.apply(LIFT)
  simulation.apply({ type: 'undo' })
  expect(world.money).toBe(500_000)
  expect(guideView(world)).toMatchObject({ step: 'lift', isRepeated: false })
  simulation.apply(LIFT)
  expect(stepOf(simulation)).toBe('tenants')
  expect(world.ledgers[0].rewards).toBe(10_000)
  simulation.apply(OFFICES[0])
  simulation.apply(OFFICES[1])
  const { money } = world
  simulation.apply(OFFICES[2])
  expect(stepOf(simulation)).toBe('time')
  simulation.apply({ type: 'undo' })
  expect(guideView(world)).toMatchObject({ step: 'tenants', progress: { value: 2, goal: 3 } })
  expect(world.money).toBe(money)
  simulation.apply(OFFICES[2])
  expect([stepOf(simulation), world.ledgers[0].rewards]).toEqual(['time', 25_000])
})

test('building and undoing in the middle of the guide never earns anything', () => {
  const player = new GuidePlayer('city')
  while (player.step !== 'janitor') player.playStep()
  const { simulation } = player
  const { world } = simulation
  const { x, bottomFloor } = spotFor('janitor', buildingView(simulation))!
  const janitor: Command = { type: 'buildRoom', room: 'janitor', x, floor: bottomFloor }
  const { money } = world
  for (let round = 0; round < 3; round++) {
    expect(simulation.apply(janitor)).toBeUndefined()
    simulation.apply({ type: 'seeSight', sight: 'sheet' })
    expect(stepOf(simulation)).toBe('reviews')
    simulation.apply({ type: 'undo' })
    expect([stepOf(simulation), world.money]).toEqual(['janitor', money])
  }
})

test('a demolished elevator comes first again, without a second gain', () => {
  const simulation = newGame()
  const { world } = simulation
  simulation.apply(LIFT)
  simulation.apply({ type: 'demolish', target: { kind: 'shaft', id: 0 } })
  expect(guideView(world)).toMatchObject({ step: 'lift', isRepeated: true })
  simulation.apply(LIFT)
  expect([stepOf(simulation), world.ledgers[0].rewards]).toEqual(['tenants', 10_000])
})

test('the elevator cannot be skipped, any other step passes one at a time', () => {
  const simulation = newGame()
  const { world } = simulation
  expect(simulation.apply({ type: 'guide', action: 'skip' })).toBe('unavailable')
  expect(world.guide!.step).toBe(0)
  simulation.apply(LIFT)
  simulation.apply({ type: 'guide', action: 'skip' })
  expect(world.guide!.step).toBe(2)
  simulation.apply({ type: 'demolish', target: { kind: 'shaft', id: 0 } })
  expect(simulation.apply({ type: 'guide', action: 'skip' })).toBe('unavailable')
  expect(world.guide!.step).toBe(2)
})

test('Odette tells where a room is out of reach', () => {
  const player = new GuidePlayer('city')
  while (player.step !== 'janitor') player.playStep()
  const { simulation } = player
  expect(simulation.apply({ type: 'buildRoom', room: 'janitor', x: 24, floor: -1 })).toBeUndefined()
  const status = gameStatus(simulation, undefined, 'none')
  expect(status.guide).toMatchObject({ step: 'janitor', strandedFloor: -1 })
  expect(simulation.quote({ type: 'buildRoom', room: 'janitor', x: 30, floor: -1 }).cutOffRooms).toBe(1)
  expect(simulation.quote({ type: 'buildRoom', room: 'janitor', x: 30, floor: 1 }).cutOffRooms).toBe(0)
  const { building } = simulation.world
  simulation.apply({ type: 'resizeShaft', shaft: 0, bottom: -1, top: building.toFloor(building.shafts[0].top) })
  expect(stepOf(simulation)).toBe('sheet')
})

test('what is already done is recognised, and passes', () => {
  const simulation = newGame()
  const { world } = simulation
  for (const command of OFFICES) simulation.apply(command)
  expect(stepOf(simulation)).toBe('lift')
  simulation.apply(LIFT)
  expect(guideEvents(world)).toMatchObject([{ step: 'lift', isAlready: false }, { step: 'tenants', isAlready: true }])
  expect(stepOf(simulation)).toBe('time')
})

test('a step can be skipped, without its gain', () => {
  const simulation = newGame()
  const { world } = simulation
  simulation.apply(LIFT)
  simulation.apply({ type: 'guide', action: 'skip' })
  expect(stepOf(simulation)).toBe('time')
  expect(world.ledgers[0].rewards).toBe(10_000)
  while (stepOf(simulation)) simulation.apply({ type: 'guide', action: 'skip' })
  expect(world.bonuses).toContain('odette')
  expect(world.ledgers[0].rewards).toBe(10_000)
})

test('the guide stops, says nothing more, and goes on where it was', () => {
  const simulation = newGame()
  const { world } = simulation
  simulation.apply(LIFT)
  simulation.apply({ type: 'guide', action: 'stop' })
  for (const command of OFFICES) simulation.apply(command)
  run(simulation, TICKS_PER_DAY)
  expect(world.guide).toMatchObject({ step: 1, isStopped: true })
  expect(simulation.apply({ type: 'guide', action: 'skip' })).toBe('unavailable')
  simulation.apply({ type: 'guide', action: 'resume' })
  expect(stepOf(simulation)).toBe('cafe')
})

test('without the tutorial, Odette says nothing until she is called', () => {
  const simulation = Simulation.create({ ...defaultConfig(7), hasTutorial: false })
  expect(guideView(simulation.world)).toBeUndefined()
  expect(simulation.world.bonuses).toEqual(['odette'])
  run(simulation, TICKS_PER_DAY)
  expect(guideView(simulation.world)).toBeUndefined()
  simulation.apply({ type: 'guide', action: 'resume' })
  expect(stepOf(simulation)).toBe('lift')
})

test.each([
  ['odette-0', 'lift', false], ['odette-1', 'tenants', false], ['odette-2', 'cafe', false], ['odette-3', 'sheet', true], ['odette-pause', 'tenants', false],
] as [string, GuideStep, boolean][])('a game saved by the published version keeps its checksum and goes on: %s', (name, step, isStopped) => {
  const simulation = open(`tests/saves/${name}.json`)
  const { world } = simulation
  expect(world.requests.some(({ template }) => template.startsWith('odette'))).toBe(false)
  expect({ step: stepOf(simulation), isStopped: world.guide!.isStopped }).toEqual({ step, isStopped })
  run(simulation, TICKS_PER_DAY)
  expect(world.requests.every(({ expiresAt }) => expiresAt > 0)).toBe(true)
})

test.each(['avant-2-etoiles', 'grand-projet'])('an advanced game of the published version opens: %s', (name) => {
  const simulation = open(`sauvegardes/${name}.json`)
  expect(simulation.world.guide!.isStopped).toBe(true)
  run(simulation, 600)
  simulation.apply({ type: 'guide', action: 'resume' })
  run(simulation, 60)
  expect(stepOf(simulation)).toBeDefined()
})

test('a game saved in the middle of the guide goes on exactly like the original', () => {
  const player = new GuidePlayer('city', 3)
  while (player.step !== 'stretch') player.playStep()
  const original = player.simulation
  const { data, checksum } = fromSaveFile(toSaveFile(saveWorld(original.world), original.hash()))
  const copy = new Simulation(loadWorld(data))
  expect(copy.hash()).toBe(checksum)
  adoptGuide(copy.world)
  const shaft: Command = { type: 'resizeShaft', shaft: 0, bottom: 0, top: 5 }
  for (const simulation of [original, copy]) {
    simulation.apply(shaft)
    run(simulation, TICKS_PER_DAY * 2)
  }
  expect(copy.hash()).toBe(original.hash())
  expect(stepOf(copy)).toBe('car')
})

test('the same player gets the same game', () => {
  const [first, second] = [new GuidePlayer('sea', 5), new GuidePlayer('sea', 5)]
  first.playAll()
  second.playAll()
  expect(second.log).toEqual(first.log)
  expect(second.simulation.hash()).toBe(first.simulation.hash())
})

test('once the steps are over, each novelty is told once', () => {
  const player = new GuidePlayer('mountain')
  player.playAll()
  const { simulation } = player
  const { world } = simulation
  const told: string[] = []
  const listen = () => {
    const { note } = world.guide!
    if (!note) return
    told.push(note)
    simulation.apply({ type: 'guide', action: 'closeNote' })
  }
  for (let hour = 0; hour < 24 * 30; hour++) {
    run(simulation, 60)
    listen()
  }
  expect(told).toEqual(expect.arrayContaining(['farewell', 'policy', 'storm']))
  expect(told.indexOf('policy')).toBe(told.indexOf('farewell') + 1)
  expect(new Set(told).size).toBe(told.length)
})

test('the board remembers what succeeded and what expired', () => {
  const player = new GuidePlayer('city')
  while (player.step !== 'star') player.playStep()
  const { simulation } = player
  const { world } = simulation
  expect(world.requests.length).toBeGreaterThan(0)
  const { id } = world.requests[0]
  run(simulation, TICKS_PER_DAY * 3)
  expect(world.closedRequests!.find((request) => request.id === id)?.isDone).toBe(false)
  expect(world.events.some((event) => event.type === 'expired' && event.request.id === id)).toBe(true)
  expect(world.closedRequests!.some(({ kind }) => kind === 'incident')).toBe(false)
})

test('every step says what to do and why, in one short line too', () => {
  for (const { name } of GUIDE_STEPS) {
    const { reminder, touchReminder = '', waitingReminder = '', todo, why } = GUIDE_TEXTS[name]
    for (const line of [reminder, touchReminder, waitingReminder]) expect(line.length, name).toBeLessThanOrEqual(46)
    expect(todo.length * why.length, name).toBeGreaterThan(0)
  }
  for (const line of [CLEAR_FIRST.reminder, BAKERY_TEXTS.reminder, ...Object.values(STAR_ADVICE).filter((advice) => advice !== STAR_ADVICE.save && advice !== STAR_ADVICE.wait)]) expect(line.length, line).toBeLessThanOrEqual(46)
  for (const note of NOVELTIES) expect(NOVELTY_TEXTS[note].line.length, note).toBeLessThanOrEqual(46)
})

test('every room that Odette may advise has a name', () => {
  const demand = (type: RoomType) => [{ type, wanted: 100, offered: 0 }]
  for (const type of ROOM_TYPES) if (roomToAdvise(demand(type))) expect(ADVISED_ROOM_NAMES[type], type).toBeDefined()
  expect(roomToAdvise(demand('bakery'))).toBe('bakery')
})

test('a bakery does not end the step of the café, which can be skipped', () => {
  const player = new GuidePlayer('city')
  while (player.step !== 'cafe') player.playStep()
  const { simulation } = player
  const { x, bottomFloor } = spotFor('cafe', buildingView(simulation))!
  expect(simulation.apply({ type: 'buildRoom', room: 'bakery', x, floor: bottomFloor })).toBeUndefined()
  expect(stepOf(simulation)).toBe('cafe')
  expect(simulation.apply({ type: 'guide', action: 'skip' })).toBeUndefined()
  expect(stepOf(simulation)).toBe('janitor')
})

const closeNote: Command = { type: 'guide', action: 'closeNote' }

test('in the desert, Odette first warns about the heat and the basement, once', () => {
  const simulation = Simulation.create(defaultConfig(7, 'desert'))
  const { world } = simulation
  expect(guideView(world)).toMatchObject({ step: 'lift', note: 'heat' })
  // Building before having read her loses none of it.
  simulation.apply({ ...LIFT, x: 38 } as Command)
  expect(guideView(world)).toMatchObject({ step: 'tenants', note: 'heat' })
  simulation.apply(closeNote)
  expect(guideView(world)?.note).toBe('basement')
  simulation.apply(closeNote)
  expect(guideView(world)).toMatchObject({ step: 'tenants', note: undefined })
  run(simulation, 60)
  expect(world.guide).toMatchObject({ note: undefined, told: ['heat', 'basement'] })
})

test('a grown desert tower that calls Odette back is not told how to begin', () => {
  const simulation = Simulation.create({ ...defaultConfig(7, 'desert'), hasTutorial: false })
  simulation.world.money = 5_000_000
  expect(simulation.apply({ ...LIFT, x: 38, bottom: -2 } as Command)).toBeUndefined()
  for (const command of [{ room: 'foundation', x: 0 }, { room: 'cooling', x: 40 }] as const) expect(simulation.apply({ type: 'buildRoom', floor: -2, ...command })).toBeUndefined()
  simulation.apply({ type: 'guide', action: 'resume' })
  run(simulation, 60)
  expect(simulation.world.guide).toBeDefined()
  expect(['heat', 'basement']).not.toContain(simulation.world.guide!.note)
})

test('elsewhere, she starts with the first step', () => {
  for (const place of PLACE_IDS.filter((id) => !PLACES[id].heat && !PLACES[id].rubble)) expect(guideView(Simulation.create(defaultConfig(7, place)).world)?.note, place).toBeUndefined()
})

test('where there is rubble, she says what to do with it, then what may be under it', () => {
  const player = new GuidePlayer('oldTown')
  expect(player.simulation.world.guide?.told).toEqual(['rubble', 'finds'])
  player.playStep()
  const { world } = player.simulation
  const [shaft] = world.building.shafts
  // The old stairwell, in the building of the hall.
  expect([shaft.x, world.building.toFloor(shaft.top)]).toEqual([95, 3])
  const heap = rubbleToClear('office', buildingView(player.simulation))!
  expect(heap).toMatchObject({ x: 97, level: world.building.toLevel(2) })
})

test('where nothing can be added, she says early that visitors count too, and not to who has a second star already', () => {
  const player = new GuidePlayer('oldTown')
  const { world } = player.simulation
  while (player.step !== 'janitor') {
    expect(world.guide!.told).not.toContain('crampedPlace')
    player.playStep()
  }
  expect(world.guide!.note).toBe('crampedPlace')
  const isTold = (place: PlaceId, star: number) => {
    const simulation = Simulation.create({ ...defaultConfig(7, place), star })
    simulation.world.guide = { ...simulation.world.guide!, note: undefined, step: guideStepIndex('hotel'), told: NOVELTIES.filter((note) => note !== 'crampedPlace') }
    return noteAfterCommand(simulation) === 'crampedPlace'
  }
  expect(PLACE_IDS.filter((place) => isTold(place, 1))).toEqual(PLACE_IDS.filter((place) => PLACES[place].outlines?.every(({ isFixed }) => isFixed)))
  expect(isTold('oldTown', GUIDE_GOALS.star)).toBe(false)
})

/** Past every step, at the fourth star, with all the usual news already told. */
function lateDesert(policy: PolicyId = 'innovation'): Simulation {
  const simulation = Simulation.create({ ...defaultConfig(7, 'desert'), star: 4 })
  const { world } = simulation
  world.policies = [policy]
  world.guide = { ...world.guide!, note: undefined, step: GUIDE_STEPS.length, told: NOVELTIES.filter((note) => note !== 'parking' && note !== 'lastStar') }
  return simulation
}
const noteAfterCommand = (simulation: Simulation) => {
  simulation.apply({ type: 'seeSight', sight: 'noise' })
  return simulation.world.guide!.note
}

test('she talks about car parks once enough executives have looked for a place in vain', () => {
  const withDrivers = (simulation: Simulation, count: number) => {
    const { world } = simulation
    for (let car = 0; car < count; car++) world.people.parking[world.addPerson(Role.Employee, 0, 0)] = Parking.InVain
    return simulation
  }
  const { carsWithoutPlace } = DESERT_ADVICE
  expect(noteAfterCommand(withDrivers(lateDesert(), carsWithoutPlace - 1))).toBeUndefined()
  expect(noteAfterCommand(withDrivers(lateDesert('wellness'), carsWithoutPlace))).toBeUndefined()
  const early = withDrivers(lateDesert(), carsWithoutPlace)
  early.world.star = DESERT_ADVICE.parkingStar - 1
  expect(noteAfterCommand(early)).toBeUndefined()
  expect(noteAfterCommand(withDrivers(lateDesert(), carsWithoutPlace))).toBe('parking')
})

test('she says how to win the last tenths of reputation, when nothing else is missing and there is money', () => {
  const simulation = lateDesert()
  const { world } = simulation
  world.money = 10_000_000
  const cafes = Array.from({ length: 20 }, (_, index): Command => ({ type: 'buildRoom', room: 'cafe', x: 54, floor: index + 1 }))
  const commands: Command[] = [
    { type: 'buildRoom', room: 'foundation', x: 0, floor: -2 }, { type: 'buildShaft', kind: 'standard', x: 50, bottom: 0, top: 21, cars: 2 },
    { type: 'buildRoom', room: 'technical', x: 54, floor: 21 }, { type: 'buildRoom', room: 'security', x: 40, floor: 1 }, ...cafes,
  ]
  for (const command of commands) expect(simulation.apply(command)).toBeUndefined()
  run(simulation, 600)
  for (const person of employees(world)) world.people.mood[person] = 90
  const noteWith = (reputation: number, money: number, population = 2_600) => {
    Object.assign(world, { money, populations: [population], establishments: { office: { rating: reputation, reviewCount: 9, attendance: [0, 9, 9, 9] } } })
    world.guide!.note = undefined
    world.guide!.told = world.guide!.told.filter((note) => note !== 'lastStar')
    return noteAfterCommand(simulation)
  }
  expect(noteWith(3.9, 2_000_000)).toBe('lastStar')
  expect([noteWith(3.9, 100_000), noteWith(3.5, 2_000_000), noteWith(3.9, 2_000_000, 2_400), noteWith(4.1, 2_000_000)]).toEqual([undefined, undefined, undefined, undefined])
})

test('the elevator of a full tower is never sent above what the ground carries', () => {
  const simulation = Simulation.create(defaultConfig(7, 'desert'))
  simulation.apply({ ...LIFT, x: 38, top: 11 } as Command)
  const building = buildingView(simulation)
  const { ground } = gameStatus(simulation, undefined, 'none')
  expect(floorToRaise(building, ground?.highestFloor)).toBe(12)
  simulation.apply({ type: 'resizeShaft', shaft: 0, bottom: 0, top: 12 })
  expect(floorToRaise(buildingView(simulation), ground?.highestFloor)).toBeUndefined()
  simulation.apply({ type: 'buildRoom', room: 'foundation', x: 0, floor: -2 })
  expect(floorToRaise(buildingView(simulation), gameStatus(simulation, undefined, 'none').ground?.highestFloor)).toBe(14)
  expect(spotForNew('foundation', building)).toBeUndefined()
})

test('a cooling does not claim to answer those who ask for coolness: the first group does', () => {
  const answered = (room: RoomType, template: Request['template']) => requestAnsweredBy({ kind: 'room', room }, { bottom: -2, top: -1 }, [{ template, level: 0, amount: 0 } as Request], 4)
  expect([answered('cooling', 'coolHotel'), answered('cooling', 'coolHomes')]).toEqual([undefined, undefined])
  expect(answered('parking', 'moreParking')).toBeDefined()
})
