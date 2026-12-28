import { computed } from 'vue'
import { ANGRY_MOOD, DIRTY_FROM, MOOD, type Price } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { REQUEST_TEXTS } from '../data/requestTexts.ts'
import { MORALE, RECEPTION } from '../data/staff.ts'
import {
  BREAKDOWN_NAMES, CAUSE_NAMES, HALL_ABOUT, PRICE_ABOUT, PRICE_NAMES, PUBLIC_NAMES, ROOM_TEXTS, UNREACHABLE_TEXTS, WORK_NAMES, floorName, formatCount, formatFloor, formatMoney, formatRating, formatSigned, longTravelText, missingText, plural, repairText, strikeText, wearText, workerName,
} from '../data/texts.ts'
import type { ProblemKind } from '../render/viewApi.ts'
import { heightOf } from '../sim/building.ts'
import { refundFor } from '../sim/economy.ts'
import type { Request } from '../sim/requestTypes.ts'
import { RATING_LEVELS, RoomFlag, type RoomDetail } from '../worker/protocol.ts'
import { useStatus, useUi } from './context.ts'
import type { IconName } from './icons.ts'
import { useRequests } from './requests.ts'

export const MOOD_LIMIT = ANGRY_MOOD
export const PRICE_OPTIONS = (['low', 'normal', 'high'] as const satisfies Price[]).map((value) => ({ value, name: PRICE_NAMES[value], about: PRICE_ABOUT[value] }))
/** With more of their time than this on trips, agents clean fewer rooms than their description says. */
const LONG_TRAVEL_PERCENT = 65
/** Incidents that spoil a whole floor. */
const FLOOR_INCIDENTS: Request['template'][] = ['powerCut', 'noiseComplaint']

export interface Fact {
  label: string
  value?: string
  /** Shown as a title when there is no number to read. */
  word?: string
  isLoss?: boolean
  /** On a line of its own where the facts stand side by side. */
  isWide?: boolean
}

interface KeyFigure {
  label: string
  value: string
  isLoss: boolean
}
const NO_FIGURE = '–'
const formatProfit = (amount: number) => `${formatSigned(amount)}\u00a0€`

/** Something that could go better, while the room stays open. */
interface Note {
  name: 'staff' | 'queue' | 'breakdown' | 'full' | 'travel'
  sign?: ProblemKind
  icon: IconName
  text: string
}

/** What a room sheet says, for the desk and for the phone. */
export function useRoom(detail: () => RoomDetail) {
  const { game } = useUi()
  const status = useStatus()
  const { cards, adviceFor } = useRequests()
  const spec = computed(() => roomSpec(detail().type))
  const level = computed(() => detail().floor + (game.building.value?.size.basements ?? 0))

  /** Tenants and guests have a bed or a desk, clients a seat for a moment. */
  const occupancy = computed(() => {
    const { audience, occupants, seats, takenSeats, clientsOnTheWay } = detail()
    const taken = seats === undefined ? occupants : takenSeats
    const text = `${taken === 0 ? 'aucune place prise' : plural(taken, 'place prise', 'places prises')} sur ${seats ?? spec.value.capacity}${seats !== undefined && clientsOnTheWay > 0 ? `, dont ${formatCount(clientsOnTheWay)} en route` : ''}`
    return audience ? `${PUBLIC_NAMES[audience]}, ${text}` : text.replace(/^./, (letter) => letter.toUpperCase())
  })
  const place = computed(() => {
    const { floor, type } = detail()
    const top = floor + heightOf(type) - 1
    return top > floor ? `Étages ${formatFloor(floor)} à ${formatFloor(top)}` : floorName(floor)
  })

  const incident = computed(() => {
    const request = status.value.requests.find(({ kind, room, level: where, template }) =>
      (kind === 'incident' || kind === 'conflict') && (room === detail().id || (where === level.value && FLOOR_INCIDENTS.includes(template))))
    const card = request && cards.value.find(({ id }) => id === request.id)
    if (!card || request.room !== detail().id || FLOOR_INCIDENTS.includes(request.template)) return card && { ...card, sentence: card.body }
    const { title } = REQUEST_TEXTS[request.template]
    const [, cause] = card.body.split(' : ')
    return { ...card, sentence: cause ? `${title} : ${cause}` : `${title}. ${card.body}` }
  })

  /** Every strike has its sign in the hall, and only the first one is told in full. */
  const otherStrikes = computed(() => status.value.requests
    .filter(({ id, template, room }) => template === 'strike' && room === detail().id && id !== incident.value?.id)
    .map(({ trade }) => strikeText(trade!)))

  /** An incident says itself what ends it. */
  const closedText = computed(() => (detail().closedMinutes > 0 && !incident.value ? `Rouvre dans ${Math.ceil(detail().closedMinutes / 60)} h.` : undefined))
  const unreachableText = computed(() => {
    if (detail().isReachable) return undefined
    const hasServiceLift = game.building.value?.shafts.some(({ kind, served }) => kind === 'service' && served[level.value])
    return UNREACHABLE_TEXTS[hasServiceLift ? 'staffOnly' : 'nothing']
  })
  /** Nobody to open the room, or not enough. */
  const staffNote = computed((): Note | undefined => {
    const { id, type, crew, seats, usualSeats } = detail()
    if (!crew) return undefined
    const word = workerName(crew.job, type)
    const isClosed = spec.value.use === 'client'
    if (crew.isOnStrike) return incident.value?.conflict ? undefined : { name: 'staff', icon: 'strike', text: `${isClosed ? 'Fermé : l' : 'L'}es ${word}s sont en grève.` }
    if (crew.isAwaited) return unreachableText.value ? undefined : { name: 'staff', icon: 'duration', text: `L’équipe arrive à ses heures de service${isClosed ? ', et la pièce ouvrira' : ''}.` }
    if (!(status.value.roomLooks[id] & RoomFlag.Understaffed)) return undefined
    const present = crew.shifts.reduce((sum, shift) => sum + shift.present, 0)
    const lack = present === 0 ? `aucun ${word} en poste` : `${plural(present, word)} en poste sur ${crew.posts}`
    const effect = present > 0 && seats !== undefined ? ` : ${plural(seats, 'place')} au lieu de ${usualSeats}` : ''
    return { name: 'staff', sign: 'staff', icon: 'staff', text: present === 0 && isClosed ? `Fermé : ${lack}.` : `${lack.charAt(0).toUpperCase()}${lack.slice(1)}${effect}.` }
  })
  const queueNote = computed((): Note | undefined => {
    const { reception, crew } = detail()
    if (!reception || !crew?.limits || crew.isOnStrike) return undefined
    const { waitMinutes, perDay, receivedToday, leftToday } = reception
    if (waitMinutes <= RECEPTION.freeMinutes && receivedToday + leftToday <= perDay) return undefined
    const remedy = crew.posts < crew.limits.max ? 'ajoute un réceptionniste' : 'l’équipe est au complet, il faut un autre hall en bas, quitte à y démolir une pièce'
    const harm = leftToday > 0 ? `${plural(leftToday, 'visiteur reparti', 'visiteurs repartis')} sans entrer` : 'Trop de monde à l’accueil'
    return { name: 'queue', sign: 'wait', icon: 'duration', text: `${harm} : ${remedy}.` }
  })
  const notes = computed(() => {
    const { type, crew, breakdown, refusedToday, refusedYesterday } = detail()
    const found = [staffNote.value, queueNote.value].filter((note) => note !== undefined)
    if (breakdown) {
      const isNeglected = breakdown.repair === 'nobody' && breakdown.contractor.arrivesAt === undefined
      const advice = isNeglected ? adviceFor('technician') : undefined
      const state = breakdown.repair === 'nobody' && !isNeglected ? undefined : `${repairText(breakdown.repair, 'technician')}.`
      found.push({ name: 'breakdown', sign: isNeglected ? 'breakdown' : undefined, icon: 'services', text: [`${BREAKDOWN_NAMES[breakdown.kind]}.`, state, advice].filter(Boolean).join(' ') })
    }
    if (refusedToday + refusedYesterday > 0) {
      const refused = (count: number) => plural(count, 'client refusé', 'clients refusés')
      const today = `${refused(refusedToday)} aujourd’hui${refusedYesterday > 0 ? `, ${formatCount(refusedYesterday)} hier` : ''}`
      found.push({ name: 'full', icon: 'closed', text: `${refusedToday > 0 ? today : `${refused(refusedYesterday)} hier`}, faute de place. Il faudrait plus de ${ROOM_TEXTS[type].plural.toLowerCase()}.` })
    }
    if (crew && (crew.travelPercent ?? 0) >= LONG_TRAVEL_PERCENT) found.push({ name: 'travel', icon: 'duration', text: longTravelText(crew.job, crew.travelPercent!) })
    return found
  })

  return {
    spec,
    incident,
    otherStrikes,
    unreachableText,
    closedText,
    hasProblem: computed(() => incident.value !== undefined || closedText.value !== undefined || unreachableText.value !== undefined),
    notes,
    /** At most a new team on its way, which comes by itself. */
    hasNothingToDo: computed(() => notes.value.every(({ name }) => name === 'staff' && detail().crew?.isAwaited)),
    /** For a small breakdown that nobody is repairing yet. */
    contractor: computed(() => {
      const { breakdown } = detail()
      return breakdown && breakdown.repair !== 'repairing' && !incident.value ? breakdown.contractor : undefined
    }),
    name: computed(() => ROOM_TEXTS[detail().type].name),
    about: computed(() => (detail().type === 'hall' ? HALL_ABOUT[detail().floor === 0 ? 'ground' : 'upper'] : ROOM_TEXTS[detail().type].about)),
    /** Under the name, at the top of the sheet. */
    subtitle: computed(() => {
      if (spec.value.income > 0) return occupancy.value
      const { crew } = detail()
      const work = crew && WORK_NAMES[crew.job]
      return work ? `${plural(crew.jobsToday, ...work)} aujourd’hui, ${formatCount(crew.jobsYesterday)} hier` : place.value
    }),
    floorNumber: computed(() => formatFloor(detail().floor)),
    /** What happens at the desk of a hall on the ground floor. */
    hallFacts: computed<Fact[]>(() => {
      const { reception } = detail()
      if (!reception) return []
      const { waiting, waitMinutes, perDay, receivedToday, receivedYesterday, leftToday } = reception
      const facts: Fact[] = [
        { value: formatCount(waiting), label: `Dans la file, ${Math.round(waitMinutes)} min d’attente`, isLoss: waitMinutes > RECEPTION.freeMinutes },
        { value: formatCount(perDay), label: 'Visiteurs conseillés par jour' },
        { value: formatCount(receivedToday), label: 'Reçus aujourd’hui' },
        { value: formatCount(receivedYesterday), label: 'Reçus hier', isLoss: receivedYesterday > perDay },
      ]
      return leftToday > 0 ? [...facts, { value: formatCount(leftToday), label: 'Repartis sans entrer', isLoss: true }] : facts
    }),
    facts: computed<Fact[]>(() => {
      const { clientsToday, clientsYesterday, revenueToday, revenueYesterday, profitYesterday, rating, reviewCount, dirt, wear } = detail()
      const { use, capacity, income, upkeep } = spec.value
      const facts: Fact[] = []
      if (use === 'client') facts.push({ value: String(clientsToday), label: 'Clients aujourd’hui' }, { value: String(clientsYesterday), label: 'Clients hier' }, { value: String(capacity), label: 'Clients par jour au plus' })
      if (income > 0) facts.push({ value: formatMoney(revenueYesterday), label: 'Revenus hier' }, { value: formatMoney(revenueToday), label: 'Revenus du jour' })
      if (profitYesterday !== undefined) facts.push({ value: formatProfit(profitYesterday), label: 'Bénéfice hier, salaires payés', isLoss: profitYesterday < 0 })
      if (upkeep > 0) facts.push({ value: formatMoney(upkeep), label: 'Charges par jour' })
      if (income > 0) {
        facts.push(reviewCount > 0 ? { value: formatRating(rating), label: `Note sur 5, ${formatCount(reviewCount)} avis` } : { word: 'Aucune', label: 'Note, pas encore d’avis' })
        facts.push({ word: dirt >= DIRTY_FROM ? 'Sale' : dirt > 0 ? 'Bientôt sale' : 'Propre', label: 'Propreté', isWide: true })
      }
      if (wear !== undefined) facts.push({ word: wearText(wear), label: 'Usure', isWide: true })
      return facts
    }),
    /** All that counts at a glance, on the short sheet of the phone. */
    keyFigures: computed<KeyFigure[]>(() => {
      const { rating, reviewCount, profitYesterday, mood, crew } = detail()
      if (spec.value.income === 0) return []
      const figures: KeyFigure[] = [{ label: 'Note', value: reviewCount > 0 ? formatRating(rating) : NO_FIGURE, isLoss: reviewCount > 0 && rating < RATING_LEVELS.average }]
      figures.push({ label: 'Bénéfice hier', value: profitYesterday === undefined ? NO_FIGURE : formatProfit(profitYesterday), isLoss: profitYesterday !== undefined && profitYesterday < 0 })
      if (mood !== undefined) figures.push({ label: 'Humeur', value: String(mood), isLoss: mood < MOOD_LIMIT })
      if (crew?.morale !== undefined) figures.push({ label: 'Moral équipe', value: String(crew.morale), isLoss: crew.morale < MORALE.angry })
      return figures
    }),
    /** What people inside dislike the most, or what they look for when that would weigh more. */
    complaint: computed(() => {
      const { factors, missing } = detail()
      const worst = factors.find(({ points }) => points < 0)
      if (worst && (missing.length === 0 || worst.points <= -MOOD.sought / 2)) return { points: formatSigned(worst.points), text: CAUSE_NAMES[worst.cause] }
      return missing.length > 0 ? { text: missingText(missing.slice(0, 1)) } : undefined
    }),
    project: computed(() => (spec.value.use === 'project' ? status.value.project : undefined)),
    isFinished: computed(() => status.value.isFinished),
    /** The entrance hall stays. */
    refund: computed(() => (detail().id === 0 ? undefined : refundFor(spec.value.cost))),
    setPrice: (price: Price) => game.command({ type: 'setPrice', room: detail().id, price }),
  }
}
