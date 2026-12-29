import { createStressTower } from '../data/scenes.ts'
import { adviseShaft } from '../sim/advisor.ts'
import type { Target } from '../sim/commands.ts'
import { adoptGuide } from '../sim/guide.ts'
import { loadWorld, saveWorld } from '../sim/save.ts'
import { Simulation, defaultConfig } from '../sim/simulation.ts'
import { TICKS_PER_DAY } from '../sim/time.ts'
import { replaceAutoSave, writeSave, type SaveSlot, type SavedGame } from '../storage/saves.ts'
import {
  SNAPSHOT_BUFFERS, Snapshot, type FromWorker, type Overlay, type StoreResult, type ToWorker,
} from './protocol.ts'
import { writeSnapshot } from './writeSnapshot.ts'
import { buildingView, gameStatus } from './writeStatus.ts'

const LOOP_INTERVAL_MS = 8
const MAX_LOOP_WORK_MS = 12
const STATUS_INTERVAL_MS = 250

let simulation: Simulation | undefined
let ticksPerSecond = 0
let owedTicks = 0
let lastLoop = 0
let lastStatus = 0
let shownVersion = -1
let selected: Target | undefined
let overlay: Overlay = 'none'
let freeSnapshots: Snapshot[] = []
let playNextHour: (() => void) | undefined
/** The last automatic save that this tab knows. A later one comes from another tab. */
let autoSavedAt = 0
/** Saves are written one after the other. */
let lastStore: Promise<void> = Promise.resolve()

const send = (message: FromWorker, transfer: Transferable[] = []) => postMessage(message, { transfer })

onmessage = ({ data }: MessageEvent<ToWorker>) => {
  switch (data.type) {
    case 'newGame':
      noteAutoSave(data.autoSavedAt)
      start(Simulation.create({ ...defaultConfig(data.seed, data.place), hasTutorial: data.hasTutorial, isDemanding: data.isDemanding }), false)
      return
    case 'loadGame':
      loadGame(data)
      return
    case 'startStress':
      start(createStressTower(data.seed, data.stress), false)
      return
    case 'setTicksPerSecond':
      ticksPerSecond = data.value
      owedTicks = 0
      if (simulation) sendStatus(simulation)
      return
    case 'returnBuffer':
      freeSnapshots.push(new Snapshot(data.buffer))
      return
  }
  if (!simulation) return
  switch (data.type) {
    case 'command': {
      const error = simulation.apply(data.command)
      sendTick(simulation)
      sendStatus(simulation)
      send({ type: 'commandResult', id: data.id, error })
      break
    }
    case 'quote':
      send({ type: 'quoted', id: data.id, ...simulation.quote(data.command) })
      break
    case 'advise':
      send({ type: 'advised', id: data.id, advice: adviseShaft(simulation, data.shaft) })
      lastLoop = performance.now()
      break
    case 'save':
      send({ type: 'saved', id: data.id, data: saveWorld(simulation.world), checksum: simulation.hash() })
      break
    case 'store':
      store(simulation, data)
      break
    case 'select':
      selected = data.target
      sendStatus(simulation)
      break
    case 'setOverlay':
      overlay = data.overlay
      sendStatus(simulation)
      break
    case 'measureDay':
      measureDay(simulation)
      break
    case 'playBot':
      if (import.meta.env.MODE === 'test') void playBot(simulation, data)
      break
  }
}

/** The game left behind may have been saved once more since this date was read. */
function noteAutoSave(savedAt = 0): void {
  autoSavedAt = Math.max(autoSavedAt, savedAt)
}

/** A save that does not give back the exact same state is refused, and the current game goes on. */
function loadGame({ data, checksum, autoSavedAt: replacedAt }: Extract<ToWorker, { type: 'loadGame' }>): void {
  try {
    const loaded = new Simulation(loadWorld(data))
    if (loaded.hash() !== checksum) throw new Error('damaged save')
    loaded.world.adoptPlace()
    loaded.adopt()
    adoptGuide(loaded.world)
    noteAutoSave(replacedAt)
    start(loaded, true)
  } catch {
    send({ type: 'loadFailed' })
  }
}

/** The game is copied at once, so that it is whole; the writing goes on while the game runs. */
function store(current: Simulation, { id, slot, view, speed }: Extract<ToWorker, { type: 'store' }>): void {
  const { world } = current
  const { tick, star, money, population, config } = world
  const game: SavedGame = {
    data: saveWorld(world), checksum: current.hash(), savedAt: Date.now(), summary: { tick, star, money, population, place: config.place.id, isDemanding: config.isDemanding }, view, speed,
  }
  lastStore = lastStore.then(async () => send({ type: 'stored', id, result: await write(slot, game) }))
}

async function write(slot: SaveSlot, game: SavedGame): Promise<StoreResult> {
  try {
    if (slot !== 'auto') {
      await writeSave(slot, game)
      return 'stored'
    }
    if (!(await replaceAutoSave(game, autoSavedAt))) return 'newer'
    autoSavedAt = game.savedAt
    return 'stored'
  } catch {
    return 'failed'
  }
}

function start(started: Simulation, isLoaded: boolean): void {
  if (!simulation) setInterval(loop, LOOP_INTERVAL_MS)
  simulation = started
  selected = undefined
  shownVersion = -1
  owedTicks = 0
  lastLoop = performance.now()
  freeSnapshots = Array.from({ length: SNAPSHOT_BUFFERS }, () => Snapshot.forCapacity(started.world.people.capacity))
  send({ type: 'started', isLoaded })
  sendStatus(started)
  sendTick(started)
}

function loop(): void {
  if (!simulation) return
  const now = performance.now()
  owedTicks += ((now - lastLoop) / 1000) * ticksPerSecond
  lastLoop = now
  while (owedTicks >= 1) {
    playNextHour?.()
    simulation.step()
    owedTicks--
    sendTick(simulation)
    if (performance.now() - now > MAX_LOOP_WORK_MS) owedTicks = 0
  }
  if (ticksPerSecond > 0 && now - lastStatus >= STATUS_INTERVAL_MS) sendStatus(simulation)
}

/** Skips the frame when the display is late: the next tick replaces it. */
function sendTick({ world }: Simulation): void {
  const snapshot = freeSnapshots.pop()
  if (!snapshot) return
  writeSnapshot(world, snapshot)
  const { buffer } = snapshot
  send({ type: 'tick', tick: world.tick, peopleCount: world.people.count, buffer }, [buffer])
}

function sendStatus(current: Simulation): void {
  current.refresh()
  const { version } = current.world.building
  if (version !== shownVersion) send({ type: 'building', view: buildingView(current) })
  shownVersion = version
  send({ type: 'status', status: gameStatus(current, selected, overlay) })
  lastStatus = performance.now()
}

async function playBot(current: Simulation, { vocation, untilStar }: Extract<ToWorker, { type: 'playBot' }>): Promise<void> {
  const { Bot } = await import('../../tools/bots/planner.ts')
  const bot = new Bot(current, vocation)
  playNextHour = () => {
    if (current.world.star >= untilStar || current.world.finishedAt !== -1) {
      playNextHour = undefined
      ticksPerSecond = 0
      sendStatus(current)
    } else if (current.tick % 60 === 30) bot.play()
  }
}

/** Measures simulation and snapshot cost over the next working day. */
function measureDay(current: Simulation): void {
  const { world } = current
  const scratch = Snapshot.forCapacity(world.people.capacity)
  const durations = new Float64Array(TICKS_PER_DAY)
  const isWorkingDayNext = () => world.tick % (TICKS_PER_DAY * 3) === TICKS_PER_DAY
  while (!isWorkingDayNext()) current.step()
  const dayStart = performance.now()
  for (let index = 0; index < TICKS_PER_DAY; index++) {
    const start = performance.now()
    current.step()
    writeSnapshot(world, scratch)
    durations[index] = performance.now() - start
  }
  const meanMs = (performance.now() - dayStart) / TICKS_PER_DAY
  durations.sort()
  lastLoop = performance.now()
  send({
    type: 'dayMeasured',
    measure: { meanMs, p95Ms: durations[Math.floor(TICKS_PER_DAY * 0.95)], maxMs: durations[TICKS_PER_DAY - 1] },
  })
}
