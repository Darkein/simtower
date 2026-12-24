import type { Public, RoomType } from './catalog.ts'

export const POLICY_IDS = [
  'innovation', 'wellness', 'openTower',
  'connectedTower', 'grandStanding', 'sharedKnowledge',
  'businessDistrict', 'skyView', 'livingStage',
] as const
export type PolicyId = (typeof POLICY_IDS)[number]
export const VOCATIONS = ['business', 'tourism', 'culture'] as const
export type Vocation = (typeof VOCATIONS)[number]

export interface Policy {
  star: number
  vocation: Vocation
  unlocks: RoomType
}

export const POLICIES: Record<PolicyId, Policy> = {
  innovation: { star: 2, vocation: 'business', unlocks: 'coworking' },
  wellness: { star: 2, vocation: 'tourism', unlocks: 'spa' },
  openTower: { star: 2, vocation: 'culture', unlocks: 'gallery' },
  connectedTower: { star: 3, vocation: 'business', unlocks: 'conference' },
  grandStanding: { star: 3, vocation: 'tourism', unlocks: 'suite' },
  sharedKnowledge: { star: 3, vocation: 'culture', unlocks: 'library' },
  businessDistrict: { star: 4, vocation: 'business', unlocks: 'headquarters' },
  skyView: { star: 4, vocation: 'tourism', unlocks: 'skyBar' },
  livingStage: { star: 4, vocation: 'culture', unlocks: 'theater' },
}

export const VOCATION_PUBLICS: Record<Vocation, readonly Public[]> = {
  business: ['executive', 'student'],
  tourism: ['tourist', 'family'],
  culture: ['retiree', 'artist', 'student'],
}

export const POLICY_ATTENDANCE_PERCENT = 10

/** The great work of each vocation, and what must hold for its site to move on. */
export const PROJECTS: Record<Vocation, { room: RoomType; moods?: readonly Public[]; mood?: number; hotelRating?: number }> = {
  business: { room: 'worldSeat', moods: ['executive'], mood: 70 },
  tourism: { room: 'palace', hotelRating: 4 },
  culture: { room: 'opera', moods: ['artist', 'retiree'], mood: 75 },
}
export const PROJECT_DAYS = 9
export const PROJECT_PEOPLE = 100
