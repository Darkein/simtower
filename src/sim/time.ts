export const TICKS_PER_DAY = 1440
export const DAYS_PER_CYCLE = 3
/** The last tick that the arrays can hold. */
export const NEVER = 0x7fffffff

export const at = (hour: number, minute = 0) => hour * 60 + minute

export const dayOf = (tick: number) => Math.floor(tick / TICKS_PER_DAY)
export const timeOfDay = (tick: number) => tick % TICKS_PER_DAY
export const isWeekend = (day: number) => day % DAYS_PER_CYCLE === DAYS_PER_CYCLE - 1

export const SLOTS = ['morning', 'midday', 'evening', 'night'] as const

export function slotIndex(tick: number): number {
  const time = timeOfDay(tick)
  if (time < at(5)) return 3
  if (time < at(11)) return 0
  if (time < at(15)) return 1
  if (time < at(21)) return 2
  return 3
}
