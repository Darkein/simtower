import { createSSRApp, defineComponent, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { ROOMS, type RoomType } from '../src/data/catalog.ts'
import { MORALE, PAYS, PAY_LEVELS, TRADES, wageOf } from '../src/data/staff.ts'
import { FEATS, FEAT_ROOMS } from '../src/data/feats.ts'
import { ROOM_TEXTS, formatHour, formatMoney } from '../src/data/texts.ts'
import { Simulation, defaultConfig } from '../src/sim/simulation.ts'
import { at } from '../src/sim/time.ts'
import type { Game } from '../src/game.ts'
import type { ViewApi } from '../src/render/viewApi.ts'
import CrewBlock from '../src/ui/content/CrewBlock.vue'
import FoldedTicket from '../src/ui/content/FoldedTicket.vue'
import PriceChoice from '../src/ui/content/PriceChoice.vue'
import RoomProblems from '../src/ui/content/RoomProblems.vue'
import ShaftCars from '../src/ui/content/ShaftCars.vue'
import StaffPanel from '../src/ui/content/StaffPanel.vue'
import { provideUi } from '../src/ui/context.ts'
import RoomGlance from '../src/ui/phone/RoomGlance.vue'
import { useBuildItems, type BuildItem } from '../src/ui/building.ts'
import { celebrate, celebration, closeMoment, forgetCelebrations, moment, openMoment } from '../src/ui/guide/celebrations.ts'
import FeatMoment from '../src/ui/guide/FeatMoment.vue'
import PastRequests from '../src/ui/guide/PastRequests.vue'
import StarMoment from '../src/ui/guide/StarMoment.vue'
import { spotForNew } from '../src/ui/guide/spots.ts'
import { useRequests } from '../src/ui/requests.ts'
import { useRoom } from '../src/ui/rooms.ts'
import { describeConflict } from '../src/ui/staff.ts'
import { RoomFlag, type BuildingView, type CrewView, type GameStatus, type RequestView, type RoomDetail, type ShaftDetail, type TradeView } from '../src/worker/protocol.ts'
import { buildingView, gameStatus } from '../src/worker/writeStatus.ts'
import { ANGRY_STAFF, CONFLICTS, INCIDENTS, LONG_SHAFT, ROOM, STAFF, WISHES } from '../tools/e2e/textValues.ts'

// They read the browser as soon as they are loaded.
vi.mock('../src/storage/settings.ts', () => ({ settings: { reduceMotion: true } }))
vi.mock('../src/ui/layout.ts', () => ({ layout: { kind: 'desktop', isLandscape: false } }))

const HALL_ID = 0
const simulation = Simulation.create({ ...defaultConfig(1, 'city'), hasTutorial: false })
const building = buildingView(simulation)
const STATUS: GameStatus = { ...gameStatus(simulation, undefined, 'none'), unlocked: ['breakRoom'], staff: STAFF }

/** What a component shows with this status, as HTML. */
function render(component: Component, props: object, status: Partial<GameStatus> = {}, problems: object[] = []): Promise<string> {
  const game = { status: { value: { ...STATUS, ...status } }, building: { value: building }, ui: { newRequests: [] } } as unknown as Game
  const view = { problems: { value: [{ problems }] }, repairs: { value: [] }, input: { value: 'mouse' } } as unknown as ViewApi
  return renderToString(createSSRApp({
    setup() {
      provideUi({ game, view } as Parameters<typeof provideUi>[0])
      return () => h(component, props)
    },
  }))
}
const isDisabled = (html: string, name: string) => new RegExp(`data-test="${name}"[^>]*\\sdisabled`).test(html)

const RECEPTIONISTS: CrewView = {
  job: 'receptionist', size: 4, posts: 4, limits: { min: 0, max: 4 }, shifts: [{ from: 7, to: 15, hired: 2, present: 2 }], isAwaited: false, isOnStrike: false, jobsToday: 0, jobsYesterday: 0,
}
const HALL: RoomDetail = {
  ...ROOM, id: HALL_ID, type: 'hall', floor: 0, crew: RECEPTIONISTS,
  reception: { room: HALL_ID, waiting: 200, waitMinutes: 41, perMinute: 12, perDay: 2800, receivedToday: 4000, receivedYesterday: 4000, leftToday: 0 },
}
const strikeOf = (id: number, trade: TradeView['trade']): RequestView => ({ ...CONFLICTS[1], id, trade, room: HALL_ID })

describe('the hall sheet', () => {
  it('tells a full team to make room for a second hall', async () => {
    expect(await render(RoomProblems, { detail: HALL })).toContain('Trop de monde à l’accueil\u00a0: l’équipe est au complet, il faut un autre hall en bas, quitte à y démolir une pièce.')
    expect(await render(RoomProblems, { detail: { ...HALL, crew: { ...RECEPTIONISTS, posts: 3 } } })).toContain('ajoute un réceptionniste.')
  })

  it('forgets the queue of yesterday once there is room for everybody', async () => {
    const calm = { ...HALL.reception!, waitMinutes: 0, receivedToday: 0 }
    expect(await render(RoomProblems, { detail: { ...HALL, reception: calm } })).not.toContain('note-queue')
    expect(await render(RoomProblems, { detail: { ...HALL, reception: { ...calm, receivedToday: 2700, leftToday: 101 } } })).toContain('note-queue')
    expect(await render(RoomProblems, { detail: { ...HALL, reception: { ...calm, waitMinutes: 6 } } })).toContain('note-queue')
  })

  it('says that a queue sends people away', async () => {
    expect(await render(RoomProblems, { detail: { ...HALL, reception: { ...HALL.reception!, leftToday: 12 } } })).toContain('12\u00a0visiteurs repartis sans entrer\u00a0: ')
  })

  it('gives no such advice during a strike of the reception', async () => {
    expect(await render(RoomProblems, { detail: { ...HALL, crew: { ...RECEPTIONISTS, isOnStrike: true } } })).not.toContain('note-queue')
  })

  it('names every trade on strike', async () => {
    const html = await render(RoomProblems, { detail: HALL }, { staff: ANGRY_STAFF, requests: [strikeOf(1, 'service'), strikeOf(2, 'sales')] })
    expect(html).toContain('Les serveurs ont cessé le travail.')
    expect(html).toContain('Les employés des commerces sont en grève.')
  })
})

describe('a new team on its way', () => {
  const awaited: CrewView = { ...RECEPTIONISTS, size: 0, shifts: [{ from: 7, to: 15, hired: 0, present: 0 }], isAwaited: true }
  const calmHall: RoomDetail = { ...HALL, crew: awaited, reception: { ...HALL.reception!, waitMinutes: 0, receivedToday: 0 } }
  const cafe: RoomDetail = { ...ROOM, type: 'cafe', seats: 18, usualSeats: 18, crew: { ...awaited, job: 'server', limits: undefined } }

  it('is no news: its hours are in the details', async () => {
    for (const detail of [calmHall, cafe]) expect(await render(RoomProblems, { detail })).not.toContain('note-staff')
    expect(await render(CrewBlock, { detail: cafe })).toContain('7\u00a0h à 15\u00a0h')
  })

  it('unlike a strike', async () => {
    const onStrike = { ...cafe, crew: { ...cafe.crew!, isOnStrike: true } }
    expect(await render(RoomProblems, { detail: onStrike })).toContain('Les serveurs sont en grève.')
  })

  it('still says on the phone what the room is for', async () => {
    const hall = await render(RoomGlance, { detail: calmHall })
    expect(hall).toContain('sont reçus ici avant de monter')
    expect(await render(RoomGlance, { detail: HALL })).not.toContain('sont reçus ici')
  })

  it('serves no place yet', async () => {
    expect(await render(CrewBlock, { detail: cafe })).not.toContain('servies')
    expect(await render(CrewBlock, { detail: { ...cafe, crew: { ...cafe.crew!, isAwaited: false } } })).toContain('18\u00a0places servies sur 18.')
  })
})

it('a short sheet only offers a contractor beside the breakdown', async () => {
  const contractor = { price: 1100, recentCalls: 0 }
  const cafe: RoomDetail = { ...ROOM, type: 'cafe', breakdown: { kind: 'tap', repair: 'nobody', contractor } }
  const onStrike: CrewView = { ...RECEPTIONISTS, job: 'server', limits: undefined, isOnStrike: true }
  expect(await render(RoomGlance, { detail: cafe })).toContain('Prestataire')
  expect(await render(RoomGlance, { detail: { ...cafe, crew: onStrike } })).not.toContain('Prestataire')
  expect(await render(RoomProblems, { detail: { ...cafe, crew: onStrike } })).toContain('Prestataire')
})

it('a team cannot get smaller while the pay of its trade is locked', async () => {
  const free = await render(CrewBlock, { detail: HALL })
  expect(isDisabled(free, 'team-less')).toBe(false)
  expect(free).not.toContain('team-lock')
  const locked = await render(CrewBlock, { detail: HALL }, { staff: { ...STAFF, trades: STAFF.trades.map((trade) => ({ ...trade, payLockDays: 11 })) } })
  expect(isDisabled(locked, 'team-less')).toBe(true)
  expect(locked).toContain(`Moral passé sous ${MORALE.angry}\u00a0: aucun retrait avant 11\u00a0jours.`)
})

it('the price says that it is the one of the linked rooms', async () => {
  const cafe: RoomDetail = { ...ROOM, type: 'cafe', linkedRooms: 2 }
  expect(await render(PriceChoice, { detail: cafe })).toContain('Même prix pour les 3\u00a0cafés reliés.')
  expect(await render(PriceChoice, { detail: cafe, isShort: true }), 'only in the details').not.toContain('Même prix')
  expect(await render(PriceChoice, { detail: { ...cafe, linkedRooms: 0 } })).not.toContain('Même prix')
})

describe('where clients come', () => {
  const sheetOf = async (detail: RoomDetail, status: Partial<GameStatus>) => {
    let sheet: { tag?: string; about: string; floors: string } | undefined
    await render({
      setup() {
        const { tag, about, floorNumber } = useRoom(() => detail)
        sheet = { tag: tag.value?.text, about: about.value, floors: floorNumber.value }
        return () => ''
      },
    }, {}, status)
    return sheet!
  }
  const cafe: RoomDetail = { ...ROOM, type: 'cafe' }
  const looks = (flags: number) => Uint16Array.from({ length: ROOM.id + 1 }, () => flags)
  const tagAt = async (hour: number, detail = cafe, flags = 0) => (await sheetOf(detail, { tick: at(hour), roomLooks: looks(flags) })).tag

  it('the sheet says whether the room is open now', async () => {
    expect([await tagAt(7), await tagAt(8), await tagAt(11), await tagAt(13), await tagAt(18)]).toEqual(['Fermé', 'Ouvert', 'Fermé', 'Ouvert', 'Fermé'])
    expect(await tagAt(13, cafe, RoomFlag.Closed), 'nobody to serve').toBe('Fermé')
    expect(await tagAt(13, { ...cafe, isReachable: false })).toBe('Fermé')
    expect(await tagAt(12, { ...cafe, type: 'shop' })).toBe('Ouverte')
    expect([await tagAt(7, { ...cafe, type: 'bakery' }), await tagAt(12, { ...cafe, type: 'clinic' }), await tagAt(17, { ...cafe, type: 'clinic' })]).toEqual(['Ouverte', 'Fermé', 'Ouvert'])
    expect(await tagAt(12, ROOM), 'an office has no doors to open').toBeUndefined()
    expect(await tagAt(12, HALL)).toBeUndefined()
  })

  it('and its hours in the description', async () => {
    const aboutOf = async (type: RoomType) => (await sheetOf({ ...ROOM, type }, { roomLooks: looks(0) })).about.replaceAll('\u00a0', ' ')
    expect(await aboutOf('cafe')).toMatch(/ Ouvert de 8 h à 10 h, de 12 h à 14 h et de 15 h à 18 h\.$/)
    expect(await aboutOf('bakery')).toMatch(/ Ouverte de 7 h à 10 h, de 11 h à 14 h et de 16 h à 19 h\.$/)
    expect(await aboutOf('library')).toMatch(/ Ouverte de 9 h à 12 h et de 13 h à 18 h\.$/)
    expect(await aboutOf('skyBar')).toMatch(/ Ouvert de 17 h à 22 h\.$/)
    expect(await aboutOf('office')).not.toContain('Ouvert')
  })

  it('a cinema names its shows, and is not closed while its audience watches', async () => {
    const { openings, showMinutes } = ROOMS.cinema
    const [[from, to], ...others] = openings
    const cinema: RoomDetail = { ...ROOM, type: 'cinema', floor: 0, takenSeats: 30, clientsOnTheWay: 0 }
    expect([await tagAt(from, cinema), await tagAt(to, cinema), await tagAt(to + (showMinutes - 1) / 60, cinema), await tagAt(to + showMinutes / 60, cinema)]).toEqual(['Ouvert', 'En séance', 'En séance', 'Fermé'])
    expect(await tagAt(others.at(-1)![1], cinema), 'the last one too').toBe('En séance')
    expect(await tagAt(to, { ...cinema, takenSeats: 4, clientsOnTheWay: 4 }), 'nobody inside').toBe('Fermé')
    expect([await tagAt(to, cinema, RoomFlag.Closed), await tagAt(from - 1, cinema)]).toEqual(['Fermé', 'Fermé'])
    const { about } = await sheetOf(cinema, {})
    expect(about).toContain(`Séances à ${formatHour(to)}, `)
    expect(about).not.toContain('Ouvert')
  })

  it('a team has the name of its work', async () => {
    const crew: CrewView = { ...RECEPTIONISTS, job: 'clerk', limits: undefined, isOnStrike: true }
    const strikeIn = (type: RoomType) => render(RoomProblems, { detail: { ...ROOM, type, crew } })
    const names: [RoomType, string][] = [['cinema', 'ouvreurs'], ['pool', 'sauveteurs'], ['departmentStore', 'vendeurs'], ['museum', 'gardiens'], ['gallery', 'hôtes']]
    for (const [type, name] of names) expect(await strikeIn(type)).toContain(`Les ${name} sont en grève.`)
  })

  it('a tall room names its floors, and the one where people come in', async () => {
    const at4 = await sheetOf({ ...ROOM, type: 'duplex', floor: 4 }, {})
    expect(at4.floors).toBe('4-5')
    expect(at4.about).toBe('5 habitants sur deux étages : une famille ou des retraités. On entre par l’étage 4 : c’est lui qu’il faut desservir.')
    expect((await sheetOf({ ...ROOM, type: 'duplex', floor: 0 }, {})).about).toMatch(/ On entre par le rez-de-chaussée\.$/)
    const store = await sheetOf({ ...ROOM, type: 'departmentStore', floor: 4 }, {})
    expect(store.floors).toBe('4-6')
    expect(store.about).toContain('On entre par l’étage 4 : c’est lui qu’il faut desservir. Ouvert de ')
    expect((await sheetOf({ ...ROOM, type: 'palace', floor: 76 }, {})).about, 'people only look at it').not.toContain('On entre')
    const [cooling, foundation] = await Promise.all((['cooling', 'foundation'] as const).map((type) => sheetOf({ ...ROOM, type, floor: -4 }, {})))
    expect([cooling.floors, foundation.floors]).toEqual(['−4/−3', '−4/−3'])
    expect(cooling.about).toMatch(/ On entre par le sous-sol 4 : c’est lui qu’il faut desservir\.$/)
    expect(foundation.about, 'nobody goes into it').not.toContain('On entre')
  })
})

it('a power cut is told on its own floor, even when its sign is on a room that starts lower', () => {
  const cut: RequestView = { ...INCIDENTS[2], level: building.size.basements + 5 }
  const problem = { key: 'room/9', kind: 'breakdown', x: 12, level: cut.level - 1, floor: 4, incident: { template: 'powerCut', request: cut.id } }
  return render({
    setup() {
      const { cards } = useRequests()
      return () => `${cards.value[0].floor}, ${cards.value[0].from}`
    },
  }, {}, { requests: [cut] }, [problem]).then((html) => expect(html).toContain('5, Incident, étage 5'))
})

it('a request shows the room or the shaft that it is about, or its whole floor', async () => {
  const level = building.size.basements + 5
  const shaft = { id: 3, kind: 'standard', x: 0, bottom: 0, top: 9, carCount: 1, served: [] } as const
  const about = (template: RequestView['template'], kind: RequestView['kind'], details: Partial<RequestView> = {}): RequestView => ({ ...WISHES[0], room: HALL_ID, shaft: -1, level, id: 1, template, kind, ...details })
  const subjectOf = async (request: RequestView) => {
    let subject: unknown
    await render({
      setup() {
        subject = useRequests().cards.value[0].subject
        return () => ''
      },
    }, {}, { requests: [request] })
    return subject
  }
  const [room, floor] = [{ kind: 'room', id: HALL_ID }, { kind: 'floor', level }]
  expect(await subjectOf(about('smallPrices', 'demand'))).toEqual(room)
  expect(await subjectOf(about('waterLeak', 'incident'))).toEqual(room)
  expect(await subjectOf(about('schoolTrip', 'opportunity')), 'its visitors go to this room').toEqual(room)
  for (const template of ['powerCut', 'noiseComplaint'] as const) expect(await subjectOf(about(template, 'incident'))).toEqual(floor)
  expect(await subjectOf(about('filmShoot', 'opportunity'))).toEqual(floor)
  expect(await subjectOf(about('moreShops', 'demand', { room: -1, level: -1 }))).toBeUndefined()
  building.shafts.push(shaft as unknown as BuildingView['shafts'][number])
  expect(await subjectOf(about('brokenCar', 'incident', { room: -1, shaft: shaft.id, level: -1 }))).toEqual({ kind: 'shaft', id: shaft.id })
  building.shafts.pop()
})

it('the last working car cannot be sold', async () => {
  const shaft = { kind: 'shaft', id: 0, shaftKind: 'standard', cars: 2, brokenCars: 0, ...LONG_SHAFT } as ShaftDetail
  expect(isDisabled(await render(ShaftCars, { detail: shaft }), 'remove-car')).toBe(false)
  expect(isDisabled(await render(ShaftCars, { detail: { ...shaft, brokenCars: 1 } }), 'remove-car')).toBe(true)
  expect(isDisabled(await render(ShaftCars, { detail: { ...shaft, cars: 3, brokenCars: 1 } }), 'remove-car')).toBe(false)
})

it('before anybody is hired, each pay shows what the posts will cost', async () => {
  const trades = STAFF.trades.map((trade) => ({ ...trade, hired: 0, posts: 3, wages: { low: 0, normal: 0, high: 0 } }))
  const html = await render(StaffPanel, {}, { staff: { ...STAFF, trades } })
  for (const job of ['receptionist', 'cleaner', 'technician', 'server', 'clerk'] as const) for (const pay of PAYS) expect(html).toContain(formatMoney(3 * wageOf(job, 1, pay)))
  building.rooms.push({ id: 1, type: 'security', x: 0, level: building.size.basements + 1, price: 'normal', isOpenLeft: false })
  expect(await render(StaffPanel, {}, { staff: { ...STAFF, trades } })).toContain(formatMoney(2 * wageOf('guard', 1, 'normal') + wageOf('receptionist', 1, 'normal')))
  building.rooms.pop()
})

describe('a conflict', () => {
  const [front, , , , sales] = ANGRY_STAFF.trades
  const normal: TradeView = { ...front, pay: 'normal', factors: [] }

  it('says what is won: a notice is called off, a strike ends in the morning', () => {
    expect(describeConflict({ ...normal, expectedMorale: 50 }, STATUS)).toMatchObject({ outcome: 'C’est gagné : ils renoncent à la grève.', levers: undefined })
    expect(describeConflict({ ...sales, expectedMorale: 50 }, STATUS).outcome).toBe('C’est gagné : ils reprennent le travail à 6\u00a0h.')
  })

  it('asks for more people in words that stay true when the room is full', () => {
    const remedyOf = (trade: TradeView['trade']) => describeConflict({ ...normal, trade, factors: [{ cause: 'load', points: -20 }] }, STATUS).causes[0].remedy
    expect(TRADES.map(remedyOf)).toEqual([
      'Ajoute des réceptionnistes, au besoin dans un autre hall en bas.', 'Ajoute des agents, au besoin dans un autre local.', 'Ajoute des techniciens, au besoin dans un autre local.', undefined, undefined,
    ])
  })

  it('only suggests a break room once it can be built', () => {
    const [pay, breakRoom] = [`une paie haute (+${PAY_LEVELS.high.morale})`, `une salle de repos (+${MORALE.breakRoom})`]
    expect(describeConflict(normal, STATUS).levers).toBe(`Aideraient aussi : ${pay}, ${breakRoom}.`)
    expect(describeConflict(normal, { ...STATUS, unlocked: [] }).levers).toBe(`Aideraient aussi : ${pay}.`)
  })
})

it('« Personnel » speaks of the break room once it can be built', async () => {
  const staff = { ...STAFF, withoutBreakRoom: 15 }
  expect(await render(StaffPanel, {}, { staff })).toContain(`15\u00a0employés sans salle de repos. Elle donnerait +${MORALE.breakRoom} de moral.`)
  expect(await render(StaffPanel, {}, { staff, unlocked: [] })).not.toContain('sans salle de repos')
})

it('Odette keeps the place of a second hall on the ground floor', () => {
  const { basements } = building.size
  const hall = building.rooms[HALL_ID]
  const lift = { id: 0, kind: 'standard', x: hall.x - 2, bottom: basements, top: basements + 3, carCount: 1, served: building.spans.map(() => true) } as const
  const town: BuildingView = { ...building, shafts: [lift] }
  for (let id = 1; id < 8; id++) {
    const spot = spotForNew('cafe', town)!
    town.rooms = [...town.rooms, { id, type: 'cafe', x: spot.x, level: basements + spot.bottomFloor, price: 'normal', isOpenLeft: false }]
  }
  const place = { from: hall.x + ROOMS.hall.width, to: hall.x + 2 * ROOMS.hall.width }
  const isInPlace = town.rooms.some(({ id, level, x }) => id !== HALL_ID && level === basements && x < place.to && x + ROOMS.cafe.width > place.from)
  expect(town.rooms.some(({ id, level }) => id !== HALL_ID && level === basements)).toBe(true)
  expect(isInPlace).toBe(false)
})

it('Odette puts a tall room where its two floors are free', () => {
  const { basements } = building.size
  const lift = { id: 0, kind: 'standard', x: 30, bottom: basements, top: basements + 4, carCount: 1, served: building.spans.map(() => true) } as const
  const town: BuildingView = { ...building, shafts: [lift] }
  const [flat, duplex] = [spotForNew('apartment', town)!, spotForNew('duplex', town)!]
  expect(duplex).toEqual({ ...flat, topFloor: flat.bottomFloor + 1 })
  const above = { id: 1, type: 'office', x: duplex.x, level: basements + duplex.topFloor, price: 'normal', isOpenLeft: false } as const
  const other = spotForNew('duplex', { ...town, rooms: [...town.rooms, above] })!
  expect(other.x === duplex.x && other.bottomFloor === duplex.bottomFloor).toBe(false)
})

describe('the list of the requests', () => {
  const NEW_MARK = 'data-test="new"'
  const List = defineComponent({
    setup() {
      const { cards } = useRequests()
      return () => cards.value.map((card) => h(FoldedTicket, { card }))
    },
  })
  const orderOf = (html: string) => [...html.matchAll(/data-test="request-(\d+)"/g)].map(([, id]) => Number(id))
  const [breakdown] = INCIDENTS
  const requests: RequestView[] = [{ ...breakdown, id: 1 }, { ...WISHES[1], id: 2 }, { ...breakdown, id: 3, repair: 'repairing' }, { ...WISHES[2], id: 4 }, strikeOf(5, 'sales'), { ...WISHES[3], id: 6 }]

  it('starts with what nobody takes care of, then goes from the latest to the oldest', async () => {
    expect(orderOf(await render(List, {}, { staff: ANGRY_STAFF, requests }))).toEqual([5, 1, 6, 4, 3, 2])
  })

  it('marks only what has not been read', async () => {
    const card = { id: 1, title: 'Une demande', summary: 'Touristes', tone: 'demand', icon: 'requests' }
    expect(await render(FoldedTicket, { card: { ...card, isNew: true } })).toContain(NEW_MARK)
    expect(await render(FoldedTicket, { card: { ...card, isNew: false } })).not.toContain(NEW_MARK)
  })

  it('keeps what is over on one line', async () => {
    const html = await render(PastRequests, {}, { closedRequests: WISHES.map((request) => ({ ...request, tick: 0, isDone: true })) })
    expect(html).toContain(`Dernières demandes (${WISHES.length})`)
    expect(html).not.toContain('<li')
  })
})

describe('the folded sheet of a room', () => {
  const cafe: RoomDetail = {
    ...ROOM, type: 'cafe', price: 'normal', mood: 84, factors: [{ cause: 'service', points: -2 }], missing: ['parking', 'cafe'], profitYesterday: -120,
    crew: { ...RECEPTIONISTS, job: 'server', limits: undefined, morale: 35 },
  }
  const glance = (detail: RoomDetail, status: Partial<GameStatus> = {}) => render(RoomGlance, { detail }, status)

  it('gives four figures, what weighs the most, then the price', async () => {
    const html = await glance(cafe)
    for (const text of ['Note', 'Bénéfice hier', 'Humeur', 'Moral équipe', 'Ils cherchent\u00a0: où se garer.', 'data-test="price"']) expect(html).toContain(text)
    expect(await glance({ ...cafe, factors: [{ cause: 'noise', points: -12 }] })).toContain('Bruit')
    expect(await glance({ ...cafe, factors: [{ cause: 'shortTrips', points: 8 }], missing: [] })).toContain('Trajets courts')
    expect(await glance({ ...cafe, linkedRooms: 2 }), 'only in the details').not.toContain('Même prix pour les 3')
  })

  it('puts a breakdown first, and the contractor in place of the price while nobody comes', async () => {
    const contractor = { price: 500, recentCalls: 0 }
    const broken: RoomDetail = { ...cafe, breakdown: { kind: 'bulb', repair: 'nobody', contractor } }
    const alone = await glance(broken)
    expect(alone).toContain('Ampoule grillée. Personne ne s’en occupe.')
    expect(alone).toContain('data-test="contractor"')
    expect(alone).not.toContain('data-test="price"')
    for (const breakdown of [{ ...broken.breakdown!, repair: 'coming' as const }, { ...broken.breakdown!, contractor: { ...contractor, arrivesAt: 2_000 } }]) {
      const html = await glance({ ...broken, breakdown })
      expect(html).toContain('data-test="price"')
      expect(html).not.toContain('data-test="contractor"')
    }
  })

  it('names every strike of a hall, and leads to the staff', async () => {
    const html = await glance(HALL, { staff: ANGRY_STAFF, requests: [strikeOf(1, 'sales'), strikeOf(2, 'service')] })
    expect(html).toContain('Grève\u00a0: employés des commerces. Les serveurs sont en grève.')
    expect(html).toContain('Voir le personnel')
  })
})

describe('a great place', () => {
  const featsWith = (value: number, isDone = false): GameStatus['feats'] => FEAT_ROOMS.map((room) => ({ room, value, goal: FEATS[room].goal, isDone }))
  /** Its card in the tray. */
  async function itemOf(room: RoomType, status: Partial<GameStatus>): Promise<BuildItem> {
    let item: BuildItem | undefined
    await render({
      setup() {
        item = useBuildItems().families.value.flatMap(({ items }) => items).find(({ id }) => id === room)
        return () => ''
      },
    }, {}, status)
    return item!
  }

  it('that is closed says its star if it is missing, and how far its feat is', async () => {
    expect((await itemOf('pool', { star: 3, unlocked: [], feats: featsWith(52) })).lock).toEqual(['Dès la 4e étoile', `Exploit : 52 sur ${FEATS.pool.goal}`])
    expect((await itemOf('pool', { star: 4, unlocked: [], feats: featsWith(52) })).lock).toEqual([`Exploit : 52 sur ${FEATS.pool.goal}`])
    expect((await itemOf('pool', { star: 3, unlocked: [], feats: featsWith(52, true) })).lock).toEqual(['Dès la 4e étoile', 'Exploit réussi'])
  })

  it('has its whole condition in its description, until it is met', async () => {
    const { about } = await itemOf('departmentStore', { star: 4, unlocked: [], feats: featsWith(52) })
    expect(about).toContain(`Exploit, compté à minuit : servir ${FEATS.departmentStore.goal} clients dans tes boutiques en une journée.`)
    const open = await itemOf('departmentStore', { star: 4, unlocked: ['departmentStore'], feats: featsWith(52, true) })
    expect(open.lock).toBeUndefined()
    expect(open.about).not.toContain('Exploit')
    expect(open.about).not.toContain('On entre par')
  })

  it('is only announced by its star when it really opens', async () => {
    const openedAt4 = (unlocked: RoomType[]) => render(StarMoment, { star: 4, moreWages: 0 }, { star: 4, unlocked })
    expect(await openedAt4([])).not.toMatch(/S’ouvre(nt)? maintenant/)
    const html = await openedAt4(['pool', 'cinema', 'skyBar'])
    expect(html).toContain('S’ouvre maintenant')
    expect(html).toContain(ROOM_TEXTS.pool.name)
    for (const type of ['cinema', 'museum', 'skyBar'] as const) expect(html, type).not.toContain(ROOM_TEXTS[type].name)
  })

  it('shares its card with the others that open the same night', async () => {
    expect(await render(FeatMoment, { rooms: ['cinema'] })).toContain('Exploit réussi\u00a0!')
    const html = await render(FeatMoment, { rooms: FEAT_ROOMS })
    expect(html).toContain('4 exploits réussis\u00a0!')
    for (const room of FEAT_ROOMS) expect(html).toContain(ROOM_TEXTS[room].name)
  })
})

it('great moments follow each other, and hold back the tickets', () => {
  const [feat, star] = [{ type: 'feat', rooms: ['cinema'] }, { type: 'star', star: 4, moreWages: 0 }] as const
  vi.stubGlobal('window', globalThis)
  vi.useFakeTimers()
  openMoment({ ...feat, rooms: [...feat.rooms] })
  openMoment(star)
  celebrate({ type: 'success', request: WISHES[1], target: undefined })
  expect([moment.value?.event.type, celebration.value]).toEqual(['feat', undefined])
  closeMoment()
  expect([moment.value?.event.type, celebration.value]).toEqual(['star', undefined])
  closeMoment()
  expect(moment.value).toBeUndefined()
  expect(celebration.value?.title).toBeDefined()
  forgetCelebrations()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
