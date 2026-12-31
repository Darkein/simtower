import { GARDEN_FLOORS, LAST_STAR, PARKING_PLACES, PRICES, STAR_RULES } from '../../src/data/balance.ts'
import { HALL_LEVEL_STEP, HOMES, OCCUPANTS, PUBLICS, ROOMS, ROOM_TYPES, SHAFTS, roomSpec, type Public, type RoomType } from '../../src/data/catalog.ts'
import { FEATS, FEAT_ROOMS, type Feat } from '../../src/data/feats.ts'
import type { PlaceId } from '../../src/data/places.ts'
import { POLICIES, PROJECTS, PROJECT_PEOPLE, VOCATION_PUBLICS, type Vocation } from '../../src/data/policies.ts'
import { GOALS } from '../../src/data/requests.ts'
import { BREAK_ROOM, TEAMS, wageOf } from '../../src/data/staff.ts'
import { AMENITIES, TASTES, type Amenity } from '../../src/data/tastes.ts'
import { heightOf, type Room } from '../../src/sim/building.ts'
import type { BuildCommand } from '../../src/sim/commands.ts'
import { demandBalance } from '../../src/sim/demand.ts'
import { worksPrice } from '../../src/sim/economy.ts'
import { highestFloor } from '../../src/sim/foundations.ts'
import { availablePolicies, isUnlocked, projectConditions, projectType, starConditions, tenantsOf, type ConditionName } from '../../src/sim/progress.ts'
import { Role } from '../../src/sim/people.ts'
import { helperOf, repairPlace, repairState } from '../../src/sim/repairs.ts'
import type { Shaft } from '../../src/sim/shaft.ts'
import type { Simulation } from '../../src/sim/simulation.ts'
import { streetNoiseUpTo } from '../../src/sim/survey.ts'
import { tasksOf } from '../../src/sim/tasks.ts'
import { at, dayOf, timeOfDay } from '../../src/sim/time.ts'
import type { World } from '../../src/sim/world.ts'
import { aimOf, averageCoolness, carsToPark, groupAsking, groupToServe, groupToSwitchTo, planBasement, type Aim, type Spot } from './basement.ts'
import { FIRST_BLOCKS, FOOT_FLOORS, STACKED_ROOMS, climbedFloors, completesPair, skipFloors } from './stacking.ts'
import { areOverworked, floorWithoutBreakRoom, lacksGroundHall, lacksTechnicalRoom, needsWorkshop, payTheLeast, relieveTeams, setPays, sizeHalls } from './staffing.ts'
import { Town, peoplePerCell, type Habits, type Plan } from './town.ts'

interface Layout {
  /** Columns of the elevators, in building order. */
  locals: number[]
  express: number[]
  /** Those of the staff, one above another in a high tower. */
  service: number
  /** Its few columns are soon full: an elevator is needed from the first day. */
  isNarrow?: boolean
  /** Kept free on the ground floor for a second reception. */
  secondHall: number
  /** Farthest walk accepted from the entrance, in cells, then the one accepted once the tower cannot grow. */
  reach: number
  farReach: number
}

/** Of a single tower around its hall. */
const LAYOUTS: Partial<Record<PlaceId, Layout>> = {
  city: { locals: [21, 19], express: [15, 11, 7], service: 5, secondHall: 33, isNarrow: true, reach: 64, farReach: 64 },
  sea: { locals: [63, 75, 61, 77], express: [57, 79], service: 55, secondHall: 83, reach: 40, farReach: 70 },
  mountain: { locals: [43, 55, 41, 57], express: [37, 59], service: 35, secondHall: 63, reach: 40, farReach: 50 },
  desert: { locals: [38, 50, 36, 52], express: [30, 54], service: 34, secondHall: 58, reach: 40, farReach: 50 },
}
/** Where several buildings stand, Town answers instead. */
const NO_LAYOUT: Layout = { locals: [], express: [], service: 0, secondHall: 0, isNarrow: true, reach: 0, farReach: 0 }

const ZONE_FLOORS = HALL_LEVEL_STEP
/** Fewest floors that make a new zone worth its hall and its elevators. */
const ZONE_START = 3
/** Kept free for the great project, just above the second hall. */
const PROJECT_FLOORS = [ZONE_FLOORS + 1, ZONE_FLOORS + 2, ZONE_FLOORS + 3]
/** Where the height has its price, no floor is empty when the last great places open: this is kept for them. */
const GREAT_PLACES = { x: 62, width: 12, floors: [31, 32, 33, 34, 35] }
const CASH_RESERVE = 25_000
const TALLEST = Math.max(...ROOM_TYPES.map(heightOf))
const CHEAPEST_WORKS = Math.min(...ROOM_TYPES.map((type) => ROOMS[type].cost))
const MAX_WAIT_MINUTES = 2
/** From this wait, another express comes before anything else. */
const SAVING_WAIT_MINUTES = 3
const MIN_BOARDINGS = 40
const NOISE_MARGIN = 5
const LACKING_PEOPLE = 40
/** A few of them stay away. */
const CLIENTS_MARGIN = 1.05
/** Tenants and guests for each café or restaurant of a zone. */
const PEOPLE_PER_TABLE_ROOM = 30
/** From so many janitors, an elevator of their own is worth its price. */
const JANITORS_PER_SERVICE_SHAFT = 4
/** When the open buildings have less than this left, another one is opened before they are full. */
const OPEN_SHARE = 0.3
/** People that a room must add to those it drives away. */
const MIN_SWAP_GAIN = 2
/** Before the star of a great place, the rooms whose clients make its feat stop at this share of it, where the walls count the cells: more of them end the game no earlier. */
const EARLY_FEAT_SHARE = 0.8
/** What a careful player keeps aside before it clears what only bothers. */
const TIDY_RESERVE = 20_000
/** How much a room deserves its cells, at least, when a great place waits for the public of the vocation, which lives or sleeps there. */
const NEEDED_INTEREST = 0.5
const REPUTATION_MARGIN = 0.15

/**
 * careful: does everything well.
 * stacker: the same, and lives off the stairs inside the linked rooms. In a wide place, starts without any elevator. Then builds in pairs, one room
 * right above the other, has the elevators skip the floors that these stairs serve, and opens the second zone through a block, before the express.
 * enthusiast: as careful, and builds the latest rooms before the others, as long as somebody still asks for them.
 * collector: as careful, and builds the great places before anything else, as long as somebody still asks for them.
 * hesitant: as careful, but only looks at the tower four times a day.
 * distracted: as careful, but only looks at the tower at 8:00 and at 20:00.
 * passive: builds well, and leaves alone the requests, the pay, the teams, the break rooms and the second hall.
 * payer: has the contractor repair everything, until technical rooms are all that a star still asks for.
 * unrepaired: the same, without the contractor.
 * indifferent: never looks at the staff. Builds a workshop once its work has waited for a day, sizes the teams of several halls once visitors have left, and break rooms once the morale is all that a star still asks for.
 * stingy: does everything well, with the low pay for everybody.
 * careless: never cleans nor improves the elevators.
 * wrecker: the same, with the highest prices and a single car for each elevator.
 * Only where it is too hot, all as careful:
 * uncooled: never builds a cooling.
 * chilled: wants 100 % of coolness from the first day.
 * even: never serves a group before the others.
 * tall, fresh, drivers: the three towers that give the basement to foundations, to coolings or to cars, see AIMS.
 * low: spares foundations with a lower and wider tower.
 * swapped: the basement of another vocation, see SWAPPED.
 * carless: never builds a car park.
 * switcher: with fewer coolings, changes the first group as often as it can gain by it.
 * Only where rubble fills the buildings, all as careful, see HABITS:
 * rowByRow: clears everything, one row after another.
 * tolerant: clears only what is in its way. The rubble left beside its rooms does not worry it.
 * cheapest: always clears the cheapest heap.
 * keeper, giver: keeps every find, or gives them all.
 * homely: fills the town with homes, as long as somebody still asks for one, and demolishes none.
 */
export const HOT_STYLES = ['uncooled', 'chilled', 'even', 'tall', 'fresh', 'drivers', 'low', 'swapped', 'carless', 'switcher'] as const
export const RUBBLE_STYLES = ['rowByRow', 'tolerant', 'cheapest', 'keeper', 'giver', 'homely'] as const
export const STYLES = ['careful', 'stacker', 'enthusiast', 'collector', 'hesitant', 'distracted', 'passive', 'payer', 'unrepaired', 'indifferent', 'stingy', 'careless', 'wrecker', ...HOT_STYLES, ...RUBBLE_STYLES] as const
export type Style = (typeof STYLES)[number]
export const LATEST_ROOMS: readonly RoomType[] = ['bakery', 'clinic', 'duplex', ...FEAT_ROOMS]
/** Built before the others, as long as somebody still asks for them. */
const LOVED_ROOMS: Partial<Record<Style, readonly RoomType[]>> = { enthusiast: LATEST_ROOMS, collector: FEAT_ROOMS, homely: HOMES }
const HABITS: Partial<Record<Style, Habits>> = {
  rowByRow: { order: 'rows' }, cheapest: { order: 'cheapest' }, tolerant: { worth: { relief: 0 } }, keeper: { finds: 'keep' }, giver: { finds: 'give' },
}
/** When those who do not look every hour do it. */
const HOURS: Partial<Record<Style, readonly number[]>> = { hesitant: [8, 12, 16, 20], distracted: [8, 20] }
/** Once the visitors of the day have come: for the staff, and for the cold of the next day. */
const EVENING_HOUR = 20

type Attempt = 'built' | 'too-expensive' | 'refused'

interface Wish {
  type: RoomType
  /** Floor of the people who miss it, and how far away it still counts. */
  near: { floor: number; floors: number }
}

const hosts = (type: RoomType, publics: readonly Public[]) => OCCUPANTS[type]?.some((audience) => publics.includes(audience)) ?? false
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index)

/** Plays like a careful player: follows the demand, answers the tastes of each public and keeps the elevators short. */
export class Bot {
  private readonly simulation: Simulation
  private readonly vocation: Vocation
  private readonly style: Style
  /** The only room built once it is unlocked, besides the infrastructure. */
  private readonly onlyRoom: RoomType | undefined
  private readonly layout: Layout
  private elevatorsCheckedOn = -1
  private pricesSetOn = -1
  private swappedOn = -1
  private isSavingForShaft = false
  private reach: number
  /** Where several buildings stand. */
  private readonly town: Town | undefined
  /** How the basement is shared, where the tower needs foundations and coolings. */
  private readonly aim: Aim
  private readonly spots: Record<'foundation' | 'cooling', Spot[]> | undefined

  constructor(simulation: Simulation, vocation: Vocation, style: Style = 'careful', onlyRoom?: RoomType) {
    this.simulation = simulation
    this.vocation = vocation
    this.style = style
    this.onlyRoom = onlyRoom
    const { place } = simulation.world.config
    this.layout = LAYOUTS[place.id] ?? NO_LAYOUT
    this.town = place.outlines && new Town(simulation, vocation, HABITS[style])
    const aim = aimOf(style, vocation)
    this.aim = { ...aim, foundations: place.foundations ? aim.foundations : 0, coolings: place.heat ? aim.coolings : 0 }
    const shafts = [...this.layout.locals.map((x) => ({ x, width: SHAFTS.standard.width })), { x: this.layout.service, width: SHAFTS.service.width }]
    this.spots = place.foundations || place.heat ? planBasement(place, shafts, this.aim.foundations) : undefined
    this.reach = this.spots ? this.aim.reach : this.layout.reach
  }

  private get world() {
    return this.simulation.world
  }

  private get isLimited(): boolean {
    return this.onlyRoom !== undefined && isUnlocked(this.world, this.onlyRoom)
  }

  private get isNegligent(): boolean {
    return this.style === 'careless' || this.style === 'wrecker'
  }

  /** Looks after the staff. */
  private get isManager(): boolean {
    return !this.isNegligent && this.style !== 'passive'
  }

  private get spendable(): number {
    const [, yesterday] = this.world.ledgers
    // Paid at night. The rents that come in just before may be lower than yesterday: they do not count.
    const nightBill = yesterday ? -yesterday.wages - yesterday.upkeep : 0
    return this.world.money - Math.max(CASH_RESERVE, nightBill)
  }

  /** To call once per hour of game. */
  play(): void {
    const { world } = this
    const time = timeOfDay(world.tick)
    if (time < at(6) || time > at(21)) return
    const hour = Math.floor(time / 60)
    if (HOURS[this.style]?.includes(hour) === false) return
    if (this.style !== 'passive') this.answerRequests()
    if (this.isManager && this.style !== 'unrepaired' && this.style !== 'indifferent') this.callContractors()
    const isOnFoot = this.style === 'stacker' && !this.layout.isNarrow
    if (isOnFoot && world.building.rooms.length === 1) this.startOnFoot()
    if (this.town && world.building.shafts.length === 0) this.openHouse()
    else if (!isOnFoot && world.building.shafts.length === 0) {
      this.simulation.apply({ type: 'buildShaft', kind: 'standard', x: this.layout.locals[0], bottom: this.spots ? -2 : -1, top: 8, cars: this.style === 'wrecker' ? 1 : 2 })
    }
    if (world.money < 0) this.simulation.apply({ type: 'takeLoan' })
    const policy = availablePolicies(world).find((candidate) => POLICIES[candidate].vocation === this.vocation)
    if (policy) this.simulation.apply({ type: 'choosePolicy', policy })
    if (world.config.place.heat && this.style !== 'even' && hour === EVENING_HOUR) this.shareCold()
    if (this.pricesSetOn !== dayOf(world.tick)) {
      this.setPrices()
      if (this.style === 'stacker') skipFloors(this.simulation)
      if (!this.isNegligent) this.town?.tidy(this.spendable - TIDY_RESERVE)
    }
    if (this.isManager && hour === EVENING_HOUR) {
      // With a hall in each building, its team is one more thing that the indifferent player does not look at before it goes wrong.
      sizeHalls(this.simulation, this.town !== undefined && this.style === 'indifferent')
      if (this.style !== 'indifferent') relieveTeams(this.simulation)
      if (this.style === 'stingy') payTheLeast(this.simulation)
      else if (this.style !== 'indifferent') setPays(this.simulation)
      // Better served, the clients forgive a little heat.
      if (this.isHeldBackByRatings && this.style !== 'stingy') for (const trade of ['service', 'sales'] as const) this.simulation.apply({ type: 'setPay', trade, pay: 'high' })
    }
    for (let action = 0; action < 3; action++) {
      const { money } = world
      // Without money for the best choice, another try would end the same way.
      if (!this.buildSomething() || world.money === money) return
    }
  }

  private startOnFoot(): void {
    for (const { type, columns, floor } of FIRST_BLOCKS) {
      for (const each of [floor, floor + 1]) this.simulation.apply({ type: 'buildRoom', room: type, x: this.layout.secondHall + columns, floor: each })
    }
  }

  private answerRequests(): void {
    for (const { id, kind, template, room } of [...this.world.requests]) {
      if (kind === 'opportunity') this.simulation.apply({ type: 'answerRequest', request: id, accept: true })
      if (template in GOALS && GOALS[template as keyof typeof GOALS].goal.kind === 'price') this.simulation.apply({ type: 'setPrice', room, price: 'low' })
    }
  }

  /** Only where nobody of the tower will come. */
  private callContractors(): void {
    const { world } = this
    const repairs = tasksOf(world, Role.Technician)
    const isAlone = (place: number) => repairState(world, place, repairs) === 'nobody'
    for (const request of world.requests) {
      const place = helperOf(request) === 'technician' ? repairPlace(request)! : undefined
      if (place === undefined || !isAlone(place)) continue
      this.simulation.apply({ type: 'callContractor', target: request.template === 'brokenCar' ? { kind: 'shaft', id: request.shaft } : { kind: 'room', id: place } })
    }
    for (const { room } of world.breakdowns ?? []) if (isAlone(room)) this.simulation.apply({ type: 'callContractor', target: { kind: 'room', id: room } })
  }

  /** Low prices where the ratings hold the tower back, normal ones elsewhere. */
  private setPrices(): void {
    const { world } = this
    this.pricesSetOn = dayOf(world.tick)
    if (this.style === 'wrecker') {
      for (const { id, isDemolished, type } of world.building.rooms) if (!isDemolished && roomSpec(type).income > 0) this.simulation.apply({ type: 'setPrice', room: id, price: 'high' })
    }
    if (this.isNegligent) return
    const goal = STAR_RULES[world.star + 1]?.reputation ?? 4
    const target = goal + REPUTATION_MARGIN
    const isHeldBack = world.reputation < target
    const conditions = world.star === 5 ? projectConditions(world) : []
    // Once the site is there, it only advances on the days when they are happy: just above the goal, a normal price would stop it again.
    const margin = this.town && this.count(PROJECTS[this.vocation].room) > 0 ? PRICES.low.mood : 0
    const moods = conditions.filter(({ name, value, goal: wanted }) => name === 'mood' && value < wanted + margin).map((mood) => mood.public)
    // The site stops as soon as the hotel is badly rated: better not wait for it.
    const isHotelAtRisk = this.town !== undefined && conditions.some(({ name, value }) => name === 'hotelRating' && value < target)
    const isUnhappy = (room: Room) => moods.includes(room.audience) || (isHotelAtRisk && roomSpec(room.type).use === 'hotel') || (isHeldBack && world.ratingOf(room) < target)
    for (const room of world.building.rooms) {
      if (room.isDemolished || roomSpec(room.type).income === 0) continue
      const price = world.building.blockOf(room).flat().some(isUnhappy) ? 'low' : 'normal'
      if (room.price !== price) this.simulation.apply({ type: 'setPrice', room: room.id, price })
    }
  }

  /** The choice of the evening counts from the next sunrise. A day given to those who ask for it costs clients: only while a great place waits for satisfied requests. */
  private shareCold(): void {
    const { world } = this
    const needsRequests = this.pendingFeats.some(({ kind }) => kind === 'requests')
    // Held back by its ratings, a player looks at who suffers the most rather than at who pays the most.
    const isWorriedByRatings = this.style === 'switcher' || this.isHeldBackByRatings
    const group = (needsRequests ? groupAsking(world) : undefined) ?? (isWorriedByRatings ? groupToSwitchTo : groupToServe)(world, this.vocation)
    if (group !== world.coolingFirst) this.simulation.apply({ type: 'setCoolingFirst', group })
  }

  /** Those that a great place of this star waits for. Where the walls count the cells, only the collector gives some to a feat that its vocation does not help. */
  private get publicsForFeats(): Public[] {
    const isAimedAt = (publics: readonly Public[]) => this.style === 'collector' || publics.some((audience) => VOCATION_PUBLICS[this.vocation].includes(audience))
    // These homes take long to fill: in a town that cannot grow, the collector begins one star ahead.
    const isAhead = this.style === 'collector' && this.town !== undefined
    return (isAhead ? this.featsUpTo(this.world.star + 1) : this.pendingFeats).flatMap((feat) => (feat.kind === 'people' && isAimedAt(feat.publics) ? feat.publics : []))
  }

  /** What still closes the great places of this star. */
  private get pendingFeats(): Feat[] {
    return this.isManager ? this.featsUpTo(this.world.star) : []
  }

  private featsUpTo(star: number): Feat[] {
    return FEAT_ROOMS.filter((type) => ROOMS[type].star <= star && !isUnlocked(this.world, type)).map((type) => FEATS[type])
  }

  private buildSomething(): boolean {
    if (!this.isNegligent && this.improveElevators()) return true
    if (this.isSavingForShaft) return true
    if (this.serveStaff()) return true
    if (this.world.config.place.heat && this.cool()) return true
    if (this.spendable < worksPrice(CHEAPEST_WORKS, this.world.star)) return false
    if (this.isWithoutUpperHall) {
      this.openZone(ZONE_FLOORS)
      return true
    }
    const required = this.town && this.world.star === LAST_STAR ? projectConditions(this.world).find(({ name, isDone }) => name === 'room' && !isDone)?.room : undefined
    if (required && (this.place(required) || (this.count(required) === 0 && this.swapFor(required)))) return true
    const project = projectType(this.world)
    if (project && isUnlocked(this.world, project)) return this.place(project) || (this.town ? this.swapFor(project) : this.grow())
    if (this.town && this.town.openShare < OPEN_SHARE && this.openHouse()) return true
    const service = this.missingService()
    if (service === 'hall') return this.buildSecondHall()
    if (service) return (service === 'janitor' && this.place(service, this.busiestZone(roomsPerJanitor))) || this.place(service) || (this.town ? (this.town.isOrdered && this.town.clearInOrder(this.spendable)) || this.openHouse() || this.swapFor(service) : this.grow())
    const tired = this.needsBreakRooms ? floorWithoutBreakRoom(this.world) : undefined
    if (tired !== undefined && (this.place('breakRoom', { floor: tired, floors: BREAK_ROOM.floors }) || (this.town && this.isOnlyMissing('staffMorale') && this.swapFor('breakRoom')))) return true
    const lacking = this.isLimited ? undefined : this.lackingAmenity()
    if (lacking && this.place(lacking.type, lacking.near)) return true
    const noisyFloor = this.isLimited ? undefined : this.noisiestFloor()
    if (noisyFloor !== undefined && this.place('garden', { floor: noisyFloor, floors: 2 })) return true
    const zone = this.busiestZone(peoplePerTableRoom)
    const isHungry = !this.isLimited && this.world.star >= 3 && zone.load > PEOPLE_PER_TABLE_ROOM
    if (isHungry && this.place(this.tableRoomFor(zone.rooms), zone)) return true
    const wanted = this.nextRooms()
    if (wanted.length === 0) return false
    if (this.spots && wanted[0] === 'parking' && (this.place('parking') || this.dig(-this.world.config.place.basements))) return true
    if (this.placeNearFind(wanted)) return true
    const isNearPeople = roomSpec(wanted[0]).isFood && wanted[0] !== 'skyBar'
    const near = wanted[0] === 'bakery' ? this.busiestZone(residentsPerBakery) : isNearPeople ? zone : undefined
    if (this.town?.isOrdered && ((near && this.place(wanted[0], near)) || this.place(wanted[0]) || this.town.clearInOrder(this.spendable))) return true
    if (this.town) return (near && this.place(wanted[0], near)) || wanted.some((type) => this.place(type)) || this.openHouse() || wanted.some((type) => this.place(type, undefined, false)) || this.swap(wanted)
    return (near && this.place(wanted[0], near)) || this.place(wanted[0]) || this.grow() || wanted.some((type) => this.place(type, undefined, false))
  }

  /** Demolishes what stands in its place, once there is enough money for both. */
  private buildSecondHall(): boolean {
    if (this.town) return this.settleIn('hall', this.town.hallWanted()!, true)
    const { building, star } = this.world
    const { secondHall: x } = this.layout
    if (this.spendable < worksPrice(ROOMS.hall.cost, star)) return true
    for (const { id, type, x: left, level, isDemolished } of building.rooms) {
      const isInPlace = !isDemolished && level === building.groundLevel && left < x + ROOMS.hall.width && x < left + ROOMS[type].width
      if (isInPlace) this.simulation.apply({ type: 'demolish', target: { kind: 'room', id } })
    }
    return this.tryToBuild({ type: 'buildRoom', room: 'hall', x, floor: 0 }) !== 'refused'
  }

  private get isTooHot(): boolean {
    const { percent, cells } = averageCoolness(this.world, this.count('cooling'))
    return percent < this.aim.wanted && cells >= this.aim.firstAt
  }

  /** Another cooling when it gets too hot. True while it digs, builds or saves for it. */
  private cool(): boolean {
    const { isStrict, coolings, urgent } = this.aim
    if (coolings === 0 || !this.isTooHot || (isStrict && this.count('cooling') >= coolings)) return false
    return this.settle('cooling', averageCoolness(this.world, this.count('cooling')).percent < urgent)
  }

  /** Takes the next place kept in the basement, and digs down to it. */
  private settle(type: 'foundation' | 'cooling', isUrgent: boolean): boolean {
    const spot = this.spots?.[type].find(({ x, floor }) => this.isFreeBelow(type, x, floor)) ?? (type === 'foundation' ? this.lastSpot() : undefined)
    if (!spot) return false
    const { cost } = roomSpec(type)
    if (!isUrgent && this.spendable < worksPrice(cost, this.world.star) * 1.2) return false
    if (type === 'cooling' && spot.floor < this.bottom) return this.dig(spot.floor)
    return this.tryToBuild({ type: 'buildRoom', room: type, ...spot }) !== 'refused'
  }

  private isFreeBelow(type: RoomType, x: number, floor: number): boolean {
    return !this.world.building.check({ type: 'buildRoom', room: type, x, floor })
  }

  /** One more foundation than expected goes where a cooling would have. */
  private lastSpot(): Spot | undefined {
    const { basements, width } = this.world.config.place
    const { locals, service } = this.layout
    const size = ROOMS.foundation.width
    const crosses = (x: number) => [...locals, service].some((column) => x < column + SHAFTS.standard.width && column < x + size)
    return range(0, width - size).filter((x) => !crosses(x)).flatMap((x) => range(1, Math.floor(basements / 2)).map((layer) => ({ x, floor: -2 * layer })))
      .find(({ x, floor }) => this.isFreeBelow('foundation', x, floor))
  }

  private dig(bottom: number): boolean {
    const { building } = this.world
    const lowest = this.bottom
    return this.extendAll(building.shafts.filter((shaft) => !shaft.isDemolished && shaft.kind === 'standard' && building.toFloor(shaft.bottom) === lowest), bottom, undefined)
  }

  /** The ground must carry the floors to come. True while it builds or saves for a foundation. */
  private strengthen(): boolean {
    const { isStrict, foundations } = this.aim
    return !(isStrict && this.count('foundation') >= foundations) && this.settle('foundation', true)
  }

  /** Once a day, or every hour while saving for an express, relieves every elevator with a long wait, the worst first. */
  private improveElevators(): boolean {
    const { building, tick } = this.world
    if (this.elevatorsCheckedOn === dayOf(tick) && !this.isSavingForShaft) return false
    this.elevatorsCheckedOn = dayOf(tick)
    const wasSaving = this.isSavingForShaft
    this.isSavingForShaft = false
    for (const { id, priorities } of building.publicShafts) {
      if (priorities[0] !== 'up') this.simulation.apply({ type: 'configureShaft', shaft: id, priorities: ['up', 'balanced', 'balanced', 'balanced'] })
    }
    const slow = building.publicShafts
      .map((shaft) => ({ shaft, ...waitOf(shaft) }))
      .filter(({ minutes, boardings }) => boardings >= MIN_BOARDINGS && minutes > MAX_WAIT_MINUTES)
      .sort((a, b) => b.minutes * b.boardings - a.minutes * a.boardings)
    for (const { shaft, minutes } of slow) {
      if ((wasSaving || this.isSavingForShaft) && shaft.kind !== 'express') continue
      if (this.spendable < worksPrice(SHAFTS[shaft.kind].costPerCar, this.world.star)) break
      if (!this.simulation.apply({ type: 'configureShaft', shaft: shaft.id, cars: shaft.carCount + 1 })) continue
      if (this.addShaftBeside(shaft) === 'too-expensive' && shaft.kind === 'express' && minutes > SAVING_WAIT_MINUTES) this.isSavingForShaft = true
    }
    return false
  }

  private addShaftBeside(shaft: Shaft): Attempt {
    const { building } = this.world
    if (this.town) return this.addShaftInTown(shaft, this.town)
    const columns = shaft.kind === 'standard' ? this.layout.locals : this.layout.express
    const [bottom, top] = [building.toFloor(shaft.bottom), building.toFloor(shaft.top)]
    for (const x of columns) {
      const attempt = this.tryToBuild({ type: 'buildShaft', kind: shaft.kind, x, bottom, top, cars: 3 })
      if (attempt === 'refused') continue
      if (attempt === 'built' && shaft.kind === 'express') this.keepForLowZones(building.shafts.at(-1)!)
      return attempt
    }
    return 'refused'
  }

  /** In the same building, once its place is cleared. */
  private addShaftInTown(shaft: Shaft, town: Town): Attempt {
    const { building } = this.world
    const [bottom, top] = [building.toFloor(shaft.bottom), building.toFloor(shaft.top)]
    for (const x of town.columnsBeside(shaft)) {
      const attempt = this.digShaft({ x, bottom, top }, 3)
      if (attempt !== 'refused') return attempt
    }
    return 'refused'
  }

  private digShaft({ x, bottom, top }: { x: number; bottom: number; top: number }, cars: number): Attempt {
    const { building, star } = this.world
    const command: BuildCommand = { type: 'buildShaft', kind: 'standard', x, bottom, top, cars }
    const refusal = building.check(command)
    if (refusal && refusal !== 'rubble') return 'refused'
    const plan = this.town!.planOfShaft(x, bottom, top)
    if (plan.clearing + worksPrice(building.cost(command), star) > this.spendable) return 'too-expensive'
    this.town!.clearFor(plan, true)
    return this.tryToBuild(command)
  }

  /** The first elevator of another building. True while it saves for it. */
  private openHouse(): boolean {
    const next = this.town!.nextHouse()
    return next !== undefined && this.digShaft(next, this.style === 'wrecker' ? 1 : 2) !== 'refused'
  }

  /** Nothing is left to build on, and people are still missing: a room makes way for another one that brings more of them, or those that the great project or a great place asks for. */
  private swap(wanted: readonly RoomType[]): boolean {
    const { world } = this
    const gathered = [...this.publicsToGather(), ...this.publicsForFeats]
    const isShort = world.star === LAST_STAR - 1 && world.population < STAR_RULES[LAST_STAR].population
    if (this.swappedOn === dayOf(world.tick) || (!isShort && gathered.length === 0)) return false
    this.swappedOn = dayOf(world.tick)
    const isGathered = (type: RoomType) => hosts(type, gathered)
    const candidates = wanted.filter((type) => isShort || isGathered(type)).toSorted((a, b) => Number(isGathered(b)) - Number(isGathered(a)) || peoplePerCell(b) - peoplePerCell(a))
    for (const type of candidates) {
      const people = peoplePerCell(type) * ROOMS[type].width * heightOf(type)
      const swap = this.town!.bestSwap(type, this.floorsFor(type), people, isGathered(type) ? -Infinity : MIN_SWAP_GAIN, this.style === 'homely' ? PUBLICS : PROJECTS[this.vocation].moods ?? [])
      if (!swap || swap.plan.clearing + worksPrice(roomSpec(type).cost, world.star) > this.spendable) continue
      for (const id of swap.rooms) this.simulation.apply({ type: 'demolish', target: { kind: 'room', id } })
      return this.settleIn(type, swap.plan, true)
    }
    return false
  }

  /** What the town cannot do without has no place left: it takes the one of the rooms that bring the fewest people. */
  private swapFor(type: RoomType): boolean {
    const swap = this.town!.bestSwap(type, this.floorsFor(type), 0, -Infinity, [])
    if (!swap) return false
    if (swap.plan.clearing + worksPrice(roomSpec(type).cost, this.world.star) > this.spendable) return true
    for (const id of swap.rooms) this.simulation.apply({ type: 'demolish', target: { kind: 'room', id } })
    return this.settleIn(type, swap.plan, true)
  }

  /** Clears the place of a room, then builds it. True while it saves for both, or when a find that is worth keeping was there. */
  private settleIn(type: RoomType, plan: Plan, mustGive = false): boolean {
    const { x, floor, clearing } = plan
    if (clearing + worksPrice(roomSpec(type).cost, this.world.star) > this.spendable) return true
    return !this.town!.clearFor(plan, mustGive) || this.tryToBuild({ type: 'buildRoom', room: type, x, floor }) !== 'refused'
  }

  /** An elevator for the staff, as high as it may go, then another one right above it once a whole zone is out of its reach. */
  private serveStaff(): boolean {
    // The buildings are low: the public elevators are enough, and every cell counts.
    if (this.town) return false
    const { building } = this.world
    const { service: x } = this.layout
    const shafts = building.shafts.filter(({ kind }) => kind === 'service')
    const shaft = shafts.at(-1)
    const reached = shaft ? building.toFloor(shaft.top) : this.bottom - 1
    const bottom = shaft && shafts.length > 1 ? building.toFloor(shaft.bottom) : this.bottom
    const top = Math.min(this.top, bottom + SHAFTS.service.maxSpan)
    if (shaft && reached < top) return this.spendable > 0 && !this.simulation.apply({ type: 'resizeShaft', shaft: shaft.id, bottom, top })
    if (this.isNegligent || this.count('janitor') < JANITORS_PER_SERVICE_SHAFT || (shaft && this.top - reached < ZONE_FLOORS)) return false
    return this.tryToBuild({ type: 'buildShaft', kind: 'service', x, bottom: reached + 1, top: Math.min(this.top, reached + 1 + SHAFTS.service.maxSpan), cars: 2 }) === 'built'
  }

  /** A second express skips the highest halls, so that the low zones are not passed by full cars. */
  private keepForLowZones(shaft: Shaft): void {
    const halls = range(1, Math.floor(this.world.building.toFloor(shaft.top) / ZONE_FLOORS)).map((zone) => zone * ZONE_FLOORS)
    this.simulation.apply({ type: 'configureShaft', shaft: shaft.id, skippedFloors: halls.slice(Math.ceil(halls.length / 2)) })
  }

  /** A garden calms five floors around it: finds the floor where it would help enough people. */
  private noisiestFloor(): number | undefined {
    const { building } = this.world
    const disturbed = range(0, this.top + GARDEN_FLOORS).map(() => 0)
    for (const room of building.rooms) {
      const floor = building.toFloor(room.level)
      if (room.isDemolished || floor <= 0 || room.noise === 'low' || room.occupants === 0 || roomSpec(room.type).noise !== 'low') continue
      for (const near of range(Math.max(1, floor - GARDEN_FLOORS), floor + GARDEN_FLOORS)) disturbed[near] += room.occupants
    }
    const gardens = building.activeRooms('garden').map(({ level }) => building.toFloor(level))
    const candidates = range(1, this.top).filter((floor) => gardens.every((other) => Math.abs(other - floor) > GARDEN_FLOORS))
    const best = candidates.reduce((worst, floor) => (disturbed[floor] > disturbed[worst] ? floor : worst), 0)
    return disturbed[best] >= LACKING_PEOPLE ? best : undefined
  }

  /** The zone that most needs another café or janitor, so that nobody crosses the tower for lunch or with a broom. */
  private busiestZone(loadOf: (rooms: Room[]) => number): Wish['near'] & { load: number; rooms: Room[] } {
    const { building } = this.world
    const zones = range(0, Math.floor(this.top / ZONE_FLOORS)).map((zone) => {
      const rooms = building.rooms.filter((room) => !room.isDemolished && Math.max(0, Math.floor(building.toFloor(room.level) / ZONE_FLOORS)) === zone)
      return { floor: zone * ZONE_FLOORS + 7, floors: 8, load: loadOf(rooms), rooms }
    })
    return zones.sort((a, b) => b.load - a.load)[0]
  }

  /** A bakery where most people live, a café where they work or sleep: both please those who like to have a café. */
  private tableRoomFor(rooms: Room[]): RoomType {
    return residentsIn(rooms) * 2 > peopleIn(rooms) ? 'bakery' : 'cafe'
  }

  private count(type: RoomType): number {
    return this.world.building.activeRooms(type).length
  }

  private missingService(): RoomType | undefined {
    const { world } = this
    const used = world.building.rooms.filter((room) => !room.isDemolished && roomSpec(room.type).use !== 'service').length
    if (this.isManager && (this.town ? this.town.hallWanted() : lacksGroundHall(world))) return 'hall'
    if (this.style === 'indifferent') {
      if (needsWorkshop(world, 'janitor')) return 'janitor'
    } else if (!this.isNegligent && used > 5 && (used > this.count('janitor') * 38 || (this.isManager && areOverworked(world, 'janitor')))) return 'janitor'
    if (world.star >= 2 && this.count('security') === 0) return 'security'
    if (this.lacksTechnicalRoom()) return 'technical'
    return undefined
  }

  /** For the players who only do what the next star forces them to. */
  private isOnlyMissing(condition: ConditionName): boolean {
    const missing = starConditions(this.world).filter(({ isDone }) => !isDone)
    return missing.length > 0 && missing.every(({ name }) => name === condition)
  }

  /** In a hot place, the ratings are the hardest part of the last star: looks at them once the tower has nearly enough people. */
  private get isHeldBackByRatings(): boolean {
    const { config, star, reputation, population } = this.world
    const goal = STAR_RULES[LAST_STAR]
    return config.place.heat !== undefined && star === LAST_STAR - 1 && reputation < goal.reputation && population >= goal.population * 0.9
  }

  private get needsBreakRooms(): boolean {
    if (!this.isManager || !isUnlocked(this.world, 'breakRoom')) return false
    return this.style !== 'indifferent' || this.isOnlyMissing('staffMorale')
  }

  private lacksTechnicalRoom(): boolean {
    const { world } = this
    if (this.style === 'payer' || this.style === 'unrepaired') return this.isOnlyMissing('maintenance')
    if (this.style === 'indifferent') return needsWorkshop(world, 'technical') || this.isOnlyMissing('maintenance')
    return world.star >= 2 && (lacksTechnicalRoom(world) || (this.isManager && areOverworked(world, 'technical')))
  }

  private get needsParking(): boolean {
    const { world, aim } = this
    const count = this.count('parking')
    if (world.star < (world.config.place.cars ? aim.parkFrom : 2) || (aim.parkings !== undefined && count >= aim.parkings)) return false
    if (world.config.place.cars) {
      // For its price, a cooling brings far more mood.
      const waitsForCold = this.isTooHot && this.count('cooling') < aim.coolings
      return !waitsForCold && count * PARKING_PLACES < carsToPark(world, aim.parkedPercent)
    }
    return count * PARKING_PLACES < tenantsOf(world, 'executive') * (this.vocation === 'business' ? 0.9 : 0.2)
  }

  /** The best room first, then the ones to fall back on when the tower is full. */
  private nextRooms(): RoomType[] {
    const { world } = this
    if (this.isLimited) return [this.onlyRoom!]
    if (this.needsParking && this.hasPlaceFor('parking')) return ['parking']
    const hasEnoughPeople = world.star === 5 || (world.star === 4 && world.population > STAR_RULES[5].population * 1.05)
    const isLargeEnough = hasEnoughPeople && this.publicsToGather().length === 0
    const ofPolicies = isLargeEnough ? [] : world.policies.map((policy) => POLICIES[policy].unlocks)
    const missing = [...ofPolicies, ...FEAT_ROOMS].find((type) => isUnlocked(world, type) && this.count(type) === 0)
    const useful = isLargeEnough ? [] : this.usefulRooms()
    // One of each great place, even in a tower that no longer grows: it is what the feats were for.
    return missing ? [missing, ...useful] : useful
  }

  /** The amenity missed by the most people, near the floor where they are. */
  private lackingAmenity(): Wish | undefined {
    const { world } = this
    const missing = new Map<Amenity, { people: number; levels: number; rooms: Room[] }>()
    for (const room of world.building.rooms) {
      if (room.isDemolished || !room.audience || room.occupants === 0) continue
      for (const sought of TASTES[room.audience].seeks) {
        if (!(sought in AMENITIES) || room.amenities.includes(sought as Amenity)) continue
        const entry = missing.get(sought as Amenity) ?? { people: 0, levels: 0, rooms: [] }
        entry.people += room.occupants
        entry.levels += room.occupants * room.level
        entry.rooms.push(room)
        missing.set(sought as Amenity, entry)
      }
    }
    const [worst] = [...missing].sort(([, a], [, b]) => b.people - a.people)
      .filter(([name, { people }]) => people >= LACKING_PEOPLE && AMENITIES[name].rooms.some((type) => isUnlocked(world, type)))
    if (!worst) return undefined
    const [name, { people, levels, rooms }] = worst
    const type = name === 'cafe' ? this.tableRoomFor(rooms) : AMENITIES[name].rooms.find((candidate) => isUnlocked(world, candidate))!
    return { type, near: { floor: world.building.toFloor(Math.round(levels / people)), floors: AMENITIES[name].floors } }
  }

  /** Best daily income for its price, among the rooms that people still ask for. */
  private usefulRooms(): RoomType[] {
    const { world } = this
    const { pendingFeats } = this
    const gathered = this.publicsToGather()
    const ofFeats = this.publicsForFeats
    const needed = [...gathered, ...pendingFeats.flatMap((feat) => (feat.kind === 'people' ? feat.publics : []))]
    /** Enough of them for the clients of the feat, not more: they come from the next day. Where the walls count the cells, they are already wanted for the people that they bring. */
    const isCounted = (type: RoomType) => !this.town && pendingFeats.some((feat) => feat.kind === 'clients' && feat.room === type && this.count(type) * roomSpec(type).capacity < feat.goal * CLIENTS_MARGIN)
    const isEnough = (type: RoomType) => this.town !== undefined && FEAT_ROOMS.some((place) => {
      const feat = FEATS[place]
      return feat.kind === 'clients' && feat.room === type && ROOMS[place].star > world.star && (this.count(type) + 1) * roomSpec(type).capacity > feat.goal * EARLY_FEAT_SHARE
    })
    const gains: { type: RoomType; gain: number }[] = []
    for (const type of ROOM_TYPES) {
      const { capacity, income, cost, use, upkeep } = roomSpec(type)
      if (income === 0 || !isUnlocked(world, type) || isEnough(type)) continue
      const { wanted, offered } = demandBalance(world, type)
      const extra = Math.min(capacity, wanted - offered)
      const isLoved = LOVED_ROOMS[this.style]?.includes(type) ?? false
      if (extra < (isLoved ? 1 : capacity / 2)) continue
      const revenue = use === 'rental' ? (income * extra) / capacity : income * extra
      const isNeeded = isCounted(type) || hosts(type, needed)
      const team = TEAMS[type]
      const wages = team ? team.usual * wageOf(team.job, world.star, 'normal') : 0
      const gain = ((revenue - upkeep - wages) / cost) * (1.5 - offered / wanted) * (isNeeded ? 3 : 1)
      // Homes take all the place there is: who loves them, or wants what they open, does not count it.
      const isWorthItsCells = hosts(type, gathered) || (isLoved && this.style === 'homely') || (this.style === 'collector' && hosts(type, ofFeats))
      if (gain > 0 || isLoved) gains.push({ type, gain: (isLoved ? gain + 1 : gain) * (this.town?.interestOf(type, isWorthItsCells ? 1 : hosts(type, ofFeats) ? NEEDED_INTEREST : 0) ?? 1) })
    }
    return gains.sort((a, b) => b.gain - a.gain).map(({ type }) => type)
  }

  private publicsToGather(): Public[] {
    if (this.world.star < 4) return []
    const { moods } = PROJECTS[this.vocation]
    return (moods ?? []).filter((audience) => {
      const rooms = this.world.building.rooms.filter((room) => !room.isDemolished && room.audience === audience)
      return rooms.reduce((sum, { occupants }) => sum + occupants, 0) < PROJECT_PEOPLE * 1.2
    })
  }

  /** The block that opened the second zone has done its work once the express is there. */
  private get isWithoutUpperHall(): boolean {
    const { building, star } = this.world
    return this.style === 'stacker' && star >= SHAFTS.express.star && this.top > ZONE_FLOORS && !building.hasHallAt(this.world.config.place.hallX, building.toLevel(ZONE_FLOORS))
  }

  private get top(): number {
    const { building } = this.world
    if (building.shafts.length === 0) return FOOT_FLOORS
    return Math.max(...building.shafts.filter(({ kind }) => kind === 'standard').map((shaft) => building.toFloor(shaft.top)))
  }

  private get bottom(): number {
    const { building } = this.world
    if (building.shafts.length === 0) return 0
    return Math.min(...building.publicShafts.map((shaft) => building.toFloor(shaft.bottom)))
  }

  /** Puts a room in the best free place. True as soon as a place exists, even when the money is still missing. */
  private place(type: RoomType, near?: Wish['near'], isQuiet = true): boolean {
    if (this.town) {
      if (this.isStacking(type) && this.stackInTown(type, near, isQuiet)) return true
      const reserved = this.town.placeReservedFor(type)
      const plan = reserved ?? this.planInTown(type, near, isQuiet)
      return plan !== undefined && this.settleIn(type, plan, reserved !== undefined)
    }
    if (this.isStacking(type) && this.stack(type, near)) return true
    const columns = this.columnsFor(type)
    for (const floor of this.servedFloors(type, near)) {
      for (const x of columns) {
        const command: BuildCommand = { type: 'buildRoom', room: type, x, floor }
        // Most places are taken: this is asked first, being the quickest to answer.
        if (this.world.building.check(command) || this.isReserved(type, x, floor) || (this.spots && floor < 0 && !this.isFlush(type, x, floor))) continue
        if (isQuiet && this.disturbs(type, x, floor)) continue
        return this.tryToBuild(command) !== 'refused'
      }
    }
    return false
  }

  private placeNearFind(wanted: readonly RoomType[]): boolean {
    if (!this.town) return false
    for (const type of wanted) {
      const plan = roomSpec(type).use === 'client' ? this.town.findNearFind(type, this.floorsFor(type), (x, floor) => !this.disturbs(type, x, floor)) : undefined
      if (plan) return this.settleIn(type, plan)
    }
    return false
  }

  private isStacking(type: RoomType): boolean {
    return this.style === 'stacker' && this.world.star >= 2 && STACKED_ROOMS.includes(type)
  }

  /** The same as `stack`: in each building, one pair for two floors is enough. Both rooms at once, since the place of both has to be cleared. */
  private stackInTown(type: RoomType, near: Wish['near'] | undefined, isQuiet: boolean): boolean {
    const { building, star } = this.world
    const floors = this.floorsNear(type, near)
    const isAccepted = (x: number, floor: number) => !isQuiet || !this.disturbs(type, x, floor)
    const partner = this.town!.findPartner(type, floors, isAccepted)
    if (partner) return this.settleIn(type, partner)
    const isClimbed = (x: number, floor: number) => [floor - 1, floor, floor + 1].some((each) => climbedFloors(building, x).has(each))
    const pair = this.town!.find(type, floors, `pair ${isQuiet}`, (x, floor) => !isClimbed(x, floor) && isAccepted(x, floor) && isAccepted(x, floor + 1), 2)
    if (!pair) return false
    if (pair.clearing + 2 * worksPrice(roomSpec(type).cost, star) > this.spendable) return true
    if (!this.town!.clearFor(pair)) return true
    return [pair.floor, pair.floor + 1].map((floor) => this.tryToBuild({ type: 'buildRoom', room: type, x: pair.x, floor })).includes('built')
  }

  private floorsNear(type: RoomType, near?: Wish['near']): number[] {
    return this.floorsFor(type).filter((floor) => !near || Math.abs(floor - near.floor) <= near.floors)
  }

  private planInTown(type: RoomType, near?: Wish['near'], isQuiet = true): Plan | undefined {
    return this.town!.find(type, this.floorsNear(type, near), String(isQuiet), (x, floor) => !isQuiet || !this.disturbs(type, x, floor))
  }

  private servedFloors(type: RoomType, near?: Wish['near']): number[] {
    const distance = (floor: number) => Math.abs(floor - near!.floor)
    const served = this.floorsFor(type).filter((floor) => floor >= this.bottom && floor <= this.top)
    return near ? served.filter((floor) => distance(floor) <= near.floors).sort((a, b) => distance(a) - distance(b)) : served
  }

  /** Ends a pair already begun, or begins one where no stairs lead to these two floors yet. */
  private stack(type: RoomType, near?: Wish['near']): boolean {
    const { building } = this.world
    const climbed = climbedFloors(building, this.world.config.place.hallX)
    const isClimbed = (floor: number) => climbed.has(floor) || climbed.has(floor - 1)
    const isFree = (x: number, floor: number) =>
      !building.check({ type: 'buildRoom', room: type, x, floor }) && !this.isReserved(type, x, floor) && !this.disturbs(type, x, floor)
    const columns = this.columnsFor(type)
    const places = this.servedFloors(type, near).flatMap((floor) => columns.map((x) => ({ x, floor })))
    const place = places.find(({ x, floor }) => isFree(x, floor) && completesPair(this.simulation, type, x, floor)) ??
      places.find(({ x, floor }) => floor < this.top && !isClimbed(floor) && !isClimbed(floor + 1) && isFree(x, floor) && isFree(x, floor + 1))
    return place !== undefined && this.tryToBuild({ type: 'buildRoom', room: type, ...place }) !== 'refused'
  }

  private hasPlaceFor(type: RoomType): boolean {
    if (this.town) return this.planInTown(type) !== undefined
    const { building, config } = this.world
    const columns = this.columnsFor(type)
    return range(-config.place.basements, -1).some((floor) => columns.some((x) =>
      !building.check({ type: 'buildRoom', room: type, x, floor }) && !this.isReserved(type, x, floor)))
  }

  private tryToBuild(command: BuildCommand): Attempt {
    const { cost, error } = this.simulation.quote(command)
    if (error && error !== 'not-enough-money') return 'refused'
    if (cost > this.spendable) return 'too-expensive'
    return this.simulation.apply(command) ? 'refused' : 'built'
  }

  /** From the elevators outwards. */
  private columnsFor(type: RoomType): number[] {
    const { width, hallX } = this.world.config.place
    const roomWidth = ROOMS[type].width
    const center = hallX + ROOMS.hall.width / 2
    const walk = (x: number) => Math.abs(x + roomWidth / 2 - center)
    // Nobody works or sleeps below: only the walk to the elevators counts, and every cell is wanted.
    const reach = this.spots && roomSpec(type).floors === 'basement' ? this.layout.farReach : this.reach
    return range(0, width - roomWidth).filter((x) => walk(x) <= reach).sort((a, b) => walk(a) - walk(b))
  }

  /** Keeps the columns of the elevators, the places of the halls, of the block between two zones and of the great project free. */
  private isReserved(type: RoomType, x: number, floor: number): boolean {
    const { hallX } = this.world.config.place
    const { width } = ROOMS[type]
    const overlaps = (from: number, size: number) => x < from + size && from < x + width
    const levels = range(floor, floor + heightOf(type) - 1)
    if (this.spots && floor < 0) return this.isKeptBelow(x, width, floor)
    const isProject = roomSpec(type).use === 'project'
    const isHallFloor = levels.some((level) => (level > 0 && level % HALL_LEVEL_STEP === 0) || (!isProject && PROJECT_FLOORS.includes(level)))
    const isBlockFloor = this.style === 'stacker' && (levels.includes(ZONE_FLOORS - 1) || levels.includes(ZONE_FLOORS))
    const isForGreatPlace = this.spots && !(FEAT_ROOMS as readonly RoomType[]).includes(type) && levels.some((level) => GREAT_PLACES.floors.includes(level)) && FEAT_ROOMS.some((each) => this.count(each) === 0)
    return (isForGreatPlace && overlaps(GREAT_PLACES.x, GREAT_PLACES.width)) || this.layout.locals.some((column) => overlaps(column, SHAFTS.standard.width)) ||
      this.layout.express.some((column) => overlaps(column, SHAFTS.express.width)) || overlaps(this.layout.service, SHAFTS.service.width) ||
      (isHallFloor && overlaps(hallX, ROOMS.hall.width)) || ((isBlockFloor || levels.includes(0)) && overlaps(this.layout.secondHall, ROOMS.hall.width))
  }

  /** The express elevators stop at the ground floor: only the others, the foundations and the coolings to come need places below. */
  private isKeptBelow(x: number, width: number, floor: number): boolean {
    const { locals, service } = this.layout
    const { foundation, cooling } = this.spots!
    const overlaps = (from: number, size: number) => x < from + size && from < x + width
    const isKept = (spots: Spot[], size: number) => spots.some((spot) => (floor === spot.floor || floor === spot.floor + 1) && overlaps(spot.x, size))
    return [...locals, service].some((column) => overlaps(column, SHAFTS.standard.width)) ||
      isKept(foundation, ROOMS.foundation.width) || isKept(cooling.slice(0, this.aim.coolings), ROOMS.cooling.width)
  }

  /** Against something that stands or will stand: a hole too narrow for a car would be lost. */
  private isFlush(type: RoomType, x: number, floor: number): boolean {
    const isTaken = (from: number) => this.isReserved(type, from, floor) || !this.isFreeBelow(type, from, floor)
    return isTaken(x - 1) || isTaken(x + 1)
  }

  /** Would this room annoy a quiet neighbour, or be annoyed by a noisy one? */
  private disturbs(type: RoomType, x: number, floor: number): boolean {
    const { building } = this.world
    const isQuiet = roomSpec(type).noise === 'low'
    const { width } = ROOMS[type]
    const suffers = (quiet: RoomType) => roomSpec(quiet).income > 0
    if (isQuiet && !suffers(type)) return false
    const top = floor + heightOf(type) - 1
    return building.rooms.some((other: Room) => {
      const otherFloor = building.toFloor(other.level)
      // Most rooms are too far above or below: no need to know how tall they are.
      if (other.isDemolished || otherFloor - top > 1 || floor - otherFloor > TALLEST) return false
      const distance = Math.max(0, otherFloor - top, floor - (otherFloor + heightOf(other.type) - 1))
      if (distance > 1 || (roomSpec(other.type).noise === 'low') === isQuiet) return false
      if (!isQuiet && !suffers(other.type)) return false
      const margin = distance === 0 ? NOISE_MARGIN : 0
      return other.x < x + width + margin && other.x + ROOMS[other.type].width > x - margin
    })
  }

  /** The business tower keeps its first floors, the fastest to reach, for the offices and for the hostels, which no noise bothers. */
  private floorsFor(type: RoomType): number[] {
    const floors = this.usualFloors(type)
    const isLow = type === 'office' || type === 'headquarters' || type === 'hostel'
    if (this.vocation !== 'business' || this.top < ZONE_FLOORS || isLow || roomSpec(type).income === 0) return floors
    return [...floors.filter((floor) => floor >= ZONE_FLOORS || floor <= 0), ...floors.filter((floor) => floor > 0 && floor < ZONE_FLOORS && this.world.star === 5)]
  }

  private usualFloors(type: RoomType): number[] {
    const { floors, use, noise } = roomSpec(type)
    const quietFrom = Math.max(1, streetNoiseUpTo(this.world.config) + 1)
    /** The business tower keeps its basements for the cars, and everybody a basement that the foundations and the coolings need. */
    const below = this.spots || (this.vocation === 'business' && this.world.star >= 3 && use === 'client') ? [] : range(this.bottom, -1).reverse()
    const low = floors === 'above' ? [] : [0]
    if (floors === 'basement') return this.spots ? range(this.bottom, -1).reverse() : range(this.bottom, -1)
    if (type === 'hostel') return range(1, this.top)
    const isHome = HOMES.includes(type) || type === 'familyRoom'
    if ((use === 'hotel' && !isHome) || type === 'skyBar') return [...range(10, this.top), ...range(quietFrom, 9).reverse()]
    if (isHome) return [...range(quietFrom, this.top).reverse(), ...range(1, quietFrom - 1)]
    // Patients and works of art climb over the noise of the street.
    if (type === 'clinic' || type === 'museum') return [0, ...range(quietFrom, this.top), ...below, ...range(1, quietFrom - 1)]
    if (floors === 'above' && noise === 'low') return [...range(quietFrom, this.top), ...range(1, quietFrom - 1)]
    if (floors === 'above') return range(1, this.top)
    if (use === 'service' && type !== 'garden') return [...below.reverse(), 0, ...range(1, this.top)]
    if (type === 'garden') return range(1, this.top)
    return [...low, ...range(1, quietFrom - 1), ...below, ...range(quietFrom, this.top)]
  }

  /** Opens new floors: digs, raises the elevators of the zone, then opens the next zone with its hall. */
  private grow(): boolean {
    const { building, config, star } = this.world
    const { basements, floors } = config.place
    const { top, bottom } = this
    if (building.shafts.length === 0) {
      return this.tryToBuild({ type: 'buildShaft', kind: 'standard', x: this.layout.locals[0], bottom: -1, top: FOOT_FLOORS + 2, cars: 1 }) !== 'refused'
    }
    const zone = Math.floor(top / ZONE_FLOORS)
    const zoneTop = Math.min(floors - 1, (zone + 1) * ZONE_FLOORS - 1)
    const highest = highestFloor(this.world)
    const locals = building.shafts.filter((shaft) => !shaft.isDemolished && shaft.kind === 'standard' && building.toFloor(shaft.top) === top)
    if (top < zoneTop) {
      if (top < highest) return this.extendAll(locals, undefined, Math.min(zoneTop, highest, top + 4))
      return (!this.widens() && this.strengthen()) || this.fillUp()
    }
    if (!this.spots && bottom > -basements) {
      const first = building.shafts.filter((shaft) => shaft.kind === 'standard' && building.toFloor(shaft.bottom) === bottom)
      return this.extendAll(first, bottom - 1, undefined)
    }
    const hallFloor = zoneTop + 1
    if (hallFloor >= floors) return this.fillUp()
    if (star < SHAFTS.express.star) return this.style === 'stacker' && hallFloor === ZONE_FLOORS && this.openZoneOnFoot()
    return this.openZone(hallFloor)
  }

  /** Past the foundations that it expected, a tower first gets wider. */
  private widens(): boolean {
    return this.count('foundation') >= this.aim.foundations && this.reach < this.layout.farReach
  }

  /** The tower cannot grow any more: people walk farther. */
  private fillUp(): false {
    this.reach = this.layout.farReach
    return false
  }

  /** The stairs of a block, then an elevator that starts from its upper floor: neither a hall nor an express. */
  private openZoneOnFoot(): boolean {
    const { building, star } = this.world
    const { cost, costPerFloor, costPerCar } = SHAFTS.standard
    if (highestFloor(this.world) < ZONE_FLOORS + ZONE_START) return this.strengthen()
    if (this.spendable < worksPrice(cost + costPerFloor * 7 + costPerCar * 3 + 120_000, star)) return true
    const floors = [ZONE_FLOORS - 1, ZONE_FLOORS]
    const room = (type: RoomType, floor: number): BuildCommand => ({ type: 'buildRoom', room: type, x: this.layout.secondHall, floor })
    // Linked to another floor, the lower room would have no stairs to give.
    const type = STACKED_ROOMS.find((candidate) => isUnlocked(this.world, candidate) && ROOMS[candidate].width <= ROOMS.hall.width &&
      floors.every((floor) => !building.check(room(candidate, floor)) && !this.simulation.quote(room(candidate, floor)).link))
    if (!type) return false
    for (const floor of floors) this.simulation.apply(room(type, floor))
    return !this.simulation.apply({ type: 'buildShaft', kind: 'standard', x: this.layout.locals[0], bottom: ZONE_FLOORS, top: Math.min(highestFloor(this.world), ZONE_FLOORS + 6), cars: 3 })
  }

  private extendAll(shafts: Shaft[], bottom: number | undefined, top: number | undefined): boolean {
    const { building } = this.world
    if (this.spendable < worksPrice(40_000, this.world.star)) return true
    return shafts.map((shaft) => this.simulation.apply({
      type: 'resizeShaft', shaft: shaft.id, bottom: bottom ?? building.toFloor(shaft.bottom), top: top ?? building.toFloor(shaft.top),
    })).some((error) => !error)
  }

  private openZone(hallFloor: number): boolean {
    const { building, config } = this.world
    const { costPerFloor, cost, costPerCar } = SHAFTS.express
    if (highestFloor(this.world) < Math.min(config.place.floors - 1, hallFloor + ZONE_START)) return (!this.widens() && this.strengthen()) || this.fillUp()
    const works = ROOMS.hall.cost + cost + costPerFloor * hallFloor + costPerCar * 2 + 120_000
    const budget = worksPrice(works, this.world.star)
    if (this.spendable < budget) return true
    const express = building.shafts.filter((shaft) => !shaft.isDemolished && shaft.kind === 'express')
    if (express.length === 0) {
      this.simulation.apply({ type: 'buildShaft', kind: 'express', x: this.layout.express[0], bottom: 0, top: hallFloor, cars: 2 })
    } else this.extendAll(express, undefined, hallFloor)
    this.simulation.apply({ type: 'buildRoom', room: 'hall', x: config.place.hallX, floor: hallFloor })
    const top = Math.min(highestFloor(this.world), hallFloor + 6)
    return !this.simulation.apply({ type: 'buildShaft', kind: 'standard', x: this.layout.locals[0], bottom: hallFloor, top, cars: 3 })
  }
}

/** What still holds the tower back, for the logs of the balance runs. */
export function blockers(world: World): string {
  const conditions = world.star === 5 ? projectConditions(world) : starConditions(world)
  return conditions.filter(({ isDone }) => !isDone).map(({ name, value, goal, public: audience, room }) =>
    `${name}${audience ?? room ?? ''} ${value.toFixed(1)}/${goal}`).join(', ')
}

const peopleIn = (rooms: Room[]) => rooms.reduce((sum, { occupants }) => sum + occupants, 0)
const residentsIn = (rooms: Room[]) => peopleIn(rooms.filter(({ type }) => HOMES.includes(type)))
const residentsPerBakery = (rooms: Room[]) => residentsIn(rooms) / (1 + rooms.filter(({ type }) => type === 'bakery').length)

const peoplePerTableRoom = (rooms: Room[]) =>
  peopleIn(rooms) / (1 + rooms.filter(({ type }) => roomSpec(type).isFood).length)

const roomsPerJanitor = (rooms: Room[]) => rooms.filter(({ type }) => roomSpec(type).income > 0).length / (1 + rooms.filter(({ type }) => type === 'janitor').length)

function waitOf(shaft: Shaft): { minutes: number; boardings: number } {
  const half = shaft.slotWait.length / 2
  const sum = (values: Int32Array) => values.subarray(half).reduce((total, value) => total + value, 0)
  const boardings = sum(shaft.slotBoardings)
  return { minutes: boardings === 0 ? 0 : sum(shaft.slotWait) / boardings, boardings }
}
