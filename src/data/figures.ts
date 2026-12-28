import type { Public } from './catalog.ts'

export const FIGURES = ['odette', 'malik', 'ines', 'bruno', 'tanaka', 'salome', 'lopes', 'viktor', 'colette', 'nour'] as const
export type FigureName = (typeof FIGURES)[number]
export const STORY_STEPS = 3
/** Guests of a family room, numbered after the named figures. */
export const FAMILY_ROLES = ['parent', 'child'] as const

/** Whom they belong to, and when their story may start. */
export const FIGURE_SPECS: Record<FigureName, { public: Public; star: number; day: number }> = {
  odette: { public: 'retiree', star: 1, day: 0 },
  malik: { public: 'executive', star: 1, day: 3 },
  lopes: { public: 'family', star: 1, day: 6 },
  ines: { public: 'student', star: 2, day: 0 },
  bruno: { public: 'artist', star: 2, day: 0 },
  tanaka: { public: 'tourist', star: 2, day: 0 },
  salome: { public: 'artist', star: 2, day: 0 },
  viktor: { public: 'tourist', star: 3, day: 0 },
  colette: { public: 'retiree', star: 3, day: 0 },
  nour: { public: 'executive', star: 3, day: 0 },
}

export const FIGURE_BONUS = {
  cleaningPercent: 10,
  officeRentPercent: 5,
  attendancePercent: 10,
  artAttendancePercent: 5,
  restaurantRating: 4,
  criticWeight: 3,
  breakdownPercent: 75,
}
