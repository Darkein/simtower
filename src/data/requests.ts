import type { FigureName } from './figures.ts'
import type { Public, RoomType } from './catalog.ts'
import type { CoolingGroup } from './places.ts'

/** What must become true for a demand, a desire or a step of a story to succeed. */
export type Goal =
  /** A wanted room at most so many floors away from the homes; the first distance not met yet is asked. */
  | { kind: 'near'; wanted: RoomType; homes: RoomType; floors: readonly number[] }
  /** A used room at this floor or higher; one floor above the highest one when `isHigher`. */
  | { kind: 'floor'; room: RoomType; floor: number; isHigher?: boolean }
  /** So many rooms more than today. */
  | { kind: 'more'; room: RoomType; count: number }
  /** So many rooms in all. */
  | { kind: 'total'; rooms: readonly RoomType[]; count: number }
  /** A room at a low price until the next day. */
  | { kind: 'price'; rooms: readonly RoomType[] }
  /** Average wait of a day, as a share of the present one or in minutes. */
  | { kind: 'wait'; percent?: number; minutes?: number }
  /** Best rating among the rooms of a type, in tenths. */
  | { kind: 'rating'; room: RoomType; tenths: number }
  | { kind: 'people'; public: Public; count: number }
  | { kind: 'clean' }
  /** Every room of the group at 100 % of coolness, the next day at the earliest. */
  | { kind: 'cool'; group: CoolingGroup }

/** Who asks for a café is as happy with a bakery, not the other way round. The same for a shop and a department store. */
const STANDS_FOR: Partial<Record<RoomType, readonly RoomType[]>> = { cafe: ['cafe', 'bakery'], shop: ['shop', 'departmentStore'] }
export const roomsMeeting = (wanted: RoomType): readonly RoomType[] => STANDS_FOR[wanted] ?? [wanted]

interface GoalSpec {
  public: Public
  goal: Goal
  money: number
  mood?: boolean
  attendance?: boolean
  days?: number
}

const pick = <Templates extends Record<string, GoalSpec>>(templates: Templates) => templates

export const DEMANDS = pick({
  cafeNearOffices: { public: 'executive', goal: { kind: 'near', wanted: 'cafe', homes: 'office', floors: [10, 5, 3] }, money: 10_000, attendance: true },
  shorterWait: { public: 'executive', goal: { kind: 'wait', percent: 70 }, money: 15_000, mood: true, days: 3 },
  moreParking: { public: 'executive', goal: { kind: 'more', room: 'parking', count: 1 }, money: 10_000, attendance: true },
  moreDesks: { public: 'executive', goal: { kind: 'more', room: 'coworking', count: 1 }, money: 20_000, attendance: true },
  highHotelRoom: { public: 'tourist', goal: { kind: 'floor', room: 'hotelRoom', floor: 4, isHigher: true }, money: 8_000, attendance: true },
  smallPrices: { public: 'tourist', goal: { kind: 'price', rooms: ['cafe', 'bakery', 'shop', 'departmentStore', 'restaurant', 'spa', 'gallery', 'museum', 'skyBar'] }, money: 6_000, attendance: true },
  restaurantNearHotel: { public: 'tourist', goal: { kind: 'near', wanted: 'restaurant', homes: 'hotelRoom', floors: [15, 8] }, money: 18_000, attendance: true },
  moreShops: { public: 'tourist', goal: { kind: 'more', room: 'shop', count: 1 }, money: 12_000, attendance: true },
  departmentStore: { public: 'tourist', goal: { kind: 'total', rooms: ['departmentStore'], count: 1 }, money: 40_000, attendance: true, days: 6 },
  betterHotel: { public: 'tourist', goal: { kind: 'rating', room: 'hotelRoom', tenths: 40 }, money: 15_000, mood: true, days: 4 },
  gardenNearHomes: { public: 'retiree', goal: { kind: 'near', wanted: 'garden', homes: 'apartment', floors: [5, 3] }, money: 12_000, mood: true },
  oneMoreGallery: { public: 'retiree', goal: { kind: 'more', room: 'gallery', count: 1 }, money: 18_000, attendance: true },
  moreCare: { public: 'retiree', goal: { kind: 'more', room: 'clinic', count: 1 }, money: 15_000, attendance: true },
  cleanTower: { public: 'retiree', goal: { kind: 'clean' }, money: 8_000, mood: true },
  cheapFlat: { public: 'student', goal: { kind: 'price', rooms: ['apartment'] }, money: 6_000, attendance: true },
  cafeNearFlats: { public: 'student', goal: { kind: 'near', wanted: 'cafe', homes: 'apartment', floors: [8, 4] }, money: 9_000, attendance: true },
  studyRoom: { public: 'student', goal: { kind: 'more', room: 'library', count: 1 }, money: 20_000, attendance: true },
  cinemaNight: { public: 'student', goal: { kind: 'total', rooms: ['cinema'], count: 1 }, money: 30_000, attendance: true, days: 6 },
  bakeryNearFlats: { public: 'family', goal: { kind: 'near', wanted: 'bakery', homes: 'apartment', floors: [10, 5] }, money: 10_000, attendance: true },
  shopNearFlats: { public: 'family', goal: { kind: 'near', wanted: 'shop', homes: 'apartment', floors: [10, 5] }, money: 12_000, attendance: true },
  playGarden: { public: 'family', goal: { kind: 'more', room: 'garden', count: 1 }, money: 12_000, mood: true },
  familyParking: { public: 'family', goal: { kind: 'more', room: 'parking', count: 2 }, money: 16_000, attendance: true },
  cheapStudio: { public: 'artist', goal: { kind: 'price', rooms: ['studio'] }, money: 6_000, attendance: true },
  coolHotel: { public: 'tourist', goal: { kind: 'cool', group: 'hotel' }, money: 12_000, attendance: true },
  coolHomes: { public: 'retiree', goal: { kind: 'cool', group: 'homes' }, money: 12_000, mood: true },
  galleryNearStudios: { public: 'artist', goal: { kind: 'near', wanted: 'gallery', homes: 'studio', floors: [12, 6] }, money: 18_000, attendance: true },
})

/** Wishes of a whole public, two of them per cycle. */
export const DESIRES = pick({
  executiveCafe: { public: 'executive', goal: { kind: 'near', wanted: 'cafe', homes: 'office', floors: [6, 4] }, money: 0 },
  executiveWait: { public: 'executive', goal: { kind: 'wait', percent: 80 }, money: 0 },
  touristView: { public: 'tourist', goal: { kind: 'floor', room: 'hotelRoom', floor: 10, isHigher: true }, money: 0 },
  touristTable: { public: 'tourist', goal: { kind: 'near', wanted: 'restaurant', homes: 'hotelRoom', floors: [10, 5] }, money: 0 },
  retireeGarden: { public: 'retiree', goal: { kind: 'near', wanted: 'garden', homes: 'apartment', floors: [5, 2] }, money: 0 },
  retireeShow: { public: 'retiree', goal: { kind: 'more', room: 'theater', count: 1 }, money: 0 },
  studentPrice: { public: 'student', goal: { kind: 'price', rooms: ['apartment', 'cafe', 'bakery'] }, money: 0 },
  studentWork: { public: 'student', goal: { kind: 'near', wanted: 'coworking', homes: 'apartment', floors: [12, 6] }, money: 0 },
  familyGarden: { public: 'family', goal: { kind: 'near', wanted: 'garden', homes: 'apartment', floors: [4, 2] }, money: 0 },
  familyShop: { public: 'family', goal: { kind: 'near', wanted: 'shop', homes: 'apartment', floors: [8, 4] }, money: 0 },
  artistGarden: { public: 'artist', goal: { kind: 'near', wanted: 'garden', homes: 'studio', floors: [5, 2] }, money: 0 },
  artistCafe: { public: 'artist', goal: { kind: 'near', wanted: 'cafe', homes: 'studio', floors: [6, 3] }, money: 0 },
})

/** Odette has no story: she has the guide. */
export const STORIES = pick({
  malik1: { public: 'executive', goal: { kind: 'floor', room: 'office', floor: 5 }, money: 15_000 },
  malik2: { public: 'executive', goal: { kind: 'near', wanted: 'cafe', homes: 'office', floors: [8, 5] }, money: 20_000 },
  malik3: { public: 'executive', goal: { kind: 'people', public: 'executive', count: 70 }, money: 40_000 },
  ines1: { public: 'student', goal: { kind: 'near', wanted: 'cafe', homes: 'apartment', floors: [6, 4] }, money: 15_000 },
  ines2: { public: 'student', goal: { kind: 'total', rooms: ['coworking', 'library'], count: 1 }, money: 25_000 },
  ines3: { public: 'student', goal: { kind: 'people', public: 'executive', count: 150 }, money: 40_000 },
  bruno1: { public: 'artist', goal: { kind: 'total', rooms: ['cafe', 'bakery'], count: 3 }, money: 15_000 },
  bruno2: { public: 'artist', goal: { kind: 'total', rooms: ['restaurant'], count: 2 }, money: 30_000 },
  bruno3: { public: 'artist', goal: { kind: 'rating', room: 'restaurant', tenths: 40 }, money: 45_000 },
  tanaka1: { public: 'tourist', goal: { kind: 'floor', room: 'hotelRoom', floor: 10 }, money: 15_000 },
  tanaka2: { public: 'tourist', goal: { kind: 'near', wanted: 'restaurant', homes: 'hotelRoom', floors: [12, 6] }, money: 25_000 },
  tanaka3: { public: 'tourist', goal: { kind: 'rating', room: 'hotelRoom', tenths: 39 }, money: 40_000 },
  salome1: { public: 'artist', goal: { kind: 'total', rooms: ['studio'], count: 4 }, money: 15_000 },
  salome2: { public: 'artist', goal: { kind: 'near', wanted: 'garden', homes: 'studio', floors: [8, 4] }, money: 25_000 },
  salome3: { public: 'artist', goal: { kind: 'total', rooms: ['gallery'], count: 1 }, money: 40_000 },
  lopes1: { public: 'family', goal: { kind: 'people', public: 'family', count: 6 }, money: 12_000 },
  lopes2: { public: 'family', goal: { kind: 'near', wanted: 'shop', homes: 'apartment', floors: [12, 6] }, money: 20_000 },
  lopes3: { public: 'family', goal: { kind: 'people', public: 'family', count: 40 }, money: 35_000 },
  viktor1: { public: 'tourist', goal: { kind: 'rating', room: 'hotelRoom', tenths: 38 }, money: 20_000 },
  viktor2: { public: 'tourist', goal: { kind: 'clean' }, money: 25_000 },
  viktor3: { public: 'tourist', goal: { kind: 'rating', room: 'hotelRoom', tenths: 41 }, money: 45_000 },
  colette1: { public: 'retiree', goal: { kind: 'near', wanted: 'garden', homes: 'apartment', floors: [4, 2] }, money: 20_000 },
  colette2: { public: 'retiree', goal: { kind: 'people', public: 'retiree', count: 80 }, money: 30_000 },
  colette3: { public: 'retiree', goal: { kind: 'total', rooms: ['theater'], count: 1 }, money: 50_000 },
  nour1: { public: 'executive', goal: { kind: 'total', rooms: ['technical'], count: 1 }, money: 20_000 },
  nour2: { public: 'executive', goal: { kind: 'wait', percent: 85 }, money: 30_000 },
  nour3: { public: 'executive', goal: { kind: 'wait', minutes: 4 }, money: 45_000 },
}) satisfies Record<`${Exclude<FigureName, 'odette'>}${1 | 2 | 3}`, GoalSpec>

/** Trouble in the tower. Without days, it lasts until somebody repairs or cleans. `cost`: what a contractor asks at the first star. */
export const INCIDENTS = {
  brokenCar: { cost: 6_000 },
  waterLeak: { cost: 4_000 },
  powerCut: { cost: 7_000 },
  inspection: {},
  noiseComplaint: { days: 1 },
  crowd: { days: 0.5 },
  // Only in the older games.
  lateDelivery: {},
  lostItem: {},
} as const satisfies Record<string, { days?: number; cost?: number }>
/** Those that may come at any time, as soon as they have a cause. The others come from the wear. */
export const DRAWN_INCIDENTS = ['inspection', 'noiseComplaint', 'crowd'] as const satisfies readonly IncidentTemplate[]
export const CROWD_VISITORS = 60
export const TROUBLE_MOOD = -5

interface Opportunity {
  money: number
  /** Visitors of the next morning, and who they are. */
  visitors?: number
  public?: Public
  /** Rooms that get more people for two days. */
  rooms?: readonly RoomType[]
  percent?: number
  isLoud?: boolean
}

export const OPPORTUNITIES = {
  filmShoot: { money: 12_000, isLoud: true },
  congress: { money: 8_000, visitors: 60, public: 'executive', rooms: ['cafe', 'restaurant', 'hotelRoom', 'suite'], percent: 50 },
  sportsTeam: { money: 10_000, rooms: ['hotelRoom', 'suite', 'hostel', 'restaurant'], percent: 40, isLoud: true },
  exhibition: { money: 6_000, visitors: 50, public: 'artist', rooms: ['gallery', 'shop', 'cafe'], percent: 40 },
  schoolTrip: { money: 9_000, visitors: 70, public: 'student' },
  fashionShow: { money: 14_000, rooms: ['shop'], percent: 60, isLoud: true },
  tasting: { money: 5_000, visitors: 40, public: 'tourist', rooms: ['restaurant', 'cafe', 'bakery'], percent: 40 },
  familyDay: { money: 7_000, visitors: 60, public: 'family', rooms: ['shop', 'cafe', 'bakery', 'familyRoom'], percent: 30 },
} as const satisfies Record<string, Opportunity>

export const opportunity = (template: OpportunityTemplate): Opportunity => OPPORTUNITIES[template]

export type DemandTemplate = keyof typeof DEMANDS
export type DesireTemplate = keyof typeof DESIRES
export type StoryTemplate = keyof typeof STORIES
export type IncidentTemplate = keyof typeof INCIDENTS
/** Told on the board, ended by the morale of the trade: there is nothing to answer. */
export const CONFLICTS = ['strikeNotice', 'strike'] as const
export type ConflictTemplate = (typeof CONFLICTS)[number]
export type OpportunityTemplate = keyof typeof OPPORTUNITIES
export const GOALS: Record<DemandTemplate | DesireTemplate | StoryTemplate, GoalSpec> = { ...DEMANDS, ...DESIRES, ...STORIES }

/** Demands and opportunities. */
export const MAX_ACTIVE_REQUESTS = 3
export const DEMAND_DAYS = 2
export const STORY_DAYS = 4
export const DESIRE_DAYS = 6
export const DESIRES_PER_CYCLE = 2
export const DESIRE_MIN_PEOPLE = 10
export const REQUEST_HOURS = { from: 7, to: 21 }
/** Minutes between two requests, for 2 to 4 of them a day. */
export const REQUEST_INTERVAL = { min: 240, max: 540 }
export const REQUEST_COOLDOWN_DAYS = 10
export const STORY_DELAY_DAYS = 2
export const STORY_RETRY_DAYS = 9
export const REWARD_DAYS = 3
export const DESIRE_REWARD_DAYS = 9
export const MOOD_REWARD = 5
export const ATTENDANCE_REWARD_PERCENT = 15
