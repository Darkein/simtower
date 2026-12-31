import { computed } from 'vue'
import { MOOD, ratingFrom } from '../data/balance.ts'
import { ROOMS, type RoomType } from '../data/catalog.ts'
import { FIGURES, STORY_STEPS, type FigureName } from '../data/figures.ts'
import { GOALS, opportunity, roomsMeeting, type Goal, type OpportunityTemplate } from '../data/requests.ts'
import { REQUEST_TEXTS, requestBody } from '../data/requestTexts.ts'
import { JOB_OF_INCIDENT, TRADE_OF_JOB, type Job } from '../data/staff.ts'
import {
  FIGURE_TEXTS, GOOD_SERVICE_TEXTS, NOTHING_TO_PAY, NO_PARKING_TEXTS, PUBLIC_NAMES, REGRET_TEXTS, REVIEW_TEXTS, ROOM_TEXTS, TRADE_TEXTS, floorName, formatMoney, formatRating, neededRoomText, plural, repairText, reviewerName, workerName,
} from '../data/texts.ts'
import type { Tool } from '../game.ts'
import type { Place, ProblemKind } from '../render/viewApi.ts'
import type { Target } from '../sim/commands.ts'
import type { RepairState } from '../sim/repairs.ts'
import type { ClosedRequest, Request, RequestKind } from '../sim/requestTypes.ts'
import type { MoodCause, Review } from '../sim/world.ts'
import type { ContractorView, RequestView } from '../worker/protocol.ts'
import { useStatus, useUi } from './context.ts'
import type { IconName } from './icons.ts'
import { describeConflict, whenText, type ConflictView } from './staff.ts'

/** The sign of each trouble. A lost item and a strike notice have no floor, so no sign: they mark the counter of the requests. */
const INCIDENT_KINDS: Partial<Record<Request['template'], ProblemKind>> = {
  brokenCar: 'breakdown', waterLeak: 'breakdown', powerCut: 'breakdown', lateDelivery: 'breakdown', noiseComplaint: 'noise', inspection: 'dirt', crowd: 'wait', strike: 'staff',
}
/** The room that those who end the incidents come from. */
const ROOM_OF_JOB: Partial<Record<Job, RoomType>> = { technician: 'technical', guard: 'security', cleaner: 'janitor' }
/** The others end by themselves. */
const UNTIL_REPAIRED: Request['template'][] = ['brokenCar', 'waterLeak', 'powerCut', 'inspection']
const CAUSE_KINDS: Partial<Record<MoodCause, ProblemKind>> = { wait: 'wait', noise: 'noise', dirt: 'dirt', trouble: 'breakdown', reception: 'wait', strike: 'staff' }
const KIND_NAMES: Record<RequestKind, string> = { demand: 'Demande', desire: 'Envie', incident: 'Incident', opportunity: 'Opportunité', story: 'Histoire', conflict: 'Personnel' }
export const KIND_ICONS: Record<RequestKind, IconName> = { demand: 'requests', desire: 'desire', incident: 'warning', opportunity: 'opportunity', story: 'story', conflict: 'strike' }
/** Conflicts, then incidents, while nobody takes care of them: they cost something every hour. */
const URGENCY: Partial<Record<RequestKind, number>> = { conflict: 2, incident: 1 }
const urgencyOf = ({ kind, isPressing }: RequestCard) => (isPressing ? (URGENCY[kind] ?? 0) : 0)
/** Incidents that spoil a whole floor. */
export const FLOOR_INCIDENTS: Request['template'][] = ['powerCut', 'noiseComplaint']
/** Without visitors, an opportunity takes place on a whole floor: no room in particular. */
const isAboutFloor = ({ kind, template }: Request) => FLOOR_INCIDENTS.includes(template) || (kind === 'opportunity' && !opportunity(template as OpportunityTemplate).visitors)
const LOW_RATING = 3
const SHOWN_REVIEWS = 12
const SHOWN_ROOM_REVIEWS = 3

export interface RequestCard {
  id: number
  kind: RequestKind
  /** An incident or a conflict that nobody takes care of: the only ones in red. */
  isPressing: boolean
  /** Not unfolded yet. */
  isNew: boolean
  /** The look of its stub. */
  tone: RequestKind
  sign?: ProblemKind
  icon: IconName
  from: string
  /** In one line: what is being done, or else who asks. */
  summary: string
  title: string
  body: string
  /** Who takes care of it. When nobody does, also how to have somebody. */
  help?: { state: string; advice?: string }
  timeLeft?: string
  reward?: string
  /** Somebody from outside may come, or is on the way. */
  contractor?: { view: ContractorView; target: Target }
  conflict?: ConflictView
  offer?: { accept: string; decline: string }
  canIgnore: boolean
  /** Missing when the request concerns no place. */
  level?: number
  floor?: number
  x?: number
  /** What is framed when the player asks to see it. */
  subject?: Place
}

export interface ReviewCard {
  key: string
  room: number
  rating: string
  isBad: boolean
  sign?: ProblemKind
  icon?: IconName
  author: string
  quote: string
  where: string
}

export const figureOf = ({ template }: Pick<Request, 'template'>): FigureName | undefined => FIGURES.find((name) => template.startsWith(name))

function timeLeft({ expiresAt, template }: Request, tick: number): string | undefined {
  if (UNTIL_REPAIRED.includes(template)) return undefined
  const hours = Math.max(1, Math.ceil((expiresAt - tick) / 60))
  return hours > 24 ? plural(Math.ceil(hours / 24), 'jour') : `${hours} h`
}

/** Who asks: a named figure, or a public. */
export function senderOf(request: Pick<Request, 'kind' | 'template' | 'public'>): string {
  const { kind, public: audience } = request
  const figure = kind === 'story' ? figureOf(request) : undefined
  if (figure) return FIGURE_TEXTS[figure].name
  const isFromPublic = (kind === 'demand' || kind === 'desire') && audience
  return isFromPublic ? `${KIND_NAMES[kind]}, ${PUBLIC_NAMES[audience].toLowerCase()}` : KIND_NAMES[kind]
}

export function rewardOf({ kind, reward, template, public: audience }: ClosedRequest | Request): string | undefined {
  if (kind === 'incident' || kind === 'conflict') return undefined
  const parts = reward.money > 0 ? [formatMoney(reward.money)] : []
  if (reward.attendance) parts.push(`fréquentation +${reward.attendance} %`)
  if (reward.mood) parts.push(`humeur +${reward.mood}`)
  const figure = kind === 'story' && template.endsWith(String(STORY_STEPS)) ? figureOf({ template }) : undefined
  if (figure) parts.push(FIGURE_TEXTS[figure].bonus.toLowerCase())
  if (!reward.attendance && !reward.mood) return `Gain : ${parts.join(', ')}`
  const group = audience ? ` (${PUBLIC_NAMES[audience].toLowerCase()}, ${reward.days} jours)` : ''
  return `Gain : ${parts.join(', ')}${group}`
}

export function useRequests() {
  const { game, view } = useUi()
  const status = useStatus()
  const rooms = computed(() => new Map(game.building.value?.rooms.map((room) => [room.id, room])))
  const basements = computed(() => game.building.value?.size.basements ?? 0)

  function placeOf({ id, template, room, shaft, level }: Request): { x: number; level: number } | undefined {
    /** The request of a broken car says which shaft: only the display knows where the car stopped. */
    const problem = [...view.problems.value.flatMap(({ problems }) => problems), ...view.repairs.value].find(({ incident }) => incident?.request === id)
    // The sign may be on a tall room that starts lower.
    if (problem) return { x: problem.x, level: FLOOR_INCIDENTS.includes(template) ? level : problem.level }
    const place = rooms.value.get(room)
    if (place) return { x: place.x + ROOMS[place.type].width / 2, level: place.level }
    const cage = game.building.value?.shafts.find(({ id }) => id === shaft)
    if (cage) return { x: cage.x + 1, level: Math.round((cage.bottom + cage.top) / 2) }
    const [span] = level > 0 ? (game.building.value?.spans[level] ?? []) : []
    return span && { x: (span.start + span.end) / 2, level }
  }

  /** The room or the shaft that the request is about, or else its floor. */
  function subjectOf(request: Request): Place | undefined {
    const { room, shaft, level } = request
    if (!isAboutFloor(request) && rooms.value.has(room)) return { kind: 'room', id: room }
    if (game.building.value?.shafts.some(({ id }) => id === shaft)) return { kind: 'shaft', id: shaft }
    return level > 0 ? { kind: 'floor', level, x: game.building.value?.outlines && rooms.value.get(room)?.x } : undefined
  }

  function toCard(request: RequestView): RequestCard {
    const { id, kind, template, amount, public: audience, isAccepted, repair, contractor, trade } = request
    const { title, accept, decline } = REQUEST_TEXTS[template]
    const place = placeOf(request)
    const floor = place && place.level - basements.value
    const type = rooms.value.get(request.room)?.type
    const group = audience ? PUBLIC_NAMES[audience].toLowerCase() : ''
    const where = kind === 'incident' && floor !== undefined ? floorName(floor) : undefined
    const from = trade ? TRADE_TEXTS[trade].name : senderOf(request) + (where ? `, ${where.toLowerCase()}` : '')
    const tradeView = status.value.staff.trades.find((other) => other.trade === trade)
    const conflict = kind === 'conflict' && tradeView ? describeConflict(tradeView, status.value) : undefined
    const job = JOB_OF_INCIDENT[template]
    /** An incident already paid for in an older game ends by itself. */
    const isInHand = isAccepted || (repair !== undefined && repair !== 'nobody') || contractor?.arrivesAt !== undefined || conflict?.isWon === true
    const isTrouble = kind === 'incident' || kind === 'conflict'
    const isPressing = isTrouble && !isInHand
    return {
      id, kind, title, isPressing, conflict,
      isNew: game.ui.newRequests.includes(id),
      tone: isInHand ? 'demand' : isTrouble ? 'incident' : kind,
      sign: isPressing ? INCIDENT_KINDS[template] : undefined,
      icon: isInHand ? 'services' : KIND_ICONS[kind],
      from,
      summary: repair && job && where ? `${where}, ${repairText(repair, job).toLowerCase()}` : from,
      help: repair && job && (repair !== 'nobody' || !isInHand) ? describeHelp(repair, job) : undefined,
      contractor: contractor && repair !== 'repairing' ? { view: contractor, target: template === 'brokenCar' ? { kind: 'shaft', id: request.shaft } : { kind: 'room', id: request.room } } : undefined,
      body: requestBody(template, {
        floor: request.level - basements.value, amount: String(amount), rating: formatRating(amount / 10),
        public: template === 'lostItem' && audience ? PUBLIC_NAMES[audience] : group,
        room: type ? ROOM_TEXTS[type].name.toLowerCase() : 'une pièce',
        people: trade ? TRADE_TEXTS[trade].worker[1] : '', stopped: trade ? TRADE_TEXTS[trade].stopped : '',
        when: whenText(tradeView?.conflict?.from ?? request.expiresAt, status.value.tick),
      }),
      timeLeft: timeLeft(request, status.value.tick),
      reward: rewardOf(request),
      offer: kind === 'opportunity' && accept && decline ? { accept, decline } : undefined,
      canIgnore: kind === 'demand' || kind === 'desire',
      x: place?.x, level: place?.level, floor, subject: subjectOf(request),
    }
  }

  function describeHelp(repair: RepairState, job: Job): RequestCard['help'] {
    const state = repairText(repair, job)
    return repair === 'nobody' ? { state: `${state}.`, advice: adviceFor(job) } : { state: `${state} : ${NOTHING_TO_PAY}` }
  }
  /** Why nobody of this job can come. Nothing to say while the team of their room is only on its way. */
  function adviceFor(job: Job): string | undefined {
    const type = ROOM_OF_JOB[job]!
    if (status.value.staff.trades.some(({ trade, conflict }) => trade === TRADE_OF_JOB[job] && conflict?.kind === 'strike')) return `Les ${workerName(job, type)}s sont en grève.`
    const hasRoom = [...rooms.value.values()].some((room) => room.type === type)
    return hasRoom ? undefined : neededRoomText(type, !status.value.unlocked.includes(type))
  }

  /** What is urgent, then the latest. They are numbered as they come. */
  const cards = computed(() => status.value.requests.map(toCard).sort((one, two) => urgencyOf(two) - urgencyOf(one) || two.id - one.id))
  const newCards = computed(() => cards.value.filter(({ isNew }) => isNew))

  function toReviewCard(review: Review): ReviewCard {
    const { type, level } = rooms.value.get(review.room)!
    const isBad = review.rating < LOW_RATING
    return {
      key: `${review.tick}-${review.variant}-${review.room}`,
      room: review.room,
      rating: formatRating(review.rating),
      isBad,
      sign: isBad ? CAUSE_KINDS[review.cause] : undefined,
      icon: review.cause === 'full' ? 'closed' : undefined,
      author: reviewerName(review.public, review.figure, review.variant),
      quote: quoteOf(review),
      where: `${ROOM_TEXTS[type].name}, ${floorName(level - basements.value).toLowerCase()}`,
    }
  }
  return {
    cards,
    newCards,
    /** Marks the key of the requests until they are read. */
    newMark: computed(() => (newCards.value.length === 0 ? undefined : newCards.value.some(({ isPressing }) => isPressing) ? 'pressing' : 'new')),
    countLabel: computed(() => [plural(cards.value.length, 'demande'), newCards.value.length > 0 && `dont ${plural(newCards.value.length, 'nouvelle')}`].filter(Boolean).join(', ')),
    reviews: computed(() => status.value.reviews.filter(({ room }) => rooms.value.has(room)).slice(0, SHOWN_REVIEWS).map(toReviewCard)),
    reviewsOf: (room: number) => status.value.reviews.filter((review) => review.room === room).slice(0, SHOWN_ROOM_REVIEWS).map(toReviewCard),
    /** An incident without a floor, or a notice, would otherwise stay hidden while the requests are folded. */
    placelessIncident: computed(() => cards.value.find(({ kind, level }) => (kind === 'incident' || kind === 'conflict') && level === undefined)?.title),
    adviceFor,
    answer: (id: number, accept: boolean) => game.command({ type: 'answerRequest', request: id, accept }),
  }
}

export function quoteOf({ cause, variant, minutes, rating, regret }: Pick<Review, 'cause' | 'variant' | 'minutes' | 'rating' | 'regret'>): string {
  const isHappy = rating >= ratingFrom(MOOD.start)
  const texts = cause === 'service' && isHappy ? GOOD_SERVICE_TEXTS : cause === 'parking' && !isHappy ? NO_PARKING_TEXTS : REVIEW_TEXTS[cause]
  const quote = texts[variant % texts.length].replace('{minutes}', String(minutes))
  return [quote, regret && REGRET_TEXTS[regret]].filter(Boolean).join(' ')
}

function suits(goal: Goal, room: RoomType | undefined, floor: number, request: Request, basements: number): boolean {
  switch (goal.kind) {
    case 'near':
      return room !== undefined && roomsMeeting(goal.wanted).includes(room) && Math.abs(floor + basements - request.level) <= request.amount
    case 'floor':
      return goal.room === room && floor >= request.amount
    case 'more':
      return room !== undefined && roomsMeeting(goal.room).includes(room)
    case 'total':
      return room !== undefined && goal.rooms.includes(room)
    // The two requests for coolness come when there is enough cold: the first group answers them, not one more cooling.
    default:
      return false
  }
}

/** The open request that a construction would help, to say it beside its price. */
export function requestAnsweredBy(tool: Tool, floors: { bottom: number; top: number }, requests: Request[], basements: number): string | undefined {
  const room = tool.kind === 'room' ? tool.room : undefined
  const request = requests.find((other) => other.template in GOALS && suits(GOALS[other.template as keyof typeof GOALS].goal, room, floors.bottom, other, basements))
  return request && REQUEST_TEXTS[request.template].title
}
