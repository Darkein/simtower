import { FULL_MOOD, PARKING_PLACES, START_MONEY } from '../data/balance.ts'
import { PUBLICS, SHAFTS, roomSpec, type RoomType } from '../data/catalog.ts'
import { FIGURES, FIGURE_SPECS, STORY_STEPS } from '../data/figures.ts'
import { PLACES, SUN_HOURS, coolingGroupOf, type Place, type PlaceId } from '../data/places.ts'
import { PAY_CHANGE_HOUR } from '../data/staff.ts'
import type { Room } from './building.ts'
import { closeDay } from './closeDay.ts'
import { callContractor, runContractors } from './contractor.ts'
import { coolingOf, coolingWith, coolnessFromSunrise, forgetCooling, isKeptAway, setCoolingFirst, startSunnyDay, type ByGroup } from './cooling.ts'
import type { BuildCommand, BuiltTarget, Command, CommandError, Quote, ResizeCommand, Target } from './commands.ts'
import { closestClientRoom, countRefusal, findClientRoom, hasFreeSeat, isAttended, isRentalOccupant, openRoom, planDay, sendAway } from './demand.ts'
import { canTakeLoan, clientIncome, earn, refundFor, spend, takeLoan, worksPrice } from './economy.ts'
import { settleFigures } from './figures.ts'
import { highestFloor, holdsTower } from './foundations.ts'
import { answerGuide, runGuide, seeSight, startGuide, takeBackSteps } from './guide.ts'
import { isInLine, isNewcomer, joinLine, receive } from './hall.ts'
import { hashBuffers } from './hash.ts'
import { maybeReview, moodFactors, moodFrom, waitPenalty, type MoodFactor } from './moods.ts'
import { DEFAULT_MAX_PEOPLE, NOBODY, OUTSIDE_ROOM, Parking, PersonState, Phase, Role, isInvited, isStaff } from './people.ts'
import { availablePolicies, isUnlocked, reachableRooms } from './progress.ts'
import { REQUEST_CHECK_MINUTES, answerRequest, cancelRequests, closeRooms, runRequests } from './requests.ts'
import { plainState } from './save.ts'
import { Router } from './routing.ts'
import { demolishHeap, describeTouched, layRubble, touchedBy } from './rubble.ts'
import type { Shaft } from './shaft.ts'
import { showEnd, teamOf } from './shifts.ts'
import { adoptStaff, directStaff, hireStaff, onStaffOut, setTeam, startTask } from './staff.ts'
import { runStrikes } from './strikes.ts'
import { surveyRooms } from './survey.ts'
import { DAYS_PER_CYCLE, NEVER, TICKS_PER_DAY, at, dayOf, isWeekend, timeOfDay } from './time.ts'
import { applyPays, newStaffing, setPay } from './trades.ts'
import { Traffic, type TrafficListener } from './traffic.ts'
import { runWear } from './wear.ts'
import { isStormy, planStorms } from './weather.ts'
import { World, type WorldConfig } from './world.ts'

const LUNCH_OUT_PERCENT = 70
const OUTING_PERCENT = 60
const DINNER_PERCENT = 60
const SECOND_VISIT_PERCENT = 25
/** For the whole audience to get up. */
const SHOW_EXIT_MINUTES = 5
const PLANNING_TIME = at(6)
const PAY_CHANGE_TIME = at(PAY_CHANGE_HOUR)
const REVIEW_TIME = at(22)
const GUIDE_CHECK_MINUTES = 5
/** An elevator is often pulled while the time runs: a mistake can still be undone for a while. */
const RESIZE_UNDO_MINUTES = 120
/** Odette stands at the reception of the hall. */
const ODETTE_FIGURE = FIGURES.indexOf('odette') + 1
/** The first hall is always the first room. Any other one may go. */
const ENTRANCE = 0
const CAR_OWNERS = ['executive', 'family']

/** The rooms and the elevators that stand before the player comes. */
const startOf = ({ outlines = [] }: Place): BuildCommand[] => outlines.flatMap(({ rooms = [], shafts = [] }) => [
  ...rooms.map((room) => ({ type: 'buildRoom', ...room }) as const), ...shafts.map((shaft) => ({ type: 'buildShaft', ...shaft }) as const),
])

export const defaultConfig = (seed: number, place: PlaceId = 'city'): WorldConfig => ({
  place: PLACES[place], seed, maxPeople: DEFAULT_MAX_PEOPLE, money: START_MONEY, star: 1, demandPercent: 100, hasTutorial: true,
})

export class Simulation implements TrafficListener {
  readonly world: World
  private readonly traffic: Traffic
  private surveyedVersion = -1
  private hasNewRooms = false
  /** Counted once per change of the building: too long for each car. */
  private parkingPlaces = 0

  constructor(world: World) {
    this.world = world
    this.traffic = new Traffic(world, this)
  }

  /** A new game: only the entrance, and what the place has from the start. */
  static create(config: WorldConfig): Simulation {
    const simulation = new Simulation(new World(config))
    const { world } = simulation
    world.building.build({ type: 'buildRoom', room: 'hall', x: config.place.hallX, floor: 0 }, world.tick)
    for (const command of startOf(config.place)) {
      const error = world.building.check(command)
      if (error) throw new Error(`${config.place.id}: ${error} ${JSON.stringify(command)}`)
      world.building.build(command, world.tick)
    }
    layRubble(world)
    simulation.traffic.refreshRoutes()
    const odette = world.addPerson(Role.Figure, PUBLICS.indexOf('retiree'), 0)
    world.people.figure[odette] = ODETTE_FIGURE
    simulation.seatOdette(odette)
    world.staffing = newStaffing(0)
    world.figures = FIGURES.map((name) => ({ name, step: 0, nextStepAt: FIGURE_SPECS[name].day * TICKS_PER_DAY, person: NOBODY }))
    world.figures[0].person = odette
    if (config.hasTutorial) startGuide(world)
    else {
      world.figures[0].step = STORY_STEPS
      world.bonuses.push('odette')
    }
    planStorms(world)
    runRequests(world, simulation.traffic)
    return simulation
  }

  private seatOdette(odette: number): void {
    const { people, building } = this.world
    people.actAt(odette, NEVER)
    this.traffic.place(odette, building.rooms[0])
  }

  /** A game saved before the staff was paid. Only once its checksum is checked: this changes it. */
  adopt(): void {
    const { world } = this
    if (world.staffing) return
    adoptStaff(world, this.traffic)
    // She used to leave at the first minute.
    const { people, figures } = world
    const { person: odette } = figures[0]
    if (people.figure[odette] === ODETTE_FIGURE && people.state[odette] === PersonState.Outside) this.seatOdette(odette)
  }

  get tick(): number {
    return this.world.tick
  }

  step(): void {
    const { world } = this
    this.adopt()
    world.tick++
    this.refresh()
    this.openNewRooms()
    const time = timeOfDay(world.tick)
    if (time === 0) closeDay(world)
    if (time === SUN_HOURS.rise) startSunnyDay(world)
    if (time === PAY_CHANGE_TIME) applyPays(world)
    if (time % REQUEST_CHECK_MINUTES === 0) runStrikes(world)
    if (time === PLANNING_TIME) {
      planDay(world)
      settleFigures(world)
    }
    if (time === REVIEW_TIME) this.concludeDays()
    if (time % REQUEST_CHECK_MINUTES === 0) {
      runContractors(world)
      runWear(world, this.traffic)
      // Breakdowns and leaks only start or end above and below: the requests must not read the cold of before, which the display may have asked for.
      forgetCooling(world)
      runRequests(world, this.traffic)
      forgetCooling(world)
      hireStaff(world)
    }
    if (time % GUIDE_CHECK_MINUTES === 0) runGuide(world)
    this.traffic.step()
  }

  hash(): string {
    const { people, building, rng } = this.world
    const plain = new TextEncoder().encode(JSON.stringify(plainState(this.world)))
    return hashBuffers([
      plain, rng.state, building.slabStart, building.slabEnd,
      ...typedArrays(people), ...building.shafts.flatMap((shaft) => typedArrays(shaft)),
    ])
  }

  /** What a construction would cost, or why it is refused. */
  quote(command: BuildCommand | ResizeCommand): Quote {
    if (command.type === 'resizeShaft') return this.quoteResize(command)
    const { building } = this.world
    const refusal = this.isLocked(command) ? 'locked' : (building.check(command) ?? this.checkGround(building.topFloorOf(command)))
    if (refusal) return { cost: 0, error: refusal, cutOffRooms: 0 }
    const cost = worksPrice(building.cost(command), this.world.star)
    const error = cost > this.world.money ? 'not-enough-money' : undefined
    const space = this.describeSpace(command)
    if (command.type !== 'buildRoom') return { cost, error, cutOffRooms: 0, ...space }
    const level = building.toLevel(command.floor)
    // Asked before the trial: the router keeps the routes that it finds.
    const isReached = this.traffic.router.isReachable({ type: command.room, x: command.x, level })
    // The stairs of its block may be the only way to it.
    const { link, answer: isReachable } = building.tryRoom(command.room, command.x, level, (room) => isReached || (building.blockOf(room).length > 1 && new Router(building).isReachable(room)))
    const touched = describeTouched(this.world, { type: command.room, touched: touchedBy(this.world, { type: command.room, x: command.x, level }) })
    return { cost, error, cutOffRooms: isReachable ? 0 : 1, link, ...space, ...(touched && { touched }), ...this.describeCoolness(command.room, isReachable) }
  }

  /** Does the ground carry this floor? */
  private checkGround(topFloor: number): CommandError | undefined {
    return topFloor > highestFloor(this.world) ? 'needs-foundation' : undefined
  }

  /** The place left, where it is counted. */
  private describeSpace(command: BuildCommand): Pick<Quote, 'basementCellsLeft' | 'cellsLeft'> {
    const { building, config } = this.world
    const cellsLeft = building.freeCellsAround(command)
    if (cellsLeft !== undefined) return { cellsLeft }
    const isBelow = command.type === 'buildShaft' ? command.bottom < 0 : command.type === 'buildRoom' && command.floor < 0
    return config.place.foundations && isBelow ? { basementCellsLeft: building.freeCellsUnderground(command) } : {}
  }

  private describeCoolness(type: RoomType, isReachable: boolean): Pick<Quote, 'coolness' | 'coolnessChange' | 'fromSunrise'> {
    const { world } = this
    const group = coolingGroupOf(type)
    if (!world.config.place.heat || !(group || type === 'cooling')) return {}
    this.refresh()
    const describe = (before: ByGroup, after: ByGroup) => (group ? { coolness: after[group] } : { coolnessChange: { before, after } })
    const built = coolingWith(world, type, isReachable)
    const [before, after] = [coolnessFromSunrise(world), coolnessFromSunrise(world, built)]
    return { ...describe(coolingOf(world).coolness, built.coolness), ...(before && after && { fromSunrise: describe(before, after) }) }
  }

  private quoteResize({ shaft: id, bottom: bottomFloor, top: topFloor }: ResizeCommand): Quote {
    const { building, star, money } = this.world
    const shaft = building.shafts[id]
    if (!shaft || shaft.isDemolished) return { cost: 0, error: 'invalid-target', cutOffRooms: 0 }
    const bottom = building.toLevel(bottomFloor)
    const top = building.toLevel(topFloor)
    const error = building.checkResize(shaft, bottom, top) ?? this.checkGround(topFloor)
    if (error) return { cost: 0, error, cutOffRooms: 0 }
    const { added, removed } = building.resizeValues(shaft, bottom, top)
    const cost = worksPrice(added, star) - refundFor(removed)
    const isTooExpensive = cost > 0 && cost > money
    return { cost, error: isTooExpensive ? 'not-enough-money' : undefined, cutOffRooms: this.countCutOffRooms(shaft, bottom, top), ...this.describeStretch(shaft, bottom, top) }
  }

  /** Under the ground, only when the lower end moves there. */
  private describeStretch({ kind, x, bottom: before, top: topBefore }: Shaft, bottom: number, top: number): Pick<Quote, 'basementCellsLeft' | 'cellsLeft'> {
    const { building, config } = this.world
    const free = building.freeCellsOf(x)
    if (free !== undefined) return { cellsLeft: free - (top - bottom - topBefore + before) * SHAFTS[kind].width }
    const floorsUnder = (level: number) => Math.max(0, building.groundLevel - level)
    const added = floorsUnder(bottom) - floorsUnder(before)
    return config.place.foundations && added !== 0 ? { basementCellsLeft: building.freeCellsUnderground() - added * SHAFTS[kind].width } : {}
  }

  /** Rooms that can be reached now, but not if this shaft no longer served the floors out of these ends. */
  private countCutOffRooms(shaft: Shaft, bottom: number, top: number): number {
    if (bottom <= shaft.bottom && top >= shaft.top) return 0
    const { building } = this.world
    const reachable = building.rooms.filter((room) => !room.isDemolished && this.traffic.router.isReachable(room))
    const served = shaft.served.slice()
    shaft.served.fill(0, 0, bottom)
    shaft.served.fill(0, top + 1)
    const routerAfter = new Router(building)
    const cutOff = reachable.filter((room) => !routerAfter.isReachable(room))
    shaft.served.set(served)
    return cutOff.length
  }

  apply(command: Command): CommandError | undefined {
    const error = this.execute(command)
    if (!error && this.world.guide) {
      this.refresh()
      runGuide(this.world)
    }
    return error
  }

  private execute(command: Command): CommandError | undefined {
    const { world } = this
    const { building } = world
    switch (command.type) {
      case 'buildRoom':
      case 'buildShaft':
      case 'buildStairs':
        return this.build(command)
      case 'resizeShaft':
        return this.resizeShaft(command)
      case 'configureShaft':
        return this.configureShaft(command)
      case 'demolish':
        return this.demolish(command.target)
      case 'undo':
        return this.undo()
      case 'setPrice': {
        const room = building.rooms[command.room]
        if (!room || room.isDemolished || roomSpec(room.type).income === 0) return 'invalid-target'
        // The walls and the stairs of a block depend on the prices.
        building.setPrice(room, command.price)
        this.traffic.refreshRoutes()
        return undefined
      }
      case 'takeLoan':
        if (!canTakeLoan(world)) return 'unavailable'
        takeLoan(world)
        return undefined
      case 'relax':
        if (!world.config.isDemanding) return 'unavailable'
        world.config = { ...world.config, isDemanding: false }
        // The noise of the street changes, although the building does not.
        this.surveyedVersion = -1
        this.refresh()
        return undefined
      case 'setCoolingFirst':
        return setCoolingFirst(world, command.group) ? undefined : 'unavailable'
      case 'setPay':
        return setPay(world, command.trade, command.pay) ? undefined : 'unavailable'
      case 'setTeam':
        return setTeam(world, command.room, command.size) ? undefined : 'invalid-target'
      case 'callContractor':
        return callContractor(world, command.target)
      case 'choosePolicy':
        if (!availablePolicies(world).includes(command.policy)) return 'unavailable'
        world.policies.push(command.policy)
        return undefined
      case 'answerRequest':
        return answerRequest(world, command.request, command.accept) ? undefined : 'unavailable'
      case 'guide':
        return answerGuide(world, command.action) ? undefined : 'unavailable'
      case 'seeSight':
        seeSight(world, command.sight)
        return undefined
    }
  }

  private isLocked(command: BuildCommand): boolean {
    if (command.type === 'buildRoom') return !isUnlocked(this.world, command.room)
    return command.type === 'buildShaft' && SHAFTS[command.kind].star > this.world.star
  }

  private build(command: BuildCommand): CommandError | undefined {
    const { world } = this
    const { building } = world
    const { cost, error } = this.quote(command)
    if (error) return error
    const moneyBefore = world.money
    const slabStart = building.slabStart.slice()
    const slabEnd = building.slabEnd.slice()
    const target = building.build(command, world.tick)
    // The new room may be on a floor without power.
    for (const request of world.requests) if (request.template === 'powerCut') closeRooms(world, request)
    spend(world, 'construction', cost)
    world.lastBuild = { target, tick: world.tick, cost, moneyBefore, slabStart, slabEnd }
    world.events.push({ type: 'built' })
    this.traffic.refreshRoutes()
    return undefined
  }

  private resizeShaft(command: ResizeCommand): CommandError | undefined {
    const { world } = this
    const { building } = world
    const { cost, error } = this.quoteResize(command)
    if (error) return error
    const shaft = building.shafts[command.shaft]
    const { bottom, top, skippedLevels } = shaft
    const before = { moneyBefore: world.money, slabStart: building.slabStart.slice(), slabEnd: building.slabEnd.slice() }
    this.traffic.resizeShaft(shaft, building.toLevel(command.bottom), building.toLevel(command.top))
    spend(world, 'construction', cost)
    const lostSkips = skippedLevels.filter((level) => !shaft.skippedLevels.includes(level))
    world.lastBuild = { target: { kind: 'shaft', id: shaft.id }, tick: world.tick, cost, ...before, resizedFrom: { bottom, top, lostSkips } }
    world.events.push({ type: cost < 0 ? 'demolished' : 'built' })
    return undefined
  }

  private configureShaft(command: Extract<Command, { type: 'configureShaft' }>): CommandError | undefined {
    const { world } = this
    const shaft = world.building.shafts[command.shaft]
    if (!shaft || shaft.isDemolished) return 'invalid-target'
    const { cars, skippedFloors, priorities } = command
    if (cars !== undefined && (cars < 1 || cars > shaft.maxCars)) return 'invalid-shaft'
    // Selling the broken car would repair the elevator at once.
    if (cars !== undefined && cars < shaft.carCount && cars <= shaft.brokenCars) return 'unavailable'
    const addedValue = ((cars ?? shaft.carCount) - shaft.carCount) * SHAFTS[shaft.kind].costPerCar
    const cost = addedValue < 0 ? -refundFor(-addedValue) : worksPrice(addedValue, world.star)
    if (cost > 0 && cost > world.money) return 'not-enough-money'
    if (cost !== 0) {
      spend(world, 'construction', cost)
      world.lastBuild = undefined
    }
    if (priorities) shaft.priorities = priorities
    if (cars === undefined && !skippedFloors) return undefined
    this.traffic.releasePassengers(shaft, cars ?? shaft.carCount, () => {
      if (cars !== undefined) {
        shaft.carLevel.fill(shaft.bottom, shaft.carCount, Math.max(cars, shaft.carCount))
        shaft.carCount = cars
      }
      if (skippedFloors) shaft.skippedLevels = skippedFloors.map((floor) => world.building.toLevel(floor))
      world.building.refreshServedLevels(shaft)
      world.building.version++
    })
    return undefined
  }

  private demolish(target: Target): CommandError | undefined {
    const { world } = this
    if (target.kind === 'heap') {
      const error = demolishHeap(world, target.id)
      if (!error) world.lastBuild = undefined
      return error
    }
    if (!this.isDemolishable(target)) return 'invalid-target'
    if (target.kind === 'room' && holdsTower(world, world.building.rooms[target.id])) return 'holds-tower'
    const refund = refundFor(world.building.valueOf(target))
    this.remove(target)
    spend(world, 'construction', -refund)
    world.lastBuild = undefined
    world.events.push({ type: 'demolished' })
    return undefined
  }

  private isDemolishable({ kind, id }: BuiltTarget): boolean {
    const { building } = this.world
    if (kind === 'shaft') return building.shafts[id]?.isDemolished === false
    if (kind === 'stairs') return building.stairs[id]?.isDemolished === false
    return id !== ENTRANCE && building.rooms[id]?.isDemolished === false
  }

  /** In pause only, except for the ends of an elevator. */
  get undoable(): 'in-pause' | 'any-time' | undefined {
    const { lastBuild, tick } = this.world
    if (lastBuild?.resizedFrom) return tick - lastBuild.tick <= RESIZE_UNDO_MINUTES ? 'any-time' : undefined
    return lastBuild?.tick === tick ? 'in-pause' : undefined
  }

  private undo(): CommandError | undefined {
    const { world } = this
    const { lastBuild, building } = world
    if (!lastBuild || !this.undoable) return 'nothing-to-undo'
    const { target, cost, moneyBefore, resizedFrom } = lastBuild
    const isRefundSpent = cost < 0 && world.money + cost < Math.min(0, moneyBefore)
    if (isRefundSpent) return 'not-enough-money'
    if (resizedFrom) this.restoreShaft(building.shafts[target.id], resizedFrom)
    else this.remove(target)
    building.slabStart.set(lastBuild.slabStart)
    building.slabEnd.set(lastBuild.slabEnd)
    spend(world, 'construction', -cost)
    if (lastBuild.guide) takeBackSteps(world, lastBuild.guide)
    world.lastBuild = undefined
    world.events.push({ type: cost < 0 ? 'built' : 'demolished' })
    return undefined
  }

  /** The floors it no longer skipped are skipped again. */
  private restoreShaft(shaft: Shaft, { bottom, top, lostSkips }: { bottom: number; top: number; lostSkips: number[] }): void {
    this.traffic.resizeShaft(shaft, bottom, top)
    if (lostSkips.length === 0) return
    shaft.skippedLevels.push(...lostSkips)
    this.world.building.refreshServedLevels(shaft)
    this.traffic.refreshRoutes()
  }

  /** Demolishes an item and sends away the people who depend on it. */
  private remove(target: BuiltTarget): void {
    const { building, people } = this.world
    if (target.kind === 'shaft') {
      this.traffic.releasePassengers(building.shafts[target.id], 0, () => building.demolish(target))
      cancelRequests(this.world, ({ shaft }) => shaft === target.id)
    } else {
      if (target.kind === 'room') {
        for (let person = 0; person < people.count; person++) {
          if (people.state[person] === PersonState.Free) continue
          const isTheirs = people.home[person] === target.id
          if (isTheirs && people.role[person] !== Role.Leaving && !isStaff(people.role[person])) sendAway(this.world, person)
          else if ((isTheirs && isStaff(people.role[person])) || (people.destination[person] === target.id && people.state[person] === PersonState.InRoom)) {
            people.actAt(person, this.world.tick)
          }
        }
        cancelRequests(this.world, ({ room }) => room === target.id)
      }
      building.demolish(target)
      this.traffic.refreshRoutes()
    }
  }

  /** Updates the surroundings of the rooms after a change. Safe to call at any time, even in pause. */
  refresh(): void {
    const { building } = this.world
    if (this.surveyedVersion === building.version) return
    surveyRooms(this.world, this.traffic.router)
    this.parkingPlaces = reachableRooms(this.world, 'parking').length * PARKING_PLACES
    forgetCooling(this.world)
    this.surveyedVersion = building.version
    this.hasNewRooms = true
  }

  private openNewRooms(): void {
    if (!this.hasNewRooms) return
    this.hasNewRooms = false
    const { building } = this.world
    for (const room of building.rooms) {
      // A room with a team opens when the first of them comes in.
      if (room.builtAt === -1 || room.isDemolished || !room.isReachable || teamOf(building, room)) continue
      room.builtAt = -1
      openRoom(this.world, room)
    }
  }

  onDepartureDue(person: number): void {
    const { people } = this.world
    if (isStaff(people.role[person])) {
      directStaff(this.world, this.traffic, person)
      return
    }
    const isEntering = people.state[person] === PersonState.Outside
    if (isEntering && people.role[person] === Role.Visitor && this.isLostToHeat(person)) {
      people.remove(person)
      return
    }
    if (isEntering && people.role[person] !== Role.Leaving) this.parkCar(person)
    const destination = this.nextDestination(person)
    if (isEntering && destination === OUTSIDE_ROOM) this.onLeftTower(person)
    else this.traffic.sendTo(person, destination)
  }

  /** A room that would not have let them in loses nobody to the heat. */
  private isLostToHeat(person: number): boolean {
    const { world } = this
    const room = world.building.rooms[world.people.home[person]]
    return this.isServing(room) && isKeptAway(world, room, !isInvited(world.people, person))
  }

  private isServing(room: Room): boolean {
    return !room.isDemolished && room.closedUntil <= this.world.tick && isAttended(this.world, room)
  }

  private parkCar(person: number): void {
    const { world } = this
    const { people } = world
    if (!CAR_OWNERS.includes(PUBLICS[people.public[person]]) || people.parking[person] === Parking.Parked) return
    const isExpected = world.config.place.cars && isUnlocked(world, 'parking')
    people.parking[person] = isExpected ? Parking.InVain : Parking.None
    if (world.parkedCars >= this.parkingPlaces) return
    people.parking[person] = Parking.Parked
    world.parkedCars++
  }

  private nextDestination(person: number): number {
    const { world } = this
    const { people, rng, building } = world
    const { phase } = people
    const home = people.home[person]
    if (isNewcomer(people, person)) {
      const hall = isInLine(people, person) ? building.rooms[people.destination[person]] : undefined
      if (!hall || hall.isDemolished) return joinLine(world, person)
      receive(world, person, hall)
    }
    switch (people.role[person]) {
      case Role.Employee: {
        if (phase[person] === Phase.Home) {
          phase[person] = Phase.Out
          return this.orHome(findClientRoom(world, people.level[person], true), person)
        }
        if (phase[person] === Phase.Afternoon) return OUTSIDE_ROOM
        phase[person] = phase[person] === Phase.Away ? Phase.Home : Phase.Afternoon
        return home
      }
      case Role.Resident:
        if (phase[person] === Phase.Home) {
          phase[person] = Phase.Out
          const visit = rng.chance(OUTING_PERCENT) ? findClientRoom(world, people.level[person], false) : OUTSIDE_ROOM
          return visit
        }
        phase[person] = Phase.Home
        return home
      case Role.Guest:
        if (phase[person] === Phase.Leaving) return OUTSIDE_ROOM
        if (phase[person] === Phase.Home) {
          phase[person] = Phase.Out
          return this.orHome(findClientRoom(world, people.level[person], true), person)
        }
        if (phase[person] === Phase.Away) {
          phase[person] = Phase.Home
          building.rooms[home].occupants++
        } else phase[person] = Phase.Afternoon
        return home
      case Role.Visitor: {
        if (phase[person] === Phase.Leaving) return OUTSIDE_ROOM
        if (phase[person] === Phase.Out) {
          phase[person] = Phase.Leaving
          return findClientRoom(world, people.level[person], false)
        }
        const target = building.rooms[home]
        if (!this.isServing(target)) return OUTSIDE_ROOM
        if (!hasFreeSeat(world, target) && !this.findOtherSeat(person, target)) return OUTSIDE_ROOM
        phase[person] = rng.chance(SECOND_VISIT_PERCENT) ? Phase.Out : Phase.Leaving
        return people.home[person]
      }
      default:
        return OUTSIDE_ROOM
    }
  }

  /** A visitor whose room is full tries another one of the same type, or leaves a little disappointed. */
  private findOtherSeat(person: number, full: Room): boolean {
    const { world } = this
    const other = closestClientRoom(world, full.level, (type) => type === full.type)
    if (other && hasFreeSeat(world, other)) {
      other.bookedToday++
      world.people.home[person] = other.id
      return true
    }
    countRefusal(full)
    const factors: MoodFactor[] = [{ cause: 'full', points: FULL_MOOD }]
    maybeReview(world, person, full, moodFrom(factors), factors)
    return false
  }

  /** People who find no free table go back to their room. */
  private orHome(room: number, person: number): number {
    if (room !== OUTSIDE_ROOM) return room
    this.world.people.phase[person] = Phase.Afternoon
    return this.world.people.home[person]
  }

  onArrived(person: number, room: Room | undefined): void {
    const { world } = this
    const { people, tick } = world
    const role = people.role[person]
    if (isStaff(role) || !room) {
      startTask(world, person, room)
      return
    }
    // Their turn was fixed at the door.
    if (isInLine(people, person)) return
    this.recordTrip(person)
    if (roomSpec(room.type).use === 'client' && role !== Role.Leaving) this.serveClient(room, role)
    if (role === Role.Employee) this.planEmployee(person, room)
    else if (role === Role.Resident) {
      const isHome = room.id === people.home[person]
      people.actAt(person, isHome ? this.nextOuting() : this.endOfVisit(room))
    } else if (role === Role.Guest) this.planGuest(person, room)
    else people.actAt(person, role === Role.Leaving ? tick : this.endOfVisit(room, [120, 200]))
  }

  /** When somebody who has just come in leaves. A show keeps everybody until its end, and nobody once it is over. */
  private endOfVisit({ type }: Room, usual: readonly [number, number] = [20, 40]): number {
    const { rng, tick } = this.world
    const { showMinutes, stayMinutes = usual } = roomSpec(type)
    return showMinutes ? (showEnd(type, tick) ?? tick) + rng.between(1, SHOW_EXIT_MINUTES) : tick + rng.between(...stayMinutes)
  }

  /** During a storm, those who live here spend twice as much on the spot. */
  private serveClient(room: Room, role: number): void {
    const spending = isStormy(this.world) && role !== Role.Visitor ? 2 : 1
    room.clientsToday++
    this.world.establishmentOf(room).attendance[0]++
    earn(this.world, 'clients', clientIncome(this.world, room) * spending, room)
  }

  private planEmployee(person: number, room: Room): void {
    const { people, rng, tick } = this.world
    const dayStart = dayOf(tick) * TICKS_PER_DAY
    if (room.id !== people.home[person]) {
      people.actAt(person, this.endOfVisit(room))
      return
    }
    const lunch = dayStart + rng.between(at(12), at(13, 30))
    const eatsOut = people.phase[person] === Phase.Home && lunch > tick && rng.chance(LUNCH_OUT_PERCENT)
    if (eatsOut) {
      people.actAt(person, lunch)
      return
    }
    people.phase[person] = Phase.Afternoon
    people.actAt(person, Math.max(tick + 1, dayStart + rng.between(at(17), at(19))))
  }

  private planGuest(person: number, room: Room): void {
    const { world } = this
    const { people, rng, tick } = world
    const { phase } = people
    if (room.id !== people.home[person]) {
      people.actAt(person, this.endOfVisit(room))
      return
    }
    if (phase[person] === Phase.Home) {
      world.establishmentOf(room).attendance[0]++
      earn(world, 'hotel', clientIncome(world, room), room)
      const dinner = dayOf(tick) * TICKS_PER_DAY + rng.between(at(19), at(20, 30))
      if (dinner > tick && rng.chance(DINNER_PERCENT)) {
        people.actAt(person, dinner)
        return
      }
    }
    phase[person] = Phase.Leaving
    people.actAt(person, (dayOf(tick) + 1) * TICKS_PER_DAY + rng.between(at(7, 30), at(10, 30)))
  }

  /** Residents go out once in the day, then come back for the night. */
  private nextOuting(): number {
    const { rng, tick } = this.world
    const day = dayOf(tick) + (timeOfDay(tick) < at(9) ? 0 : 1)
    return day * TICKS_PER_DAY + rng.between(at(9), at(17))
  }

  private recordTrip(person: number): void {
    const { people, tick } = this.world
    people.waitPenalty[person] += waitPenalty(people.tripOverwait[person])
    people.longestWait[person] = Math.max(people.longestWait[person], people.tripWait[person])
    people.longestTrip[person] = Math.max(people.longestTrip[person], tick - people.tripStart[person])
    people.longestWalk[person] = Math.max(people.longestWalk[person], people.tripWalk[person])
  }

  onLeftTower(person: number): void {
    const { world } = this
    const { people, tick, rng } = world
    if (isStaff(people.role[person])) {
      onStaffOut(world, person)
      return
    }
    if (people.parking[person] === Parking.Parked) {
      people.parking[person] = Parking.UsedToday
      world.parkedCars--
    }
    const role = people.role[person]
    const hasEntered = people.phase[person] !== Phase.Away
    if (role === Role.Visitor || role === Role.Leaving || role === Role.Guest) {
      const room = world.building.rooms[people.home[person]]
      if (role !== Role.Leaving && hasEntered && !room.isDemolished) this.concludeStay(person, room)
      if (role === Role.Visitor && hasEntered) world.visitorsToday++
      if (role === Role.Guest && hasEntered) sendAway(world, person)
      else people.remove(person)
      return
    }
    this.recordTrip(person)
    people.phase[person] = Phase.Away
    if (role === Role.Employee) {
      let day = dayOf(tick) + 1
      if (isWeekend(day)) day++
      people.actAt(person, day * TICKS_PER_DAY + rng.between(at(7, 30), at(10)))
    } else {
      people.actAt(person, tick + rng.between(60, 180))
    }
  }

  private concludeStay(person: number, room: Room): void {
    const { world } = this
    const factors = moodFactors(world, person, room)
    const mood = moodFrom(factors)
    world.people.mood[person] = mood
    maybeReview(world, person, room, mood, factors)
  }

  /** Every evening, tenants sum up their day. Each of them may review once per cycle. */
  private concludeDays(): void {
    const { world } = this
    const { people, tick } = world
    const day = dayOf(tick)
    for (let person = 0; person < people.count; person++) {
      const role = people.role[person]
      const isAway = role === Role.Employee && isWeekend(day)
      if (people.state[person] === PersonState.Free || !isRentalOccupant(role) || isAway) continue
      const room = world.building.rooms[people.home[person]]
      const factors = moodFactors(world, person, room)
      people.mood[person] = moodFrom(factors)
      people.moodSum[person] += people.mood[person]
      people.moodDays[person]++
      people.resetDay(person)
      if ((day + person) % DAYS_PER_CYCLE !== 0) continue
      maybeReview(world, person, room, Math.round(people.moodSum[person] / people.moodDays[person]), factors)
      people.moodSum[person] = 0
      people.moodDays[person] = 0
    }
  }
}

const typedArrays = (owner: object) => Object.values(owner).filter((value): value is Uint8Array => ArrayBuffer.isView(value))
