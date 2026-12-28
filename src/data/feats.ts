import type { Public, RoomType } from './catalog.ts'

/** What a tower must have done once, besides its star, before a great place can open there. Counted every midnight. */
export type Feat =
  /** Tenants and hotel guests of these publics, all together. */
  | { kind: 'people'; publics: readonly Public[]; goal: number }
  /** Clients of all the rooms of a type in one day. */
  | { kind: 'clients'; room: RoomType; goal: number }
  /** The best rating among these rooms. */
  | { kind: 'rating'; rooms: readonly RoomType[]; goal: number }

export const FEATS = {
  cinema: { kind: 'people', publics: ['student', 'family'], goal: 100 },
  pool: { kind: 'people', publics: ['retiree', 'family'], goal: 100 },
  departmentStore: { kind: 'clients', room: 'shop', goal: 700 },
  museum: { kind: 'rating', rooms: ['hotelRoom', 'suite', 'familyRoom', 'hostel', 'gallery'], goal: 4.4 },
} as const satisfies Partial<Record<RoomType, Feat>>

export type FeatRoom = keyof typeof FEATS
export const FEAT_ROOMS = Object.keys(FEATS) as FeatRoom[]
export const featOf = (room: RoomType): Feat | undefined => (FEATS as Partial<Record<RoomType, Feat>>)[room]
