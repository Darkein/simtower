/**
 * Do cars and walkers move evenly? Frames may be on time while what they show stands still, then jumps.
 * `node tools/bench/motion-bench.ts [desktop|phone|phone120]`, after `npm run build:test`.
 */
import type { Page } from '@playwright/test'
import type { Snapshot } from '../../src/worker/protocol.ts'
import { goToTime, loadSave, openGame } from './openGame.ts'

const RECORDING_MS = 8000
const PHONE_SLOWDOWN = 4
const SPEEDS = [1, 3, 6]
const STILL_UNDER = 0.1
const JUMP_OVER = 2
/** A step this far from the usual one can be seen. On a screen at 120 Hz, a stop of 8 ms is a whole frame that stands still. */
const UNEVEN_SHARE = 0.25
/** In frames. */
const LONG_FRAME = 1.5
/** Share of uneven frames. Not counted: people who leave a room or a queue walk faster until they are where the simulation has them. */
const LIMIT_PERCENT = { cars: 1, people: 3 }

/** Positions in art pixels, by car, then by person: their numbers start after the ones of the cars. */
type Positions = [mover: number, position: number][]
interface Frame {
  /** When the screen shows it, and when its drawing starts. */
  shownAt: number
  drawnAt: number
  /** Between which snapshots, by their tick. */
  from: number
  to: number
  progress: number
  drawn: Positions
}
interface Recording {
  frames: Frame[]
  ticks: { tick: number; receivedAt: number; positions: Positions }[]
  /** What the page does besides drawing: messages with the updates of Vue that follow, the plan, the problems. */
  work: { name: string; startedAt: number; ms: number }[]
  firstPerson: number
}

/** Runs in the page: only watches what the display receives and draws. */
async function record(durationMs: number): Promise<Recording> {
  const [LEVEL_PX, UNIT_PX, CARS_PER_SHAFT, WALKING] = [64, 8, 8, 1]
  const { game, view } = window.testApi
  const tower = view.tower as unknown as {
    crowd: { shownX: Float32Array }
    update(frame: { previous?: Snapshot; current?: Snapshot; progress: number; now: number }): void
    showStatus(...values: unknown[]): void
  }
  const receiver = game as unknown as { receive(message: { type: string; tick: number; peopleCount: number; buffer: ArrayBuffer }): void }
  const cars = game.building.value!.shafts.flatMap(({ id, carCount }) => Array.from({ length: carCount }, (_, car) => id * CARS_PER_SHAFT + car))
  const recording: Recording = { frames: [], ticks: [], work: [], firstPerson: game.current!.carLevel.length }
  const { frames, ticks, work, firstPerson } = recording
  const tickOf = new WeakMap<ArrayBuffer, number>()
  const isWalking = (look: number) => (look & 7) === WALKING

  const { receive } = receiver
  receiver.receive = function (message) {
    const startedAt = performance.now()
    if (message.type === 'tick') {
      tickOf.set(message.buffer, message.tick)
      const { carLevel, x, look } = new (game.current!.constructor as new (buffer: ArrayBuffer) => Snapshot)(message.buffer)
      const positions: Positions = cars.map((car) => [car, carLevel[car] * LEVEL_PX])
      for (let person = 0; person < message.peopleCount; person++) if (isWalking(look[person])) positions.push([firstPerson + person, x[person] * UNIT_PX])
      ticks.push({ tick: message.tick, receivedAt: startedAt, positions })
    }
    const { type } = message
    const handledFrom = performance.now()
    receive.call(this, message)
    // Vue updates the page right after the message.
    void Promise.resolve().then(() => work.push({ name: type, startedAt, ms: performance.now() - handledFrom }))
  }
  const time = <Args extends unknown[], Result>(target: object, name: string) => {
    const methods = target as Record<string, (...values: Args) => Result>
    const original = methods[name]
    methods[name] = function (...values) {
      const startedAt = performance.now()
      const result = original.apply(this, values)
      work.push({ name, startedAt, ms: performance.now() - startedAt })
      return result
    }
    return () => (methods[name] = original)
  }
  const restore = [time(view, 'drawPlan'), time(tower, 'showStatus')]

  const { update } = tower
  tower.update = function (frame) {
    update.call(this, frame)
    const { previous, current, progress, now } = frame
    if (!previous || !current || !tickOf.has(previous.buffer)) return
    const drawn: Positions = cars.map((car) => [car, (previous.carLevel[car] + (current.carLevel[car] - previous.carLevel[car]) * progress) * LEVEL_PX])
    const { shownX } = tower.crowd
    for (let person = 0; person < shownX.length; person++) {
      const x = (previous.x[person] + (current.x[person] - previous.x[person]) * progress) * UNIT_PX
      const isWhereExpected = Math.abs(shownX[person] - x) < 1
      if (isWhereExpected && isWalking(previous.look[person]) && isWalking(current.look[person])) drawn.push([firstPerson + person, shownX[person]])
    }
    frames.push({ shownAt: 0, drawnAt: now, from: tickOf.get(previous.buffer)!, to: tickOf.get(current.buffer)!, progress, drawn })
  }
  // Called after the one of the game, in the same frame.
  await new Promise<void>((resolve) => {
    const start = performance.now()
    const follow = (shownAt: number) => {
      const last = frames.at(-1)
      if (last && last.shownAt === 0) last.shownAt = shownAt
      if (performance.now() - start < durationMs) requestAnimationFrame(follow)
      else resolve()
    }
    requestAnimationFrame(follow)
  })
  receiver.receive = receive
  tower.update = update
  for (const each of restore) each()
  return recording
}

/** Chrome without a window never goes over 60 Hz: the frames of a faster screen are started by hand, at the time of that screen. */
function useFastScreen(): void {
  const FRAME_MS = 1000 / 120
  let waiting: FrameRequestCallback[] = []
  let next = performance.now()
  window.requestAnimationFrame = (callback) => waiting.push(callback)
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => {
    const now = performance.now()
    if (now >= next) {
      const shownAt = now - ((now - next) % FRAME_MS)
      next = shownAt + FRAME_MS
      const callbacks = waiting
      waiting = []
      for (const callback of callbacks) callback(shownAt)
    }
    port2.postMessage(0)
  }
  port2.postMessage(0)
}

const percent = (part: number, whole: number) => +((part * 100) / Math.max(1, whole)).toFixed(2)
const quantile = (values: number[], share: number) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) * share)] ?? 0
const round = (value: number) => +value.toFixed(2)

const intervalsOf = (frames: Frame[]) => frames.slice(1).map(({ shownAt }, index) => shownAt - frames[index].shownAt)

interface Evenness {
  frames: number
  stillPercent: number
  jumpPercent: number
  unevenPercent: number
  shortestStep: number
  worstJump: number
}

/** Only those that keep the same speed before, during and after a frame: what starts or stops there may well stand still. */
function measureEvenness({ frames, ticks, firstPerson }: Recording, ticksPerSecond: number, isPerson: boolean, uneven: Set<number>): Evenness {
  const positions = new Map(ticks.map(({ tick, positions }) => [tick, new Map(positions)]))
  const speedAt = (mover: number, tick: number) => {
    const [before, after] = [positions.get(tick - 1)?.get(mover), positions.get(tick)?.get(mover)]
    return before === undefined || after === undefined ? 0 : after - before
  }
  const timeOf = ({ from, to, progress }: Frame) => from + (to - from) * progress
  const usualFrameMs = quantile(intervalsOf(frames), 0.5)
  const result = { frames: 0, stillPercent: 0, jumpPercent: 0, unevenPercent: 0, shortestStep: 1, worstJump: 0 }
  let [still, jumps] = [0, 0]
  for (let index = 1; index < frames.length; index++) {
    const [before, after] = [frames[index - 1], frames[index]]
    const drawnBefore = new Map(before.drawn)
    const [first, last] = [Math.floor(timeOf(before)) + 1, Math.floor(timeOf(after)) + 2]
    const steps: number[] = []
    for (const [mover, position] of after.drawn) {
      const start = drawnBefore.get(mover)
      if (mover >= firstPerson !== isPerson || start === undefined) continue
      const speed = speedAt(mover, first)
      if (speed === 0) continue
      let isSteady = true
      for (let tick = first + 1; tick <= last; tick++) isSteady &&= speedAt(mover, tick) === speed
      if (isSteady) steps.push((position - start) / ((speed * ticksPerSecond * usualFrameMs) / 1000))
    }
    if (steps.length === 0) continue
    result.frames++
    result.worstJump = Math.max(result.worstJump, ...steps)
    result.shortestStep = Math.min(result.shortestStep, ...steps)
    if (steps.some((step) => Math.abs(step - 1) > UNEVEN_SHARE)) uneven.add(index)
    if (steps.some((step) => step < STILL_UNDER)) still++
    else if (steps.some((step) => step > JUMP_OVER)) jumps++
  }
  return {
    frames: result.frames, stillPercent: percent(still, result.frames), jumpPercent: percent(jumps, result.frames), unevenPercent: percent(uneven.size, result.frames),
    shortestStep: round(result.shortestStep), worstJump: round(result.worstJump),
  }
}

function findCauses(frames: Frame[], uneven: Set<number>, longFrameMs: number): Record<string, number> {
  const causes = { longFrame: 0, tickArrival: 0, drawingStart: 0 }
  for (const index of uneven) {
    const [before, after] = [frames[index - 1], frames[index]]
    if (after.shownAt - before.shownAt > longFrameMs) causes.longFrame++
    else if (before.to !== after.to || after.progress === 1) causes.tickArrival++
    else causes.drawingStart++
  }
  return causes
}

async function measure(page: Page, screen: string, speed: number): Promise<boolean> {
  await page.evaluate((value) => window.testApi.setSpeed(value), speed)
  await page.waitForTimeout(1000)
  const recording = await page.evaluate(record, RECORDING_MS)
  const { frames, ticks, work } = recording
  const ticksPerSecond = speed * 4
  const intervals = intervalsOf(frames)
  const longFrameMs = quantile(intervals, 0.5) * LONG_FRAME
  const uneven = { cars: new Set<number>(), people: new Set<number>() }
  const cars = measureEvenness(recording, ticksPerSecond, false, uneven.cars)
  const people = measureEvenness(recording, ticksPerSecond, true, uneven.people)
  console.log(`\n${screen} x${speed}`)
  console.table({ cars, people })
  const gaps = ticks.slice(1).map(({ receivedAt }, index) => receivedAt - ticks[index].receivedAt)
  const late = frames.map(({ shownAt, drawnAt }) => drawnAt - shownAt)
  console.log({
    longFramePercent: percent(intervals.filter((value) => value > longFrameMs).length, intervals.length), longestFrameMs: round(Math.max(...intervals)),
    drawingStartsMs: { median: round(quantile(late, 0.5)), p95: round(quantile(late, 0.95)), max: round(Math.max(...late)) },
    tickEveryMs: { wanted: round(1000 / ticksPerSecond), min: round(Math.min(...gaps)), p5: round(quantile(gaps, 0.05)), p95: round(quantile(gaps, 0.95)), max: round(Math.max(...gaps)) },
    droppedTicks: ticks.at(-1)!.tick - ticks[0].tick + 1 - ticks.length,
    unevenBecauseOf: findCauses(frames, new Set([...uneven.cars, ...uneven.people]), longFrameMs),
  })
  const isUneven = (startedAt: number) => {
    const index = frames.findIndex(({ drawnAt }, next) => startedAt < (frames[next + 1]?.drawnAt ?? drawnAt))
    return uneven.cars.has(index) || uneven.cars.has(index + 1)
  }
  const names = [...new Set(work.map(({ name }) => name))]
  console.table(Object.fromEntries(names.map((name) => {
    const works = work.filter((each) => each.name === name)
    const costs = works.map(({ ms }) => ms)
    return [name, { nearUnevenPercent: percent(works.filter(({ startedAt }) => isUneven(startedAt)).length, works.length), count: costs.length, medianMs: round(quantile(costs, 0.5)), p95Ms: round(quantile(costs, 0.95)), maxMs: round(Math.max(...costs)) }]
  })))
  return cars.unevenPercent < LIMIT_PERCENT.cars && people.unevenPercent < LIMIT_PERCENT.people
}

let isPassed = true
const [asked] = process.argv.slice(2)
for (const screen of ['desktop', 'phone', 'phone120'].filter((each) => !asked || each === asked)) {
  const { page, errors, close } = await openGame('', screen === 'desktop' ? 'desktop' : 'phone')
  await loadSave(page, process.env.SAVE ?? 'sauvegardes/grand-projet.json')
  await page.evaluate(() => window.testApi.setSpeed(1))
  await page.waitForTimeout(500)
  await goToTime(page, 12 * 60 + 30)
  await page.evaluate(() => window.testApi.camera.centerOn(28, 40, 1 / devicePixelRatio))
  if (screen === 'phone120') await page.evaluate(useFastScreen)
  if (screen !== 'desktop') await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: PHONE_SLOWDOWN })
  for (const speed of SPEEDS) isPassed = (await measure(page, screen, speed)) && isPassed
  await close()
  if (errors.length > 0) console.log({ errors })
  isPassed &&= errors.length === 0
}
console.log({ isPassed })
process.exitCode = isPassed ? 0 : 1
