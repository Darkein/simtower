export type Posture = 'standing' | 'moving' | 'seated' | 'lying' | 'inWater'

/** Every activity, by posture. A body that lacks one can take another of the same posture without floating or sinking. */
export const POSTURES = {
  standing: [
    'idle', 'idleFront', 'idlePocket', 'idleSide', 'calm', 'checkWatch', 'openArms', 'happy', 'tired', 'angry', 'talk', 'listen', 'phone', 'lean',
    'readStanding', 'drinkStanding', 'applaud', 'browse', 'lookAtArt', 'back', 'order', 'enterLift', 'present', 'paint', 'sketch', 'sculpt', 'cook',
    'serve', 'till', 'presentTray', 'repair', 'repairHigh', 'exercise', 'liftWeights', 'play', 'wait',
  ],
  moving: ['walk', 'run', 'walkPhone', 'pullSuitcase', 'pushCart', 'sweep', 'carryTray', 'wheel', 'trot'],
  seated: [
    'sit', 'type', 'chat', 'drink', 'eat', 'read', 'readPaper', 'watchTv', 'watchShow', 'slouch', 'doze', 'sulk', 'sitAngry', 'sitTired', 'sitHappy', 'sauna',
  ],
  lying: ['sleep', 'sleepFront'],
  inWater: ['swim', 'bathe'],
} as const satisfies Record<Posture, readonly string[]>

export type Activity = (typeof POSTURES)[Posture][number]
