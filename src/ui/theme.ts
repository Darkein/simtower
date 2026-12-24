import { ref } from 'vue'
import { at, timeOfDay } from '../sim/time.ts'

const DAY = { from: at(6, 45), to: at(19, 30) }

/** Walnut, leather and paper follow the hour of the game. */
export const isNight = ref(true)

export function followHour(tick: number | undefined): void {
  const time = tick === undefined ? 0 : timeOfDay(tick)
  isNight.value = time < DAY.from || time >= DAY.to
}
