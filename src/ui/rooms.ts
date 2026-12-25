import { computed } from 'vue'
import { ANGRY_MOOD, DIRTY_FROM, type Price, type StaffRoomType } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { REQUEST_TEXTS } from '../data/requestTexts.ts'
import {
  BREAKDOWN_NAMES, CREW_TEXTS, PRICE_ABOUT, PRICE_NAMES, PUBLIC_NAMES, REPAIR_NAMES, ROOM_TEXTS, UNREACHABLE_TEXTS, floorName, formatCount, formatFloor, formatMoney, formatRating, longTravelText, plural,
} from '../data/texts.ts'
import type { ProblemKind } from '../render/viewApi.ts'
import { heightOf } from '../sim/building.ts'
import { refundFor } from '../sim/economy.ts'
import type { Request } from '../sim/requestTypes.ts'
import type { RoomDetail } from '../worker/protocol.ts'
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
}

/** Something that could go better, while the room stays open. */
interface Note {
  name: 'breakdown' | 'full' | 'travel'
  sign?: ProblemKind
  icon: IconName
  text: string
}

/** What a room sheet says, for the desk and for the phone. */
export function useRoom(detail: () => RoomDetail) {
  const { game } = useUi()
  const status = useStatus()
  const { cards } = useRequests()
  const spec = computed(() => roomSpec(detail().type))
  const level = computed(() => detail().floor + (game.building.value?.size.basements ?? 0))

  /** Tenants and guests have a bed or a desk, clients a seat for a moment. */
  const occupancy = computed(() => {
    const { audience, occupants, seats, takenSeats, clientsOnTheWay } = detail()
    const taken = seats === undefined ? occupants : takenSeats
    const text = `${taken === 0 ? 'aucune place prise' : plural(taken, 'place prise', 'places prises')} sur ${seats ?? spec.value.capacity}${seats !== undefined && clientsOnTheWay > 0 ? `, dont ${formatCount(clientsOnTheWay)} en route` : ''}`
    return audience ? `${PUBLIC_NAMES[audience]}, ${text}` : text.replace(/^./, (letter) => letter.toUpperCase())
  })
  /** The staff that works from here, once hired. */
  const crew = computed(() => {
    const { type, crew: hired } = detail()
    return hired && { ...hired, ...CREW_TEXTS[type as StaffRoomType] }
  })
  const place = computed(() => {
    const { floor, type } = detail()
    const top = floor + heightOf(type) - 1
    return top > floor ? `Étages ${formatFloor(floor)} à ${formatFloor(top)}` : floorName(floor)
  })

  const incident = computed(() => {
    const request = status.value.requests.find(({ kind, room, level: where, template }) =>
      kind === 'incident' && (room === detail().id || (where === level.value && FLOOR_INCIDENTS.includes(template))))
    const card = request && cards.value.find(({ id }) => id === request.id)
    return card && { ...card, sentence: request.room === detail().id && !FLOOR_INCIDENTS.includes(request.template) ? `${REQUEST_TEXTS[request.template].title} : ${card.body.split(' : ').at(-1)}` : card.body }
  })

  const closedText = computed(() => (detail().closedMinutes > 0 ? `Rouvre dans ${Math.ceil(detail().closedMinutes / 60)} h.` : undefined))
  const unreachableText = computed(() => {
    if (detail().isReachable) return undefined
    const hasServiceLift = game.building.value?.shafts.some(({ kind, served }) => kind === 'service' && served[level.value])
    return UNREACHABLE_TEXTS[hasServiceLift ? 'staffOnly' : 'nothing']
  })
  const notes = computed(() => {
    const { type, breakdown, refusedToday, refusedYesterday } = detail()
    const found: Note[] = []
    if (breakdown) {
      const isNeglected = breakdown.repair === 'nobody'
      const remedy = isNeglected ? ' : il faut un local technique' : ''
      found.push({ name: 'breakdown', sign: isNeglected ? 'breakdown' : undefined, icon: 'services', text: `${BREAKDOWN_NAMES[breakdown.kind]}. ${REPAIR_NAMES[breakdown.repair]}${remedy}.` })
    }
    if (refusedToday + refusedYesterday > 0) {
      const refused = (count: number) => plural(count, 'client refusé', 'clients refusés')
      const today = `${refused(refusedToday)} aujourd’hui${refusedYesterday > 0 ? `, ${formatCount(refusedYesterday)} hier` : ''}`
      found.push({ name: 'full', icon: 'closed', text: `${refusedToday > 0 ? today : `${refused(refusedYesterday)} hier`}, faute de place. Il faudrait plus de ${ROOM_TEXTS[type].plural.toLowerCase()}.` })
    }
    const travelPercent = crew.value?.travelPercent ?? 0
    if (travelPercent >= LONG_TRAVEL_PERCENT) found.push({ name: 'travel', icon: 'duration', text: longTravelText(type as StaffRoomType, travelPercent) })
    return found
  })

  return {
    spec,
    incident,
    unreachableText,
    closedText,
    hasProblem: computed(() => incident.value !== undefined || closedText.value !== undefined || unreachableText.value !== undefined),
    notes,
    name: computed(() => ROOM_TEXTS[detail().type].name),
    about: computed(() => ROOM_TEXTS[detail().type].about),
    /** Under the name, at the top of the sheet. */
    subtitle: computed(() => {
      if (spec.value.income > 0) return occupancy.value
      if (!crew.value) return place.value
      const { size, worker, job, jobsToday, jobsYesterday } = crew.value
      return `${plural(size, worker)}, ${plural(jobsToday, ...job)} aujourd’hui, ${formatCount(jobsYesterday)} hier`
    }),
    floorNumber: computed(() => formatFloor(detail().floor)),
    facts: computed<Fact[]>(() => {
      const { clientsToday, clientsYesterday, revenueToday, revenueYesterday, rating, reviewCount, dirt } = detail()
      const { use, capacity, income, upkeep } = spec.value
      const facts: Fact[] = []
      if (use === 'client') facts.push({ value: String(clientsToday), label: 'Clients aujourd’hui' }, { value: String(clientsYesterday), label: 'Clients hier' }, { value: String(capacity), label: 'Clients par jour au plus' })
      if (income > 0) facts.push({ value: formatMoney(revenueYesterday), label: 'Revenus hier' }, { value: formatMoney(revenueToday), label: 'Revenus du jour' })
      if (upkeep > 0) facts.push({ value: formatMoney(upkeep), label: 'Charges par jour' })
      if (income > 0) {
        facts.push(reviewCount > 0 ? { value: formatRating(rating), label: `Note sur 5, ${formatCount(reviewCount)} avis` } : { word: 'Aucune', label: 'Note, pas encore d’avis' })
        facts.push({ word: dirt >= DIRTY_FROM ? 'Sale' : dirt > 0 ? 'Bientôt sale' : 'Propre', label: 'Propreté' })
      }
      return facts
    }),
    project: computed(() => (spec.value.use === 'project' ? status.value.project : undefined)),
    isFinished: computed(() => status.value.isFinished),
    /** The entrance hall stays. */
    refund: computed(() => (detail().id === 0 ? undefined : refundFor(spec.value.cost))),
    setPrice: (price: Price) => game.command({ type: 'setPrice', room: detail().id, price }),
  }
}
