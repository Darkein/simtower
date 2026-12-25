import { DIRTY_FROM, MAINTAINED_BREAKDOWN_PERCENT, TECHNICAL_ROOM_CARS } from '../data/balance.ts'
import { PUBLICS, roomSpec, type Public } from '../data/catalog.ts'
import { FIGURE_BONUS, FIGURE_SPECS, STORY_STEPS } from '../data/figures.ts'
import { QUIET_DAYS, guideStepIndex } from '../data/guide.ts'
import {
  ATTENDANCE_REWARD_PERCENT, CROWD_VISITORS, DEMANDS, DEMAND_DAYS, DESIRES, DESIRES_PER_CYCLE, DESIRE_DAYS, DESIRE_MIN_PEOPLE,
  DESIRE_REWARD_DAYS, GOALS, INCIDENTS, MAX_ACTIVE_REQUESTS, MOOD_REWARD, OPPORTUNITIES, REQUEST_COOLDOWN_DAYS, REQUEST_HOURS,
  REQUEST_INTERVAL, REWARD_DAYS, STORY_DAYS, STORY_DELAY_DAYS, STORY_RETRY_DAYS, TROUBLE_MOOD, URGENT_FIX_MINUTES, opportunity,
  type DemandTemplate, type DesireTemplate, type Goal, type IncidentTemplate, type OpportunityTemplate, type StoryTemplate,
} from '../data/requests.ts'
import type { Room } from './building.ts'
import type { Target } from './commands.ts'
import { earn, spend } from './economy.ts'
import { createGoal, isGoalDone, pickOne, type Details } from './goals.ts'
import { NOBODY, Role } from './people.ts'
import { isRoomUsed, isUnlocked, reachableRooms, tenantsOf } from './progress.ts'
import type { FigureProgress, Request, RequestKind, RequestTemplate } from './requestTypes.ts'
import { DAYS_PER_CYCLE, TICKS_PER_DAY, at, dayOf, timeOfDay } from './time.ts'
import type { Traffic } from './traffic.ts'
import type { World } from './world.ts'

export const REQUEST_CHECK_MINUTES = 10
const DESIRE_TIME = at(7)
const REMEMBERED_REQUESTS = 8

const usedRooms = (world: World) => world.building.rooms.filter(isRoomUsed)
const locationOf = (room: Room | undefined): Details | undefined => room && { room: room.id, level: room.level }
const isGoalTemplate = (template: RequestTemplate): template is keyof typeof GOALS => template in GOALS

/** A request answered in pause stays in the world until the next check, once the time runs again. */
export const isAnswered = (world: World, request: Request): boolean =>
  isGoalTemplate(request.template) && isGoalDone(world, GOALS[request.template].goal, request)

/** Called several times per hour: closes finished requests, then maybe opens a new one. */
export function runRequests(world: World, traffic: Traffic): void {
  for (const request of [...world.requests]) {
    if (isAnswered(world, request)) succeed(world, request)
    else if (request.expiresAt <= world.tick) expire(world, request)
  }
  world.effects = world.effects.filter(({ until }) => until > world.tick)
  world.loudLevels = world.loudLevels.filter(({ until }) => until > world.tick)
  const time = timeOfDay(world.tick)
  if (time === DESIRE_TIME && dayOf(world.tick) % DAYS_PER_CYCLE === 0 && !isLearning(world)) openDesires(world)
  if (world.requests.filter(({ kind }) => kind !== 'desire').length >= MAX_ACTIVE_REQUESTS) return
  if (openStory(world)) return
  const isTooSoon = world.requests.length > 0 && (world.tick < world.nextRequestTick || dayOf(world.tick) === 0)
  if (isTooSoon || isLearning(world) || time < at(REQUEST_HOURS.from) || time >= at(REQUEST_HOURS.to)) return
  openEvent(world, traffic)
}

function isLearning({ guide, tick }: World): boolean {
  return guide !== undefined && !guide.isStopped && guide.step < guideStepIndex('requests') && dayOf(tick) < QUIET_DAYS
}

function openStory(world: World): boolean {
  if (world.requests.some(({ kind }) => kind === 'story')) return false
  for (const figure of world.figures) {
    // Odette has the guide.
    if (figure.name === 'odette') continue
    const { star, day } = FIGURE_SPECS[figure.name]
    const isEarly = figure.nextStepAt > world.tick || star > world.star || day > dayOf(world.tick)
    if (figure.step >= STORY_STEPS || isEarly) continue
    const template = `${figure.name}${figure.step + 1}` as StoryTemplate
    const details = createGoal(world, GOALS[template].goal, true)
    if (!details) continue
    open(world, 'story', template, details, STORY_DAYS)
    return true
  }
  return false
}

/** At the start of a cycle, two publics tell what would please them all. */
function openDesires(world: World): void {
  const crowds = PUBLICS.filter((audience) => {
    const isWaiting = world.requests.some((request) => request.kind === 'desire' && request.public === audience)
    const people = audience === 'tourist' ? (world.establishments.hotel?.attendance[1] ?? 0) : tenantsOf(world, audience)
    return !isWaiting && people >= DESIRE_MIN_PEOPLE
  })
  let opened = 0
  while (crowds.length > 0 && opened < DESIRES_PER_CYCLE) {
    const [audience] = crowds.splice(world.rng.next() % crowds.length, 1)
    const templates = (Object.keys(DESIRES) as DesireTemplate[]).filter((template) => DESIRES[template].public === audience)
    if (openFirstPossible(world, 'desire', templates, (template) => createGoal(world, DESIRES[template].goal, false), DESIRE_DAYS)) opened++
  }
}

const isReadyIn = (world: World) => (template: RequestTemplate) =>
  (world.templateReadyAt[template] ?? 0) <= world.tick && world.requests.every((request) => request.template !== template)

export function openDemand(world: World): Request | undefined {
  const demands = (Object.keys(DEMANDS) as DemandTemplate[]).filter(isReadyIn(world))
  return openFirstPossible(world, 'demand', demands, (template) => createGoal(world, DEMANDS[template].goal, false))
}

function openEvent(world: World, traffic: Traffic): void {
  const isReady = isReadyIn(world)
  const incidents = world.requests.some(({ kind }) => kind === 'incident') ? [] : (Object.keys(INCIDENTS) as IncidentTemplate[]).filter(isReady)
  const opportunities = (Object.keys(OPPORTUNITIES) as OpportunityTemplate[]).filter(isReady)
  const kinds: (() => Request | undefined)[] = [
    () => openDemand(world),
    () => openFirstPossible(world, 'incident', incidents, (template) => prepareIncident(world, template)),
    () => openFirstPossible(world, 'opportunity', opportunities, (template) => prepareOpportunity(world, template)),
  ]
  while (kinds.length > 0) {
    const [openKind] = kinds.splice(world.rng.next() % kinds.length, 1)
    const request = openKind()
    if (!request) continue
    if (request.kind === 'incident') startIncident(world, request, traffic)
    return
  }
}

function openFirstPossible<Template extends RequestTemplate>(
  world: World, kind: RequestKind, templates: Template[], prepare: (template: Template) => Details | undefined, days?: number,
): Request | undefined {
  const candidates = [...templates]
  while (candidates.length > 0) {
    const [template] = candidates.splice(world.rng.next() % candidates.length, 1)
    const details = prepare(template)
    if (details) return open(world, kind, template, details, days ?? daysOf(template))
  }
  return undefined
}

function daysOf(template: RequestTemplate): number {
  if (template in INCIDENTS) return INCIDENTS[template as IncidentTemplate].days
  return isGoalTemplate(template) ? (GOALS[template].days ?? DEMAND_DAYS) : 1
}

function open(world: World, kind: RequestKind, template: RequestTemplate, details: Details, days: number): Request {
  const isDesire = kind === 'desire'
  const spec = isGoalTemplate(template) ? GOALS[template] : undefined
  const money = kind === 'opportunity' ? opportunity(template as OpportunityTemplate).money : (spec?.money ?? 0)
  const request: Request = {
    id: world.nextRequestId++, template, kind, public: spec?.public, createdAt: world.tick,
    expiresAt: world.tick + days * TICKS_PER_DAY,
    isAccepted: false, room: -1, shaft: -1, level: -1, amount: 0,
    cost: kind === 'incident' ? INCIDENTS[template as IncidentTemplate].cost : 0,
    reward: {
      money,
      mood: isDesire || spec?.mood ? MOOD_REWARD : 0,
      attendance: isDesire || spec?.attendance ? ATTENDANCE_REWARD_PERCENT : 0,
      days: isDesire ? DESIRE_REWARD_DAYS : REWARD_DAYS,
    },
    ...details,
  }
  world.requests.push(request)
  if (!isDesire && kind !== 'story') {
    world.templateReadyAt[template] = world.tick + REQUEST_COOLDOWN_DAYS * TICKS_PER_DAY
    world.nextRequestTick = world.tick + world.rng.between(REQUEST_INTERVAL.min, REQUEST_INTERVAL.max)
  }
  world.events.push({ type: kind === 'incident' ? 'incident' : 'request' })
  return request
}

const close = (world: World, request: Request) => {
  world.requests = world.requests.filter((other) => other !== request)
}

function remember(world: World, { id, template, kind, public: audience, reward }: Request, isDone: boolean): void {
  world.closedRequests = [{ id, template, kind, public: audience, reward, tick: world.tick, isDone }, ...(world.closedRequests ?? [])].slice(0, REMEMBERED_REQUESTS)
}

function succeed(world: World, request: Request): void {
  const { money, mood, attendance, days } = request.reward
  const until = world.tick + days * TICKS_PER_DAY
  if (money > 0) earn(world, 'rewards', money)
  if (mood) world.effects.push({ kind: 'mood', public: request.public, amount: mood, until })
  if (attendance) world.effects.push({ kind: 'attendance', public: request.public, amount: attendance, until })
  if (request.kind === 'story') advanceStory(world, figureOf(world, request))
  close(world, request)
  remember(world, request, true)
  world.events.push({ type: 'success', request, target: answerOf(world, request) })
}

/** The room or the elevator that pleased them: the last one built, unless the request was about one in particular. */
function answerOf(world: World, { template, room, shaft }: Request): Target | undefined {
  if (!isGoalTemplate(template)) return undefined
  const { goal }: { goal: Goal } = GOALS[template]
  const types = goal.kind === 'near' ? [goal.wanted] : goal.kind === 'total' ? goal.rooms : 'room' in goal ? [goal.room] : []
  const answer = world.building.rooms.findLast(({ type, isDemolished, isReachable }) => types.includes(type) && !isDemolished && isReachable)
  if (answer) return { kind: 'room', id: answer.id }
  if (room !== -1) return { kind: 'room', id: room }
  return shaft === -1 ? undefined : { kind: 'shaft', id: shaft }
}

const figureOf = (world: World, { template }: Request): FigureProgress => world.figures.find(({ name }) => template.startsWith(name))!

function advanceStory(world: World, figure: FigureProgress): void {
  figure.step++
  figure.nextStepAt = world.tick + STORY_DELAY_DAYS * TICKS_PER_DAY
  if (figure.step === STORY_STEPS) world.bonuses.push(figure.name)
}

function expire(world: World, request: Request): void {
  if (request.template === 'brokenCar') world.building.shafts[request.shaft].brokenCars = 0
  if (request.kind === 'story') figureOf(world, request).nextStepAt = world.tick + STORY_RETRY_DAYS * TICKS_PER_DAY
  close(world, request)
  // An incident that ends is no failure.
  if (request.kind === 'incident') return
  remember(world, request, false)
  world.events.push({ type: 'expired', request })
}

function prepareIncident(world: World, template: IncidentTemplate): Details | undefined {
  const { publicShafts, groundLevel } = world.building
  const rooms = usedRooms(world)
  switch (template) {
    case 'brokenCar': {
      const shaft = pickOne(world, publicShafts.filter(({ activeCars }) => activeCars >= 2))
      const cars = publicShafts.reduce((sum, { carCount }) => sum + carCount, 0)
      const isMaintained = reachableRooms(world, 'technical').length * TECHNICAL_ROOM_CARS >= cars
      const luck = world.bonuses.includes('nour') ? FIGURE_BONUS.breakdownPercent : 100
      const percent = ((isMaintained ? MAINTAINED_BREAKDOWN_PERCENT : 100) * luck) / 100
      return shaft && world.rng.chance(percent) ? { shaft: shaft.id } : undefined
    }
    case 'waterLeak':
      return locationOf(pickOne(world, rooms))
    case 'powerCut':
      return locationOf(pickOne(world, rooms.filter(({ level }) => level > groundLevel)))
    case 'noiseComplaint':
      return locationOf(pickOne(world, rooms.filter(({ type }) => roomSpec(type).use !== 'client')))
    case 'lateDelivery':
      return locationOf(pickOne(world, rooms.filter(({ type }) => type === 'shop' || type === 'cafe' || type === 'restaurant')))
    case 'inspection':
      return locationOf(pickOne(world, rooms.filter(({ type, dirt }) => roomSpec(type).isFood && dirt > 0 && dirt < DIRTY_FROM)))
    case 'crowd': {
      const room = pickOne(world, rooms.filter(({ type }) => roomSpec(type).use === 'client'))
      return room && { ...locationOf(room), amount: CROWD_VISITORS }
    }
    case 'lostItem': {
      const audience = pickOne(world, PUBLICS.filter((candidate) => tenantsOf(world, candidate) >= DESIRE_MIN_PEOPLE))
      return audience && { public: audience }
    }
  }
}

function startIncident(world: World, request: Request, traffic: Traffic): void {
  const { building } = world
  if (reachableRooms(world, 'security').length > 0) request.expiresAt = world.tick + (request.expiresAt - world.tick) / 2
  const { template, level, room, expiresAt: until, id } = request
  if (template === 'brokenCar') {
    const shaft = building.shafts[request.shaft]
    traffic.releasePassengers(shaft, shaft.carCount - 1, () => (shaft.brokenCars = 1))
  }
  if (template === 'waterLeak') building.rooms[room].dirt = 100
  if (template === 'waterLeak' || template === 'lateDelivery' || template === 'inspection') building.rooms[room].closedUntil = until
  if (template === 'powerCut') {
    for (const other of building.rooms) if (other.level === level && roomSpec(other.type).income > 0) other.closedUntil = until
  }
  if (template === 'noiseComplaint') world.loudLevels.push({ level, until, request: id })
  if (template === 'crowd' || template === 'lostItem') {
    world.effects.push({ kind: 'mood', public: request.public, amount: TROUBLE_MOOD, until, request: id })
  }
  if (template === 'crowd') inviteVisitors(world, 'tourist', request.amount, room, world.tick + 5, world.tick + 60)
}

/** Everything the incident caused now ends at the given time. */
export function shortenIncident(world: World, request: Request, until: number): void {
  for (const room of world.building.rooms) if (room.closedUntil === request.expiresAt) room.closedUntil = until
  for (const cause of [...world.loudLevels, ...world.effects]) if (cause.request === request.id) cause.until = until
  if (request.template === 'waterLeak' || request.template === 'inspection') world.building.rooms[request.room].dirt = 0
  request.expiresAt = until
}

/** Pays for an urgent fix, takes an opportunity, or declines. Returns false when it is not possible. */
export function answerRequest(world: World, id: number, accept: boolean): boolean {
  const request = world.requests.find((other) => other.id === id)
  if (!request || request.isAccepted) return false
  if (request.kind === 'demand' || request.kind === 'desire') {
    if (accept) return false
    close(world, request)
    return true
  }
  if (request.kind === 'opportunity') {
    if (accept) startOpportunity(world, request)
    close(world, request)
    return true
  }
  if (request.kind !== 'incident' || !accept || world.money < request.cost) return false
  spend(world, 'upkeep', request.cost)
  request.isAccepted = true
  shortenIncident(world, request, Math.min(request.expiresAt, world.tick + URGENT_FIX_MINUTES))
  return true
}

function prepareOpportunity(world: World, template: OpportunityTemplate): Details | undefined {
  const { rooms, visitors } = opportunity(template)
  if (rooms && !rooms.some((type) => isUnlocked(world, type) && reachableRooms(world, type).length > 0)) return undefined
  const used = usedRooms(world).filter(({ level }) => level > world.building.groundLevel)
  const highest = used.reduce<Room | undefined>((best, room) => (!best || room.level > best.level ? room : best), undefined)
  const room = template === 'congress' ? highest : pickOne(world, used)
  return room && { ...locationOf(room), amount: visitors ?? 0 }
}

function startOpportunity(world: World, { template, level, room, amount }: Request): void {
  const { money, public: audience, rooms, percent, isLoud } = opportunity(template as OpportunityTemplate)
  earn(world, 'rewards', money)
  if (isLoud) world.loudLevels.push({ level, until: world.tick + TICKS_PER_DAY })
  if (rooms && percent) {
    world.effects.push({ kind: 'attendance', roomTypes: [...rooms], amount: percent, until: world.tick + 2 * TICKS_PER_DAY })
  }
  const morning = (dayOf(world.tick) + 1) * TICKS_PER_DAY
  if (audience) inviteVisitors(world, audience, amount, room, morning + at(8), morning + at(9))
}

function inviteVisitors(world: World, audience: Public, count: number, room: number, from: number, to: number): void {
  for (let added = 0; added < count; added++) {
    const person = world.addPerson(Role.Visitor, PUBLICS.indexOf(audience), room)
    if (person === NOBODY) return
    world.people.nextActionTick[person] = world.rng.between(from, to)
  }
}
