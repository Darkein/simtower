/** All that a demanding game makes harder. The relaxed column holds the usual rules. */
const RULES = {
  relaxed: {
    loanTarget: 40_000,
    loanRepayPercent: 20,
    loanDelayDays: 9,
    /** Of a review under BAD_RATING. */
    badReviewWeight: 0.08,
    /** The next ones only count where the place has a noisy street, seasons, storms, heat or rubble. */
    streetNoiseUpTo: 5,
    lowSeasonPercent: 40,
    /** Days between two storms. */
    stormInterval: { min: 8, max: 16 },
    stormVisitorsPercent: 50,
    /** In a room without any coolness. */
    heatMood: 12,
    /** For each heap of rubble that touches a room, and in all. */
    rubble: { mood: -6, moodLimit: -24 },
  },
  demanding: {
    loanTarget: 25_000,
    loanRepayPercent: 35,
    loanDelayDays: 18,
    badReviewWeight: 0.12,
    streetNoiseUpTo: 10,
    lowSeasonPercent: 25,
    stormInterval: { min: 5, max: 10 },
    stormVisitorsPercent: 35,
    heatMood: 18,
    rubble: { mood: -8, moodLimit: -36 },
  },
}
export const RELAXED_RULES = RULES.relaxed
export const BAD_RATING = 3

/** The configuration of a game, or its status. A game saved before the choice existed is relaxed. */
export interface Strictness {
  isDemanding?: boolean
}

export const rulesOf = ({ isDemanding }: Strictness) => (isDemanding ? RULES.demanding : RULES.relaxed)
