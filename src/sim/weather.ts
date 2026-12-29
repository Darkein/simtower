import type { Public } from '../data/catalog.ts'
import { rulesOf } from '../data/demanding.ts'
import { HIGH_SEASON_PERCENT, SEASON_DAYS } from '../data/places.ts'
import { dayOf } from './time.ts'
import type { World } from './world.ts'

export type Season = 'high' | 'low'

export function seasonOf(world: World): Season | undefined {
  if (!world.config.place.hasSeasons) return undefined
  return Math.floor(dayOf(world.tick) / SEASON_DAYS) % 2 === 0 ? 'high' : 'low'
}

export function seasonPercent(world: World, audience: Public): number {
  const season = seasonOf(world)
  if (!season || audience !== 'tourist') return 100
  return season === 'high' ? HIGH_SEASON_PERCENT : rulesOf(world.config).lowSeasonPercent
}

export const isStormy = (world: World) => world.stormDay === dayOf(world.tick)

/** At midnight: plans the next storm once the last one is over, and announces it one day before. */
export function planStorms(world: World): void {
  if (!world.config.place.hasStorms) return
  const today = dayOf(world.tick)
  const { min, max } = rulesOf(world.config).stormInterval
  if (world.stormDay < today) world.stormDay = today + world.rng.between(min, max)
  if (world.stormDay === today + 1) world.events.push({ type: 'storm' })
}
