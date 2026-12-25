import type { Look } from './look.ts'
import type { Activity } from './postures.ts'

/* Who can do what. A picture costs memory: nobody learns a gesture that they will never be seen doing. */

/** Everybody waits, walks, talks, eats and shops. */
const EVERYDAY: readonly Activity[] = [
  'idle', 'idleFront', 'calm', 'talk', 'listen', 'checkWatch', 'openArms', 'angry', 'phone', 'walk', 'browse', 'back', 'order',
  'sit', 'sitHappy', 'chat', 'drink', 'eat', 'read',
  // Nothing can stand in for these: a seated picture in a bed, in the water or in the sauna would look wrong.
  'sleep', 'sleepFront', 'sleepOnFloor', 'swim', 'bathe', 'sauna',
]

/** Extras are seen in fewer places than the cast: at work, at home or on holiday. */
const EXTRA_HABITS: Partial<Record<Look['group'], readonly Activity[]>> = {
  executive: ['type', 'present', 'sitTired', 'drinkStanding'],
  tourist: ['happy', 'lookAtArt', 'pullSuitcase'],
  retiree: ['doze', 'readPaper', 'tired', 'watchTv'],
  student: ['type', 'watchTv', 'slouch'],
  family: ['watchTv', 'cook', 'happy'],
  artist: ['paint', 'sketch', 'lookAtArt', 'sitTired'],
}

/** The cast knows everything that is not a trade. */
const LEISURE: readonly Activity[] = [
  ...EVERYDAY,
  'idlePocket', 'idleSide', 'happy', 'tired', 'lean', 'readStanding', 'drinkStanding', 'applaud', 'lookAtArt', 'enterLift', 'present', 'cook',
  'exercise', 'liftWeights', 'run', 'walkPhone', 'pullSuitcase',
  'type', 'readPaper', 'watchTv', 'watchShow', 'slouch', 'doze', 'sulk', 'sitAngry', 'sitTired',
]

const ON_DUTY: readonly Activity[] = ['idle', 'idleFront', 'calm', 'talk', 'tired', 'walk', 'enterLift', 'browse', 'type', 'drink', 'sitTired', 'sit']
/** They go from room to room, and never sit where they are seen. */
const ON_THE_MOVE: readonly Activity[] = ['idle', 'idleFront', 'calm', 'checkWatch', 'tired', 'browse', 'walk']

/** The trades, by person. */
const WAITING: readonly Activity[] = ['serve', 'till', 'carryTray', 'presentTray']
const COUNTER: readonly Activity[] = ['serve', 'till']
const CLEANING: readonly Activity[] = ['sweep']
const SPA: readonly Activity[] = ['serve', 'sweep', 'pushCart']
const REPAIRS: readonly Activity[] = ['repair', 'repairHigh', 'readStanding']
const DOOR: readonly Activity[] = ['till', 'openArms', 'happy']
const KITCHEN: readonly Activity[] = ['cook', 'serve']
const ART: readonly Activity[] = ['paint', 'sketch', 'sculpt']
const TRADES: Readonly<Record<string, readonly Activity[]>> = {
  waiter: WAITING, staff1: WAITING, barista: COUNTER, staff3: COUNTER, housekeeper: CLEANING, staff4: SPA, technician: REPAIRS,
  staff6: REPAIRS, staff7: REPAIRS, bellhop: DOOR, staff5: DOOR, staff10: DOOR, staff2: KITCHEN, staff8: KITCHEN, staff9: CLEANING, staff11: CLEANING,
  odette: CLEANING, bruno: KITCHEN, nour: REPAIRS, salome: ART, painter: ART, leatherApron: ART, redStole: ART,
}

const SPORTS: readonly Activity[] = ['exercise', 'liftWeights', 'run', 'lean', 'slouch']

/** What clothes, age or health rule out. */
function isUnsuited(look: Look, activity: Activity): boolean {
  if (activity === 'pullSuitcase') return look.holds?.shape !== 'suitcase'
  if (activity === 'wheel') return !look.usesWheelchair
  if (look.usesWheelchair) return SPORTS.includes(activity) || ['back', 'browse', 'lookAtArt', 'swim', 'bathe', 'enterLift'].includes(activity)
  const hasSkirt = ['skirt', 'dress', 'gown'].includes(look.cut)
  if (hasSkirt && ['exercise', 'run', 'lean'].includes(activity)) return true
  const wearsBaby = look.worn?.some(({ shape }) => shape === 'baby' || shape === 'belly') === true
  return (look.group === 'retiree' || wearsBaby) && SPORTS.includes(activity)
}

export function repertoireOf(id: string, look: Look): Activity[] {
  const trade = TRADES[id] ?? []
  const habits = look.isExtra ? [...EVERYDAY, ...(EXTRA_HABITS[look.group] ?? [])] : LEISURE
  const known = look.group === 'staff' ? [...ON_DUTY, ...trade] : look.group === 'cleaner' || look.group === 'technician' ? [...ON_THE_MOVE, ...trade] : [...habits, ...trade, ...(look.usesWheelchair ? ['wheel' as const] : [])]
  return [...new Set(known)].filter((activity) => !isUnsuited(look, activity))
}
