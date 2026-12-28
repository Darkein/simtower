import { PUBLICS } from '../../../src/data/catalog.ts'
import { JOBS } from '../../../src/data/staff.ts'
import type { Look } from './look.ts'
import type { Activity } from './postures.ts'

/* Who can do what. A picture costs memory: nobody learns a gesture that they will never be seen doing. */

/** Seen from behind: nothing can stand in for these either. */
const CINEMA_SEATS: readonly Activity[] = ['watchFilm', 'watchAside', 'eatPopcorn']

/** Everybody waits, walks, talks, eats and shops. */
const EVERYDAY: readonly Activity[] = [
  'idle', 'idleFront', 'calm', 'talk', 'listen', 'checkWatch', 'openArms', 'angry', 'phone', 'walk', 'browse', 'back', 'order',
  'sit', 'sitHappy', 'chat', 'drink', 'eat', 'read',
  // Nothing can stand in for these: a seated picture in a bed, in the water or in the sauna would look wrong.
  'sleep', 'sleepFront', 'sleepOnFloor', 'swim', 'bathe', 'sauna', ...CINEMA_SEATS,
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
  'idlePocket', 'idleSide', 'happy', 'tired', 'readStanding', 'drinkStanding', 'applaud', 'lookAtArt', 'present', 'cook',
  'exercise', 'liftWeights', 'pullSuitcase',
  'type', 'readPaper', 'watchTv', 'watchShow', 'slouch', 'doze', 'sulk', 'sitAngry', 'sitTired',
]

/** The staff works, walks to its room, takes a break and goes on strike. */
const ON_DUTY: readonly Activity[] = [
  'idle', 'idleFront', 'calm', 'checkWatch', 'talk', 'tired', 'browse', 'walk', 'sit', 'sitTired', 'drink', 'picket',
]

/** The trades, by person. */
const WAITING: readonly Activity[] = ['serve', 'till', 'carryTray', 'presentTray']
const COUNTER: readonly Activity[] = ['serve', 'till']
const CLEANING: readonly Activity[] = ['sweep']
const REPAIRS: readonly Activity[] = ['repair', 'repairHigh', 'readStanding']
const RECEPTION: readonly Activity[] = ['till', 'openArms', 'happy']
const WATCH: readonly Activity[] = ['type', 'openArms', 'happy']
const SHOP: readonly Activity[] = ['serve', 'till', 'openArms']
const KITCHEN: readonly Activity[] = ['cook', 'serve']
const CARE: readonly Activity[] = ['readStanding', 'type']
const ART: readonly Activity[] = ['paint', 'sketch', 'sculpt']
const TRADES: Readonly<Record<string, readonly Activity[]>> = {
  waiter: WAITING, staff1: WAITING, barista: COUNTER, staff3: COUNTER, staff2: KITCHEN, staff8: KITCHEN,
  housekeeper: CLEANING, staff9: CLEANING, staff11: CLEANING, technician: REPAIRS, staff6: REPAIRS, staff7: REPAIRS,
  bellhop: RECEPTION, receptionist1: RECEPTION, receptionist2: RECEPTION, staff5: WATCH, staff10: WATCH,
  clerk1: SHOP, clerk2: SHOP, clerk3: SHOP, staff4: [...SHOP, 'sweep'],
  baker1: COUNTER, baker2: COUNTER, baker3: COUNTER, carer1: CARE, carer2: CARE, carer3: CARE,
  ...Object.fromEntries(['usher', 'lifeguard', 'seller', 'museumGuard'].flatMap((trade) => [1, 2, 3, 4, 5].map((number) => [`${trade}${number}`, COUNTER]))),
  odette: CLEANING, bruno: KITCHEN, nour: REPAIRS, salome: ART, painter: ART, leatherApron: ART, redStole: ART,
}

/** At the pool, where any public may come. */
const BATHING: readonly Activity[] = ['laps', 'wade', 'float', 'poolside', 'sitPoolside']

const SPORTS: readonly Activity[] = ['exercise', 'liftWeights', 'slouch']

/** What clothes, age or health rule out. */
function isUnsuited(look: Look, activity: Activity): boolean {
  if (activity === 'pullSuitcase') return look.holds?.shape !== 'suitcase'
  if (activity === 'wheel') return !look.usesWheelchair
  // Those who go on strike or fetch a book wear the clothes of any clerk.
  if (look.room && ['picket', 'browse'].includes(activity)) return true
  if (look.usesWheelchair) return SPORTS.includes(activity) || ['back', 'browse', 'lookAtArt', 'swim', 'bathe', ...BATHING, ...CINEMA_SEATS].includes(activity)
  const hasSkirt = ['skirt', 'dress', 'gown'].includes(look.cut)
  if (hasSkirt && activity === 'exercise') return true
  const wearsBaby = look.worn?.some(({ shape }) => shape === 'baby' || shape === 'belly') === true
  if (wearsBaby && BATHING.includes(activity)) return true
  return (look.group === 'retiree' || wearsBaby) && SPORTS.includes(activity)
}

export function repertoireOf(id: string, look: Look): Activity[] {
  const trade = TRADES[id] ?? []
  const habits = look.isExtra ? [...EVERYDAY, ...(EXTRA_HABITS[look.group] ?? [])] : LEISURE
  const isStaff = JOBS.some((job) => job === look.group)
  const known = isStaff ? [...ON_DUTY, ...trade] : [...habits, ...(PUBLICS.some((each) => each === look.group) && !look.isChild ? BATHING : []), ...trade, ...(look.usesWheelchair ? ['wheel', 'watchFromChair'] as const : [])]
  return [...new Set(known)].filter((activity) => !isUnsuited(look, activity))
}
