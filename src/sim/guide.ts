import { DIRTY_FROM, LAST_STAR, STAR_RULES } from '../data/balance.ts'
import { IMPATIENT_AFTER_TICKS, roomSpec, type RoomType } from '../data/catalog.ts'
import { STORY_STEPS } from '../data/figures.ts'
import { DESERT_ADVICE, GUIDE_GOALS, GUIDE_STEPS, NOVELTIES, OPENING_NOTES, guideStepIndex, type GuideStep, type Novelty, type Sight } from '../data/guide.ts'
import { MORALE, RECEPTION, TRADES } from '../data/staff.ts'
import { isRubble, type Room } from './building.ts'
import type { GuideAction, Target } from './commands.ts'
import { earn, spend } from './economy.ts'
import { highestFloor } from './foundations.ts'
import { deskWait, groundHalls } from './hall.ts'
import { averageMorale } from './morale.ts'
import { topFloorAt } from './outlines.ts'
import { Parking, PersonState, isStaff } from './people.ts'
import { projectType, reachableRooms, starConditions, vocationOf } from './progress.ts'
import { openDemand } from './requests.ts'
import type { Shaft } from './shaft.ts'
import { dayOf } from './time.ts'
import { seasonOf } from './weather.ts'
import type { World } from './world.ts'

export interface GuideProgress {
  /** Steps passed or skipped. */
  step: number
  isStopped: boolean
  /** Floor to reach with the elevator, fixed when its step opens. */
  stretchTo: number
  seen: Sight[]
  told: Novelty[]
  /** What Odette is telling now, until the player closes it. */
  note?: Novelty
}

export interface GuideView {
  /** Missing once every step is passed. */
  step: GuideStep | undefined
  index: number
  isStopped: boolean
  progress?: { value: number; goal: number }
  /** The room or the elevator concerned, when it exists already. */
  target?: Target
  /** The player can only let the time run for now. */
  isWaiting: boolean
  /** Already paid once: the elevator is gone and comes first again. */
  isRepeated: boolean
  /** Where a room that the step asks for has been built, out of reach of the elevator. */
  strandedFloor?: number
  seen: Sight[]
  note: Novelty | undefined
}

/** A queue is worth a word from this many people who lose patience. */
const IMPATIENT_PEOPLE = 3

const newGuide = (step = 0, isStopped = false): GuideProgress => ({ step, isStopped, stretchTo: 0, seen: [], told: [] })

export function startGuide(world: World): void {
  world.guide = newGuide()
  tellNews(world, world.guide)
}

/** Steps to start from, for each of the three requests Odette had before the guide existed. */
const STEP_AFTER_OLD_REQUEST = [0, 1, 2]

/** A game saved before the guide goes on where Odette was. Those who had finished find the rest in the menu. */
export function adoptGuide(world: World): void {
  if (world.guide || !world.config.hasTutorial) return
  const { step } = world.figures[0]
  world.requests = world.requests.filter(({ template }) => !template.startsWith('odette'))
  const isOver = step >= STORY_STEPS
  world.guide = newGuide(isOver ? guideStepIndex('janitor') + 1 : STEP_AFTER_OLD_REQUEST[step], isOver)
  runGuide(world)
}

/** The rooms that a step asks for. */
const ROOMS_OF_STEP: Partial<Record<GuideStep, RoomType[]>> = { tenants: ['office', 'apartment'], cafe: ['cafe'], janitor: ['janitor'], hotel: ['hotelRoom'] }

const activeShafts = (world: World) => world.building.publicShafts.filter(({ isDemolished }) => !isDemolished)
const tallestShaft = (world: World): Shaft | undefined =>
  activeShafts(world).reduce<Shaft | undefined>((best, shaft) => (!best || shaft.top > best.top ? shaft : best), undefined)
const countOf = (world: World, step: GuideStep) => ROOMS_OF_STEP[step]!.reduce((sum, type) => sum + reachableRooms(world, type).length, 0)

function hasLift(world: World): boolean {
  const { groundLevel } = world.building
  return activeShafts(world).some(({ bottom, top }) => bottom <= groundLevel && top >= groundLevel + GUIDE_GOALS.liftFloor)
}

/** Nothing works without an elevator: once demolished or undone, it comes first again. */
function shownStep(world: World, guide: GuideProgress): GuideStep | undefined {
  const step = GUIDE_STEPS[guide.step]?.name
  return step && !hasLift(world) ? 'lift' : step
}

/** Where a counted step stands. */
function progressOf(world: World, guide: GuideProgress, step: GuideStep): { value: number; goal: number } | undefined {
  switch (step) {
    case 'tenants':
      return { value: countOf(world, step), goal: GUIDE_GOALS.tenants }
    case 'hotel':
      return { value: countOf(world, step), goal: GUIDE_GOALS.hotelRooms }
    case 'car':
      return { value: Math.max(0, ...activeShafts(world).map(({ carCount }) => carCount)), goal: GUIDE_GOALS.cars }
    case 'stretch': {
      const shaft = tallestShaft(world)
      if (!shaft) return { value: 0, goal: guide.stretchTo }
      // Another elevator may be the tallest since the step opened, in a lower building.
      return { value: world.building.toFloor(shaft.top), goal: Math.min(guide.stretchTo, topFloorAt(world.building, shaft.x)) }
    }
    case 'star':
      return { value: world.population, goal: STAR_RULES[GUIDE_GOALS.star].population }
    default:
      return undefined
  }
}

function isStepDone(world: World, guide: GuideProgress, step: GuideStep): boolean {
  switch (step) {
    case 'lift':
      return hasLift(world)
    case 'time':
      return world.population > 0 || world.building.rooms.some(({ type, present }) => type !== 'hall' && present > 0)
    case 'cafe':
    case 'janitor':
      return countOf(world, step) > 0
    case 'sheet':
    case 'reviews':
    case 'noise':
    case 'requests':
      return guide.seen.includes(step)
    case 'price':
      return world.building.rooms.some(({ isDemolished, price }) => !isDemolished && price !== 'normal')
    case 'star':
      return world.star >= GUIDE_GOALS.star
    case 'policy':
      return world.policies.length > 0
    default: {
      const { value, goal } = progressOf(world, guide, step)!
      return value >= goal
    }
  }
}

function openStep(world: World, guide: GuideProgress): void {
  const step = GUIDE_STEPS[guide.step]?.name
  if (step === 'stretch') {
    const floor = progressOf(world, guide, 'stretch')!.value
    guide.stretchTo = Math.min(GUIDE_GOALS.tallEnough, highestFloor(world), Math.max(floor, GUIDE_GOALS.liftFloor) + GUIDE_GOALS.addedFloors)
  }
  if (step === 'requests' && world.requests.length === 0) openDemand(world)
}

/** Her bonus comes with the cleaning, or as soon as the player does without her. */
function giveBonus(world: World): void {
  world.figures[0].step = STORY_STEPS
  if (!world.bonuses.includes('odette')) world.bonuses.push('odette')
}

function leaveStep(world: World, guide: GuideProgress): void {
  if (GUIDE_STEPS[guide.step].name === 'janitor') giveBonus(world)
  guide.step++
  openStep(world, guide)
}

/** Passes the steps that are done, even in pause, then tells what is new. */
export function runGuide(world: World): void {
  const { guide } = world
  if (!guide || guide.isStopped) return
  const stepBefore = guide.step
  let gain = 0
  /** A step that is done as soon as it opens deserves another word. */
  let isAlready = false
  while (guide.step < GUIDE_STEPS.length && isStepDone(world, guide, GUIDE_STEPS[guide.step].name)) {
    const { name, money } = GUIDE_STEPS[guide.step]
    const target = targetOf(world, name)
    earn(world, 'rewards', money)
    gain += money
    leaveStep(world, guide)
    world.events.push({ type: 'guideStep', step: name, money, isAlready, target })
    isAlready = true
  }
  const { lastBuild } = world
  if (gain > 0 && lastBuild) lastBuild.guide = { step: lastBuild.guide?.step ?? stepBefore, gain: (lastBuild.guide?.gain ?? 0) + gain }
  tellNews(world, guide)
}

/** What the place has of its own comes before the first step, and the rest once the player knows the basics. */
function tellNews(world: World, guide: GuideProgress): void {
  if (guide.note) return
  const novelties = guide.step < guideStepIndex('star') ? OPENING_NOTES : NOVELTIES
  guide.note = novelties.find((novelty) => !guide.told.includes(novelty) && isNews(world, guide, novelty))
  if (!guide.note) return
  guide.told.push(guide.note)
  world.events.push({ type: 'guideNote' })
}

/** Undoing a construction takes back the steps passed since, with their gains: they will be paid when they are done again. */
export function takeBackSteps(world: World, passed: { step: number; gain: number }): void {
  if (!world.guide) return
  world.guide.step = passed.step
  spend(world, 'rewards', passed.gain)
}

export function answerGuide(world: World, action: GuideAction): boolean {
  if (action === 'resume') {
    if (!world.guide) startGuide(world)
    world.guide!.isStopped = false
    openStep(world, world.guide!)
    return true
  }
  const { guide } = world
  if (!guide || guide.isStopped) return false
  if (action === 'closeNote') guide.note = undefined
  if (action === 'skip') {
    const step = shownStep(world, guide)
    if (!step || step === 'lift') return false
    leaveStep(world, guide)
  }
  if (action === 'stop') {
    guide.isStopped = true
    guide.note = undefined
    giveBonus(world)
  }
  return true
}

export function seeSight(world: World, sight: Sight): void {
  const { guide } = world
  if (guide && !guide.seen.includes(sight)) guide.seen.push(sight)
}

const dirtyRoom = (world: World): Room | undefined => world.building.rooms.find((room) => !room.isDemolished && room.isReachable && room.dirt >= DIRTY_FROM)
const brokenShaft = (world: World): Shaft | undefined => activeShafts(world).find(({ brokenCars }) => brokenCars > 0)

const crowdedHall = (world: World): Room | undefined => groundHalls(world).find((hall) => deskWait(world, hall) > RECEPTION.freeMinutes)

const hasAngryTrade = (world: World): boolean => TRADES.some((trade) => (averageMorale(world, trade) ?? MORALE.start) < MORALE.angry)

function hasLongQueue({ people, tick }: World): boolean {
  let impatient = 0
  for (let person = 0; person < people.count; person++) {
    const isPublic = !isStaff(people.role[person])
    if (isPublic && people.state[person] === PersonState.Waiting && tick - people.waitStart[person] > IMPATIENT_AFTER_TICKS) impatient++
  }
  return impatient >= IMPATIENT_PEOPLE
}

/** Offices without car parks, where people come by car. */
function lacksCarParks(world: World): boolean {
  const { people, config, star } = world
  if (!config.place.cars || star < DESERT_ADVICE.parkingStar || vocationOf(world) !== 'business') return false
  let cars = 0
  for (let person = 0; person < people.count; person++) {
    if (people.state[person] !== PersonState.Free && people.parking[person] === Parking.InVain) cars++
  }
  return cars >= DESERT_ADVICE.carsWithoutPlace
}

/** Only the reputation is missing, barely, and there is money to help it. */
function isHeldBackByRatings(world: World): boolean {
  if (!world.config.place.heat || world.star !== LAST_STAR - 1 || world.money < DESERT_ADVICE.plentyOfMoney) return false
  const missing = starConditions(world).filter(({ isDone }) => !isDone)
  return missing.length === 1 && missing[0].name === 'reputation' && missing[0].goal - missing[0].value <= DESERT_ADVICE.reputationGap
}

const hasRubble = ({ building }: World): boolean => building.heaps?.some(isRubble) === true
const cannotGrow = ({ config }: World): boolean => config.place.outlines?.every(({ isFixed }) => isFixed) === true
const hasProject = ({ building }: World): boolean => building.rooms.some(({ type, isDemolished }) => roomSpec(type).use === 'project' && !isDemolished)

function isNews(world: World, guide: GuideProgress, novelty: Novelty): boolean {
  switch (novelty) {
    // How to begin: too late for a tower that has grown without her.
    case 'heat':
      return world.config.place.heat !== undefined && world.building.activeRooms('cooling').length === 0 && world.building.rooms.length < DESERT_ADVICE.roomsBeforeCooling
    case 'basement':
      return world.config.place.foundations !== undefined && world.building.activeRooms('foundation').length === 0
    case 'rubble':
      return hasRubble(world)
    case 'finds':
      return world.config.place.finds !== undefined && hasRubble(world)
    // Once she has shown what brings visitors in, and before the homes have taken everything.
    case 'crampedPlace':
      return world.star < GUIDE_GOALS.star && guide.step > guideStepIndex('cafe') && cannotGrow(world)
    case 'keepPlace':
      return world.star >= GUIDE_GOALS.keepPlaceStar && cannotGrow(world) && !hasProject(world)
    case 'farewell':
      return guide.step >= GUIDE_STEPS.length
    case 'policy':
      return world.policies.length > 0
    case 'overdraft':
      return world.money < 0
    case 'breakdown':
      return brokenShaft(world) !== undefined
    case 'reception':
      return crowdedHall(world) !== undefined
    case 'morale':
      return hasAngryTrade(world)
    case 'strikeNotice':
      return world.requests.some(({ template }) => template === 'strikeNotice')
    case 'secondHall':
      return world.star >= GUIDE_GOALS.secondHallStar && groundHalls(world).length < 2
    case 'queue':
      return hasLongQueue(world)
    case 'dirt':
      return dirtyRoom(world) !== undefined
    case 'storm':
      return world.stormDay === dayOf(world.tick) + 1
    case 'season':
      return seasonOf(world) !== undefined
    case 'project':
      return projectType(world) !== undefined
    case 'parking':
      return lacksCarParks(world)
    case 'lastStar':
      return isHeldBackByRatings(world)
  }
}

const targetRoom = (room: Room | undefined): Target | undefined => room && { kind: 'room', id: room.id }
const targetShaft = (shaft: Shaft | undefined): Target | undefined => shaft && { kind: 'shaft', id: shaft.id }
const newest = (world: World, types: RoomType[]) =>
  world.building.rooms.findLast(({ type, isDemolished, isReachable }) => types.includes(type) && !isDemolished && isReachable)
const busiestShaft = (world: World): Shaft | undefined =>
  activeShafts(world).reduce<Shaft | undefined>((best, shaft) => (!best || shaft.waitingTotal > best.waitingTotal ? shaft : best), undefined)

/** What the step is about: the elevator to improve, the room to open, or what has just been built. */
function targetOf(world: World, step: GuideStep): Target | undefined {
  const { rooms } = world.building
  switch (step) {
    case 'lift':
    case 'stretch':
      return targetShaft(tallestShaft(world))
    case 'car':
      return targetShaft(activeShafts(world).find(({ carCount }) => carCount >= GUIDE_GOALS.cars) ?? busiestShaft(world))
    case 'time':
      return targetRoom(newest(world, ROOMS_OF_STEP.tenants!))
    case 'tenants':
    case 'cafe':
    case 'janitor':
    case 'hotel':
      return targetRoom(newest(world, ROOMS_OF_STEP[step]!))
    case 'sheet':
      return targetRoom(rooms.find(({ isDemolished, occupants }) => !isDemolished && occupants > 0) ?? newest(world, ['office', 'apartment', 'cafe']))
    case 'price': {
      const isPaid = (room: Room) => !room.isDemolished && room.isReachable && roomSpec(room.type).income > 0
      return targetRoom(rooms.find((room) => isPaid(room) && room.price !== 'normal') ?? rooms.find((room) => isPaid(room) && room.type === 'cafe') ?? rooms.find(isPaid))
    }
    default:
      return undefined
  }
}

function noteTarget(world: World, note: Novelty): Target | undefined {
  if (note === 'dirt') return targetRoom(dirtyRoom(world))
  if (note === 'breakdown') return targetShaft(brokenShaft(world))
  if (note === 'reception') return targetRoom(crowdedHall(world))
  return note === 'queue' ? targetShaft(busiestShaft(world)) : undefined
}

export function guideView(world: World): GuideView | undefined {
  const { guide } = world
  if (!guide) return undefined
  const step = shownStep(world, guide)
  const { isStopped, seen, note } = guide
  const isWaiting = (step === 'reviews' && world.reviews.length === 0) || (step === 'policy' && world.star < GUIDE_GOALS.star)
  const types = step && ROOMS_OF_STEP[step]
  const lift = tallestShaft(world)
  // In another building, that elevator would never reach it.
  const isLeftOut = (room: Room) => !room.isDemolished && !room.isReachable && lift !== undefined && world.building.isTogether(lift, room)
  const stranded = types && world.building.rooms.findLast((room) => types.includes(room.type) && isLeftOut(room))
  return {
    step, isStopped, seen, note, isWaiting,
    index: step === 'lift' ? 0 : guide.step,
    isRepeated: step === 'lift' && guide.step > 0,
    strandedFloor: stranded && world.building.toFloor(stranded.level),
    progress: step && progressOf(world, guide, step),
    target: note ? noteTarget(world, note) : step && targetOf(world, step),
  }
}
