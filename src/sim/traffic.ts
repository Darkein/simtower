import { MOOD } from '../data/balance.ts'
import { ROOMS, STAIRS } from '../data/catalog.ts'
import type { Room } from './building.ts'
import { doorAt, nearestOutline, wallsOf } from './outlines.ts'
import { MAX_LEGS, NOBODY, OUTSIDE_ROOM, PersonState, UNITS_PER_CELL, isStaff, shaftOfDestination } from './people.ts'
import { Router, WALK_UNITS_PER_TICK } from './routing.ts'
import { DOWN, UP, callIndex, type Shaft } from './shaft.ts'
import { StaffPhase } from './tasks.ts'
import { NEVER, slotIndex } from './time.ts'
import type { World } from './world.ts'

const ROOM_EDGE_UNITS = 2
const QUEUE_SPACING_UNITS = 2
const MAX_QUEUE_SLOTS = 24

export interface TrafficListener {
  /** The planned time to go somewhere has come. Must call sendTo() or remove the person. */
  onDepartureDue(person: number): void
  /** In a room, or beside the broken elevator that a technician comes to repair. */
  onArrived(person: number, room: Room | undefined): void
  onLeftTower(person: number): void
}

/** Moves people and elevator cars, without knowing why they travel. */
export class Traffic {
  readonly router: Router
  private readonly world: World
  private readonly listener: TrafficListener
  private entranceX = 0

  constructor(world: World, listener: TrafficListener) {
    this.world = world
    this.listener = listener
    this.router = new Router(world.building)
    this.refreshRoutes()
  }

  refreshRoutes(): void {
    this.entranceX = this.world.building.entranceX * UNITS_PER_CELL
    this.router.reset()
  }

  step(): void {
    this.movePeople()
    for (const shaft of this.world.building.shafts) this.moveCars(shaft)
  }

  /** The door of the building that holds this place, both in units. */
  private doorNear(x: number): number {
    const door = doorAt(this.world.building, x / UNITS_PER_CELL)
    return door === undefined ? this.entranceX : door * UNITS_PER_CELL
  }

  /** Starts a new trip to a room, or out of the tower with OUTSIDE_ROOM. */
  sendTo(person: number, destination: number): void {
    const { people, building } = this.world
    if (people.state[person] === PersonState.InRoom) this.countInside(person, -1)
    people.destination[person] = destination
    this.countComing(person, 1)
    people.tripStart[person] = this.world.tick
    people.tripWait[person] = 0
    people.tripOverwait[person] = 0
    people.tripWalk[person] = 0
    if (people.state[person] === PersonState.Outside) {
      people.level[person] = building.groundLevel
      people.x[person] = this.doorNear(this.destinationX(person))
    }
    this.continueTrip(person, MAX_LEGS)
  }

  /** Puts a person straight into a room, without a trip. */
  place(person: number, room: Room): void {
    const { people } = this.world
    people.destination[person] = room.id
    people.level[person] = room.level
    people.x[person] = this.destinationX(person)
    people.state[person] = PersonState.InRoom
    people.wake(person)
    this.countInside(person, 1)
  }

  /** Takes everybody out of the queues of a shaft and of its cars from the given one, then replans their trips. */
  releasePassengers(shaft: Shaft, fromCar: number, applyChange: () => void): void {
    const displaced = this.takeFromQueues(shaft, () => true)
    for (let car = fromCar; car < shaft.carCount; car++) displaced.push(...this.emptyCar(shaft, car))
    applyChange()
    this.refreshRoutes()
    for (const person of displaced) this.continueTrip(person, MAX_LEGS)
  }

  /** Moves the ends of a shaft. Its cars stay between them, and nobody waits or rides for a floor it has left. */
  resizeShaft(shaft: Shaft, bottom: number, top: number): void {
    const isShorter = bottom > shaft.bottom || top < shaft.top
    const isCutOff = (level: number) => level < bottom || level > top
    const displaced = this.takeFromQueues(shaft, (person) => isCutOff(this.world.people.level[person]) || isCutOff(this.exitOf(person)))
    this.world.building.resize(shaft, bottom, top)
    this.refreshRoutes()
    if (isShorter) {
      for (let car = 0; car < shaft.maxCars; car++) {
        shaft.carLevel[car] = Math.max(bottom, Math.min(top, shaft.carLevel[car]))
        displaced.push(...this.redirectRiders(shaft, car))
      }
    }
    for (const person of displaced) this.continueTrip(person, MAX_LEGS)
  }

  /** Riders whose floor is gone get out at the nearest one still served. Returns those who have none. */
  private redirectRiders(shaft: Shaft, car: number): number[] {
    const { people } = this.world
    const lowest = shaft.served.indexOf(1)
    const highest = shaft.served.lastIndexOf(1)
    if (lowest === -1) return this.emptyCar(shaft, car)
    shaft.releaseClaim(car)
    shaft.exitsAt.fill(0, car * shaft.levels, (car + 1) * shaft.levels)
    const firstSeat = car * shaft.capacity
    for (const person of shaft.passengers.subarray(firstSeat, firstSeat + shaft.carLoad[car])) {
      const exit = Math.max(lowest, Math.min(highest, this.exitOf(person)))
      if (exit !== this.exitOf(person)) {
        const leg = people.legIndex[person]
        people.legExit[person * MAX_LEGS + leg] = exit
        // Once out, a whole new trip is allowed: the one planned before no longer exists.
        people.legCount[person] = leg + 1 + MAX_LEGS
      }
      shaft.exitsAt[car * shaft.levels + exit]++
    }
    return []
  }

  private exitOf(person: number): number {
    const { people } = this.world
    return people.legExit[person * MAX_LEGS + people.legIndex[person]]
  }

  private countInside(person: number, change: number): void {
    const { people, building, staffIn } = this.world
    const destination = people.destination[person]
    if (!isStaff(people.role[person])) building.rooms[destination].present += change
    else if (destination === people.home[person] && people.phase[person] !== StaffPhase.Resting) staffIn[destination] += change
  }

  private countComing(person: number, change: number): void {
    const { people, comingTo } = this.world
    const destination = people.destination[person]
    if (destination >= 0 && !isStaff(people.role[person])) comingTo[destination] += change
  }

  /** Takes some people out of the lines of a shaft; the others keep their place. */
  private takeFromQueues(shaft: Shaft, mustLeave: (person: number) => boolean): number[] {
    const { people, tick } = this.world
    const displaced: number[] = []
    for (let call = 0; call < shaft.queueHead.length; call++) {
      let lastKept = NOBODY
      for (let person = shaft.queueHead[call]; person !== NOBODY; ) {
        const next = people.nextInQueue[person]
        if (mustLeave(person)) {
          displaced.push(person)
          this.addWait(person, tick - people.waitStart[person])
          people.nextInQueue[person] = NOBODY
          if (lastKept === NOBODY) shaft.queueHead[call] = next
          else people.nextInQueue[lastKept] = next
          shaft.queueSize[call]--
          shaft.waitingTotal--
        } else lastKept = person
        person = next
      }
      shaft.queueTail[call] = lastKept
      if (lastKept !== NOBODY) shaft.callStart[call] = people.waitStart[shaft.queueHead[call]]
    }
    return displaced
  }

  private emptyCar(shaft: Shaft, car: number): number[] {
    const first = car * shaft.capacity
    const displaced = Array.from(shaft.passengers.subarray(first, first + shaft.carLoad[car]))
    for (const person of displaced) this.world.people.level[person] = shaft.carLevel[car]
    shaft.releaseClaim(car)
    shaft.passengers.fill(NOBODY, first, first + shaft.capacity)
    shaft.exitsAt.fill(0, car * shaft.levels, (car + 1) * shaft.levels)
    shaft.carLoad[car] = 0
    shaft.carDirection[car] = 0
    return displaced
  }

  private movePeople(): void {
    const { people, tick } = this.world
    const { state, x, targetX, nextActionTick, climbLeft, wakesAt } = people
    for (let person = 0; person < people.count; person++) {
      // Nearly everybody stays still.
      if (wakesAt[person] > tick) continue
      switch (state[person]) {
        case PersonState.Outside:
        case PersonState.InRoom:
        case PersonState.Repairing:
          if (nextActionTick[person] <= tick) this.listener.onDepartureDue(person)
          else wakesAt[person] = nextActionTick[person]
          break
        case PersonState.Walking: {
          const distance = targetX[person] - x[person]
          if (Math.abs(distance) > WALK_UNITS_PER_TICK) {
            x[person] += distance > 0 ? WALK_UNITS_PER_TICK : -WALK_UNITS_PER_TICK
          } else {
            x[person] = targetX[person]
            this.finishWalk(person)
          }
          break
        }
        case PersonState.Climbing:
          if (--climbLeft[person] === 0) this.finishLeg(person)
          break
        // Those whom somebody else moves, and the free slots.
        default:
          wakesAt[person] = NEVER
      }
    }
  }

  private continueTrip(person: number, maxLegs: number): void {
    const { people, building, stats } = this.world
    const shaft = this.destinationShaft(person)
    const toLevel = this.destinationRoom(person)?.level ?? shaft?.repairLevel ?? building.groundLevel
    const canPlan = (legs: number) => this.router.plan(people, person, toLevel, this.destinationX(person), legs)
    // The place of a repair moves when the car breaks down, or goes again: the end of the trip is then new.
    if (!canPlan(maxLegs) && !(shaft && canPlan(MAX_LEGS))) {
      stats.strandedTrips++
      this.leaveTower(person)
      return
    }
    this.walkToNextLeg(person)
  }

  private destinationRoom(person: number): Room | undefined {
    const destination = this.world.people.destination[person]
    return destination < 0 ? undefined : this.world.building.rooms[destination]
  }

  private destinationShaft(person: number): Shaft | undefined {
    return this.world.building.shafts[shaftOfDestination(this.world.people.destination[person])]
  }

  private destinationX(person: number): number {
    const room = this.destinationRoom(person)
    if (!room) {
      const shaft = this.destinationShaft(person)
      return shaft ? shaft.x * UNITS_PER_CELL : this.doorNear(this.world.people.x[person])
    }
    const usableUnits = ROOMS[room.type].width * UNITS_PER_CELL - ROOM_EDGE_UNITS * 2
    return room.x * UNITS_PER_CELL + ROOM_EDGE_UNITS + ((person * 3) % usableUnits)
  }

  private walkToNextLeg(person: number): void {
    const { people } = this.world
    const leg = people.legIndex[person]
    const hasLeg = leg < people.legCount[person]
    const target = hasLeg ? this.router.linkX(people.legLink[person * MAX_LEGS + leg]) : this.destinationX(person)
    people.targetX[person] = target
    people.tripWalk[person] += Math.abs(target - people.x[person]) / UNITS_PER_CELL
    people.state[person] = PersonState.Walking
    people.wake(person)
  }

  private finishWalk(person: number): void {
    const { people, building } = this.world
    const leg = people.legIndex[person]
    if (leg === people.legCount[person]) {
      this.finishTrip(person)
      return
    }
    const link = people.legLink[person * MAX_LEGS + leg]
    const exit = people.legExit[person * MAX_LEGS + leg]
    const isStillServed = this.router.serves(link, people.level[person]) && this.router.serves(link, exit)
    if (!isStillServed) this.continueTrip(person, MAX_LEGS)
    else if (link >= 0) this.joinQueue(person, building.shafts[link], exit)
    // The inner stairs have stepped aside on the way.
    else if (people.x[person] !== this.router.linkX(link)) this.walkToNextLeg(person)
    else {
      people.state[person] = PersonState.Climbing
      people.climbLeft[person] = STAIRS.ticksPerLevel
    }
  }

  private finishLeg(person: number): void {
    const { people } = this.world
    const leg = people.legIndex[person]
    people.level[person] = people.legExit[person * MAX_LEGS + leg]
    this.continueTrip(person, people.legCount[person] - leg - 1)
  }

  private finishTrip(person: number): void {
    const { stats, people } = this.world
    stats.trips++
    if (people.destination[person] === OUTSIDE_ROOM) {
      this.leaveTower(person)
      return
    }
    const room = this.destinationRoom(person)
    people.state[person] = room ? PersonState.InRoom : PersonState.Repairing
    if (room) {
      this.countComing(person, -1)
      this.countInside(person, 1)
    }
    this.listener.onArrived(person, room)
  }

  private leaveTower(person: number): void {
    const { people } = this.world
    this.countComing(person, -1)
    people.state[person] = PersonState.Outside
    people.wake(person)
    people.destination[person] = OUTSIDE_ROOM
    this.listener.onLeftTower(person)
  }

  private joinQueue(person: number, shaft: Shaft, exit: number): void {
    const { people, tick } = this.world
    const call = callIndex(people.level[person], exit > people.level[person] ? UP : DOWN)
    const tail = shaft.queueTail[call]
    if (tail === NOBODY) {
      shaft.queueHead[call] = person
      shaft.callStart[call] = tick
    } else {
      people.nextInQueue[tail] = person
    }
    shaft.waitingTotal++
    shaft.queueTail[call] = person
    const slot = shaft.queueSize[call]++ % MAX_QUEUE_SLOTS
    const { building } = this.world
    const wall = wallsOf(building, nearestOutline(building, shaft.x)).x * UNITS_PER_CELL
    people.x[person] = Math.max(wall, (shaft.x - 0.5) * UNITS_PER_CELL - slot * QUEUE_SPACING_UNITS)
    people.waitStart[person] = tick
    people.state[person] = PersonState.Waiting
  }

  private moveCars(shaft: Shaft): void {
    for (let car = 0; car < shaft.activeCars; car++) {
      const target = shaft.chooseTarget(car, this.world.tick)
      if (target === shaft.carLevel[car]) this.exchangePassengers(shaft, car)
      else if (target !== -1) this.moveCarToward(shaft, car, target)
      else this.parkCar(shaft, car)
    }
  }

  private moveCarToward(shaft: Shaft, car: number, target: number): void {
    const distance = target - shaft.carLevel[car]
    shaft.carLevel[car] += Math.max(-shaft.speed, Math.min(shaft.speed, distance))
  }

  private parkCar(shaft: Shaft, car: number): void {
    const priority = shaft.priorities[slotIndex(this.world.tick)]
    const parking = { up: shaft.served.indexOf(1), down: shaft.served.lastIndexOf(1), balanced: shaft.spreadLevel(car) }[priority]
    if (parking !== -1) this.moveCarToward(shaft, car, parking)
  }

  private exchangePassengers(shaft: Shaft, car: number): void {
    const { people } = this.world
    const level = shaft.carLevel[car]
    const firstSeat = car * shaft.capacity
    let load = 0
    for (let seat = 0; seat < shaft.carLoad[car]; seat++) {
      const person = shaft.passengers[firstSeat + seat]
      if (this.exitOf(person) === level) this.finishLeg(person)
      else shaft.passengers[firstSeat + load++] = person
    }
    shaft.exitsAt[car * shaft.levels + level] = 0

    const call = callIndex(level, shaft.carBoardDirection[car])
    while (load < shaft.capacity && shaft.queueHead[call] !== NOBODY) {
      const person = shaft.queueHead[call]
      shaft.queueHead[call] = people.nextInQueue[person]
      people.nextInQueue[person] = NOBODY
      shaft.queueSize[call]--
      shaft.waitingTotal--
      shaft.passengers[firstSeat + load++] = person
      shaft.exitsAt[car * shaft.levels + this.exitOf(person)]++
      people.state[person] = PersonState.Riding
      people.x[person] = shaft.x * UNITS_PER_CELL
      this.recordWait(person, shaft, level)
    }
    if (shaft.queueHead[call] === NOBODY) shaft.queueTail[call] = NOBODY
    else shaft.callStart[call] = people.waitStart[shaft.queueHead[call]]
    shaft.carLoad[car] = load
    shaft.releaseClaim(car)
  }

  private addWait(person: number, minutes: number): void {
    const { people } = this.world
    people.tripWait[person] += minutes
    people.tripOverwait[person] += Math.max(0, minutes - MOOD.waitFreeMinutes)
  }

  private recordWait(person: number, shaft: Shaft, level: number): void {
    const { people, stats, tick } = this.world
    const minutes = tick - people.waitStart[person]
    this.addWait(person, minutes)
    shaft.recordWait(slotIndex(tick), level, minutes)
    stats.boardings++
    stats.waitTicks += minutes
    stats.longestWait = Math.max(stats.longestWait, minutes)
  }
}
