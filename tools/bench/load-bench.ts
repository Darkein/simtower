import { createStressTower } from '../../src/data/scenes.ts'
import { PersonState } from '../../src/sim/people.ts'
import { TICKS_PER_DAY } from '../../src/sim/time.ts'

/** The size of the tower, or the one of the benchmark. */
const [blocks = 1, floors = 60] = process.argv.slice(2).map(Number)

const buildStart = performance.now()
const simulation = createStressTower(1, { blocks, floors })
const buildSeconds = (performance.now() - buildStart) / 1000

function runDay() {
  const durations = new Float64Array(TICKS_PER_DAY)
  let peakInside = 0
  for (let index = 0; index < TICKS_PER_DAY; index++) {
    const start = performance.now()
    simulation.step()
    durations[index] = performance.now() - start
    if (index % 30 === 0) {
      const { state, count } = simulation.world.people
      let inside = 0
      for (let person = 0; person < count; person++) if (state[person] !== PersonState.Outside && state[person] !== PersonState.Free) inside++
      peakInside = Math.max(peakInside, inside)
    }
  }
  const meanMs = durations.reduce((sum, value) => sum + value, 0) / TICKS_PER_DAY
  durations.sort()
  return { meanMs, p95Ms: durations[Math.floor(TICKS_PER_DAY * 0.95)], maxMs: durations[TICKS_PER_DAY - 1], peakInside }
}

runDay()
const firstWorkDay = runDay()
runDay()
const { stats } = simulation.world
const before = { ...stats }
const workDay = runDay()
console.log(
  [
    `${blocks}x${floors}`,
    `${simulation.world.building.rooms.length} rooms`,
    `${simulation.world.building.shafts.length} shafts`,
    `${simulation.world.people.count} people (${workDay.peakInside} inside)`,
    `mean ${workDay.meanMs.toFixed(2)}`,
    `p95 ${workDay.p95Ms.toFixed(2)}`,
    `max ${workDay.maxMs.toFixed(1)}`,
    `first day mean ${firstWorkDay.meanMs.toFixed(2)} p95 ${firstWorkDay.p95Ms.toFixed(1)} max ${firstWorkDay.maxMs.toFixed(0)}`,
    `wait ${((stats.waitTicks - before.waitTicks) / (stats.boardings - before.boardings)).toFixed(0)} min`,
    `build ${buildSeconds.toFixed(1)} s`,
  ].join(' | '),
)
