import { DIRTY_FROM } from '../data/balance.ts'
import { FURIOUS_AFTER_TICKS, IMPATIENT_AFTER_TICKS, PUBLICS, ROOM_TYPES, roomSpec } from '../data/catalog.ts'
import { COOLNESS_LEVELS } from '../data/places.ts'
import { PAYS, TRADES, TRADE_OF_JOB, shiftsOf, type Pay, type Trade } from '../data/staff.ts'
import type { Sought } from '../data/tastes.ts'
import { isKeptFind, isRubble, type Room } from '../sim/building.ts'
import type { Target } from '../sim/commands.ts'
import { coolingOf, coolnessFromSunrise, coolnessOf } from '../sim/cooling.ts'
import { demandBalance, isAttended, isRentalOccupant, seatsServed } from '../sim/demand.ts'
import { canTakeLoan } from '../sim/economy.ts'
import { highestFloor, highestFloorWithoutOne, holdsTower, needsEveryFoundation } from '../sim/foundations.ts'
import { breakdownOf, missingFor, moodFactors, moodFrom, type MoodFactor } from '../sim/moods.ts'
import { assignBreakRooms, averageMorale, forecastMorale, teamMorale } from '../sim/morale.ts'
import { PersonState, Role, isStaff, roleOf } from '../sim/people.ts'
import { contractorView } from '../sim/contractor.ts'
import { averageWaitYesterday } from '../sim/goals.ts'
import { featStates } from '../sim/feats.ts'
import { guideView } from '../sim/guide.ts'
import { linkSide } from '../sim/links.ts'
import { dailyReception, deskRate, deskWait, groundHalls, isInLine } from '../sim/hall.ts'
import { storeyAt } from '../sim/outlines.ts'
import type { Shaft } from '../sim/shaft.ts'
import type { Simulation } from '../sim/simulation.ts'
import { availablePolicies, isUnlocked, projectConditions, projectType, starConditions, vocationOf } from '../sim/progress.ts'
import { helperOf, neglectedRooms, repairPlace, repairState } from '../sim/repairs.ts'
import { isAnswered } from '../sim/requests.ts'
import { clearedPercents, clearingCost, countNeighbours, describeTouched, neighboursOf } from '../sim/rubble.ts'
import type { Request } from '../sim/requestTypes.ts'
import { isOpenHour, postsOf, postsOnShift, teamOf } from '../sim/shifts.ts'
import { picketsOf } from '../sim/strikes.ts'
import { currentNoise } from '../sim/survey.ts'
import { StaffPhase, employees, tasksOf, teams } from '../sim/tasks.ts'
import { SLOTS, TICKS_PER_DAY, at, dayOf, timeOfDay } from '../sim/time.ts'
import { dailyWages, isOnStrike, nextPayOf, tradeOf, wagesOf } from '../sim/trades.ts'
import { isStormy, seasonOf } from '../sim/weather.ts'
import { establishmentKey, type World } from '../sim/world.ts'
import {
  NO_MOOD, RATING_LEVELS, RoomFlag, SLOW_PAYBACK_DAYS, UNHAPPY_UNDER, type BuildingView, type CoolingView, type CrewView, type Detail, type GameStatus, type FindDetail, type GroundView, type HeapView, type Overlay, type ReceptionView, type RequestView, type RoomDetail, type ShaftDetail, type StaffView,
  type TradeView,
} from './protocol.ts'

export function buildingView({ world }: Simulation): BuildingView {
  const { building } = world
  const { size, rooms, stairs, shafts, levels } = building
  const spans = Array.from({ length: levels }, (_, level) => building.spansAt(level))
  return {
    place: world.config.place.id,
    size,
    outlines: building.outlines,
    rooms: rooms.filter(({ isDemolished }) => !isDemolished).map((room) => {
      const { id, type, x, level, price } = room
      return { id, type, x, level, price, isOpenLeft: building.blockOf(room).some((row) => row.indexOf(room) > 0) }
    }),
    innerStairs: [...building.innerStairs.values()],
    greenhouses: building.activeRooms('garden').filter((garden) => linkSide(building.blockOf(garden), garden) === 'above').map(({ x, level }) => ({ x, bottom: level })),
    stairs: stairs.map((flight, id) => ({ ...flight, id })).filter(({ isDemolished }) => !isDemolished),
    shafts: shafts.filter(({ isDemolished }) => !isDemolished).map(({ id, kind, x, bottom, top, carCount, served }) => ({
      id, kind, x, bottom, top, carCount, served: Array.from(served, (value) => value === 1),
    })),
    ...(building.heaps && {
      heaps: viewHeaps(world),
      clearedPercent: clearedPercents(building),
      freeAtStart: (world.config.place.rubble?.free ?? []).map((area) => ({ ...area, bottom: building.toLevel(area.bottom), top: building.toLevel(area.top) })),
    }),
    spans,
  }
}

function viewHeaps(world: World): HeapView[] {
  const { building } = world
  const neighbours = countNeighbours(building)
  return building.heaps!.flatMap((heap, id) => {
    if (!isRubble(heap) && !isKeptFind(heap)) return []
    const { x, level, width, find } = heap
    return [{ id, x, level, width, cost: clearingCost(world, heap), neighbours: neighbours[id], ...(isKeptFind(heap) && { find }) }]
  })
}

export function gameStatus(simulation: Simulation, selected: Target | undefined, overlay: Overlay): GameStatus {
  const { world } = simulation
  const project = projectType(world)
  const isFinished = world.finishedAt !== -1
  const starGoals = starConditions(world)
  const [cleanings, repairs] = [tasksOf(world, Role.Cleaner), tasksOf(world, Role.Technician)]
  const members = teams(world)
  const inside = roomsWithStaff(world)
  const neglected = neglectedRooms(world, repairs)
  const events = world.events
  world.events = []
  return {
    tick: world.tick,
    money: world.money,
    debt: world.debt,
    star: world.star,
    population: world.population,
    reputation: world.reputation,
    place: world.config.place.id,
    isDemanding: world.config.isDemanding === true,
    conditions: starGoals.length > 0 || isFinished || !project ? starGoals : projectConditions(world),
    vocation: vocationOf(world),
    project: project && { room: project, isStarted: world.building.activeRooms(project).length > 0, days: world.projectDays },
    isFinished,
    bonuses: world.bonuses,
    cooling: viewCooling(world),
    ground: viewGround(world),
    season: seasonOf(world),
    storm: isStormy(world) ? 'now' : world.stormDay === dayOf(world.tick) + 1 ? 'coming' : undefined,
    policies: world.policies,
    availablePolicies: availablePolicies(world),
    canTakeLoan: canTakeLoan(world),
    undoable: simulation.undoable,
    ledgers: world.ledgers,
    reviews: world.reviews,
    requests: world.requests.filter((request) => !isAnswered(world, request)).map((request) => viewRequest(world, request)),
    answeredRequests: world.requests.filter((request) => isAnswered(world, request)),
    closedRequests: world.closedRequests ?? [],
    guide: guideView(world),
    demand: ROOM_TYPES.filter((type) => roomSpec(type).income > 0 && isUnlocked(world, type)).map((type) => ({ type, ...demandBalance(world, type) })),
    unlocked: ROOM_TYPES.filter((type) => isUnlocked(world, type)),
    feats: featStates(world),
    establishments: Object.entries(world.establishments).map(([key, { rating, reviewCount, attendance }]) => ({
      key, room: roomOfEstablishment(world, key), rating, reviewCount, served: attendance[1] + attendance[2] + attendance[3],
    })).filter(({ room }) => room !== -1),
    averageMood: averageMoods(world),
    averageWait: averageWaitYesterday(world).minutes,
    detail: selected && describe(world, selected, repairs, members),
    roomMoods: Uint8Array.from(roomMoods(world), (mood) => (mood === undefined ? NO_MOOD : Math.round(mood))),
    roomLooks: Uint16Array.from(world.building.rooms, (room) => roomFlags(world, room, cleanings, repairs, inside.has(room.id), neglected.has(room.id), members.get(room.id) ?? [])),
    overlayLevels: overlay === 'none' ? new Uint8Array(0) : overlayLevels(world, overlay),
    overlay,
    brokenCars: world.building.shafts.map(({ brokenCars }) => brokenCars),
    staff: viewStaff(world),
    receptions: groundHalls(world).map((hall) => viewReception(world, hall)),
    pickets: picketsOf(world),
    events,
  }
}

function viewCooling(world: World): CoolingView | undefined {
  if (!world.config.place.heat) return undefined
  const { supply, cells, coolness } = coolingOf(world)
  const later = coolnessFromSunrise(world)
  if (!later) return { supply, cells, coolness, first: world.coolingFirst }
  return { supply, cells, coolness, first: world.coolingUntilSunrise?.first, next: { first: world.coolingFirst, coolness: later } }
}

const viewGround = (world: World): GroundView | undefined =>
  world.config.place.foundations && {
    highestFloor: highestFloor(world), highestFloorWithoutOne: highestFloorWithoutOne(world), needsEveryFoundation: needsEveryFoundation(world), basementCellsLeft: world.building.freeCellsUnderground(),
  }

const roomOfEstablishment = (world: World, key: string) =>
  world.building.rooms.findIndex((room) => !room.isDemolished && establishmentKey(room) === key)

type Tasks = ReadonlyMap<number, boolean>

function viewRequest(world: World, request: Request): RequestView {
  const job = helperOf(request)
  if (!job) return request
  return {
    ...request,
    repair: repairState(world, repairPlace(request)!, tasksOf(world, roleOf(job)), job),
    contractor: job === 'technician' ? contractorView(world, request) : undefined,
  }
}

/** Rooms where somebody serves or takes a break. Cleaning and repairs have their own flags. */
function roomsWithStaff(world: World): Set<number> {
  const { people } = world
  const isIn = (person: number) =>
    people.state[person] === PersonState.InRoom && (people.destination[person] === people.home[person] || people.phase[person] === StaffPhase.Resting)
  return new Set(employees(world).filter(isIn).map((person) => people.destination[person]))
}

const isAtWork = ({ people }: World, person: number) => people.phase[person] !== StaffPhase.Off
const hasOpened = ({ builtAt }: Room) => builtAt === -1

/** While the room is open: nobody, or not half of those who should be there since an hour. A strike has its own sign, in the hall. */
function isUnderstaffed(world: World, room: Room, members: number[]): boolean {
  const { building, tick } = world
  const team = teamOf(building, room)
  if (!team || room.isDemolished || !room.isReachable || !hasOpened(room) || isOnStrike(world, TRADE_OF_JOB[team.job])) return false
  if (!team.shifts && !isOpenHour(room.type, tick)) return false
  const time = timeOfDay(tick)
  const expected = shiftsOf(room.type).reduce((sum, { from, to }, shift, shifts) => {
    const isUnderWay = time >= at(from + 1) && time < at(to)
    return isUnderWay ? sum + postsOnShift(postsOf(room, team), shift, shifts.length) : sum
  }, 0)
  return members.filter((person) => isAtWork(world, person)).length * 2 < expected
}

function roomFlags(world: World, room: Room, cleanings: Tasks, repairs: Tasks, hasStaffInside: boolean, isNeglected: boolean, members: number[]): number {
  const { use } = roomSpec(room.type)
  const isOccupied = room.occupants > 0 || (use !== 'rental' && use !== 'hotel')
  const isClosed = room.closedUntil > world.tick || (isOpenHour(room.type, world.tick) && !isAttended(world, room))
  return (
    (isOccupied ? RoomFlag.Occupied : 0) |
    (room.present > 0 || hasStaffInside ? RoomFlag.Present : 0) |
    (room.dirt >= DIRTY_FROM ? RoomFlag.Dirty : 0) |
    (isClosed ? RoomFlag.Closed : 0) |
    (room.isReachable ? 0 : RoomFlag.Unreachable) |
    (cleanings.get(room.id) ? RoomFlag.Cleaning : 0) |
    (repairs.get(room.id) ? RoomFlag.Repairing : 0) |
    (isNeglected ? RoomFlag.Neglected : 0) |
    (isUnderstaffed(world, room, members) ? RoomFlag.Understaffed : 0) |
    (room.type === 'cooling' && !coolingOf(world).atWork.has(room.id) ? RoomFlag.Stopped : 0)
  )
}

function averageMoods(world: World): GameStatus['averageMood'] {
  const { people } = world
  const sums = PUBLICS.map((name) => ({ public: name, mood: 0, count: 0 }))
  for (let person = 0; person < people.count; person++) {
    if (people.state[person] === PersonState.Free || people.role[person] === Role.Figure || isStaff(people.role[person])) continue
    const group = sums[people.public[person]]
    group.mood += people.mood[person]
    group.count++
  }
  return sums.map((group) => ({ ...group, mood: group.count === 0 ? 0 : Math.round(group.mood / group.count) }))
}

function describe(world: World, { kind, id }: Target, repairs: Tasks, members: ReadonlyMap<number, number[]>): Detail | undefined {
  const { building } = world
  if (kind === 'stairs') {
    const flight = building.stairs[id]
    return flight && !flight.isDemolished ? { kind, id, bottom: building.toFloor(flight.bottom) } : undefined
  }
  if (kind === 'shaft') {
    const shaft = building.shafts[id]
    return shaft && !shaft.isDemolished ? describeShaft(world, shaft) : undefined
  }
  if (kind === 'heap') return describeFind(world, id)
  const room = building.rooms[id]
  return room && !room.isDemolished ? describeRoom(world, room, repairs, members.get(id) ?? []) : undefined
}

function describeFind(world: World, id: number): FindDetail | undefined {
  const { building } = world
  const heap = building.heaps?.[id]
  if (!heap || !isKeptFind(heap)) return undefined
  const neighbours = neighboursOf(building, heap)
  return {
    kind: 'find', id, find: heap.find!, floor: building.toFloor(heap.level), gift: -clearingCost(world, heap), neighbours: neighbours.length,
    shops: neighbours.filter(({ type }) => roomSpec(type).use === 'client').length,
    moreSalesYesterday: neighbours.reduce((sum, { touchedYesterday = 0 }) => sum + touchedYesterday, 0),
  }
}

function describeRoom(world: World, room: Room, repairs: Tasks, members: number[]): RoomDetail {
  const { people } = world
  const totals = new Map<MoodFactor['cause'], number>()
  let users = 0
  let moods = 0
  const lacks = new Map<Sought, number>()
  for (let person = 0; person < people.count; person++) {
    const isUser = people.home[person] === room.id && people.state[person] !== PersonState.Free && people.role[person] !== Role.Figure && !isStaff(people.role[person])
    const isInside = people.phase[person] > 0 || isRentalOccupant(people.role[person])
    if (!isUser || !isInside || people.role[person] === Role.Leaving) continue
    const factors = moodFactors(world, person, room)
    users++
    moods += moodFrom(factors)
    for (const sought of missingFor(world, person, room)) lacks.set(sought, (lacks.get(sought) ?? 0) + 1)
    for (const { cause, points } of factors) totals.set(cause, (totals.get(cause) ?? 0) + points)
  }
  const factors = Array.from(totals, ([cause, points]) => ({ cause, points: Math.round(points / users) }))
  const breakdown = breakdownOf(world, room.id)
  const { seats } = roomSpec(room.type)
  return {
    kind: 'room',
    id: room.id,
    type: room.type,
    floor: world.building.toFloor(room.level),
    price: room.price,
    linkedRooms: world.building.blockOf(room).flat().length - 1,
    isReachable: room.isReachable,
    closedMinutes: Math.max(0, room.closedUntil - world.tick),
    occupants: room.occupants,
    audience: room.audience,
    clientsToday: room.clientsToday,
    clientsYesterday: room.clientsYesterday,
    // Closed for the night, nobody is there, and nothing is missing.
    seats: seats && isOpenHour(room.type, world.tick) ? seatsServed(world, room) : seats,
    usualSeats: seats,
    takenSeats: room.present + world.comingTo[room.id],
    clientsOnTheWay: world.comingTo[room.id],
    refusedToday: room.refusedToday ?? 0,
    refusedYesterday: room.refusedYesterday ?? 0,
    coolness: coolnessOf(world, room),
    lostToHeatToday: room.lostToHeatToday ?? 0,
    lostToHeatYesterday: room.lostToHeatYesterday ?? 0,
    foundation: room.type === 'foundation' ? { highestFloorWithout: highestFloorWithoutOne(world), isNeeded: holdsTower(world, room) } : undefined,
    crew: describeCrew(world, room, members),
    reception: groundHalls(world).includes(room) ? viewReception(world, room) : undefined,
    wear: room.wear,
    breakdown: breakdown && { kind: breakdown.kind, repair: repairState(world, room.id, repairs), contractor: contractorView(world, breakdown) },
    revenueToday: room.revenueToday,
    revenueYesterday: room.revenueYesterday,
    profitYesterday: profitOf(room),
    rating: world.ratingOf(room),
    reviewCount: world.establishments[establishmentKey(room)]?.reviewCount ?? 0,
    dirt: room.dirt,
    mood: users === 0 ? undefined : Math.round(moods / users),
    touched: describeTouched(world, room),
    touchedYesterday: room.touchedYesterday ?? 0,
    factors: factors.filter(({ points }) => points !== 0).sort((a, b) => Math.abs(b.points) - Math.abs(a.points)),
    missing: Array.from(lacks).filter(([, count]) => count * MISSING_ONE_IN >= users).sort(([, a], [, b]) => b - a).map(([sought]) => sought),
  }
}

function viewReception(world: World, hall: Room): ReceptionView {
  const { people } = world
  let waiting = 0
  for (let person = 0; person < people.count; person++) if (people.destination[person] === hall.id && isInLine(people, person)) waiting++
  return {
    room: hall.id,
    waiting,
    waitMinutes: Math.round(deskWait(world, hall)),
    perMinute: deskRate(world, hall),
    perDay: dailyReception(world, hall),
    receivedToday: hall.clientsToday,
    receivedYesterday: hall.clientsYesterday,
    leftToday: hall.leftToday ?? 0,
  }
}

function describeCrew(world: World, room: Room, members: number[]): CrewView | undefined {
  const team = teamOf(world.building, room)
  if (!team) return undefined
  const { people, tick } = world
  const { jobs, workMinutes, travelMinutes } = room.crew ?? { jobs: [0, 0], workMinutes: [0, 0], travelMinutes: [0, 0] }
  const posts = postsOf(room, team)
  const travel = travelMinutes[0] + travelMinutes[1]
  const total = travel + workMinutes[0] + workMinutes[1]
  return {
    job: team.job,
    size: members.length,
    posts,
    limits: team.min === undefined ? undefined : { min: team.min, max: team.max! },
    shifts: shiftsOf(room.type).map((shift, index) => {
      const onShift = members.filter((person) => people.public[person] === index)
      return { ...shift, hired: onShift.length, present: onShift.filter((person) => isAtWork(world, person)).length }
    }),
    isAwaited: posts > 0 && !hasOpened(room),
    hiringHours: room.hireAt === undefined ? undefined : Math.max(1, Math.ceil((room.hireAt - tick) / 60)),
    isOnStrike: isOnStrike(world, TRADE_OF_JOB[team.job]),
    morale: teamMorale(world, room),
    jobsToday: jobs[0],
    jobsYesterday: jobs[1],
    travelPercent: total === 0 ? undefined : Math.round((100 * travel) / total),
  }
}

function viewStaff(world: World): StaffView {
  const { staffing } = world
  // An older game, before its first minute.
  if (!staffing) return { trades: [], employees: 0, payroll: 0, morale: 0, withoutBreakRoom: 0, areWagesUnpaid: false }
  const breakRooms = assignBreakRooms(world)
  const everybody = employees(world)
  return {
    trades: TRADES.map((trade) => viewTrade(world, trade, breakRooms)).filter(({ posts }) => posts > 0),
    employees: everybody.length,
    payroll: dailyWages(world),
    morale: averageMorale(world) ?? 0,
    withoutBreakRoom: everybody.filter((person) => !breakRooms.has(world.people.home[person])).length,
    areWagesUnpaid: staffing.areWagesUnpaid,
  }
}

function viewTrade(world: World, trade: Trade, breakRooms: ReadonlyMap<number, Room>): TradeView {
  const { building, tick } = world
  const { nextPay, payLockedUntil, strike } = world.staffing!.trades[trade]
  const { morale: expectedMorale, factors } = forecastMorale(world, trade, breakRooms)
  return {
    trade,
    hired: employees(world).filter((person) => tradeOf(world, person) === trade).length,
    posts: building.rooms.reduce((sum, room) => {
      const team = teamOf(building, room)
      return team && !room.isDemolished && TRADE_OF_JOB[team.job] === trade ? sum + postsOf(room, team) : sum
    }, 0),
    morale: averageMorale(world, trade) ?? expectedMorale,
    expectedMorale,
    factors,
    pay: nextPayOf(world, trade),
    isPayNew: nextPay !== undefined,
    wages: Object.fromEntries(PAYS.map((pay) => [pay, wagesOf(world, trade, pay)])) as Record<Pay, number>,
    payLockDays: Math.max(0, Math.ceil((payLockedUntil - tick) / TICKS_PER_DAY)),
    conflict: strike && { kind: isOnStrike(world, trade) ? 'strike' : 'notice', ...strike },
  }
}

function describeShaft(world: World, shaft: Shaft): ShaftDetail {
  const { building } = world
  let busiestLevel = -1
  let busiestWait = 0
  for (let level = shaft.bottom; level <= shaft.top; level++) {
    const boardings = shaft.levelBoardings[shaft.levels + level]
    const wait = boardings === 0 ? 0 : shaft.levelWait[shaft.levels + level] / boardings
    if (wait <= busiestWait) continue
    busiestWait = wait
    busiestLevel = level
  }
  const average = (slot: number) => shaft.slotWait[SLOTS.length + slot] / Math.max(1, shaft.slotBoardings[SLOTS.length + slot])
  return {
    kind: 'shaft',
    id: shaft.id,
    shaftKind: shaft.kind,
    bottom: building.toFloor(shaft.bottom),
    top: building.toFloor(shaft.top),
    cars: shaft.carCount,
    brokenCars: shaft.brokenCars,
    wear: shaft.wear ?? 0,
    skippedFloors: shaft.skippedLevels.map((level) => building.toFloor(level)),
    priorities: shaft.priorities,
    slotWait: SLOTS.map((_, slot) => average(slot)),
    boardings: shaft.slotBoardings.subarray(SLOTS.length).reduce((sum, value) => sum + value, 0),
    busiestFloor: busiestLevel === -1 ? undefined : building.toFloor(busiestLevel),
    busiestWait,
    waiting: shaft.waitingTotal,
  }
}

/** Shown only if at least one person in so many misses it. */
const MISSING_ONE_IN = 5

const profitOf = ({ revenueYesterday, costYesterday }: Room): number | undefined => (costYesterday === undefined ? undefined : revenueYesterday - costYesterday)

/** Of the establishment of the room, once somebody has given one. */
function knownRating(world: World, room: Room): number | undefined {
  const establishment = room.isDemolished ? undefined : world.establishments[establishmentKey(room)]
  return establishment && establishment.reviewCount > 0 ? establishment.rating : undefined
}

const NOISE_LEVEL = { low: 1, medium: 2, high: 3 }

function overlayLevels(world: World, overlay: Overlay): Uint8Array {
  const { building } = world
  const { rooms, levels, storeys, publicShafts } = building
  if (overlay === 'noise') return Uint8Array.from(rooms, (room) => (roomSpec(room.type).income > 0 ? NOISE_LEVEL[currentNoise(world, room)] : 0))
  if (overlay === 'cool') return Uint8Array.from(rooms, (room) => {
    const coolness = room.isDemolished ? undefined : coolnessOf(world, room)
    return coolness === undefined ? 0 : coolness < COOLNESS_LEVELS.mild ? 3 : coolness < COOLNESS_LEVELS.cool ? 2 : 1
  })
  if (overlay === 'dirt') return Uint8Array.from(rooms, ({ dirt }) => (dirt >= DIRTY_FROM ? 3 : dirt > 0 ? 2 : 1))
  if (overlay === 'rating') return Uint8Array.from(rooms, (room) => {
    // The level of the number in the sheet: 3.96 reads « 4,0 ».
    const rating = Math.round((knownRating(world, room) ?? 0) * 10) / 10
    return rating === 0 ? 0 : rating < RATING_LEVELS.average ? 3 : rating < RATING_LEVELS.good ? 2 : 1
  })
  if (overlay === 'profit') return Uint8Array.from(rooms, (room) => {
    const profit = profitOf(room)
    return profit === undefined ? 0 : profit < 0 ? 3 : profit * SLOW_PAYBACK_DAYS < roomSpec(room.type).cost ? 2 : 1
  })
  if (overlay === 'traffic') {
    const waits = Array.from({ length: storeys }, () => ({ minutes: 0, boardings: 0 }))
    for (const { x, levelWait, levelBoardings } of publicShafts) {
      for (let level = 0; level < levels; level++) {
        const wait = waits[storeyAt(building, x, level)]
        for (const index of [level, levels + level]) {
          wait.minutes += levelWait[index]
          wait.boardings += levelBoardings[index]
        }
      }
    }
    return Uint8Array.from(rooms, ({ x, level }) => {
      const { minutes: total, boardings } = waits[storeyAt(building, x, level)]
      const minutes = boardings === 0 ? undefined : total / boardings
      return minutes === undefined ? 0 : minutes > FURIOUS_AFTER_TICKS ? 3 : minutes > IMPATIENT_AFTER_TICKS ? 2 : 1
    })
  }
  const moods = roomMoods(world)
  return Uint8Array.from(moods, (mood) => (mood === undefined ? 0 : mood < UNHAPPY_UNDER ? 3 : mood < 60 ? 2 : 1))
}

/** Mood of the tenants, or the rating of the establishment for rooms with changing users. */
function roomMoods(world: World): (number | undefined)[] {
  const { people, building } = world
  const sums = new Float64Array(building.rooms.length)
  const counts = new Uint16Array(building.rooms.length)
  for (let person = 0; person < people.count; person++) {
    if (people.state[person] === PersonState.Free || !isRentalOccupant(people.role[person])) continue
    sums[people.home[person]] += people.mood[person]
    counts[people.home[person]]++
  }
  return building.rooms.map((room, id) => {
    if (counts[id] > 0) return sums[id] / counts[id]
    const establishment = world.establishments[establishmentKey(room)]
    const isRated = roomSpec(room.type).use !== 'rental' && establishment && establishment.reviewCount > 0
    return isRated ? (establishment.rating - 1) * 25 : undefined
  })
}
