import { STAIRS, roomSpec } from '../data/catalog.ts'
import { isStaffRoom, type Building, type Flight, type Room } from './building.ts'
import { isForStaffOnly, type InnerStairs } from './links.ts'
import { MAX_LEGS, UNITS_PER_CELL, isStaff, type People } from './people.ts'
import type { Shaft } from './shaft.ts'

export const WALK_UNITS_PER_TICK = 4 * UNITS_PER_CELL
const MAX_CANDIDATES = 8
const ROUND_TRIP_ESTIMATE = 20
const STOP_TICKS = 2

interface Route {
  links: number[]
  exits: number[]
  rideTicks: number
}

interface Transfer {
  level: number
  /** No hall there: the trip may only go on by stairs. */
  mustUseStairs: boolean
}

interface Networks {
  forPublic: Network
  /** With the service elevators and the stairs of the staff; the same as the public one when there are none. */
  forStaff: Network
  /** Everything that a route depends on. */
  signature: string
}

/** The links that some people may take, and the routes already found between two levels. */
interface Network {
  linksAt: number[][]
  /** Where one may change from each link to another one, from the lowest level up. */
  transfersOf: Map<number, Transfer[]>
  cache: (Route[] | undefined)[]
}

/** A link is a shaft (id >= 0), a flight (from -1 down, by its index) or the inner stairs of a block (from here down, by the room at their foot). It fits in 16 bits. */
const FIRST_INNER_LINK = -20_480
const stairsLink = (index: number) => -1 - index
const innerLink = (room: number) => FIRST_INNER_LINK - room

export class Router {
  private readonly building: Building
  private known: Networks | undefined
  /** After a change, until somebody looks for a way: a player may change many things at once. */
  private isOutdated = true
  private hallLevels: boolean[] = []

  constructor(building: Building) {
    this.building = building
  }

  /** To call after every change of the building that may change a route. */
  reset(): void {
    this.isOutdated = true
  }

  private get publicNetwork(): Network {
    return this.networks.forPublic
  }

  private get staffNetwork(): Network {
    return this.networks.forStaff
  }

  /** Most changes, like a new room, leave every way as it was: the routes already found are then kept. */
  private get networks(): Networks {
    if (this.isOutdated || !this.known) {
      const after = this.connectAll()
      if (after.signature !== this.known?.signature) this.known = after
      this.isOutdated = false
    }
    return this.known!
  }

  private connectAll(): Networks {
    const { levels, rooms, shafts, publicShafts } = this.building
    this.hallLevels = new Array<boolean>(levels).fill(false)
    for (const { type, level, isDemolished } of rooms) if (type === 'hall' && !isDemolished) this.hallLevels[level] = true
    const inner = [...this.building.innerStairs.values()]
    const forAll = inner.filter((flight) => !isForStaffOnly(flight))
    const forPublic = this.connect(publicShafts, forAll)
    const isShared = publicShafts.length === shafts.length && forAll.length === inner.length
    const forStaff = isShared ? forPublic : this.connect(shafts, inner)
    const signature = JSON.stringify([
      this.hallLevels, forPublic.linksAt, forStaff.linksAt, shafts.map(({ activeCars }) => activeCars), inner.map(({ room, x }) => [room, x]),
    ])
    return { forPublic, forStaff, signature }
  }

  private connect(shafts: Shaft[], innerStairs: InnerStairs[]): Network {
    const { levels, stairs } = this.building
    const linksAt: number[][] = Array.from({ length: levels }, () => [])
    for (const shaft of shafts) {
      for (let level = shaft.bottom; level <= shaft.top; level++) {
        if (shaft.served[level]) linksAt[level].push(shaft.id)
      }
    }
    const addFlight = (link: number, bottom: number) => {
      linksAt[bottom].push(link)
      linksAt[bottom + 1].push(link)
    }
    stairs.forEach(({ bottom, isDemolished }, index) => {
      if (!isDemolished) addFlight(stairsLink(index), bottom)
    })
    for (const { room, bottom } of innerStairs) addFlight(innerLink(room), bottom)
    return { linksAt, transfersOf: this.transfersIn(linksAt), cache: new Array(levels * levels) }
  }

  private transfersIn(linksAt: number[][]): Map<number, Transfer[]> {
    const transfersOf = new Map<number, Transfer[]>()
    linksAt.forEach((links, level) => {
      const hasStairs = links.some((link) => link < 0)
      for (const link of links) {
        const canChangeLift = link < 0 || this.hallLevels[level]
        if (!canChangeLift && !hasStairs) continue
        const transfers = transfersOf.get(link) ?? []
        transfers.push({ level, mustUseStairs: !canChangeLift })
        transfersOf.set(link, transfers)
      }
    })
    return transfersOf
  }

  /** Nothing when a change of the block has taken its stairs away. */
  private flightOf(link: number): Flight | undefined {
    return link <= FIRST_INNER_LINK ? this.building.innerStairs.get(FIRST_INNER_LINK - link) : this.building.stairs[-1 - link]
  }

  linkX(link: number): number {
    const { x } = link >= 0 ? this.building.shafts[link] : this.flightOf(link)!
    return x * UNITS_PER_CELL
  }

  serves(link: number, level: number): boolean {
    if (link >= 0) return this.building.shafts[link].served[level] === 1
    const flight = this.flightOf(link)
    return flight !== undefined && !flight.isDemolished && (level === flight.bottom || level === flight.bottom + 1)
  }

  /** From the entrance, by those who use the room: only the staff goes to its own rooms. */
  isReachable({ type, level }: Pick<Room, 'type' | 'level'>): boolean {
    if (roomSpec(type).isBuried) return true
    const { groundLevel } = this.building
    const network = isStaffRoom(type) ? this.staffNetwork : this.publicNetwork
    return level === groundLevel || this.routesBetween(network, groundLevel, level).length > 0
  }

  /** Minutes that a trip would take now, or Infinity without a route. */
  travelTicks(people: People, person: number, toLevel: number, toX: number): number {
    if (people.level[person] === toLevel) return Math.abs(toX - people.x[person]) / WALK_UNITS_PER_TICK
    return this.cheapestRoute(people, person, toLevel, toX, MAX_LEGS)?.cost ?? Infinity
  }

  /**
   * Writes the cheapest route into the person's legs. Returns false when none exists.
   * A lower maxLegs at each transfer guarantees that replanning never loops.
   */
  plan(people: People, person: number, toLevel: number, toX: number, maxLegs = MAX_LEGS): boolean {
    people.legIndex[person] = 0
    people.legCount[person] = 0
    if (people.level[person] === toLevel) return true
    const best = this.cheapestRoute(people, person, toLevel, toX, maxLegs)?.route
    if (!best) return false

    people.legCount[person] = best.links.length
    for (let leg = 0; leg < best.links.length; leg++) {
      people.legLink[person * MAX_LEGS + leg] = best.links[leg]
      people.legExit[person * MAX_LEGS + leg] = best.exits[leg]
    }
    return true
  }

  private cheapestRoute(people: People, person: number, toLevel: number, toX: number, maxLegs: number): { route: Route; cost: number } | undefined {
    const fromLevel = people.level[person]
    const network = isStaff(people.role[person]) ? this.staffNetwork : this.publicNetwork
    let best: Route | undefined
    let bestCost = Infinity
    const isShortEnough = ({ links }: Route) => links.length <= maxLegs
    const routes = this.routesBetween(network, fromLevel, toLevel).filter(isShortEnough)
    // Quicker routes with one more change may have left no room for the one that this person had planned.
    for (const route of routes.length > 0 ? routes : this.search(network, fromLevel, toLevel, maxLegs)) {
      const cost = this.currentCost(route, fromLevel, people.x[person], toX)
      if (cost < bestCost) {
        best = route
        bestCost = cost
      }
    }
    return best && { route: best, cost: bestCost }
  }

  private currentCost(route: Route, fromLevel: number, fromX: number, toX: number): number {
    let walked = 0
    let x = fromX
    for (const link of route.links) {
      const nextX = this.linkX(link)
      walked += Math.abs(nextX - x)
      x = nextX
    }
    walked += Math.abs(toX - x)
    return route.rideTicks + walked / WALK_UNITS_PER_TICK + this.waitTicks(route.links[0], fromLevel, Math.sign(route.exits[0] - fromLevel))
  }

  /** Expected wait now: the next car that comes this way, and the people already in line. Spreads the crowd over twin shafts. */
  private waitTicks(link: number, level: number, direction: number): number {
    if (link < 0) return 0
    const shaft = this.building.shafts[link]
    const { activeCars, speed } = shaft
    let nextCar = ROUND_TRIP_ESTIMATE
    for (let car = 0; car < activeCars; car++) {
      const distance = level - shaft.carLevel[car]
      const carDirection = shaft.carDirection[car]
      const isComing = carDirection === 0 || (carDirection === direction && distance * direction >= 0)
      const levelsAway = Math.abs(distance) + (isComing ? 0 : shaft.top - shaft.bottom)
      nextCar = Math.min(nextCar, levelsAway / speed)
    }
    return nextCar + (shaft.waitingTotal * ROUND_TRIP_ESTIMATE) / (Math.max(1, activeCars) * shaft.capacity)
  }

  private routesBetween(network: Network, from: number, to: number): Route[] {
    const key = from * this.building.levels + to
    return (network.cache[key] ??= this.findRoutes(network, from, to))
  }

  private findRoutes(network: Network, from: number, to: number): Route[] {
    const routes = this.dropSameTrips(this.search(network, from, to, MAX_LEGS))
    return [...routes.sort((a, b) => a.rideTicks - b.rideTicks).slice(0, MAX_CANDIDATES), ...this.climbs(network.linksAt, from, to)]
  }

  private search(network: Network, from: number, to: number, maxLegs: number): Route[] {
    const routes: Route[] = []
    for (let legs = 1; legs <= maxLegs; legs++) {
      const hasShorterRoute = routes.length > 0
      if (legs === MAX_LEGS && hasShorterRoute) break
      this.extend(network, routes, from, to, [], [], legs, false)
    }
    return routes
  }

  /**
   * A floor may have many inner stairs. The same elevators with other stairs are the same trip:
   * only the shortest walk is kept, otherwise they would leave no room for the other elevators.
   */
  private dropSameTrips(routes: Route[]): Route[] {
    const isInner = (link: number) => link <= FIRST_INNER_LINK
    if (!routes.some(({ links }) => links.some(isInner))) return routes
    const walkOf = ({ links }: Route) => links.slice(1).reduce((sum, link, leg) => sum + Math.abs(this.linkX(link) - this.linkX(links[leg])), 0)
    const best = new Map<string, Route>()
    for (const route of routes) {
      const trip = [...route.links.map((link) => Math.max(link, -1)), ...route.exits].join()
      const other = best.get(trip)
      if (!other || walkOf(route) < walkOf(other)) best.set(trip, route)
    }
    const kept = new Set(best.values())
    return routes.filter((route) => kept.has(route) || !route.links.some(isInner))
  }

  /** On foot all the way, from each flight of this level: with many elevators, the routes kept above would never hold these. */
  private climbs(linksAt: number[][], from: number, to: number): Route[] {
    if (Math.abs(to - from) > MAX_LEGS) return []
    const rise = Math.sign(to - from)
    const flightsAt = (level: number) => linksAt[level].filter((link) => link < 0 && this.serves(link, level + rise))
    return flightsAt(from).flatMap((first) => {
      const links = [first]
      const exits = [from + rise]
      while (exits.at(-1) !== to) {
        const x = this.linkX(links.at(-1)!)
        const [next] = flightsAt(exits.at(-1)!).sort((one, two) => Math.abs(this.linkX(one) - x) - Math.abs(this.linkX(two) - x))
        if (next === undefined) return []
        links.push(next)
        exits.push(exits.at(-1)! + rise)
      }
      return [this.makeRoute(from, links, exits)]
    })
  }

  private extend(
    network: Network,
    routes: Route[],
    from: number,
    to: number,
    links: number[],
    exits: number[],
    legsLeft: number,
    mustUseStairs: boolean,
  ): void {
    const level = exits.at(-1) ?? from
    for (const link of network.linksAt[level]) {
      if (links.includes(link) || (mustUseStairs && link >= 0)) continue
      if (legsLeft === 1) {
        if (this.serves(link, to)) routes.push(this.makeRoute(from, [...links, link], [...exits, to]))
        continue
      }
      for (const transfer of network.transfersOf.get(link) ?? []) {
        if (transfer.level === level || transfer.level === to) continue
        this.extend(network, routes, from, to, [...links, link], [...exits, transfer.level], legsLeft - 1, transfer.mustUseStairs)
      }
    }
  }

  private makeRoute(from: number, links: number[], exits: number[]): Route {
    let rideTicks = 0
    let level = from
    links.forEach((link, leg) => {
      const distance = Math.abs(exits[leg] - level)
      if (link < 0) {
        rideTicks += STAIRS.ticksPerLevel
      } else {
        const shaft = this.building.shafts[link]
        const transferTicks = leg === 0 ? 0 : ROUND_TRIP_ESTIMATE / 2 / Math.max(1, shaft.activeCars)
        rideTicks += STOP_TICKS + distance / shaft.speed + transferTicks
      }
      level = exits[leg]
    })
    return { links, exits, rideTicks }
  }
}
