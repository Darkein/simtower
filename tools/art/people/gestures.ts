import type { View } from './grid.ts'

export type Hand = 'near' | 'far' | 'left' | 'right'

/** One picture of an adult gesture. Arms and legs are names of maps in bodies.ts. */
export interface GestureFrame {
  view: View
  /** Arms, seen from the side or in three quarter view... */
  near?: string
  far?: string
  /** ...and seen from the front or from behind, on the left and on the right of the picture. */
  left?: string
  right?: string
  /** None in the water. */
  legs?: string
  /** When it is not in line with the body. */
  head?: { view: View; x?: number; y?: number }
  areEyesClosed?: boolean
  /** The torso goes down by this many rows, when a foot lands. */
  torsoY?: number
  rowsAboveWater?: number
  hasTowel?: boolean
  /** Which spokes of the wheelchair are upright. */
  wheel?: number
  objects?: readonly { shape: string; at: Hand | { x: number; y: number }; slant?: number }[]
  ms: number
}

interface WalkOptions {
  near?: string
  /** null: hidden by the body. */
  far?: string | null
  object?: string
  ms?: number
}

/** Six steps. Arms swing against the legs unless they are busy. */
function walk({ near, far, object, ms = 130 }: WalkOptions = {}): GestureFrame[] {
  const swing = [
    { near: 'backward', far: 'forward' }, { near: 'hang' }, { near: 'hang' },
    { near: 'forward', far: 'backward' }, { near: 'hang' }, { near: 'hang' },
  ]
  return swing.map((arms, step) => ({
    view: 'side',
    near: near ?? arms.near,
    far: far === null ? undefined : far ?? arms.far,
    legs: `walk${step + 1}`,
    torsoY: step % 3 === 0 ? 1 : 0,
    ...(object && { objects: [{ shape: object, at: 'near' as const }] }),
    ms,
  }))
}

export const GESTURES: Readonly<Record<string, readonly GestureFrame[]>> = {
  walk: walk(),
  carryTray: walk({ near: 'tray', far: null, object: 'tray', ms: 120 }),

  idle: [
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', ms: 1500 },
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', head: { view: 'front' }, ms: 700 },
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', ms: 900 },
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, ms: 500 },
  ],
  idleFront: [
    { view: 'front', right: 'hang', left: 'pocket', legs: 'front', ms: 1400 },
    { view: 'front', right: 'hang', left: 'pocket', legs: 'front', head: { view: 'quarter' }, ms: 800 },
    { view: 'front', right: 'hang', left: 'pocket', legs: 'front', ms: 900 },
    { view: 'front', right: 'hang', left: 'pocket', legs: 'front', head: { view: 'front', y: 1 }, ms: 500 },
  ],
  idlePocket: [
    { view: 'quarter', near: 'pocket', far: 'pocket', legs: 'stand', ms: 1300 },
    { view: 'quarter', near: 'pocket', far: 'pocket', legs: 'stand', head: { view: 'side' }, ms: 700 },
    { view: 'quarter', near: 'pocket', far: 'pocket', legs: 'stand', head: { view: 'quarter', y: 1 }, ms: 1000 },
  ],
  idleSide: [
    { view: 'side', near: 'hang', legs: 'side', ms: 1400 },
    { view: 'side', near: 'hang', legs: 'side', head: { view: 'quarter' }, ms: 700 },
    { view: 'side', near: 'hang', legs: 'side', head: { view: 'side', y: 1 }, ms: 800 },
  ],
  calm: [
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', ms: 1400 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', head: { view: 'front' }, ms: 900 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', ms: 700 },
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', ms: 900 },
  ],
  checkWatch: [
    { view: 'quarter', near: 'watch', far: 'hang', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, ms: 600 },
    { view: 'quarter', near: 'watch2', far: 'hang', legs: 'tap', head: { view: 'quarter', x: -1, y: 1 }, ms: 200 },
    { view: 'quarter', near: 'watch', far: 'hang', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, ms: 200 },
    { view: 'quarter', near: 'watch', far: 'hang', legs: 'tap', ms: 500 },
  ],
  openArms: [
    { view: 'front', right: 'spread', left: 'spread', legs: 'front', ms: 240 },
    { view: 'front', right: 'spread2', left: 'spread2', legs: 'front', head: { view: 'front', y: -1 }, ms: 420 },
    { view: 'front', right: 'spread', left: 'spread', legs: 'front', head: { view: 'quarter' }, ms: 240 },
    { view: 'front', right: 'spread2', left: 'spread2', legs: 'front', head: { view: 'quarter' }, ms: 360 },
  ],
  happy: [
    { view: 'front', right: 'hang', left: 'wave', legs: 'front', ms: 260 },
    { view: 'front', right: 'hang', left: 'spread2', legs: 'front', ms: 220 },
    { view: 'front', right: 'hang', left: 'wave', legs: 'front', head: { view: 'front', x: 1 }, ms: 260 },
    { view: 'front', right: 'hip', left: 'pocket', legs: 'front', head: { view: 'quarter' }, ms: 900 },
  ],
  tired: [
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', head: { view: 'quarter', x: -1, y: 2 }, torsoY: 1, ms: 1200 },
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', head: { view: 'quarter', x: -1, y: 3 }, areEyesClosed: true, torsoY: 1, ms: 900 },
    { view: 'quarter', near: 'chin', far: 'hang', legs: 'stand', head: { view: 'quarter', y: 1 }, torsoY: 1, ms: 900 },
  ],
  angry: [
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'stand', ms: 500 },
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'tap', ms: 200 },
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'stand', ms: 200 },
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'tap', head: { view: 'front' }, ms: 420 },
  ],
  talk: [
    { view: 'quarter', near: 'palm', far: 'hang', legs: 'stand', ms: 320 },
    { view: 'quarter', near: 'raised', far: 'palm', legs: 'stand', ms: 260 },
    { view: 'quarter', near: 'palm', far: 'spread', legs: 'stand', head: { view: 'quarter', x: -1 }, ms: 300 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', head: { view: 'front' }, ms: 700 },
  ],
  listen: [
    { view: 'quarter', near: 'hip', far: 'hang', legs: 'stand', ms: 1000 },
    { view: 'quarter', near: 'hip', far: 'hang', legs: 'stand', head: { view: 'quarter', y: 1 }, ms: 260 },
    { view: 'quarter', near: 'hip', far: 'hang', legs: 'stand', ms: 260 },
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'stand', head: { view: 'quarter', x: 1 }, ms: 1000 },
  ],
  phone: [
    { view: 'quarter', near: 'phone', far: 'support', legs: 'stand', ms: 900 },
    { view: 'quarter', near: 'phone', far: 'support', legs: 'stand', head: { view: 'quarter', x: -1 }, ms: 300 },
    { view: 'quarter', near: 'phone', far: 'support', legs: 'tap', ms: 300 },
    { view: 'quarter', near: 'phone', far: 'support', legs: 'stand', head: { view: 'front' }, ms: 600 },
  ],
  readStanding: [
    { view: 'quarter', near: 'book', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'book', at: 'near' }], ms: 1400 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'bookTurning', at: 'near' }], ms: 170 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'bookTurned', at: 'near' }], ms: 170 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'book', at: 'near' }], ms: 1000 },
  ],
  drinkStanding: [
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', objects: [{ shape: 'cup', at: 'near' }], ms: 900 },
    { view: 'quarter', near: 'palm', far: 'hang', legs: 'stand', objects: [{ shape: 'cup', at: 'near' }], ms: 240 },
    { view: 'quarter', near: 'drink', far: 'hang', legs: 'stand', objects: [{ shape: 'cupRaised', at: 'near' }], ms: 600 },
    { view: 'quarter', near: 'palm', far: 'hang', legs: 'stand', objects: [{ shape: 'cup', at: 'near' }], ms: 240 },
  ],
  serve: [
    { view: 'quarter', near: 'palm', far: 'palm', legs: 'stand', objects: [{ shape: 'cup', at: 'near' }], ms: 420 },
    { view: 'quarter', near: 'table', far: 'table', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'cup', at: 'near' }], ms: 420 },
    { view: 'quarter', near: 'reach', far: 'spread', legs: 'stand', objects: [{ shape: 'cup', at: 'far' }], ms: 520 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', head: { view: 'front' }, ms: 600 },
  ],
  till: [
    { view: 'quarter', near: 'table', far: 'table', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, ms: 260 },
    { view: 'quarter', near: 'table2', far: 'table', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, ms: 260 },
    { view: 'quarter', near: 'palm', far: 'table', legs: 'stand', objects: [{ shape: 'item', at: 'near' }], ms: 500 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', head: { view: 'front' }, ms: 700 },
  ],
  presentTray: [
    { view: 'side', near: 'tray', legs: 'side', objects: [{ shape: 'tray', at: 'near' }], ms: 900 },
    { view: 'side', near: 'tray', legs: 'side', head: { view: 'side', x: -1, y: 1 }, objects: [{ shape: 'tray', at: 'near' }], ms: 400 },
    { view: 'side', near: 'tray', legs: 'side', head: { view: 'quarter' }, objects: [{ shape: 'tray', at: 'near' }], ms: 600 },
  ],
  sweep: [
    { view: 'quarter', near: 'book', far: 'clap', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'broom', at: 'near', slant: -5 }], ms: 260 },
    { view: 'quarter', near: 'folded', far: 'clap', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'broom', at: 'near', slant: -8 }], ms: 260 },
    { view: 'quarter', near: 'book', far: 'clap', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'broom', at: 'near', slant: -5 }], ms: 260 },
    { view: 'quarter', near: 'folded', far: 'clap', legs: 'stand', objects: [{ shape: 'broom', at: 'near', slant: -3 }], ms: 700 },
  ],
  cook: [
    { view: 'quarter', near: 'table', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'pan', at: 'near' }], ms: 300 },
    { view: 'quarter', near: 'palm', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1 }, objects: [{ shape: 'pan', at: 'near' }], ms: 200 },
    { view: 'quarter', near: 'table', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'pan', at: 'near' }], ms: 300 },
    { view: 'quarter', near: 'drink', far: 'book', legs: 'stand', objects: [{ shape: 'fork', at: 'near' }], ms: 500 },
  ],
  present: [
    { view: 'quarter', near: 'hang', far: 'point', legs: 'stand', ms: 700 },
    { view: 'quarter', near: 'palm', far: 'point', legs: 'stand', head: { view: 'front' }, ms: 400 },
    { view: 'quarter', near: 'folded', far: 'point2', legs: 'stand', ms: 700 },
    { view: 'quarter', near: 'palm', far: 'spread2', legs: 'stand', head: { view: 'front' }, ms: 400 },
  ],
  repair: [
    { view: 'side', near: 'push', far: 'push', legs: 'kneel', head: { view: 'side', x: -1, y: 1 }, objects: [{ shape: 'screwdriver', at: 'near' }], ms: 300 },
    { view: 'side', near: 'push2', far: 'push', legs: 'kneel', head: { view: 'side', x: -1, y: 1 }, objects: [{ shape: 'screwdriver', at: 'near' }], ms: 300 },
    { view: 'side', near: 'push', far: 'push', legs: 'kneel', head: { view: 'side', x: -1, y: 1 }, objects: [{ shape: 'screwdriver', at: 'near' }], ms: 300 },
    { view: 'side', near: 'hold', legs: 'kneel', head: { view: 'quarter' }, objects: [{ shape: 'spanner', at: 'near' }], ms: 700 },
  ],
  repairHigh: [
    { view: 'back', right: 'up', left: 'hang', legs: 'back', objects: [{ shape: 'spanner', at: 'right' }], ms: 400 },
    { view: 'back', right: 'spread2', left: 'hang', legs: 'back', objects: [{ shape: 'spanner', at: 'right' }], ms: 260 },
    { view: 'back', right: 'up', left: 'hang', legs: 'back', objects: [{ shape: 'spanner', at: 'right' }], ms: 400 },
    { view: 'back', right: 'hang', left: 'hang', legs: 'back', head: { view: 'quarter' }, ms: 600 },
  ],
  paint: [
    { view: 'back', right: 'palette', left: 'paint', legs: 'back', objects: [{ shape: 'brush', at: 'left' }, { shape: 'palette', at: { x: 15, y: 10 } }], ms: 520 },
    { view: 'back', right: 'palette', left: 'paint2', legs: 'back', objects: [{ shape: 'brushRaised', at: 'left' }, { shape: 'palette', at: { x: 15, y: 10 } }], ms: 320 },
    { view: 'back', right: 'palette', left: 'paint', legs: 'back', objects: [{ shape: 'brush', at: 'left' }, { shape: 'palette', at: { x: 15, y: 10 } }], ms: 380 },
    { view: 'back', right: 'palette', left: 'paint3', legs: 'back', objects: [{ shape: 'brush', at: 'left' }, { shape: 'palette', at: { x: 15, y: 10 } }], ms: 420 },
  ],
  sculpt: [
    { view: 'quarter', near: 'raised', far: 'point2', legs: 'stand', objects: [{ shape: 'chisel', at: 'far' }, { shape: 'hammer', at: 'near' }], ms: 260 },
    { view: 'quarter', near: 'palm', far: 'point2', legs: 'stand', objects: [{ shape: 'chisel', at: 'far' }, { shape: 'hammer', at: 'near' }], ms: 160 },
    { view: 'quarter', near: 'raised', far: 'point2', legs: 'stand', objects: [{ shape: 'chisel', at: 'far' }, { shape: 'hammer', at: 'near' }], ms: 260 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', head: { view: 'quarter', x: 1 }, objects: [{ shape: 'hammer', at: 'near' }], ms: 700 },
  ],
  browse: [
    { view: 'back', right: 'hang', left: 'hang', legs: 'back', ms: 900 },
    { view: 'back', right: 'spread2', left: 'hang', legs: 'back', ms: 300 },
    { view: 'back', right: 'up', left: 'hang', legs: 'back', ms: 700 },
    { view: 'quarter', near: 'folded', far: 'book', legs: 'stand', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'item', at: 'near' }], ms: 900 },
  ],
  lookAtArt: [
    { view: 'back', right: 'behind', left: 'behind', legs: 'back', ms: 1300 },
    { view: 'back', right: 'behind', left: 'behind', legs: 'back', head: { view: 'back', x: -1 }, ms: 600 },
    { view: 'back', right: 'behind', left: 'behind', legs: 'back', head: { view: 'side' }, ms: 700 },
    { view: 'back', right: 'behind', left: 'behind', legs: 'back', head: { view: 'back', x: 1 }, ms: 500 },
  ],
  back: [
    { view: 'back', right: 'hang', left: 'hang', legs: 'back', ms: 1400 },
    { view: 'back', right: 'hang', left: 'hang', legs: 'back', head: { view: 'back', x: -1 }, ms: 600 },
    { view: 'back', right: 'hang', left: 'pocket', legs: 'back', ms: 900 },
  ],
  order: [
    { view: 'back', right: 'hang', left: 'hang', legs: 'back', ms: 1000 },
    { view: 'back', right: 'spread', left: 'hang', legs: 'back', head: { view: 'side' }, ms: 600 },
    { view: 'back', right: 'spread2', left: 'hang', legs: 'back', head: { view: 'side' }, ms: 400 },
    { view: 'back', right: 'hang', left: 'hang', legs: 'back', ms: 500 },
  ],
  sit: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', ms: 1500 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', head: { view: 'front' }, ms: 700 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit2', ms: 900 },
  ],
  type: [
    { view: 'side', near: 'keys', far: 'keys', legs: 'sit', ms: 170 },
    { view: 'side', near: 'keys2', far: 'keys', legs: 'sit', ms: 170 },
    { view: 'side', near: 'keys', far: 'keys', legs: 'sit', head: { view: 'side', x: -1 }, ms: 170 },
    { view: 'side', near: 'keys2', far: 'keys', legs: 'sit', ms: 170 },
    { view: 'side', near: 'raised', legs: 'sit2', head: { view: 'quarter' }, ms: 700 },
  ],
  chat: [
    { view: 'quarter', near: 'palm', far: 'pocket', legs: 'sit', ms: 340 },
    { view: 'quarter', near: 'raised', far: 'palm', legs: 'sit', ms: 280 },
    { view: 'quarter', near: 'palm', far: 'spread', legs: 'sit2', head: { view: 'quarter', x: -1 }, ms: 340 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', head: { view: 'quarter', y: 1 }, ms: 800 },
  ],
  drink: [
    { view: 'side', near: 'keys', legs: 'sit', objects: [{ shape: 'cup', at: 'near' }], ms: 900 },
    { view: 'side', near: 'hold', legs: 'sit', objects: [{ shape: 'cup', at: 'near' }], ms: 220 },
    { view: 'side', near: 'drink', legs: 'sit', objects: [{ shape: 'cupRaised', at: 'near' }], ms: 640 },
    { view: 'side', near: 'hold', legs: 'sit', objects: [{ shape: 'cup', at: 'near' }], ms: 220 },
  ],
  eat: [
    { view: 'quarter', near: 'table', far: 'table', legs: 'sit', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'fork', at: 'near' }], ms: 420 },
    { view: 'quarter', near: 'palm', far: 'table', legs: 'sit', objects: [{ shape: 'fork', at: 'near' }], ms: 220 },
    { view: 'quarter', near: 'drink', far: 'table', legs: 'sit', objects: [{ shape: 'fork', at: 'near' }], ms: 320 },
    { view: 'quarter', near: 'table2', far: 'table', legs: 'sit2', ms: 700 },
  ],
  read: [
    { view: 'quarter', near: 'book', far: 'book', legs: 'sit', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'book', at: 'near' }], ms: 1500 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'sit', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'bookTurning', at: 'near' }], ms: 160 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'sit', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'bookTurned', at: 'near' }], ms: 160 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'sit', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'book', at: 'near' }], ms: 900 },
  ],
  readPaper: [
    { view: 'quarter', near: 'book', far: 'book', legs: 'sit', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'newspaper', at: 'near' }], ms: 1300 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'sit', objects: [{ shape: 'newspaper', at: 'near' }], ms: 700 },
    { view: 'quarter', near: 'book', far: 'book', legs: 'sit2', head: { view: 'quarter', x: -1, y: 1 }, objects: [{ shape: 'newspaper', at: 'near' }], ms: 900 },
  ],
  watchTv: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', ms: 1200 },
    { view: 'quarter', near: 'palm', far: 'pocket', legs: 'sit', objects: [{ shape: 'remote', at: 'near' }], ms: 500 },
    { view: 'quarter', near: 'folded', far: 'spread', legs: 'sit2', head: { view: 'quarter', x: 1, y: -1 }, ms: 300 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit2', head: { view: 'quarter', x: 1 }, ms: 400 },
  ],
  slouch: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'slouch', head: { view: 'quarter', y: 1 }, ms: 1500 },
    { view: 'quarter', near: 'chin', far: 'pocket', legs: 'slouch', head: { view: 'quarter', y: 1 }, ms: 900 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'slouch', head: { view: 'front', y: 1 }, ms: 700 },
  ],
  doze: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', head: { view: 'quarter', x: -1, y: 2 }, areEyesClosed: true, ms: 1100 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', head: { view: 'quarter', x: -1, y: 3 }, areEyesClosed: true, ms: 1100 },
  ],
  sulk: [
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'sit', ms: 900 },
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'sit2', ms: 260 },
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'sit', ms: 260 },
    { view: 'quarter', near: 'crossed', far: 'pocket', legs: 'sit2', head: { view: 'front' }, ms: 700 },
  ],
  sitHappy: [
    { view: 'quarter', near: 'raised', far: 'pocket', legs: 'sit', head: { view: 'quarter', y: -1 }, ms: 300 },
    { view: 'quarter', near: 'palm', far: 'pocket', legs: 'sit', ms: 220 },
    { view: 'quarter', near: 'raised', far: 'spread2', legs: 'sit', head: { view: 'front', y: -1 }, ms: 300 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit2', ms: 900 },
  ],
  sitTired: [
    { view: 'quarter', near: 'chin', far: 'pocket', legs: 'sit', head: { view: 'quarter', y: 1 }, ms: 1200 },
    { view: 'quarter', near: 'chin', far: 'pocket', legs: 'sit', head: { view: 'quarter', y: 2 }, areEyesClosed: true, ms: 700 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit2', head: { view: 'quarter', x: -1, y: 2 }, ms: 900 },
  ],
  watchShow: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', ms: 1100 },
    { view: 'quarter', near: 'clap', far: 'clap', legs: 'sit', ms: 180 },
    { view: 'quarter', near: 'clap', far: 'palm', legs: 'sit', ms: 180 },
    { view: 'quarter', near: 'clap', far: 'clap', legs: 'sit', ms: 180 },
    { view: 'quarter', near: 'clap', far: 'palm', legs: 'sit', ms: 180 },
    { view: 'quarter', near: 'chin', far: 'pocket', legs: 'sit2', ms: 1000 },
  ],
  applaud: [
    { view: 'quarter', near: 'clap', far: 'clap', legs: 'stand', ms: 170 },
    { view: 'quarter', near: 'clap', far: 'palm', legs: 'stand', ms: 170 },
    { view: 'quarter', near: 'clap', far: 'clap', legs: 'stand', ms: 170 },
    { view: 'quarter', near: 'clap', far: 'spread', legs: 'stand', head: { view: 'quarter', y: -1 }, ms: 220 },
  ],
  exercise: [
    { view: 'front', right: 'hang', left: 'hang', legs: 'front', ms: 200 },
    { view: 'front', right: 'spread', left: 'spread', legs: 'astride', ms: 160 },
    { view: 'front', right: 'up', left: 'up', legs: 'astride', ms: 260 },
    { view: 'front', right: 'spread', left: 'spread', legs: 'front', ms: 160 },
  ],
  liftWeights: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'stand', objects: [{ shape: 'dumbbell', at: 'near' }], ms: 420 },
    { view: 'quarter', near: 'palm', far: 'pocket', legs: 'stand', objects: [{ shape: 'dumbbell', at: 'near' }], ms: 200 },
    { view: 'quarter', near: 'raised', far: 'pocket', legs: 'stand', objects: [{ shape: 'dumbbell', at: 'near' }], ms: 420 },
    { view: 'quarter', near: 'palm', far: 'pocket', legs: 'stand', objects: [{ shape: 'dumbbell', at: 'near' }], ms: 200 },
  ],
  swim: [
    { view: 'side', near: 'raised', rowsAboveWater: 5, ms: 260 },
    { view: 'side', near: 'forward', rowsAboveWater: 4, ms: 260 },
    { view: 'side', near: 'backward', rowsAboveWater: 5, ms: 260 },
    { view: 'side', near: 'hang', head: { view: 'side' }, rowsAboveWater: 5, ms: 200 },
  ],
  bathe: [
    { view: 'quarter', near: 'folded', far: 'hang', rowsAboveWater: 5, ms: 1200 },
    { view: 'quarter', near: 'folded', far: 'hang', head: { view: 'front' }, rowsAboveWater: 5, ms: 800 },
    { view: 'quarter', near: 'raised', far: 'hang', rowsAboveWater: 5, ms: 500 },
    { view: 'quarter', near: 'folded', far: 'hang', head: { view: 'quarter', x: 1 }, areEyesClosed: true, rowsAboveWater: 5, ms: 900 },
  ],
  float: [
    { view: 'quarter', near: 'folded', far: 'hang', rowsAboveWater: 5, ms: 900 },
    { view: 'front', right: 'spread', left: 'spread', rowsAboveWater: 5, ms: 500 },
    { view: 'quarter', near: 'raised', far: 'hang', rowsAboveWater: 5, ms: 500 },
  ],
  wade: [
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', ms: 1400 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', head: { view: 'front' }, ms: 900 },
    { view: 'front', right: 'hang', left: 'wave', legs: 'front', ms: 350 },
  ],
  poolside: [
    { view: 'quarter', near: 'hang', far: 'hang', legs: 'stand', ms: 1400 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', head: { view: 'front' }, ms: 900 },
    { view: 'front', right: 'hang', left: 'wave', legs: 'front', ms: 350 },
  ],
  sitPoolside: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit2', ms: 1300 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit2', head: { view: 'front' }, ms: 900 },
  ],
  sauna: [
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit', hasTowel: true, ms: 1300 },
    { view: 'quarter', near: 'chin', far: 'pocket', legs: 'sit', hasTowel: true, ms: 800 },
    { view: 'quarter', near: 'folded', far: 'pocket', legs: 'sit2', head: { view: 'quarter', x: -1, y: 2 }, areEyesClosed: true, hasTowel: true, ms: 900 },
  ],
  wheel: [
    { view: 'side', near: 'hang', legs: 'sit', wheel: 0, ms: 150 },
    { view: 'side', near: 'backward', legs: 'sit', wheel: 1, ms: 150 },
    { view: 'side', near: 'hang', legs: 'sit', wheel: 0, ms: 150 },
    { view: 'side', near: 'hold', legs: 'sit', wheel: 1, ms: 150 },
  ],
  picket: [
    { view: 'front', right: 'wave', left: 'pocket', legs: 'front', objects: [{ shape: 'placard', at: 'right' }], ms: 420 },
    { view: 'front', right: 'spread2', left: 'pocket', legs: 'front', objects: [{ shape: 'placard', at: 'right' }], ms: 420 },
  ],
  playBall: [
    { view: 'quarter', near: 'reach', far: 'hang', legs: 'stand', objects: [{ shape: 'ball', at: { x: -2, y: 13 } }], ms: 170 },
    { view: 'quarter', near: 'reach', far: 'hang', legs: 'stand', objects: [{ shape: 'ball', at: { x: -2, y: 21 } }], ms: 130 },
    { view: 'quarter', near: 'folded', far: 'hang', legs: 'stand', objects: [{ shape: 'ball', at: { x: -2, y: 27 } }], ms: 130 },
    { view: 'quarter', near: 'reach', far: 'hang', legs: 'stand', objects: [{ shape: 'ball', at: { x: -2, y: 20 } }], ms: 130 },
  ],
}
