import { MOOD } from '../../src/data/balance.ts'
import { OCCUPANTS, ROOMS, roomSpec, type RoomType } from '../../src/data/catalog.ts'
import { COOLING_CELLS, COOLING_GROUPS, SUN_HOURS, coolingGroupOf, type CoolingGroup, type Place } from '../../src/data/places.ts'
import { PROJECTS, type Vocation } from '../../src/data/policies.ts'
import { GOALS } from '../../src/data/requests.ts'
import { TASTES } from '../../src/data/tastes.ts'
import { coolingOf, share } from '../../src/sim/cooling.ts'
import { tenantsOf } from '../../src/sim/progress.ts'
import { at, dayOf, isWeekend } from '../../src/sim/time.ts'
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
  /** Star from which car parks are worth their price: before it, the money goes to rooms. */
  parkFrom: number
  /** Car owners who deserve a place, in percent of those who live, work or sleep in the tower. */
  parkedPercent: number
  /** When missing, as many as they need, once the cold is there. */
  parkings?: number
  /** Farthest walk accepted from the entrance: the narrower the tower, the higher it grows. */
  reach: number
}

/**
 * Each vocation ends up with a basement of its own. Business: executives come by car, so places for them, paid for by a lower and wider tower.
 * Tourism: too many rooms for a low tower, and a bit of everything. Culture: a public that suffers more from the heat, so cold before anything else, and bought earlier.
 */
const SHARED = { isStrict: true, wanted: 80, urgent: 50, firstAt: 90, reach: 31, parkFrom: 4, parkedPercent: 90 }
const USUAL: Record<Vocation, Aim> = {
  business: { ...SHARED, foundations: 2, coolings: 8, reach: 40 },
  tourism: { ...SHARED, foundations: 3, coolings: 9, wanted: 100, urgent: 70 },
  culture: { ...SHARED, foundations: 3, coolings: 11, wanted: 100, urgent: 70, parkFrom: 5, parkedPercent: 30 },
}
/** Those who aim at something else. The towers each give most of the basement to one use, whatever the vocation; the low one does with fewer foundations. */
export const AIMS = {
  uncooled: { coolings: 0 },
  chilled: { coolings: 11, wanted: 100, urgent: 100, firstAt: 1 },
  tall: { foundations: 4, coolings: 5, wanted: 80, urgent: 50, parkedPercent: 90, reach: 31, parkFrom: 4 },
  fresh: { foundations: 3, coolings: 9, wanted: 100, urgent: 50, parkedPercent: 90, reach: 31, parkFrom: 4 },
  drivers: { foundations: 3, coolings: 5, wanted: 80, urgent: 50, parkedPercent: 90, reach: 31, parkFrom: 4 },
  low: { foundations: 2, coolings: 9, wanted: 80, urgent: 50, parkedPercent: 90, reach: 40, parkFrom: 4 },
  carless: { coolings: 11, isStrict: false, parkings: 0 },
  switcher: { coolings: 6, wanted: 100 },
} satisfies Record<string, Partial<Aim>>

/** The basement of the one who listens to the cars where the cold matters, and the other way round. */
const SWAPPED: Record<Vocation, Vocation> = { business: 'culture', tourism: 'business', culture: 'business' }

export const aimOf = (style: string, vocation: Vocation): Aim => ({ ...USUAL[style === 'swapped' ? SWAPPED[vocation] : vocation], ...(style in AIMS ? AIMS[style as keyof typeof AIMS] : undefined) })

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

/** Places for the cars that are worth their price, where people come by car. */
export function carsToPark(world: World, percent: number): number {
  const guests = world.building.activeRooms('familyRoom').reduce((sum, { occupants }) => sum + occupants, 0)
  return ((tenantsOf(world, 'executive') + tenantsOf(world, 'family') + guests) * percent) / 100
}

/** Those of the great project once it is under way, the shops before: they have the most clients to lose. */
export function groupToServe({ star }: World, vocation: Vocation): CoolingGroup {
  const { moods } = PROJECTS[vocation]
  if (star < 5) return 'clients'
  if (!moods) return 'hotel'
  const home = (Object.keys(OCCUPANTS) as RoomType[]).find((type) => OCCUPANTS[type]!.includes(moods[0]))!
  return coolingGroupOf(home)!
}

/** People of each group who judge the heat on the next day, those who suffer more from it counting more. To read in the evening. */
function judgesOfTomorrow({ building, tick }: World): Record<CoolingGroup, number> {
  const judges = { clients: 0, offices: 0, hotel: 0, homes: 0 }
  for (const { type, isDemolished, occupants, clientsToday, audience } of building.rooms) {
    const group = isDemolished ? undefined : coolingGroupOf(type)
    if (!group) continue
    const { openings = [] } = roomSpec(type)
    const minutes = (until: number) => openings.reduce((sum, [from, to]) => sum + Math.max(0, Math.min(at(to), until) - at(from)), 0)
    const weight = audience && TASTES[audience].rejects.includes('heat') ? MOOD.rejectedPercent / 100 : 1
    judges[group] += group === 'clients' ? (clientsToday * minutes(SUN_HOURS.set)) / Math.max(1, minutes(Infinity)) : occupants * weight
  }
  // Nobody is at work.
  if (isWeekend(dayOf(tick) + 1)) judges.offices = 0
  return judges
}

/**
 * For the one who changes as often as it can gain by it. Once, the clock was enough: tenants for the evening, guests for the morning, then clients.
 * Now each day has a single group: that of the great project whenever it judges, or else the one that saves the most mood.
 */
export function groupToSwitchTo(world: World, vocation: Vocation): CoolingGroup {
  const judges = judgesOfTomorrow(world)
  const project = groupToServe(world, vocation)
  if (world.star === 5 && judges[project] > 0) return project
  const { supply, cells } = coolingOf(world)
  const saved = (first: CoolingGroup) => {
    const coolness = share(supply, cells, first)
    return COOLING_GROUPS.reduce((sum, group) => sum + judges[group] * coolness[group], 0)
  }
  return COOLING_GROUPS.toSorted((a, b) => saved(b) - saved(a))[0]
}

/** The group that a request wants cool on the next day, while there is enough cold for it. */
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
