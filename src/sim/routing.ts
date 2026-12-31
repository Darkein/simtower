import { STAIRS, roomSpec } from '../data/catalog.ts'
import { isStaffRoom, type Building, type Flight, type Room } from './building.ts'
import { isForStaffOnly, type InnerStairs } from './links.ts'
import { levelOfZone, nearestOutline } from './outlines.ts'
import { MAX_LEGS, UNITS_PER_CELL, isStaff, type People } from './people.ts'
import type { Shaft } from './shaft.ts'

export const WALK_UNITS_PER_TICK = 4 * UNITS_PER_CELL
const MAX_CANDIDATES = 8
const ROUND_TRIP_ESTIMATE = 20
const STOP_TICKS = 2

interface Route {
  links: number[]
  /** The level where each link is left. */
  exits: number[]
  rideTicks: number
}

interface Transfer {
  zone: number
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

/** The links that some people may take, and the routes already found between two zones: see zoneAt(). */
interface Network {
  linksAt: number[][]
  /** Where one may change from each link to another one, from the lowest zone up. */
  transfersOf: Map<number, Transfer[]>
  cache: (Route[] | undefined)[]
}

/** A link is a shaft (id >= 0), a flight (from -1 down, by its index) or the inner stairs of a block (from here down, by the room at their foot). It fits in 16 bits. */
const FIRST_INNER_LINK = -20_480
const stairsLink = (index: number) => -1 - index
const innerLink = (room: number) => FIRST_INNER_LINK - room

/** Where somebody is or goes, x in units. */
interface Place {
  zone: number
  x: number
}

interface Trip {
  route: Route
  cost: number
}

export class Router {
  private readonly building: Building
  private known: Networks | undefined
  /** After a change, until somebody looks for a way: a player may change many things at once. */
  private isOutdated = true
  private hallZones: boolean[] = []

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
    const { building } = this
    const { rooms, shafts, publicShafts } = building
    this.hallZones = new Array<boolean>(building.storeys).fill(false)
    for (const { type, x, level, isDemolished } of rooms) if (type === 'hall' && !isDemolished) this.hallZones[building.zoneAt(x, level)] = true
    const inner = [...this.building.innerStairs.values()]
    const forAll = inner.filter((flight) => !isForStaffOnly(flight))
    const forPublic = this.connect(publicShafts, forAll)
    const isShared = publicShafts.length === shafts.length && forAll.length === inner.length
    const forStaff = isShared ? forPublic : this.connect(shafts, inner)
    const signature = JSON.stringify([
      this.hallZones, forPublic.linksAt, forStaff.linksAt, shafts.map(({ activeCars }) => activeCars), inner.map(({ room, x }) => [room, x]),
    ])
    return { forPublic, forStaff, signature }
  }

  private connect(shafts: Shaft[], innerStairs: InnerStairs[]): Network {
    const { building } = this
    const { stairs, storeys } = building
    const linksAt: number[][] = Array.from({ length: storeys }, () => [])
    for (const shaft of shafts) {
      for (let level = shaft.bottom; level <= shaft.top; level++) {
        if (shaft.served[level]) linksAt[building.zoneAt(shaft.x, level)].push(shaft.id)
      }
    }
    const addFlight = (link: number, x: number, bottom: number) => {
      linksAt[building.zoneAt(x, bottom)].push(link)
      linksAt[building.zoneAt(x, bottom + 1)].push(link)
    }
    stairs.forEach(({ x, bottom, isDemolished }, index) => {
      if (!isDemolished) addFlight(stairsLink(index), x, bottom)
    })
    for (const { room, x, bottom } of innerStairs) addFlight(innerLink(room), x, bottom)
    return { linksAt, transfersOf: this.transfersIn(linksAt), cache: new Array(storeys * storeys) }
  }

  private transfersIn(linksAt: number[][]): Map<number, Transfer[]> {
    const transfersOf = new Map<number, Transfer[]>()
    linksAt.forEach((links, zone) => {
      const hasStairs = links.some((link) => link < 0)
      for (const link of links) {
        const canChangeLift = link < 0 || this.hallZones[zone]
        if (!canChangeLift && !hasStairs) continue
        const transfers = transfersOf.get(link) ?? []
        transfers.push({ zone, mustUseStairs: !canChangeLift })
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

  /** Where the link stands, and not only its levels: another building has the same ones. */
  private servesZone(link: number, zone: number): boolean {
    const { building } = this
    if (!building.outlines) return this.serves(link, zone)
    const level = levelOfZone(building, zone)
    return this.serves(link, level) && building.zoneAt(this.linkX(link) / UNITS_PER_CELL, level) === zone
  }

  /** From the street, by those who use the room: only the staff goes to its own rooms. */
  isReachable({ type, x, level }: Pick<Room, 'type' | 'x' | 'level'>): boolean {
    if (roomSpec(type).isBuried) return true
    const { groundLevel } = this.building
    const network = isStaffRoom(type) ? this.staffNetwork : this.publicNetwork
    return level === groundLevel || this.routesBetween(network, groundLevel, this.building.zoneAt(x, level)).length > 0
  }

  private placeOf(level: number, x: number): Place {
    return { zone: this.building.zoneAt(x / UNITS_PER_CELL, level), x }
  }

  private networkOf(people: People, person: number): Network {
    return isStaff(people.role[person]) ? this.staffNetwork : this.publicNetwork
  }

  /** Minutes that a trip would take now, or Infinity without a route. */
  travelTicks(people: People, person: number, toLevel: number, toX: number): number {
    const from = this.placeOf(people.level[person], people.x[person])
    const to = this.placeOf(toLevel, toX)
    if (from.zone === to.zone) return Math.abs(to.x - from.x) / WALK_UNITS_PER_TICK
    const network = this.networkOf(people, person)
    const trip = this.isAcross(from, to) ? this.tripByStreet(network, from, to, MAX_LEGS) : this.cheapestTrip(network, from, to, MAX_LEGS)
    return trip?.cost ?? Infinity
  }

  /**
   * Writes the cheapest route into the person's legs. Returns false when none exists.
   * A lower maxLegs at each transfer guarantees that replanning never loops.
   * More than MAX_LEGS: those left before the street, then those of the building across it.
   */
  plan(people: People, person: number, toLevel: number, toX: number, maxLegs = MAX_LEGS): boolean {
    people.legIndex[person] = 0
    people.legCount[person] = 0
    const from = this.placeOf(people.level[person], people.x[person])
    const to = this.placeOf(toLevel, toX)
    if (from.zone === to.zone) return true
    const network = this.networkOf(people, person)
    const isAcross = this.isAcross(from, to)
    const trip = isAcross
      ? this.tripByStreet(network, from, to, maxLegs > MAX_LEGS ? maxLegs - MAX_LEGS : maxLegs)
      : this.cheapestTrip(network, from, to, Math.min(maxLegs, MAX_LEGS))
    const best = trip?.route
    if (!best) return false

    people.legCount[person] = best.links.length + (isAcross ? MAX_LEGS : 0)
    for (let leg = 0; leg < best.links.length; leg++) {
      people.legLink[person * MAX_LEGS + leg] = best.links[leg]
      people.legExit[person * MAX_LEGS + leg] = best.exits[leg]
    }
    return true
  }

  /** From a floor of one building to a floor of another. */
  private isAcross(from: Place, to: Place): boolean {
    const { building } = this
    if (!building.outlines || from.zone === building.groundLevel || to.zone === building.groundLevel) return false
    return nearestOutline(building, from.x / UNITS_PER_CELL) !== nearestOutline(building, to.x / UNITS_PER_CELL)
  }

  /**
   * The elevators and the flights of two buildings may be too many for one plan.
   * This is the way to the street, with the minutes of the whole trip: the rest is planned from there.
   */
  private tripByStreet(network: Network, from: Place, to: Place, maxLegs: number): Trip | undefined {
    const street = { zone: this.building.groundLevel, x: to.x }
    const down = this.cheapestTrip(network, from, street, maxLegs)
    const up = down && this.cheapestTrip(network, street, to, MAX_LEGS)
    return up && { route: down.route, cost: down.cost + up.cost }
  }

  private cheapestTrip(network: Network, from: Place, to: Place, maxLegs: number): Trip | undefined {
    let best: Route | undefined
    let bestCost = Infinity
    const isShortEnough = ({ links }: Route) => links.length <= maxLegs
    const routes = this.routesBetween(network, from.zone, to.zone).filter(isShortEnough)
    // Quicker routes with one more change may have left no room for the one that this person had planned.
    for (const route of routes.length > 0 ? routes : this.search(network, from.zone, to.zone, maxLegs)) {
      const cost = this.currentCost(route, from, to.x)
      if (cost < bestCost) {
        best = route
        bestCost = cost
      }
    }
    return best && { route: best, cost: bestCost }
  }

  private currentCost(route: Route, from: Place, toX: number): number {
    let walked = 0
    let { x } = from
    for (const link of route.links) {
      const nextX = this.linkX(link)
      walked += Math.abs(nextX - x)
      x = nextX
    }
    walked += Math.abs(toX - x)
    const fromLevel = levelOfZone(this.building, from.zone)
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
    const key = from * this.building.storeys + to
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
    const { building } = this
    const [fromLevel, toLevel] = [levelOfZone(building, from), levelOfZone(building, to)]
    if (Math.abs(toLevel - fromLevel) > MAX_LEGS) return []
    const rise = Math.sign(toLevel - fromLevel)
    /** The street belongs to every building: the other end tells which one. */
    const outline = Math.floor((from === building.groundLevel ? to : from) / building.levels)
    const zoneOf = (level: number) => (level === building.groundLevel ? level : outline * building.levels + level)
    if (zoneOf(fromLevel) !== from || zoneOf(toLevel) !== to) return []
    const flightsAt = (level: number) => linksAt[zoneOf(level)].filter((link) => link < 0 && this.servesZone(link, zoneOf(level + rise)))
    return flightsAt(fromLevel).flatMap((first) => {
      const links = [first]
      const exits = [fromLevel + rise]
      while (exits.at(-1) !== toLevel) {
        const x = this.linkX(links.at(-1)!)
        const [next] = flightsAt(exits.at(-1)!).sort((one, two) => Math.abs(this.linkX(one) - x) - Math.abs(this.linkX(two) - x))
        if (next === undefined) return []
        links.push(next)
        exits.push(exits.at(-1)! + rise)
      }
      return [this.makeRoute(fromLevel, links, exits)]
    })
  }

  private extend(
    network: Network,
    routes: Route[],
    from: number,
    to: number,
    links: number[],
    zones: number[],
    legsLeft: number,
    mustUseStairs: boolean,
  ): void {
    const zone = zones.at(-1) ?? from
    for (const link of network.linksAt[zone]) {
      if (links.includes(link) || (mustUseStairs && link >= 0)) continue
      if (legsLeft === 1) {
        if (this.servesZone(link, to)) routes.push(this.makeRoute(levelOfZone(this.building, from), [...links, link], [...zones, to].map((exit) => levelOfZone(this.building, exit))))
        continue
      }
      for (const transfer of network.transfersOf.get(link) ?? []) {
        if (transfer.zone === zone || transfer.zone === to) continue
        this.extend(network, routes, from, to, [...links, link], [...zones, transfer.zone], legsLeft - 1, transfer.mustUseStairs)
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
