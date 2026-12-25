import { DIRTY_FROM } from '../data/balance.ts'
import { FURIOUS_AFTER_TICKS, IMPATIENT_AFTER_TICKS, PUBLICS, ROOM_TYPES, roomSpec } from '../data/catalog.ts'
import type { Room } from '../sim/building.ts'
import type { Target } from '../sim/commands.ts'
import { demandBalance, isRentalOccupant } from '../sim/demand.ts'
import { canTakeLoan } from '../sim/economy.ts'
import { breakdownOf, moodFactors, moodFrom, type MoodFactor } from '../sim/moods.ts'
import { PersonState, Role, isStaff } from '../sim/people.ts'
import { averageWaitYesterday } from '../sim/goals.ts'
import { guideView } from '../sim/guide.ts'
import type { Shaft } from '../sim/shaft.ts'
import type { Simulation } from '../sim/simulation.ts'
import { availablePolicies, isUnlocked, projectConditions, projectType, starConditions, vocationOf } from '../sim/progress.ts'
import { repairPlace, repairState } from '../sim/repairs.ts'
import { isAnswered } from '../sim/requests.ts'
import type { Request } from '../sim/requestTypes.ts'
import { currentNoise } from '../sim/survey.ts'
import { tasksOf } from '../sim/tasks.ts'
import { SLOTS, dayOf } from '../sim/time.ts'
import { isStormy, seasonOf } from '../sim/weather.ts'
import { establishmentKey, type World } from '../sim/world.ts'
import { NO_MOOD, RoomFlag, UNHAPPY_UNDER, type BuildingView, type CrewView, type Detail, type GameStatus, type Overlay, type RequestView, type RoomDetail, type ShaftDetail } from './protocol.ts'

export function buildingView({ world }: Simulation): BuildingView {
  const { size, rooms, stairs, shafts, slabStart, slabEnd } = world.building
  return {
    place: world.config.place.id,
    size,
    rooms: rooms.filter(({ isDemolished }) => !isDemolished).map(({ id, type, x, level }) => ({ id, type, x, level })),
    stairs: stairs.map((flight, id) => ({ ...flight, id })).filter(({ isDemolished }) => !isDemolished),
    shafts: shafts.filter(({ isDemolished }) => !isDemolished).map(({ id, kind, x, bottom, top, carCount, served }) => ({
      id, kind, x, bottom, top, carCount, served: Array.from(served, (value) => value === 1),
    })),
    slabs: Array.from(slabStart, (start, level) => ({ start, end: slabEnd[level] })),
  }
}

export function gameStatus(simulation: Simulation, selected: Target | undefined, overlay: Overlay): GameStatus {
  const { world } = simulation
  const project = projectType(world)
  const isFinished = world.finishedAt !== -1
  const starGoals = starConditions(world)
  const [cleanings, repairs] = [tasksOf(world, Role.Cleaner), tasksOf(world, Role.Technician)]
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
    conditions: starGoals.length > 0 || isFinished || !project ? starGoals : projectConditions(world),
    vocation: vocationOf(world),
    project: project && { room: project, isStarted: world.building.activeRooms(project).length > 0, days: world.projectDays },
    isFinished,
    bonuses: world.bonuses,
    season: seasonOf(world),
    storm: isStormy(world) ? 'now' : world.stormDay === dayOf(world.tick) + 1 ? 'coming' : undefined,
    policies: world.policies,
    availablePolicies: availablePolicies(world),
    canTakeLoan: canTakeLoan(world),
    undoable: simulation.undoable,
    ledgers: world.ledgers,
    reviews: world.reviews,
    requests: world.requests.filter((request) => !isAnswered(world, request)).map((request) => viewRequest(world, request, repairs)),
    answeredRequests: world.requests.filter((request) => isAnswered(world, request)),
    closedRequests: world.closedRequests ?? [],
    guide: guideView(world),
    demand: ROOM_TYPES.filter((type) => roomSpec(type).income > 0 && isUnlocked(world, type)).map((type) => ({ type, ...demandBalance(world, type) })),
    unlocked: ROOM_TYPES.filter((type) => isUnlocked(world, type)),
    establishments: Object.entries(world.establishments).map(([key, { rating, reviewCount, attendance }]) => ({
      key, room: roomOfEstablishment(world, key), rating, reviewCount, served: attendance[1] + attendance[2] + attendance[3],
    })).filter(({ room }) => room !== -1),
    averageMood: averageMoods(world),
    averageWait: averageWaitYesterday(world).minutes,
    detail: selected && describe(world, selected, repairs),
    roomMoods: Uint8Array.from(roomMoods(world), (mood) => (mood === undefined ? NO_MOOD : Math.round(mood))),
    roomLooks: Uint8Array.from(world.building.rooms, (room) => roomFlags(world, room, cleanings, repairs)),
    overlayLevels: overlay === 'none' ? new Uint8Array(0) : overlayLevels(world, overlay),
    brokenCars: world.building.shafts.map(({ brokenCars }) => brokenCars),
    events,
  }
}

const roomOfEstablishment = (world: World, key: string) =>
  world.building.rooms.findIndex((room) => !room.isDemolished && establishmentKey(room) === key)

type Tasks = ReadonlyMap<number, boolean>

function viewRequest(world: World, request: Request, repairs: Tasks): RequestView {
  const place = repairPlace(request)
  return { ...request, repair: place === undefined ? undefined : repairState(world, place, repairs) }
}

function roomFlags(world: World, room: Room, cleanings: Tasks, repairs: Tasks): number {
  const { use } = roomSpec(room.type)
  const isNeglected = breakdownOf(world, room.id) && repairState(world, room.id, repairs) === 'nobody'
  const isOccupied = room.occupants > 0 || (use !== 'rental' && use !== 'hotel')
  return (
    (isOccupied ? RoomFlag.Occupied : 0) |
    (room.present > 0 ? RoomFlag.Present : 0) |
    (room.dirt >= DIRTY_FROM ? RoomFlag.Dirty : 0) |
    (room.closedUntil > world.tick ? RoomFlag.Closed : 0) |
    (room.isReachable ? 0 : RoomFlag.Unreachable) |
    (cleanings.get(room.id) ? RoomFlag.Cleaning : 0) |
    (repairs.get(room.id) ? RoomFlag.Repairing : 0) |
    (isNeglected ? RoomFlag.Neglected : 0)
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

function describe(world: World, { kind, id }: Target, repairs: Tasks): Detail | undefined {
  const { building } = world
  if (kind === 'stairs') {
    const flight = building.stairs[id]
    return flight && !flight.isDemolished ? { kind, id, bottom: building.toFloor(flight.bottom) } : undefined
  }
  if (kind === 'shaft') {
    const shaft = building.shafts[id]
    return shaft && !shaft.isDemolished ? describeShaft(world, shaft) : undefined
  }
  const room = building.rooms[id]
  return room && !room.isDemolished ? describeRoom(world, room, repairs) : undefined
}

function describeRoom(world: World, room: Room, repairs: Tasks): RoomDetail {
  const { people } = world
  const totals = new Map<MoodFactor['cause'], number>()
  let users = 0
  let moods = 0
  for (let person = 0; person < people.count; person++) {
    const isUser = people.home[person] === room.id && people.state[person] !== PersonState.Free && people.role[person] !== Role.Figure && !isStaff(people.role[person])
    const isInside = people.phase[person] > 0 || isRentalOccupant(people.role[person])
    if (!isUser || !isInside || people.role[person] === Role.Leaving) continue
    const factors = moodFactors(world, person, room)
    users++
    moods += moodFrom(factors)
    for (const { cause, points } of factors) totals.set(cause, (totals.get(cause) ?? 0) + points)
  }
  const factors = Array.from(totals, ([cause, points]) => ({ cause, points: Math.round(points / users) }))
  const breakdown = breakdownOf(world, room.id)
  return {
    kind: 'room',
    id: room.id,
    type: room.type,
    floor: world.building.toFloor(room.level),
    price: room.price,
    isReachable: room.isReachable,
    closedMinutes: Math.max(0, room.closedUntil - world.tick),
    occupants: room.occupants,
    audience: room.audience,
    clientsToday: room.clientsToday,
    clientsYesterday: room.clientsYesterday,
    seats: roomSpec(room.type).seats,
    takenSeats: room.present + world.comingTo[room.id],
    clientsOnTheWay: world.comingTo[room.id],
    refusedToday: room.refusedToday ?? 0,
    refusedYesterday: room.refusedYesterday ?? 0,
    crew: describeCrew(world, room),
    breakdown: breakdown && { kind: breakdown.kind, repair: repairState(world, room.id, repairs), minutesLeft: breakdown.until - world.tick },
    revenueToday: room.revenueToday,
    revenueYesterday: room.revenueYesterday,
    rating: world.ratingOf(room),
    reviewCount: world.establishments[establishmentKey(room)]?.reviewCount ?? 0,
    dirt: room.dirt,
    mood: users === 0 ? undefined : Math.round(moods / users),
    factors: factors.filter(({ points }) => points !== 0).sort((a, b) => Math.abs(b.points) - Math.abs(a.points)),
  }
}

function describeCrew(world: World, { id, crew }: Room): CrewView | undefined {
  if (!crew) return undefined
  const { jobs, workMinutes, travelMinutes } = crew
  const travel = travelMinutes[0] + travelMinutes[1]
  const total = travel + workMinutes[0] + workMinutes[1]
  return {
    size: world.staff.filter((person) => world.people.home[person] === id).length,
    jobsToday: jobs[0],
    jobsYesterday: jobs[1],
    travelPercent: total === 0 ? undefined : Math.round((100 * travel) / total),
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
    skippedFloors: shaft.skippedLevels.map((level) => building.toFloor(level)),
    priorities: shaft.priorities,
    slotWait: SLOTS.map((_, slot) => average(slot)),
    boardings: shaft.slotBoardings.subarray(SLOTS.length).reduce((sum, value) => sum + value, 0),
    busiestFloor: busiestLevel === -1 ? undefined : building.toFloor(busiestLevel),
    busiestWait,
    waiting: shaft.waitingTotal,
  }
}

const NOISE_LEVEL = { low: 1, medium: 2, high: 3 }

function overlayLevels(world: World, overlay: Overlay): Uint8Array {
  const { rooms, levels, publicShafts } = world.building
  if (overlay === 'noise') return Uint8Array.from(rooms, (room) => (roomSpec(room.type).income > 0 ? NOISE_LEVEL[currentNoise(world, room)] : 0))
  if (overlay === 'dirt') return Uint8Array.from(rooms, ({ dirt }) => (dirt >= DIRTY_FROM ? 3 : dirt > 0 ? 2 : 1))
  if (overlay === 'traffic') {
    const waitOfLevel = Array.from({ length: levels }, (_, level) => {
      let minutes = 0
      let boardings = 0
      for (const { levelWait, levelBoardings } of publicShafts) {
        for (const index of [level, levels + level]) {
          minutes += levelWait[index]
          boardings += levelBoardings[index]
        }
      }
      return boardings === 0 ? undefined : minutes / boardings
    })
    return Uint8Array.from(rooms, ({ level }) => {
      const minutes = waitOfLevel[level]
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
