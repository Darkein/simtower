import { DIRTY_FROM, TROUBLE_STAR } from '../data/balance.ts'
import { PUBLICS, roomSpec, type Public } from '../data/catalog.ts'
import { FIGURE_SPECS, STORY_STEPS } from '../data/figures.ts'
import { QUIET_DAYS, guideStepIndex } from '../data/guide.ts'
import {
  ATTENDANCE_REWARD_PERCENT, CROWD_VISITORS, DEMANDS, DEMAND_DAYS, DESIRES, DESIRES_PER_CYCLE, DESIRE_DAYS, DESIRE_MIN_PEOPLE,
  DESIRE_REWARD_DAYS, DRAWN_INCIDENTS, GOALS, INCIDENTS, MAX_ACTIVE_REQUESTS, MOOD_REWARD, OPPORTUNITIES, REQUEST_COOLDOWN_DAYS, REQUEST_HOURS,
  REQUEST_INTERVAL, REWARD_DAYS, STORY_DAYS, STORY_DELAY_DAYS, STORY_RETRY_DAYS, TROUBLE_MOOD, opportunity, roomsMeeting,
  type ConflictTemplate, type DemandTemplate, type DesireTemplate, type Goal, type IncidentTemplate, type OpportunityTemplate, type StoryTemplate,
} from '../data/requests.ts'
import { RECEPTION, type Trade } from '../data/staff.ts'
import { isOnLevel, type Room } from './building.ts'
import { noteSatisfied } from './feats.ts'
import type { Target } from './commands.ts'
import { isAttended } from './demand.ts'
import { earn } from './economy.ts'
import { createGoal, isGoalDone, pickOne, type Details } from './goals.ts'
import { groundHalls } from './hall.ts'
import { NOBODY, Role, markInvited } from './people.ts'
import { isRoomUsed, isUnlocked, reachableRooms, tenantsOf } from './progress.ts'
import type { FigureProgress, Request, RequestKind, RequestTemplate } from './requestTypes.ts'
import { isOpenHour } from './shifts.ts'
import { currentNoise } from './survey.ts'
import { DAYS_PER_CYCLE, NEVER, TICKS_PER_DAY, at, dayOf, timeOfDay } from './time.ts'
import type { Traffic } from './traffic.ts'
import type { World } from './world.ts'

export const REQUEST_CHECK_MINUTES = 10
/** The first check from this tick. */
export const nextRequestCheck = (tick: number) => Math.ceil(tick / REQUEST_CHECK_MINUTES) * REQUEST_CHECK_MINUTES
const DESIRE_TIME = at(7)
/** Minutes before the first and the last visitor of a crowd. */
const CROWD_ARRIVAL = { from: 5, to: 60 }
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
    if (request.template === 'inspection' && world.building.rooms[request.room].dirt === 0) shortenIncident(world, request, world.tick)
    if (isAnswered(world, request)) succeed(world, request)
    else if (request.expiresAt <= world.tick) expire(world, request, traffic)
  }
  world.effects = world.effects.filter(({ until }) => until > world.tick)
  world.loudLevels = world.loudLevels.filter(({ until }) => until > world.tick)
  const time = timeOfDay(world.tick)
  if (time === DESIRE_TIME && dayOf(world.tick) % DAYS_PER_CYCLE === 0 && !isLearning(world)) openDesires(world)
  // A conflict changes nothing to what the others ask for.
  const others = world.requests.filter(({ kind }) => kind !== 'conflict')
  if (others.filter(({ kind }) => kind === 'demand' || kind === 'opportunity').length >= MAX_ACTIVE_REQUESTS) return
  if (openStory(world)) return
  const isTooSoon = others.length > 0 && (world.tick < world.nextRequestTick || dayOf(world.tick) === 0)
  if (isTooSoon || isLearning(world) || time < at(REQUEST_HOURS.from) || time >= at(REQUEST_HOURS.to)) return
  openEvent(world, traffic)
}

/** Neither wear nor trouble yet, except the inspections. */
export const isCalm = ({ star, staffing, tick }: World): boolean => star < TROUBLE_STAR || tick < staffing!.calmUntil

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
    open(world, 'story', template, details, world.tick + STORY_DAYS * TICKS_PER_DAY)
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
  // Left out before the draw, which would change elsewhere.
  const isPossible = (template: DemandTemplate) => world.config.place.heat !== undefined || DEMANDS[template].goal.kind !== 'cool'
  const demands = (Object.keys(DEMANDS) as DemandTemplate[]).filter(isPossible).filter(isReadyIn(world))
  return openFirstPossible(world, 'demand', demands, (template) => createGoal(world, DEMANDS[template].goal, false))
}

function openEvent(world: World, traffic: Traffic): void {
  const isReady = isReadyIn(world)
  // One at a time, except inspections and what comes from the wear: they last until somebody comes, and would keep the others away from a neglected tower.
  const isTroubled = world.requests.some(({ template }) => template === 'noiseComplaint' || template === 'crowd')
  const incidents = DRAWN_INCIDENTS.filter((template) =>
    template === 'inspection' ? (world.templateReadyAt.inspection ?? 0) <= world.tick : !isTroubled && isReady(template) && !isCalm(world))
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
  world: World, kind: RequestKind, templates: Template[], prepare: (template: Template) => Details | undefined, givenDays?: number,
): Request | undefined {
  const candidates = [...templates]
  while (candidates.length > 0) {
    const [template] = candidates.splice(world.rng.next() % candidates.length, 1)
    const details = prepare(template)
    if (!details) continue
    const days = givenDays ?? daysOf(template)
    const request = open(world, kind, template, details, days === undefined ? NEVER : world.tick + days * TICKS_PER_DAY)
    if (kind !== 'desire') {
      world.templateReadyAt[template] = world.tick + REQUEST_COOLDOWN_DAYS * TICKS_PER_DAY
      world.nextRequestTick = world.tick + world.rng.between(REQUEST_INTERVAL.min, REQUEST_INTERVAL.max)
    }
    return request
  }
  return undefined
}

const incidentSpec = (template: IncidentTemplate): { days?: number; cost?: number } => INCIDENTS[template]

function daysOf(template: RequestTemplate): number | undefined {
  if (template in INCIDENTS) return incidentSpec(template as IncidentTemplate).days
  return isGoalTemplate(template) ? (GOALS[template].days ?? DEMAND_DAYS) : 1
}

function open(world: World, kind: RequestKind, template: RequestTemplate, details: Details, expiresAt: number): Request {
  const isDesire = kind === 'desire'
  const spec = isGoalTemplate(template) ? GOALS[template] : undefined
  const money = kind === 'opportunity' ? opportunity(template as OpportunityTemplate).money : (spec?.money ?? 0)
  const request: Request = {
    id: world.nextRequestId++, template, kind, public: spec?.public, createdAt: world.tick, expiresAt,
    isAccepted: false, room: -1, shaft: -1, level: -1, amount: 0,
    cost: kind === 'incident' ? (incidentSpec(template as IncidentTemplate).cost ?? 0) : 0,
    reward: {
      money,
      mood: isDesire || spec?.mood ? MOOD_REWARD : 0,
      attendance: isDesire || spec?.attendance ? ATTENDANCE_REWARD_PERCENT : 0,
      days: isDesire ? DESIRE_REWARD_DAYS : REWARD_DAYS,
    },
    ...details,
  }
  world.requests.push(request)
  world.events.push({ type: kind === 'incident' || kind === 'conflict' ? 'incident' : 'request' })
  return request
}

/** A notice has no place; a strike is seen in the entrance hall. The date and the end are up to the trade: see strikes.ts. */
export function openConflict(world: World, template: ConflictTemplate, trade: Trade, expiresAt: number): void {
  const request = open(world, 'conflict', template, template === 'strike' ? locationOf(world.building.rooms[0])! : {}, expiresAt)
  request.trade = trade
}

export function closeConflict(world: World, trade: Trade): void {
  world.requests = world.requests.filter((request) => request.trade !== trade)
}

const close = (world: World, request: Request) => {
  world.requests = world.requests.filter((other) => other !== request)
}

/** What they were about is gone, with everything they caused. */
export function cancelRequests(world: World, isGone: (request: Request) => boolean): void {
  for (const request of world.requests.filter(isGone)) {
    shortenIncident(world, request, world.tick)
    close(world, request)
  }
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
  noteSatisfied(world)
  close(world, request)
  remember(world, request, true)
  world.events.push({ type: 'success', request, target: answerOf(world, request) })
}

/** The room or the elevator that pleased them: the last one built, unless the request was about one in particular. */
function answerOf(world: World, { template, room, shaft }: Request): Target | undefined {
  if (!isGoalTemplate(template)) return undefined
  const { goal }: { goal: Goal } = GOALS[template]
  const types = goal.kind === 'near' ? roomsMeeting(goal.wanted) : goal.kind === 'total' ? goal.rooms : 'room' in goal ? roomsMeeting(goal.room) : []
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

function expire(world: World, request: Request, traffic: Traffic): void {
  if (request.template === 'brokenCar') {
    world.building.shafts[request.shaft].brokenCars = 0
    // The routes are worked out with the cars in service.
    traffic.refreshRoutes()
  }
  if (request.kind === 'story') figureOf(world, request).nextStepAt = world.tick + STORY_RETRY_DAYS * TICKS_PER_DAY
  close(world, request)
  // An incident that ends is no failure.
  if (request.kind === 'incident') return
  remember(world, request, false)
  world.events.push({ type: 'expired', request })
}

/** Never without a cause that the player can see, and remove. */
function prepareIncident(world: World, template: (typeof DRAWN_INCIDENTS)[number]): Details | undefined {
  const rooms = usedRooms(world)
  switch (template) {
    case 'inspection':
      return locationOf(pickOne(world, rooms.filter(({ type, dirt, closedUntil }) => roomSpec(type).isFood && dirt >= DIRTY_FROM && closedUntil <= world.tick)))
    case 'noiseComplaint':
      return locationOf(pickOne(world, rooms.filter((room) => roomSpec(room.type).use !== 'client' && currentNoise(world, room) !== 'low')))
    case 'crowd': {
      const hasQueued = groundHalls(world).some(({ deskWaits = [0, 0] }) => deskWaits[1] > RECEPTION.freeMinutes)
      const { tick } = world
      const isOpen = (room: Room) => isOpenHour(room.type, tick) && isOpenHour(room.type, tick + CROWD_ARRIVAL.to) && room.closedUntil <= tick && isAttended(world, room)
      const room = hasQueued ? pickOne(world, rooms.filter(isOpen)) : undefined
      return room && { ...locationOf(room), amount: CROWD_VISITORS }
    }
  }
}

/** Trouble that comes from the wear: it does not delay what people ask for. */
export function openTrouble(world: World, traffic: Traffic, template: 'brokenCar' | 'waterLeak' | 'powerCut', details: Details): void {
  startIncident(world, open(world, 'incident', template, details, NEVER), traffic)
}

/** What happens on a floor stays in its building. */
export const isInBuildingOf = ({ building }: World, { room: id }: Request, room: Room): boolean => id === -1 || building.isTogether(building.rooms[id], room)

/** Does this incident close this room? */
function isClosedBy(world: World, request: Request, room: Room): boolean {
  const { template, room: id, level } = request
  if (template === 'powerCut') return isOnLevel(room, level) && isInBuildingOf(world, request, room) && roomSpec(room.type).income > 0
  return (template === 'waterLeak' || template === 'inspection' || template === 'lateDelivery') && room.id === id
}

/** To do again each time the end of an incident changes, or for a new room: another one may keep the same room closed for longer. */
export function closeRooms(world: World, cause: Request): void {
  for (const room of world.building.rooms) {
    if (isClosedBy(world, cause, room)) room.closedUntil = Math.max(...world.requests.filter((request) => isClosedBy(world, request, room)).map(({ expiresAt }) => expiresAt))
  }
}

/** Only where it is read: nothing changes in the other places. */
const sourceOf = ({ building }: World, room: number): { room?: number } => (building.outlines ? { room } : {})

function startIncident(world: World, request: Request, traffic: Traffic): void {
  const { building } = world
  const { template, level, room, expiresAt: until, id } = request
  if (template === 'brokenCar') {
    const shaft = building.shafts[request.shaft]
    traffic.releasePassengers(shaft, shaft.carCount - 1, () => (shaft.brokenCars = 1))
  }
  if (template === 'waterLeak') building.rooms[room].dirt = 100
  if (template === 'noiseComplaint') world.loudLevels.push({ level, until, request: id, ...sourceOf(world, room) })
  if (template === 'crowd') {
    world.effects.push({ kind: 'mood', amount: TROUBLE_MOOD, until, request: id })
    inviteVisitors(world, 'tourist', request.amount, room, world.tick + CROWD_ARRIVAL.from, world.tick + CROWD_ARRIVAL.to)
  }
  closeRooms(world, request)
}

/** Everything the incident caused now ends at the given time. */
export function shortenIncident(world: World, request: Request, until: number): void {
  for (const cause of [...world.loudLevels, ...world.effects]) if (cause.request === request.id) cause.until = until
  if (request.template === 'waterLeak' || request.template === 'inspection') world.building.rooms[request.room].dirt = 0
  request.expiresAt = until
  closeRooms(world, request)
}

/** Takes an opportunity, or declines a request. Returns false when it is not possible: nobody can pay for an incident to end. */
export function answerRequest(world: World, id: number, accept: boolean): boolean {
  const request = world.requests.find((other) => other.id === id)
  const isOffer = request?.kind === 'opportunity'
  const isWish = request?.kind === 'demand' || request?.kind === 'desire'
  if (!request || !(isOffer || (isWish && !accept))) return false
  if (isOffer && accept) startOpportunity(world, request)
  close(world, request)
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
  if (isLoud) world.loudLevels.push({ level, until: world.tick + TICKS_PER_DAY, ...sourceOf(world, room) })
  if (rooms && percent) {
    world.effects.push({ kind: 'attendance', roomTypes: [...rooms], amount: percent, until: world.tick + 2 * TICKS_PER_DAY })
  }
  if (!audience) return
  const [[opening]] = roomSpec(world.building.rooms[room].type).openings ?? [[8]]
  const start = (dayOf(world.tick) + 1) * TICKS_PER_DAY + at(opening)
  inviteVisitors(world, audience, amount, room, start, start + 60)
}

function inviteVisitors(world: World, audience: Public, count: number, room: number, from: number, to: number): void {
  for (let added = 0; added < count; added++) {
    const person = world.addPerson(Role.Visitor, PUBLICS.indexOf(audience), room)
    if (person === NOBODY) return
    world.people.actAt(person, world.rng.between(from, to))
    // Only where it is read: nothing changes in the other places.
    if (world.config.place.heat) markInvited(world.people, person)
  }
}
