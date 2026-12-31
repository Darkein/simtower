import { computed, ref, watch } from 'vue'
import { ANGRY_MOOD, DIRTY_FROM, MOOD, type Price } from '../data/balance.ts'
import { roomSpec, type RoomType } from '../data/catalog.ts'
import { REQUEST_TEXTS } from '../data/requestTexts.ts'
import { MORALE, RECEPTION } from '../data/staff.ts'
import {
  CAUSE_NAMES, COLD_FIGURES, CONTRACTOR_TEXTS, COOLNESS_LABEL, FIND_SALES, FOUNDATION_FACTS, HALL_ABOUT, MACHINE_TAGS, PRICE_ABOUT, PRICE_NAMES, PUBLIC_NAMES, ROOM_TEXTS, TRADE_TEXTS, SHOW_TAG, STOPPED_COOLING, UNREACHABLE_TEXTS, WORK_NAMES, besideFinds, breakdownName, entryText, formatCount, formatFloor, formatMoney, formatPercent, formatRating, formatSigned, foundationText, hotText, linkedPriceText, longTravelText, lostToHeatText, missingText, openTag, openingsText, plural, priceDoubtText, repairText, showsText, strikeText, wearText, workerName,
} from '../data/texts.ts'
import { COOLNESS_LEVELS } from '../data/places.ts'
import type { ProblemKind } from '../render/viewApi.ts'
import { heightOf, isOnLevel } from '../sim/building.ts'
import { refundFor } from '../sim/economy.ts'
import { isSameOutline } from '../sim/outlines.ts'
import { isOpenHour, showEnd } from '../sim/shifts.ts'
import { RATING_LEVELS, RoomFlag, type ContractorView, type RoomDetail } from '../worker/protocol.ts'
import { hasEntranceFloor, placeName } from './building.ts'
import { useStatus, useUi } from './context.ts'
import type { IconName } from './icons.ts'
import { priceWarning } from './reach.ts'
import { FLOOR_INCIDENTS, useRequests, type RequestCard } from './requests.ts'
import { whenText } from './staff.ts'

export const MOOD_LIMIT = ANGRY_MOOD
export const PRICE_OPTIONS = (['low', 'normal', 'high'] as const satisfies Price[]).map((value) => ({ value, name: PRICE_NAMES[value], about: PRICE_ABOUT[value] }))
/** With more of their time than this on trips, agents clean fewer rooms than their description says. */
const LONG_TRAVEL_PERCENT = 65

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
  isLoss?: boolean
}
interface Headline {
  text: string
  points?: string
  isLoss?: boolean
  sign?: ProblemKind
  icon?: IconName
}
const NO_FIGURE = '–'
/** What makes people happy or not, with what is known of it. */
export function causeName({ coolness, touched }: RoomDetail, cause: RoomDetail['factors'][number]['cause']): string {
  if (cause === 'heat' && coolness !== undefined) return hotText(coolness)
  return cause === 'find' && touched?.finds.length ? besideFinds(touched.finds) : CAUSE_NAMES[cause]
}
const formatProfit = (amount: number) => `${formatSigned(amount)}\u00a0€`

/** Something that could go better, while the room stays open. */
interface Note {
  name: 'staff' | 'queue' | 'breakdown' | 'full' | 'travel' | 'stopped' | 'heat'
  sign?: ProblemKind
  icon: IconName
  text: string
}

/** The doors are closed and the film is on: the next show to end has started. */
function isShowTime(type: RoomType, tick: number): boolean {
  const end = showEnd(type, tick)
  return end !== undefined && tick >= end - roomSpec(type).showMinutes!
}

/** What a room sheet says, for the desk and for the phone. */
export function useRoom(detail: () => RoomDetail) {
  const { game } = useUi()
  const status = useStatus()
  const { cards, adviceFor } = useRequests()
  const spec = computed(() => roomSpec(detail().type))
  const level = computed(() => detail().floor + (game.building.value?.size.basements ?? 0))
  /** Another building has the same floors. */
  const isInSameBuilding = (x: number | undefined): boolean => {
    const { value: building } = game.building
    const own = building?.rooms.find(({ id }) => id === detail().id)
    return !building || !own || x === undefined || isSameOutline(building, own.x, x)
  }

  /** Tenants and guests have a bed or a desk, clients a seat for a moment. */
  const occupancy = computed(() => {
    const { audience, occupants, seats, takenSeats, clientsOnTheWay } = detail()
    // Short: it stands on one line of a phone, beside « Ouvert ».
    if (seats !== undefined) return takenSeats === 0 ? `Aucun client sur ${seats}` : `${plural(takenSeats, 'client')} sur ${seats}${clientsOnTheWay > 0 ? `, dont ${formatCount(clientsOnTheWay)} en route` : ''}`
    const text = `${occupants === 0 ? 'aucune place prise' : plural(occupants, 'place prise', 'places prises')} sur ${spec.value.capacity}`
    return audience ? `${PUBLIC_NAMES[audience]}, ${text}` : text.replace(/^./, (letter) => letter.toUpperCase())
  })
  const place = computed(() => placeName(detail().type, detail().floor))

  const incident = computed(() => {
    const request = status.value.requests.find(({ kind, room, level: where, template }) =>
      (kind === 'incident' || kind === 'conflict') && (room === detail().id || (FLOOR_INCIDENTS.includes(template) && isOnLevel({ type: detail().type, level: level.value }, where) && isInSameBuilding(game.building.value?.rooms.find(({ id }) => id === room)?.x))))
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
    const hasServiceLift = game.building.value?.shafts.some(({ kind, x, served }) => kind === 'service' && served[level.value] && isInSameBuilding(x))
    return UNREACHABLE_TEXTS[hasServiceLift ? 'staffOnly' : 'nothing']
  })
  /** Nobody to open the room, or not enough. */
  const staffNote = computed((): Note | undefined => {
    const { id, type, crew, seats, usualSeats } = detail()
    if (!crew) return undefined
    const word = workerName(crew.job, type)
    if (crew.isOnStrike) return incident.value?.conflict ? undefined : { name: 'staff', icon: 'strike', text: `Les ${word}s sont en grève.` }
    // A new team comes by itself, at its hours.
    if (crew.isAwaited || !(status.value.roomLooks[id] & RoomFlag.Understaffed)) return undefined
    const present = crew.shifts.reduce((sum, shift) => sum + shift.present, 0)
    const lack = present === 0 ? `aucun ${word} en poste` : `${plural(present, word)} en poste sur ${crew.posts}`
    const effect = present > 0 && seats !== undefined ? ` : ${plural(seats, 'place')} au lieu de ${usualSeats}` : ''
    return { name: 'staff', sign: 'staff', icon: 'staff', text: `${lack.charAt(0).toUpperCase()}${lack.slice(1)}${effect}.` }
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
  const isStopped = computed(() => (status.value.roomLooks[detail().id] & RoomFlag.Stopped) > 0)
  const notes = computed(() => {
    const { type, crew, breakdown, refusedToday, refusedYesterday, lostToHeatToday, lostToHeatYesterday } = detail()
    const found = [staffNote.value, queueNote.value].filter((note) => note !== undefined)
    if (breakdown) {
      const isNeglected = breakdown.repair === 'nobody' && breakdown.contractor.arrivesAt === undefined
      const advice = isNeglected ? adviceFor('technician') : undefined
      const state = breakdown.repair === 'nobody' && !isNeglected ? undefined : `${repairText(breakdown.repair, 'technician')}.`
      found.push({ name: 'breakdown', sign: isNeglected ? 'breakdown' : undefined, icon: 'services', text: [`${breakdownName(breakdown.kind, type)}.`, state, advice].filter(Boolean).join(' ') })
    }
    if (refusedToday + refusedYesterday > 0) {
      const refused = (count: number) => plural(count, 'client refusé', 'clients refusés')
      const today = `${refused(refusedToday)} aujourd’hui${refusedYesterday > 0 ? `, ${formatCount(refusedYesterday)} hier` : ''}`
      found.push({ name: 'full', icon: 'closed', text: `${refusedToday > 0 ? today : `${refused(refusedYesterday)} hier`}, faute de place. Il faudrait plus de ${ROOM_TEXTS[type].plural.toLowerCase()}.` })
    }
    if (crew && (crew.travelPercent ?? 0) >= LONG_TRAVEL_PERCENT) found.push({ name: 'travel', icon: 'duration', text: longTravelText(crew.job, crew.travelPercent!) })
    if (isStopped.value) found.push({ name: 'stopped', icon: 'cool', text: STOPPED_COOLING })
    if (lostToHeatToday + lostToHeatYesterday > 0) found.push({ name: 'heat', icon: 'season', text: lostToHeatText(lostToHeatToday, lostToHeatYesterday) })
    return found
  })

  /** At the desk, then in the rooms whose team goes out to work. */
  function staffFigures(): KeyFigure[] {
    const { reception, crew } = detail()
    const figures: KeyFigure[] = []
    if (reception) {
      const { waiting, waitMinutes, receivedToday } = reception
      figures.push({ label: 'En file', value: formatCount(waiting) }, { label: 'Attente', value: `${Math.round(waitMinutes)}\u00a0min`, isLoss: waitMinutes > RECEPTION.freeMinutes }, { label: 'Reçus', value: formatCount(receivedToday) })
    } else if (crew) {
      figures.push({ label: 'En poste', value: formatCount(crew.shifts.reduce((sum, { present }) => sum + present, 0)) })
      if (crew.travelPercent !== undefined) figures.push({ label: 'En trajet', value: `${crew.travelPercent}\u00a0%`, isLoss: crew.travelPercent >= LONG_TRAVEL_PERCENT })
    }
    return [...figures, ...moraleFigure()]
  }
  function moraleFigure(): KeyFigure[] {
    const morale = detail().crew?.morale
    return morale === undefined ? [] : [{ label: 'Moral équipe', value: String(morale), isLoss: morale < MORALE.angry }]
  }

  /** What people inside dislike the most, or what they look for when that would weigh more, or what they like. */
  function opinion(): Headline | undefined {
    const { factors, missing } = detail()
    const worst = factors.find(({ points }) => points < 0)
    if (missing.length > 0 && (!worst || worst.points > -MOOD.sought / 2)) return { text: missingText(missing.slice(0, 1)) }
    const factor = worst ?? factors[0]
    return factor && { points: formatSigned(factor.points), isLoss: factor.points < 0, text: causeName(detail(), factor.cause) }
  }
  /** The cold of the whole tower, then what a foundation carries. */
  function machineFacts(): KeyFigure[] {
    const { cooling, ground } = status.value
    const { type, foundation } = detail()
    const sum = (counts: object) => Object.values(counts).reduce((total: number, count: number) => total + count, 0)
    if (type === 'cooling' && cooling) return [{ label: COLD_FIGURES.supply, value: formatCount(cooling.supply), isLoss: cooling.supply === 0 }, { label: COLD_FIGURES.needed, value: formatCount(sum(cooling.cells)) }]
    return foundation && ground ? [{ label: FOUNDATION_FACTS.highest, value: String(ground.highestFloor) }, { label: FOUNDATION_FACTS.without, value: String(foundation.highestFloorWithout) }] : []
  }
  const foundationNote = computed(() => {
    const { foundation } = detail()
    return foundation && foundationText(foundation.highestFloorWithout, foundation.isNeeded)
  })
  const expectedText = ({ arrivesAt }: ContractorView) => arrivesAt !== undefined && CONTRACTOR_TEXTS.expected(whenText(arrivesAt, status.value.tick))
  function incidentText({ title, conflict, help, contractor }: RequestCard): string {
    const outcome = (contractor && expectedText(contractor.view)) || help?.advice || help?.state
    const subject = conflict ? `${title}\u00a0: ${TRADE_TEXTS[conflict.trade].worker[1]}.` : `${title}.`
    return [subject, ...otherStrikes.value, outcome].filter(Boolean).join(' ')
  }
  /** A note in a few words. */
  function shortText({ name, text }: Note): string {
    const { type, breakdown, crew, refusedToday, refusedYesterday } = detail()
    switch (name) {
      case 'breakdown':
        return `${breakdownName(breakdown!.kind, type)}. ${expectedText(breakdown!.contractor) || `${repairText(breakdown!.repair, 'technician')}.`}`
      case 'full':
        return `${plural(refusedToday || refusedYesterday, 'client refusé', 'clients refusés')} ${refusedToday > 0 ? 'aujourd’hui' : 'hier'}, faute de place.`
      case 'queue':
        return 'Trop de monde à l’accueil.'
      case 'travel':
        return `Les ${workerName(crew!.job, detail().type)}s passent leur temps en trajet.`
      default:
        return text
    }
  }

  return {
    spec,
    /** The only news of the folded sheet of the phone: the first problem, or else what people think. */
    headline: computed((): Headline | undefined => {
      if (incident.value) return { sign: incident.value.sign, icon: incident.value.icon, text: incidentText(incident.value) }
      if (unreachableText.value) return { icon: 'warning', text: 'Personne ne peut venir ici.' }
      if (closedText.value) return { icon: 'closed', text: closedText.value }
      // Every shop of a hot tower loses some clients: what people think comes first.
      const [note] = notes.value
      const opinionFirst = note?.name === 'heat' ? opinion() : undefined
      if (foundationNote.value) return { text: foundationNote.value }
      return opinionFirst ?? (note ? { sign: note.sign, icon: note.icon, text: shortText(note) } : opinion())
    }),
    /** Somebody to call at once. For a small breakdown, only when it is the news and nobody of the tower comes. */
    urgentCall: computed(() => {
      const { id, breakdown } = detail()
      const isNews = !incident.value && !unreachableText.value && !closedText.value && notes.value[0]?.name === 'breakdown'
      const call = incident.value?.contractor ?? (isNews && breakdown?.repair === 'nobody' ? { view: breakdown.contractor, target: { kind: 'room' as const, id } } : undefined)
      return call?.view.arrivesAt === undefined ? call : undefined
    }),
    incident,
    otherStrikes,
    unreachableText,
    closedText,
    notes,
    /** For a small breakdown that nobody is repairing yet. */
    contractor: computed(() => {
      const { breakdown } = detail()
      return breakdown && breakdown.repair !== 'repairing' && !incident.value ? breakdown.contractor : undefined
    }),
    name: computed(() => ROOM_TEXTS[detail().type].name),
    /** Is it open at this hour, and is there somebody to serve? Only where clients come. */
    tag: computed(() => {
      const { id, type, isReachable, takenSeats, clientsOnTheWay } = detail()
      if (type === 'cooling') return { text: MACHINE_TAGS[isStopped.value ? 'isStopped' : 'isRunning'], isOpen: !isStopped.value }
      if (!spec.value.openings) return undefined
      const canServe = isReachable && !(status.value.roomLooks[id] & RoomFlag.Closed)
      const isOpen = canServe && isOpenHour(type, status.value.tick)
      const hasAudience = canServe && !isOpen && isShowTime(type, status.value.tick) && takenSeats > clientsOnTheWay
      return { text: hasAudience ? SHOW_TAG : openTag(type, isOpen), isOpen: isOpen || hasAudience }
    }),
    about: computed(() => {
      const { type, floor } = detail()
      if (type === 'hall') return HALL_ABOUT[floor === 0 ? 'ground' : 'upper']
      const { openings, showMinutes } = spec.value
      const hours = openings && (showMinutes ? showsText(openings) : openingsText(type, openings))
      return [ROOM_TEXTS[type].about, foundationNote.value, hasEntranceFloor(type) && entryText(floor), hours].filter(Boolean).join(' ')
    }),
    linkedText: computed(() => (detail().linkedRooms > 0 ? linkedPriceText(detail().type, detail().linkedRooms) : undefined)),
    /** Under the name, at the top of the sheet. */
    subtitle: computed(() => {
      if (spec.value.income > 0) return occupancy.value
      const { crew } = detail()
      const work = crew && WORK_NAMES[crew.job]
      return work ? `${plural(crew.jobsToday, ...work)} aujourd’hui, ${formatCount(crew.jobsYesterday)} hier` : place.value
    }),
    place,
    /** « 4 », or « 4-5 » for a tall room. Under the ground, a hyphen would look like one more minus sign: « −4/−3 ». */
    floorNumber: computed(() => {
      const { type, floor } = detail()
      return heightOf(type) > 1 ? [floor, floor + heightOf(type) - 1].map(formatFloor).join(floor < 0 ? '/' : '-') : formatFloor(floor)
    }),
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
      const { clientsToday, clientsYesterday, revenueToday, revenueYesterday, profitYesterday, rating, reviewCount, dirt, wear, coolness, touched, touchedYesterday } = detail()
      const { use, capacity, income, upkeep } = spec.value
      const facts: Fact[] = [...machineFacts()]
      if (use === 'client') facts.push({ value: String(clientsToday), label: 'Clients aujourd’hui' }, { value: String(clientsYesterday), label: 'Clients hier' }, { value: String(capacity), label: 'Clients par jour au plus' })
      if (income > 0) facts.push({ value: formatMoney(revenueYesterday), label: 'Revenus hier' }, { value: formatMoney(revenueToday), label: 'Revenus du jour' })
      if (touched?.finds.length && touchedYesterday > 0) facts.push({ value: formatMoney(touchedYesterday), label: FIND_SALES })
      if (profitYesterday !== undefined) facts.push({ value: formatProfit(profitYesterday), label: 'Bénéfice hier, salaires payés', isLoss: profitYesterday < 0 })
      if (upkeep > 0) facts.push({ value: formatMoney(upkeep), label: 'Charges par jour' })
      if (income > 0) {
        facts.push(reviewCount > 0 ? { value: formatRating(rating), label: `Note sur 5, ${formatCount(reviewCount)} avis` } : { word: 'Aucune', label: 'Note, pas encore d’avis' })
        facts.push({ word: dirt >= DIRTY_FROM ? 'Sale' : dirt > 0 ? 'Bientôt sale' : 'Propre', label: 'Propreté', isWide: true })
      }
      if (coolness !== undefined) facts.push({ value: formatPercent(coolness), label: COOLNESS_LABEL, isLoss: coolness < COOLNESS_LEVELS.mild })
      if (wear !== undefined) facts.push({ word: wearText(wear), label: 'Usure', isWide: true })
      return facts
    }),
    /** All that counts at a glance, on the short sheet of the phone. */
    keyFigures: computed<KeyFigure[]>(() => {
      const { rating, reviewCount, profitYesterday, mood } = detail()
      if (spec.value.income === 0) return [...machineFacts(), ...staffFigures()]
      const figures: KeyFigure[] = [{ label: 'Note', value: reviewCount > 0 ? formatRating(rating) : NO_FIGURE, isLoss: reviewCount > 0 && rating < RATING_LEVELS.average }]
      figures.push({ label: 'Bénéfice hier', value: profitYesterday === undefined ? NO_FIGURE : formatProfit(profitYesterday), isLoss: profitYesterday !== undefined && profitYesterday < 0 })
      if (mood !== undefined) figures.push({ label: 'Humeur', value: String(mood), isLoss: mood < MOOD_LIMIT })
      return [...figures, ...moraleFigure()]
    }),
    project: computed(() => (spec.value.use === 'project' ? status.value.project : undefined)),
    isFinished: computed(() => status.value.isFinished),
    /** The entrance hall stays. */
    refund: computed(() => (detail().id === 0 ? undefined : refundFor(spec.value.cost))),
  }
}

/** A price is chosen at once, unless rooms would no longer be reached: the same one must then be pressed again. */
export function usePrice(detail: () => RoomDetail) {
  const { game, view } = useUi()
  const doubtful = ref<Price>()
  watch(() => `${detail().id}-${detail().price}`, () => (doubtful.value = undefined))
  const warningFor = (price: Price) => priceWarning(game.building.value!, detail().id, price)
  return {
    doubt: computed(() => {
      const warning = doubtful.value && warningFor(doubtful.value)
      return warning && `${warning} ${priceDoubtText(doubtful.value!, view.input.value)}`
    }),
    setPrice(price: Price): void {
      const isConfirmed = price === doubtful.value
      doubtful.value = !isConfirmed && warningFor(price) ? price : undefined
      if (!doubtful.value) void game.command({ type: 'setPrice', room: detail().id, price })
    },
  }
}
