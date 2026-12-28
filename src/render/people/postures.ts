import type { Body, Gesture } from '../atlas/loadAtlas.ts'

export type Posture = 'standing' | 'moving' | 'seated' | 'lying' | 'inWater' | 'poolside' | 'fromBehind'

/** Every activity, by posture. A body that lacks one can take another of the same posture without floating or sinking. */
export const POSTURES = {
  standing: [
    'idle', 'idleFront', 'idlePocket', 'idleSide', 'calm', 'checkWatch', 'openArms', 'happy', 'tired', 'angry', 'talk', 'listen', 'phone',
    'readStanding', 'drinkStanding', 'applaud', 'browse', 'lookAtArt', 'back', 'order', 'present', 'paint', 'sketch', 'sculpt', 'cook',
    'serve', 'till', 'presentTray', 'repair', 'repairHigh', 'exercise', 'liftWeights', 'play', 'wait', 'picket',
  ],
  moving: ['walk', 'pullSuitcase', 'sweep', 'carryTray', 'wheel', 'trot'],
  seated: [
    'sit', 'type', 'chat', 'drink', 'eat', 'read', 'readPaper', 'watchTv', 'watchShow', 'slouch', 'doze', 'sulk', 'sitAngry', 'sitTired', 'sitHappy', 'sauna',
  ],
  lying: ['sleep', 'sleepFront', 'sleepOnFloor'],
  inWater: ['swim', 'bathe', 'laps', 'wade', 'float', 'splash'],
  /** In swimwear, on the edge of the pool. */
  poolside: ['poolside', 'sitPoolside', 'playPoolside'],
  /** Before the screen of a cinema: in a seat that hides them up to the shoulders, or in a wheelchair, on the flat. */
  fromBehind: ['watchFilm', 'watchAside', 'eatPopcorn', 'watchFromChair'],
} as const satisfies Record<Posture, readonly string[]>

export type Activity = (typeof POSTURES)[Posture][number]

const POSTURE_OF = new Map<string, Posture>(
  (Object.keys(POSTURES) as Posture[]).flatMap((posture) => POSTURES[posture].map((activity): [string, Posture] => [activity, posture])),
)
/** Nothing looks right in their place: a body that has not learnt them does not go there. */
const IRREPLACEABLE = new Set<string>([...POSTURES.lying, ...POSTURES.inWater, ...POSTURES.poolside, ...POSTURES.fromBehind, 'sauna', 'play'])

export const postureOf = (activity: string): Posture => POSTURE_OF.get(activity) ?? 'standing'
export const isLying = (activity: string): boolean => postureOf(activity) === 'lying'

type Choices = Map<readonly string[], Gesture[]>
const awakeChoices = new WeakMap<Body, Choices>()
const asleepChoices = new WeakMap<Body, Choices>()

/** What this body can do of these activities, awake or asleep. Empty when it has no business there. The answer is kept for each list. */
export function gesturesFor(body: Body, activities: readonly string[], isAsleep = false): Gesture[] {
  const known = isAsleep ? asleepChoices : awakeChoices
  let choices = known.get(body)
  if (!choices) known.set(body, (choices = new Map()))
  let gestures = choices.get(activities)
  if (!gestures) choices.set(activities, (gestures = findGestures(body, activities.filter((name) => isLying(name) === isAsleep))))
  return gestures
}

function findGestures({ gestures }: Body, activities: readonly string[]): Gesture[] {
  const learnt = activities.flatMap((name) => gestures.get(name) ?? [])
  if (learnt.length > 0) return learnt
  const replaced = activities.find((name) => !IRREPLACEABLE.has(name))
  if (!replaced) return []
  const alike = POSTURES[postureOf(replaced)].find((name) => gestures.has(name) && !IRREPLACEABLE.has(name))
  return [gestures.get(alike ?? 'idle') ?? gestures.values().next().value!]
}
