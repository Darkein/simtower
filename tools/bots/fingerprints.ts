/**
 * Proves that a change made for speed changes nothing in the game: plays a fixed list of games and takes prints of what they go through.
 * node tools/bots/fingerprints.ts record <file> [short | part of a name]: plays the games and writes their prints.
 * node tools/bots/fingerprints.ts compare <file> [short | part of a name]: plays them again, names the first game and the first day that differ, and ends with an error.
 * The file must come from the code before the change. One file is enough: the short list plays the first days of games of the whole list, and is compared with these.
 * BOT_THREADS: 4 by default. The prints depend neither on the threads nor on the order of the games: two files of the same code are the same to the byte.
 *
 * The list: careful in each place, with each vocation, relaxed (seed 1) and demanding (seed 2); most of the other players once; the older saves, continued
 * for 20 days, alone then with a player. Each game lasts until its end, or until a day set here for those that never finish.
 *
 * One line a day, at 12:30, when the elevators are full. It has four prints, of what happened since the line before:
 * - state: simulation.hash(). It has the random generator, the people, the elevators, the slabs and all the plain fields of World.
 * - rest: what hash() leaves out, see restOf().
 * - commands: each command sent, in order, with its minute, its content and its answer.
 * - events: each event given to the display, in order, with its minute.
 * The last line, `end`, has the same at the last minute, and `result`: the log of playGame() and the whole save file.
 *
 * Not in the prints: the routes kept by Router, the links kept by Building and the entrance kept by Traffic. They are worked out from the rest, and a
 * mistake in them shows in where people go.
 * A new field that no print covers is named at the end of a run: it must be something that is worked out again, never a part of the state.
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import { PLACES, PLACE_IDS } from '../../src/data/places.ts'
import { VOCATIONS } from '../../src/data/policies.ts'
import type { Building } from '../../src/sim/building.ts'
import type { Command } from '../../src/sim/commands.ts'
import { coolingOf } from '../../src/sim/cooling.ts'
import { adoptGuide } from '../../src/sim/guide.ts'
import { fromSaveFile, loadWorld, plainState, saveWorld, toSaveFile } from '../../src/sim/save.ts'
import { Simulation } from '../../src/sim/simulation.ts'
import { TICKS_PER_DAY, at, dayOf, timeOfDay } from '../../src/sim/time.ts'
import { playGame, type GameOptions } from './game.ts'
import { Bot } from './planner.ts'

const PRINT_TIME = at(12, 30)
const LONGEST_DAY = 300
const SAVE_DAYS = 20
const SHORT_DAYS = 90
const SHORT_SAVE_DAYS = 10
const THREADS = Number(process.env.BOT_THREADS) || 4

type BotGame = Omit<GameOptions, 'onHour'> & { isClumsy?: boolean }
type SaveGame = { save: string; hasPlayer: boolean; lastDay: number }
type Game = { name: string; isShort: boolean } & ({ bot: BotGame } | { saved: SaveGame })

/** When, then each print by its name. */
type Line = { when: string } & Record<string, string>
interface Played {
  name: string
  lines: Line[]
  uncovered: string[]
}
type Prints = Record<string, Line[]>

// ---- The list

const player = (options: Partial<BotGame> & Pick<BotGame, 'style' | 'place' | 'vocation' | 'seed'>): Game => {
  const { style, place, vocation, seed, isDemanding, isClumsy, ruinedTo } = options
  const name = [ruinedTo === undefined ? style : 'ruined', isClumsy && 'clumsy', place, vocation, isDemanding ? 'demanding' : 'relaxed', `seed ${seed}`].filter(Boolean).join(' ')
  return { name, isShort: false, bot: { lastDay: LONGEST_DAY, ...options } }
}

/** The places whose prints were taken first. */
const TOWERS = PLACE_IDS.filter((id) => !PLACES[id].outlines)

const CAREFUL = TOWERS.flatMap((place) => VOCATIONS.flatMap((vocation) => [
  player({ style: 'careful', place, vocation, seed: 1 }),
  player({ style: 'careful', place, vocation, seed: 2, isDemanding: true }),
]))

const OTHERS = [
  player({ style: 'hesitant', place: 'mountain', vocation: 'business', seed: 2 }),
  player({ style: 'distracted', place: 'sea', vocation: 'culture', seed: 1, isDemanding: true }),
  player({ style: 'stacker', place: 'sea', vocation: 'tourism', seed: 2 }),
  player({ style: 'enthusiast', place: 'city', vocation: 'culture', seed: 2 }),
  player({ style: 'collector', place: 'mountain', vocation: 'tourism', seed: 1 }),
  // They become careful on day 60.
  player({ style: 'wrecker', place: 'city', vocation: 'tourism', seed: 1, reformedOn: 60, lastDay: 105 }),
  player({ style: 'wrecker', place: 'desert', vocation: 'culture', seed: 2, isDemanding: true, reformedOn: 60, ruinedTo: -50_000, lastDay: 135 }),
  // They never finish: strikes, people who leave, and the contractor for everything.
  player({ style: 'stingy', place: 'city', vocation: 'business', seed: 2, lastDay: 150 }),
  player({ style: 'indifferent', place: 'sea', vocation: 'business', seed: 1, lastDay: 150 }),
  player({ style: 'payer', place: 'mountain', vocation: 'culture', seed: 2, lastDay: 150 }),
  player({ style: 'uncooled', place: 'desert', vocation: 'business', seed: 1 }),
  player({ style: 'even', place: 'desert', vocation: 'tourism', seed: 2 }),
  player({ style: 'tall', place: 'desert', vocation: 'culture', seed: 1 }),
  player({ style: 'switcher', place: 'desert', vocation: 'business', seed: 2 }),
  player({ style: 'careful', place: 'desert', vocation: 'tourism', seed: 1, isDemanding: true, isClumsy: true, lastDay: 200 }),
]

const SAVES = ['sauvegardes/avant-2-etoiles', 'sauvegardes/grand-projet', ...['odette-0', 'odette-1', 'odette-2', 'odette-3', 'odette-pause', 'old-stairs'].map((name) => `tests/saves/${name}`)]
  .flatMap((save) => [false, true].map((hasPlayer): Game => ({ name: `${save} ${hasPlayer ? 'with a player' : 'alone'}`, isShort: false, saved: { save, hasPlayer, lastDay: SAVE_DAYS } })))

/** A game in each place, and the great tower of a save for what comes late in a game. */
const SHORT = ['careful city business relaxed seed 1', 'distracted sea culture demanding seed 1', 'hesitant mountain business relaxed seed 2', 'careful clumsy desert tourism demanding seed 1',
  'sauvegardes/grand-projet with a player', 'tests/saves/odette-2 with a player']

const GAMES = [...CAREFUL, ...OTHERS, ...SAVES].map((game) => ({ ...game, isShort: SHORT.includes(game.name) }))

/** Stops a game of the short list early: its days are the first ones of the whole game. */
const shorten = (game: Game): Game => ('bot' in game ? { ...game, bot: { ...game.bot, lastDay: SHORT_DAYS } } : { ...game, saved: { ...game.saved, lastDay: SHORT_SAVE_DAYS } })

// ---- The prints

/** JSON turns these into something else, or into nothing. */
const strict = (_: string, value: unknown) => {
  if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0))) return `number ${Object.is(value, -0) ? '-0' : value}`
  if (value instanceof Set || value instanceof Map) return [...value]
  if (ArrayBuffer.isView(value)) return Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64')
  return value
}

class Print {
  private hash = createHash('sha256')

  add(value: unknown): void {
    this.hash.update(`${JSON.stringify(value, strict)}\n`)
  }

  /** What was added since the last call. */
  take(): string {
    const text = this.hash.digest('hex').slice(0, 16)
    this.hash = createHash('sha256')
    return text
  }
}

const printOf = (value: unknown): string => {
  const print = new Print()
  print.add(value)
  return print.take()
}

/** Fields that TypeScript keeps private, but that hold a part of the state. */
interface Hidden {
  surveyedVersion: number
  hasNewRooms: boolean
  parkingPlaces: number
}
const cellsOf = (building: Building) => (building as unknown as { cells: Uint8Array }).cells

/**
 * What hash() leaves out: the rules of the game in progress, what the save leaves out, and what waits for the next minute in Simulation.
 * The plain state is there again for the numbers that JSON cannot tell apart, like NaN and null.
 */
function restOf(simulation: Simulation): unknown {
  const { world } = simulation
  const { config, building, comingTo, staff, staffIn, lastBuild, cooling } = world
  const { surveyedVersion, hasNewRooms, parkingPlaces } = simulation as unknown as Hidden
  // Worked out here when it is missing, and forgotten again: the game must not find it.
  const cold = config.place.heat && coolingOf(world)
  world.cooling = cooling
  return {
    config, comingTo, staff, staffIn, lastBuild, cold, plain: plainState(world), version: building.version, size: building.size, cells: cellsOf(building),
    isSurveyed: surveyedVersion === building.version, hasNewRooms, parkingPlaces,
  }
}

/** Fields in no print, besides those that are known. */
function uncoveredFields(simulation: Simulation): string[] {
  const { world } = simulation
  const { building, people } = world
  const plain = plainState(world)
  const unknown = (owner: object, name: string, known: string[], isCovered: (key: string, value: unknown) => boolean = () => false) =>
    Object.entries(owner).filter(([key, value]) => value !== undefined && !known.includes(key) && !isCovered(key, value)).map(([key]) => `${name}.${key}`)
  return [
    ...unknown(world, 'World', ['config', 'building', 'people', 'rng', 'events', 'lastBuild', 'comingTo', 'staff', 'staffIn', 'cooling'], (key) => key in plain),
    ...unknown(people, 'People', ['count', 'freeSlots', 'capacity'], (_, value) => ArrayBuffer.isView(value)),
    ...unknown(building, 'Building', ['size', 'outlines', 'levels', 'groundLevel', 'rooms', 'shafts', 'stairs', 'heaps', 'version', 'slabStart', 'slabEnd', 'links', 'active', 'standing', 'cells']),
    ...unknown(world.rng, 'Rng', ['state']),
    ...unknown(simulation, 'Simulation', ['world', 'traffic', 'surveyedVersion', 'hasNewRooms', 'parkingPlaces']),
    ...unknown((simulation as unknown as { traffic: object }).traffic, 'Traffic', ['router', 'world', 'listener', 'entranceX']),
  ]
}

/** The game that this thread plays now. */
let recorder: { lines: Line[]; commands: Print; events: Print; uncovered: Set<string> } | undefined

function note(simulation: Simulation, when: string, more: Record<string, string> = {}): void {
  const { lines, commands, events, uncovered } = recorder!
  lines.push({ when, state: simulation.hash(), rest: printOf(restOf(simulation)), commands: commands.take(), events: events.take(), ...more })
  for (const field of uncoveredFields(simulation)) uncovered.add(field)
}

/** Listens to every game of this thread, whatever plays it. */
function listen(): void {
  const { step, apply } = Simulation.prototype
  Simulation.prototype.step = function () {
    step.call(this)
    const { world } = this
    // Whoever plays the game empties the events after each minute.
    if (world.events.length > 0) recorder!.events.add([world.tick, world.events])
    if (timeOfDay(world.tick) === PRINT_TIME) note(this, `day ${dayOf(world.tick)}`)
  }
  Simulation.prototype.apply = function (command: Command) {
    const { tick } = this.world
    const sent = JSON.stringify(command, strict)
    const answer = apply.call(this, command)
    recorder!.commands.add([tick, sent, answer ?? 'done'])
    return answer
  }
}

// ---- The games

/** What the bots hardly do: undo, demolish anything, shorten an elevator, answer Odette, leave the demanding mode. Some of it is refused, on purpose. */
function fumble(simulation: Simulation): void {
  const { world } = simulation
  const { building, tick } = world
  if (timeOfDay(tick) !== at(10, 30)) return
  const day = dayOf(tick)
  const { rooms, shafts } = building
  const send = (command: Command) => simulation.apply(command)
  send({ type: 'buildStairs', x: (day * 7) % building.size.width, floor: 1 + (day % 5) })
  if (day % 6 !== 2) send({ type: 'undo' })
  const shaft = shafts[day % Math.max(1, shafts.length)]
  if (shaft && !shaft.isDemolished) {
    const [bottom, top] = [building.toFloor(shaft.bottom), building.toFloor(shaft.top)]
    send({ type: 'resizeShaft', shaft: shaft.id, bottom, top: day % 2 ? top + 1 : top - 1 })
    if (day % 9 !== 5) send({ type: 'undo' })
    send({ type: 'configureShaft', shaft: shaft.id, priorities: [day % 2 ? 'up' : 'balanced', 'balanced', 'down', 'balanced'] })
  }
  if (day % 10 === 0) send({ type: 'demolish', target: { kind: 'room', id: (day * 13) % rooms.length } })
  if (day % 9 === 0) send({ type: 'demolish', target: { kind: 'stairs', id: day % Math.max(1, building.stairs.length) } })
  send({ type: 'guide', action: (['closeNote', 'skip', 'stop', 'resume'] as const)[day % 4] })
  send({ type: 'seeSight', sight: (['sheet', 'reviews', 'noise', 'requests'] as const)[day % 4] })
  if (day === 80) send({ type: 'relax' })
}

function playBot({ isClumsy, ...options }: BotGame): Simulation {
  const { simulation, ...log } = playGame({ ...options, onHour: isClumsy ? fumble : undefined })
  end(simulation, log)
  return simulation
}

/** As the game opens a save, see simWorker.ts. */
function continueSave({ save, hasPlayer, lastDay }: SaveGame): void {
  const { data, checksum } = fromSaveFile(readFileSync(new URL(`../../${save}.json`, import.meta.url), 'utf8'))
  const simulation = new Simulation(loadWorld(data))
  if (simulation.hash() !== checksum) throw new Error(`${save} no longer has its checksum`)
  simulation.world.adoptPlace()
  simulation.adopt()
  adoptGuide(simulation.world)
  note(simulation, 'opened')
  const { world } = simulation
  const bot = hasPlayer ? new Bot(simulation, 'tourism') : undefined
  for (const until = world.tick + lastDay * TICKS_PER_DAY; world.tick < until; ) {
    if (bot && world.tick % 60 === 30) {
      bot.play()
      fumble(simulation)
    }
    simulation.step()
    world.events.length = 0
  }
  end(simulation)
}

const end = (simulation: Simulation, log?: unknown) => note(simulation, 'end', { result: printOf([log, toSaveFile(saveWorld(simulation.world), simulation.hash())]) })

function play(game: Game): Played {
  recorder = { lines: [], commands: new Print(), events: new Print(), uncovered: new Set() }
  if ('bot' in game) playBot(game.bot)
  else continueSave(game.saved)
  return { name: game.name, lines: recorder.lines, uncovered: [...recorder.uncovered] }
}

/** The longest first: the last thread must not start one when the others are done. */
const lengthOf = (game: Game) => ('bot' in game ? game.bot.lastDay + (PLACES[game.bot.place].heat ? 1 : 0) : game.saved.lastDay)

function playAll(games: Game[]): Promise<Played[]> {
  const queue = games.toSorted((a, b) => lengthOf(b) - lengthOf(a))
  const played: Played[] = []
  return new Promise((resolve, reject) => {
    for (let index = 0; index < Math.min(THREADS, games.length); index++) {
      const worker = new Worker(new URL(import.meta.url))
      let current: Game | undefined
      const next = () => {
        current = queue.shift()
        if (current) worker.postMessage(current)
        else void worker.terminate()
      }
      worker.on('error', (error) => reject(new Error(`${current?.name} stops with an error`, { cause: error })))
      worker.on('message', (result: Played) => {
        played.push(result)
        if (played.length === games.length) resolve(played)
        next()
      })
      next()
    }
  })
}

// ---- The comparison

/** The first line that differs, and what in it. A game of the short list has only the first days of the other. */
function findDifference(before: Line[], now: Line[], isWhole: boolean): string | undefined {
  const lines = isWhole ? now : now.filter(({ when }) => when !== 'end')
  for (let index = 0; index < Math.max(lines.length, isWhole ? before.length : 0); index++) {
    const [old, line] = [before[index], lines[index]]
    if (old?.when !== line?.when) return `${old?.when ?? 'nothing'} before, ${line?.when ?? 'nothing'} now`
    const names = Object.keys({ ...old, ...line }).filter((name) => old[name] !== line[name])
    if (names.length > 0) return `${line.when}: ${names.join(', ')}`
  }
  return undefined
}

async function main([mode, file, choice]: string[]): Promise<void> {
  if ((mode !== 'record' && mode !== 'compare') || !file) throw new Error('node tools/bots/fingerprints.ts record|compare <file> [short | part of a name]')
  const isShort = choice === 'short'
  const games = isShort ? GAMES.filter((game) => game.isShort).map(shorten) : GAMES.filter(({ name }) => name.includes(choice ?? ''))
  if (games.length === 0) throw new Error(`no game has "${choice}" in its name`)
  const before = mode === 'compare' ? (JSON.parse(readFileSync(file, 'utf8')) as Prints) : undefined
  const startedAt = performance.now()
  const played = await playAll(games)
  const now = Object.fromEntries(games.map(({ name }) => [name, played.find((each) => each.name === name)!.lines]))
  const days = Object.values(now).reduce((sum, lines) => sum + lines.length - 1, 0)
  console.log(`${games.length} games, ${days} days in ${Math.round((performance.now() - startedAt) / 1000)} s on ${THREADS} threads`)
  const uncovered = [...new Set(played.flatMap((each) => each.uncovered))]
  if (uncovered.length > 0) console.log(`In no print, must be worked out again from the rest: ${uncovered.join(', ')}`)
  if (!before) {
    writeFileSync(file, `${JSON.stringify(now, null, 1)}\n`)
    return
  }
  const differences = games.flatMap(({ name }) => {
    const text = before[name] ? findDifference(before[name], now[name], !isShort) : 'missing in the file'
    return text ? [`${name}, ${text}`] : []
  })
  // A list made shorter must not pass for the same.
  if (!choice) for (const name of Object.keys(before)) if (!(name in now)) differences.push(`${name}, in the file only`)
  if (differences.length === 0) {
    console.log('SAME: every print of every game')
    return
  }
  console.log(`DIFFERENT: ${differences.length} games, ${games.length} played. The first line that differs in each, with what happened since 12:30 on the day before:\n${differences.join('\n')}`)
  process.exitCode = 1
}

if (isMainThread) await main(process.argv.slice(2))
else {
  listen()
  parentPort!.on('message', (game: Game) => parentPort!.postMessage(play(game)))
}
