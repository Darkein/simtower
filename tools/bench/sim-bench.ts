import { createStressTower } from '../../src/data/scenes.ts'
import { PersonState } from '../../src/sim/people.ts'
import { TICKS_PER_DAY } from '../../src/sim/time.ts'

const simulation = createStressTower(1)
const { people, stats } = simulation.world

for (let day = 0; day < 6; day++) {
  const durations = new Float64Array(TICKS_PER_DAY)
  const before = { ...stats }
  let peakInside = 0
  let peakWaiting = 0
  for (let index = 0; index < TICKS_PER_DAY; index++) {
    const start = performance.now()
    simulation.step()
    durations[index] = performance.now() - start
    if (index % 10 === 0) {
      let inside = 0
      let waiting = 0
      for (let person = 0; person < people.count; person++) {
        if (people.state[person] !== PersonState.Outside && people.state[person] !== PersonState.Free) inside++
        if (people.state[person] === PersonState.Waiting) waiting++
      }
      peakInside = Math.max(peakInside, inside)
      peakWaiting = Math.max(peakWaiting, waiting)
    }
  }
  const mean = durations.reduce((sum, value) => sum + value, 0) / TICKS_PER_DAY
  durations.sort()
  const boardings = stats.boardings - before.boardings
  console.log({
    day,
    people: people.count,
    meanMs: +mean.toFixed(4),
    p95Ms: +durations[Math.floor(TICKS_PER_DAY * 0.95)].toFixed(4),
    maxMs: +durations[TICKS_PER_DAY - 1].toFixed(2),
    peakInside,
    peakWaiting,
    averageWait: +((stats.waitTicks - before.waitTicks) / Math.max(1, boardings)).toFixed(1),
    longestWait: stats.longestWait,
    trips: stats.trips - before.trips,
    stranded: stats.strandedTrips,
  })
}
