import { ref } from 'vue'
import { at, timeOfDay } from '../sim/time.ts'

const DAY = { from: at(6, 45), to: at(19, 30) }

/** Asked for before they are needed: a panel never waits for its picture when the day breaks. */
export function loadMaterials(time: 'day' | 'night'): void {
  for (const name of ['walnut', 'walnut-flat', 'leather', 'paper']) new Image().src = new URL(`./materials/${name}-${time}.webp`, import.meta.url).href
}

/** Walnut, leather and paper follow the hour of the game. */
export const isNight = ref(true)

export function followHour(tick: number | undefined): void {
  const time = tick === undefined ? 0 : timeOfDay(tick)
  isNight.value = time < DAY.from || time >= DAY.to
}
