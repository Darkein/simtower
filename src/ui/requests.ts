import { computed } from 'vue'
import { ROOMS, type RoomType } from '../data/catalog.ts'
import { FIGURES, STORY_STEPS, type FigureName } from '../data/figures.ts'
import { GOALS, type Goal } from '../data/requests.ts'
import { REQUEST_TEXTS, requestBody } from '../data/requestTexts.ts'
import { FIGURE_TEXTS, PUBLIC_NAMES, REPAIR_NAMES, REVIEW_TEXTS, ROOM_TEXTS, TECHNICIAN_WORDS, floorName, formatMoney, formatRating, plural, reviewerName } from '../data/texts.ts'
import type { Tool } from '../game.ts'
import type { ProblemKind } from '../render/viewApi.ts'
import type { RepairState } from '../sim/repairs.ts'
import type { ClosedRequest, Request, RequestKind } from '../sim/requestTypes.ts'
import type { MoodCause, Review } from '../sim/world.ts'
import type { RequestView } from '../worker/protocol.ts'
import { useStatus, useUi } from './context.ts'
import type { IconName } from './icons.ts'

/** The hook of each incident. A lost item has no floor, so no hook: it marks the counter of the requests. */
const INCIDENT_KINDS: Partial<Record<Request['template'], ProblemKind>> = {
  brokenCar: 'breakdown', waterLeak: 'breakdown', powerCut: 'breakdown', lateDelivery: 'breakdown', noiseComplaint: 'noise', inspection: 'dirt', crowd: 'wait',
}
const CAUSE_KINDS: Partial<Record<MoodCause, ProblemKind>> = { wait: 'wait', noise: 'noise', dirt: 'dirt', trouble: 'breakdown' }
const KIND_NAMES: Record<RequestKind, string> = { demand: 'Demande', desire: 'Envie', incident: 'Incident', opportunity: 'Opportunité', story: 'Histoire' }
export const KIND_ICONS: Record<RequestKind, IconName> = { demand: 'requests', desire: 'desire', incident: 'warning', opportunity: 'opportunity', story: 'story' }
const LOW_RATING = 3
const SHOWN_REVIEWS = 12
const SHOWN_ROOM_REVIEWS = 3

export interface RequestCard {
  id: number
  kind: RequestKind
  /** An incident that nobody takes care of: the only one in red. */
  isPressing: boolean
  /** The look of its stub. */
  tone: RequestKind
  sign?: ProblemKind
  icon: IconName
  from: string
  /** In one line: what is being done, or else who asks. */
  summary: string
  title: string
  body: string
  /** Who repairs for free. When nobody does, also how to have somebody. */
  technician?: { state: string; advice?: string }
  timeLeft: string
  reward?: string
  isAccepted: boolean
  repair?: { label: string; cost: number; isTooExpensive: boolean }
  offer?: { accept: string; decline: string }
  canIgnore: boolean
  /** Missing when the request concerns no place. */
  level?: number
  floor?: number
  x?: number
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

function timeLeft({ expiresAt }: Request, tick: number): string {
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
  if (kind === 'incident') return undefined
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

  function placeOf({ id, room, shaft, level }: Request): { x: number; level: number } | undefined {
    /** The request of a broken car says which shaft: only the display knows where the car stopped. */
    const problem = [...view.problems.value.flatMap(({ problems }) => problems), ...view.repairs.value].find(({ incident }) => incident?.request === id)
    if (problem) return { x: problem.x, level: problem.level }
    const place = rooms.value.get(room)
    if (place) return { x: place.x + ROOMS[place.type].width / 2, level: place.level }
    const cage = game.building.value?.shafts.find(({ id }) => id === shaft)
    if (cage) return { x: cage.x + 1, level: Math.round((cage.bottom + cage.top) / 2) }
    const slab = level > 0 ? game.building.value?.slabs[level] : undefined
    return slab && { x: (slab.start + slab.end) / 2, level }
  }

  function toCard(request: RequestView): RequestCard {
    const { id, kind, template, amount, public: audience, isAccepted, cost, repair } = request
    const { title, accept, decline } = REQUEST_TEXTS[template]
    const place = placeOf(request)
    const floor = place && place.level - basements.value
    const type = rooms.value.get(request.room)?.type
    const group = audience ? PUBLIC_NAMES[audience].toLowerCase() : ''
    const where = kind === 'incident' && floor !== undefined ? floorName(floor) : undefined
    const from = senderOf(request) + (where ? `, ${where.toLowerCase()}` : '')
    const isInHand = repair !== undefined && repair !== 'nobody'
    const isPressing = kind === 'incident' && !isInHand
    return {
      id, kind, title, isAccepted, isPressing,
      tone: isInHand ? 'demand' : kind,
      sign: isPressing ? INCIDENT_KINDS[template] : undefined,
      icon: isInHand ? 'services' : KIND_ICONS[kind],
      from,
      summary: repair && where ? `${where}, ${REPAIR_NAMES[repair].toLowerCase()}` : from,
      technician: repair && describeRepair(repair),
      body: requestBody(template, {
        floor: request.level - basements.value, amount: String(amount), rating: formatRating(amount / 10),
        public: template === 'lostItem' && audience ? PUBLIC_NAMES[audience] : group,
        room: type ? ROOM_TEXTS[type].name.toLowerCase() : 'une pièce',
      }),
      timeLeft: timeLeft(request, status.value.tick),
      reward: rewardOf(request),
      repair: kind === 'incident' && accept && !isAccepted && repair !== 'repairing' ? { label: accept, cost, isTooExpensive: cost > status.value.money } : undefined,
      offer: kind === 'opportunity' && accept && decline ? { accept, decline } : undefined,
      canIgnore: kind === 'demand' || kind === 'desire',
      x: place?.x, level: place?.level, floor,
    }
  }

  function describeRepair(repair: RepairState): RequestCard['technician'] {
    if (repair !== 'nobody') return { state: `${REPAIR_NAMES[repair]} : ${TECHNICIAN_WORDS.free}` }
    return { state: `${REPAIR_NAMES.nobody}.`, advice: status.value.unlocked.includes('technical') ? TECHNICIAN_WORDS.wanted : TECHNICIAN_WORDS.locked }
  }

  /** Incidents first: they cost something every hour. */
  const cards = computed(() => status.value.requests.toSorted((one, two) => Number(two.kind === 'incident') - Number(one.kind === 'incident')).map(toCard))
  const newCards = computed(() => cards.value.filter(({ id }) => game.ui.newRequests.includes(id)))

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
    /** The requests are open: nothing is new any more. Gives the one to look at first. */
    readNewRequests(): number | undefined {
      const [first] = newCards.value
      game.forgetNewRequests()
      return first?.id
    },
    reviews: computed(() => status.value.reviews.filter(({ room }) => rooms.value.has(room)).slice(0, SHOWN_REVIEWS).map(toReviewCard)),
    reviewsOf: (room: number) => status.value.reviews.filter((review) => review.room === room).slice(0, SHOWN_ROOM_REVIEWS).map(toReviewCard),
    /** An incident without a floor would otherwise stay hidden while the requests are folded. */
    placelessIncident: computed(() => cards.value.find(({ kind, level }) => kind === 'incident' && level === undefined)?.title),
    answer: (id: number, accept: boolean) => game.command({ type: 'answerRequest', request: id, accept }),
  }
}

function quoteOf({ cause, variant, minutes }: Review): string {
  const texts = REVIEW_TEXTS[cause]
  return texts[variant % texts.length].replace('{minutes}', String(minutes))
}

function suits(goal: Goal, room: RoomType | undefined, floor: number, request: Request, basements: number): boolean {
  switch (goal.kind) {
    case 'near':
      return goal.wanted === room && Math.abs(floor + basements - request.level) <= request.amount
    case 'floor':
      return goal.room === room && floor >= request.amount
    case 'more':
      return goal.room === room
    case 'total':
      return room !== undefined && goal.rooms.includes(room)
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
