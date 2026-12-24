import { computed } from 'vue'
import { ANGRY_MOOD, DIRTY_FROM, type Price } from '../data/balance.ts'
import { roomSpec } from '../data/catalog.ts'
import { REQUEST_TEXTS } from '../data/requestTexts.ts'
import { PRICE_ABOUT, PRICE_NAMES, PUBLIC_NAMES, ROOM_TEXTS, floorName, formatCount, formatFloor, formatMoney, formatRating, plural } from '../data/texts.ts'
import { heightOf } from '../sim/building.ts'
import { refundFor } from '../sim/economy.ts'
import type { Request } from '../sim/requestTypes.ts'
import type { RoomDetail } from '../worker/protocol.ts'
import { useStatus, useUi } from './context.ts'
import { useRequests } from './requests.ts'

export const MOOD_LIMIT = ANGRY_MOOD
export const PRICE_OPTIONS = (['low', 'normal', 'high'] as const satisfies Price[]).map((value) => ({ value, name: PRICE_NAMES[value], about: PRICE_ABOUT[value] }))
/** Incidents that spoil a whole floor. */
const FLOOR_INCIDENTS: Request['template'][] = ['powerCut', 'noiseComplaint']

export interface Fact {
  label: string
  value?: string
  /** Shown as a title when there is no number to read. */
  word?: string
}

/** What a room sheet says, for the desk and for the phone. */
export function useRoom(detail: () => RoomDetail) {
  const { game } = useUi()
  const status = useStatus()
  const { cards, answer } = useRequests()
  const spec = computed(() => roomSpec(detail().type))
  const level = computed(() => detail().floor + (game.building.value?.size.basements ?? 0))

  const isLet = computed(() => spec.value.use === 'rental' || spec.value.use === 'hotel')
  const occupancy = computed(() => {
    const { audience, occupants } = detail()
    const taken = occupants === 0 ? 'aucune place prise' : occupants === 1 ? '1 place prise' : `${occupants} places prises`
    const text = `${taken} sur ${spec.value.capacity}`
    return audience ? `${PUBLIC_NAMES[audience]}, ${text}` : text.replace(/^./, (letter) => letter.toUpperCase())
  })
  const clients = computed(() => `${plural(detail().clientsToday, 'client')} aujourd’hui, ${detail().clientsYesterday} hier`)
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

  return {
    spec,
    incident,
    isLet,
    place,
    name: computed(() => ROOM_TEXTS[detail().type].name),
    about: computed(() => ROOM_TEXTS[detail().type].about),
    /** Under the name, at the top of the sheet. */
    subtitle: computed(() => (isLet.value ? occupancy.value : spec.value.use === 'client' ? clients.value : place.value)),
    floorNumber: computed(() => formatFloor(detail().floor)),
    closedText: computed(() => (detail().closedMinutes > 0 ? `Rouvre dans ${Math.ceil(detail().closedMinutes / 60)} h.` : undefined)),
    facts: computed<Fact[]>(() => {
      const { clientsToday, clientsYesterday, revenueToday, revenueYesterday, rating, reviewCount, dirt } = detail()
      const { use, capacity, income, upkeep } = spec.value
      const facts: Fact[] = []
      if (use === 'client') facts.push({ value: String(clientsToday), label: 'Clients aujourd’hui' }, { value: String(clientsYesterday), label: 'Clients hier' }, { value: String(capacity), label: 'Places par jour' })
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
    repair: () => incident.value && answer(incident.value.id, true),
    setPrice: (price: Price) => game.command({ type: 'setPrice', room: detail().id, price }),
  }
}
