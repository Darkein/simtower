/** What Odette teaches, in order. Each step gives a little money; the whole path stays under 90 000 €. */
export const GUIDE_STEPS = [
  { name: 'lift', money: 10_000 },
  { name: 'tenants', money: 15_000 },
  { name: 'time', money: 3_000 },
  { name: 'cafe', money: 5_000 },
  { name: 'janitor', money: 7_000 },
  { name: 'sheet', money: 2_000 },
  { name: 'reviews', money: 2_000 },
  { name: 'stretch', money: 5_000 },
  { name: 'car', money: 8_000 },
  { name: 'hotel', money: 10_000 },
  { name: 'noise', money: 3_000 },
  { name: 'price', money: 3_000 },
  { name: 'requests', money: 2_000 },
  { name: 'star', money: 10_000 },
  { name: 'policy', money: 5_000 },
] as const
export type GuideStep = (typeof GUIDE_STEPS)[number]['name']
export const guideStepIndex = (step: GuideStep) => GUIDE_STEPS.findIndex(({ name }) => name === step)

/** Steps where the player only has to look at something: the interface tells when it is done. */
export type Sight = Extract<GuideStep, 'sheet' | 'reviews' | 'noise' | 'requests'>

/** What Odette says before the first step, where the place needs it. */
export const OPENING_NOTES = ['heat', 'basement', 'rubble', 'finds', 'crampedPlace'] as const
/** Then what she comes back for once the steps are nearly over, once each. */
export const NOVELTIES = [
  ...OPENING_NOTES, 'farewell', 'policy', 'strikeNotice', 'overdraft', 'breakdown', 'reception', 'morale', 'queue', 'dirt', 'secondHall', 'storm', 'season', 'project', 'keepPlace', 'parking', 'lastStar',
] as const
export type Novelty = (typeof NOVELTIES)[number]

export const GUIDE_GOALS = {
  liftFloor: 3,
  tenants: 3,
  hotelRooms: 3,
  cars: 3,
  star: 2,
  /** Floors to add to the tallest elevator, unless it is already this high. */
  addedFloors: 2,
  tallEnough: 12,
  /** The star from which a second hall on the ground floor has to be planned. */
  secondHallStar: 3,
  /** The star from which a place has to be kept for the great project, where nothing goes higher. */
  keepPlaceStar: 4,
}
/** What the bots measured in the desert. */
export const DESERT_ADVICE = {
  /** About 100 cells: a smaller tower does better without any cold. */
  roomsBeforeCooling: 25,
  /** Before this star, the money is better in rooms than in car parks. */
  parkingStar: 4,
  /** Car owners without a place who deserve a word: five car parks. */
  carsWithoutPlace: 40,
  /** The last star lacks nothing else, and the till could pay for it. */
  reputationGap: 0.3,
  plentyOfMoney: 1_000_000,
}
/** Before the second star, Odette advises a room only if this much money is left once it is built. */
export const ADVISED_RESERVE = 40_000
/** Until Odette explains the requests, nobody asks for anything during the first days. */
export const QUIET_DAYS = 3
