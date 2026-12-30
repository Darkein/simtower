import { OCCUPANTS, ROOMS, type RoomType } from '../../src/data/catalog.ts'
import { COOLING_CELLS, COOLING_GROUPS, coolingGroupOf, type CoolingGroup, type Place } from '../../src/data/places.ts'
import { PROJECTS, type Vocation } from '../../src/data/policies.ts'
import { GOALS } from '../../src/data/requests.ts'
import { coolingOf } from '../../src/sim/cooling.ts'
import type { World } from '../../src/sim/world.ts'

/** What a player wants from a basement too small for everything. */
export interface Aim {
  /** Places kept from the start: the cars take the others. */
  foundations: number
  coolings: number
  /** Never more of them than that. The others may still change their mind. */
  isStrict?: boolean
  /** Percent of coolness under which another cooling is worth its price, then under which nothing else comes first. */
  wanted: number
  urgent: number
  /** Cells to cool before the first one. */
  firstAt: number
  /** When missing, as many as the executives of the vocation fill. */
  parkings?: number
  /** Farthest walk accepted from the entrance: the narrower the tower, the higher it grows. */
  reach: number
}

/** The business tower has a few more cars to park. The culture tower lives off a public that suffers more from the heat: it buys its cold earlier. */
const USUAL: Record<Vocation, Aim> = {
  business: { foundations: 3, coolings: 10, wanted: 80, urgent: 50, firstAt: 90, reach: 31 },
  tourism: { foundations: 3, coolings: 11, wanted: 80, urgent: 50, firstAt: 90, reach: 31 },
  culture: { foundations: 3, coolings: 11, wanted: 100, urgent: 70, firstAt: 90, reach: 31 },
}
/** Those who aim at something else. The numbers of the last three are the closest ones that this basement holds, once cut into places. */
export const AIMS = {
  uncooled: { coolings: 0 },
  chilled: { coolings: 11, wanted: 100, urgent: 100, firstAt: 1 },
  tall: { foundations: 5, coolings: 9, isStrict: true, wanted: 60, parkings: 2, reach: 28 },
  fresh: { coolings: 11, isStrict: true, wanted: 90, parkings: 6 },
  drivers: { coolings: 7, isStrict: true, wanted: 60, parkings: 29 },
} satisfies Record<string, Partial<Aim>>

export const aimOf = (style: string, vocation: Vocation): Aim => ({ ...USUAL[vocation], ...(style in AIMS ? AIMS[style as keyof typeof AIMS] : undefined) })

export interface Spot {
  x: number
  floor: number
}

/** Both rooms take two floors: the basement is a pile of layers of two. */
const LAYER = 2

/**
 * Where the foundations and the coolings go, in building order, so that none of them wastes a place: outwards from the elevators, which keeps the
 * slabs short. The foundations need no access and take the deepest layer. The coolings start with the first one, the quickest to dig.
 */
export function planBasement({ width, basements, hallX }: Place, shafts: readonly { x: number; width: number }[], foundations: number): Record<'foundation' | 'cooling', Spot[]> {
  const center = hallX + ROOMS.hall.width / 2
  const edges = [{ x: 0, width: 0 }, ...shafts.toSorted((a, b) => a.x - b.x), { x: width, width: 0 }]
  const gaps = edges.slice(1).map(({ x: to }, index) => ({ from: edges[index].x + edges[index].width, to })).filter(({ from, to }) => to > from)
  const walk = (x: number) => Math.abs(x - center)
  const layers = Array.from({ length: Math.floor(basements / LAYER) }, (_, index) => -LAYER * (index + 1))
  const plan = { foundation: [] as Spot[], cooling: [] as Spot[] }
  const fill = (type: 'foundation' | 'cooling', floor: number, gap: { from: number; to: number }, most = Infinity) => {
    const size = ROOMS[type].width
    for (let count = 0; count < most && gap.to - gap.from >= size; count++) {
      const isOnLeft = gap.to <= center
      plan[type].push({ x: isOnLeft ? gap.to - size : gap.from, floor })
      if (isOnLeft) gap.to -= size
      else gap.from += size
    }
  }
  for (const floor of layers.toReversed()) {
    for (const gap of gaps.map((each) => ({ ...each })).sort((a, b) => b.to - b.from - a.to + a.from)) fill('foundation', floor, gap, foundations - plan.foundation.length)
  }
  for (const floor of layers) {
    const left = gaps.map((gap) => {
      const taken = plan.foundation.filter((spot) => spot.floor === floor && spot.x >= gap.from && spot.x < gap.to)
      const size = taken.length * ROOMS.foundation.width
      return gap.to <= center ? { from: gap.from, to: gap.to - size } : { from: gap.from + size, to: gap.to }
    })
    for (const gap of left.sort((a, b) => Math.min(walk(a.from), walk(a.to)) - Math.min(walk(b.from), walk(b.to)))) fill('cooling', floor, gap)
  }
  return plan
}

/** Those of the great project once it is under way, the shops before: they have the most clients to lose. */
export function groupToServe({ star }: World, vocation: Vocation): CoolingGroup {
  const { moods } = PROJECTS[vocation]
  if (star < 5) return 'clients'
  if (!moods) return 'hotel'
  const home = (Object.keys(OCCUPANTS) as RoomType[]).find((type) => OCCUPANTS[type]!.includes(moods[0]))!
  return coolingGroupOf(home)!
}

/** The group that a request wants cool until the next day, while there is enough cold for it. */
export function groupAsking(world: World): CoolingGroup | undefined {
  const { supply, cells } = coolingOf(world)
  for (const { template } of world.requests) {
    const goal = template in GOALS ? GOALS[template as keyof typeof GOALS].goal : undefined
    if (goal?.kind === 'cool' && supply >= cells[goal.group]) return goal.group
  }
  return undefined
}

/** Percent of coolness that the whole tower would have with so many coolings at work, and the cells to cool. */
export function averageCoolness(world: World, coolings: number): { percent: number; cells: number } {
  const { cells } = coolingOf(world)
  const total = COOLING_GROUPS.reduce((sum, group) => sum + cells[group], 0)
  return { percent: total === 0 ? 100 : (100 * coolings * COOLING_CELLS) / total, cells: total }
}

/** What the rooms really have in the end, weighted by their cells. */
export function coolnessShared(world: World): number {
  const { cells, coolness } = coolingOf(world)
  const sum = (read: (group: CoolingGroup) => number) => COOLING_GROUPS.reduce((total, group) => total + read(group), 0)
  return Math.round(sum((group) => cells[group] * coolness[group]) / Math.max(1, sum((group) => cells[group])))
}

/** Percent of the basement that something takes, elevators included. */
export function basementFilling({ building, config }: World): number {
  const { width, basements } = config.place
  return Math.round(100 - (100 * building.freeCellsUnderground()) / (width * basements))
}
