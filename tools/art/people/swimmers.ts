import { mix, type Color } from '../colors.ts'
import { Pixels } from '../engine.ts'
import { paintChild } from './childPainter.ts'
import { ANCHOR_X, ANCHOR_Y, PICTURE_PX } from './grid.ts'
import type { Child, Look } from './look.ts'
import { SKINS, cloth } from './palette.ts'
import type { Activity } from './postures.ts'

/* At the pool everybody wears the same thing in other colours: a one-piece with short legs, and a bathing cap. */

const SWIMWEAR: readonly (readonly [suit: Color, cap: Color])[] = [
  ['#b8323a', '#fff0d8'], ['#2f7d5e', '#f2c53a'], ['#4a3f78', '#e8762a'], ['#e0a02e', '#b8323a'], ['#35506e', '#f0dcc0'], ['#8a2f62', '#8fd0b0'], ['#2a2632', '#e04a35'],
]
const BATHING: readonly string[] = ['laps', 'wade', 'float', 'poolside', 'sitPoolside'] satisfies Activity[]
export const isBathing = (activity: string): boolean => BATHING.includes(activity)

/** Up to the chest of those who stand on the bottom of the pool. */
export const DEPTH_PX = 24
export const SURFACE_ANCHOR_Y = ANCHOR_Y - DEPTH_PX

export function inSwimwear({ group, hairColor, skin, beard, isSlim, extraWidth, extraHeight, hat }: Look, index: number): Look {
  const [suit, cap] = SWIMWEAR[index % SWIMWEAR.length]
  const [bare] = SKINS[skin]
  /** Who wears a headscarf keeps it, with a suit that covers arms and legs. */
  const isCovered = hat?.shape === 'headscarf'
  return {
    group, hair: 'bald', hairColor, skin, beard, isSlim, extraWidth, extraHeight, isInSwimwear: true,
    hat: isCovered ? { shape: 'headscarf', color: cap } : { shape: 'beanie', color: cap },
    top: suit, sleeves: isCovered ? suit : bare, collar: suit, cut: isCovered ? 'trousers' : 'shorts', bottom: suit, legs: 'bare', shoes: bare,
  }
}

export const childInSwimwear = (child: Child): Child =>
  ({ group: child.group, skin: child.skin, hairColor: child.hairColor, head: 'short', body: 'shorts', top: child.top, backpack: TOWEL, bottom: child.top, shoes: SKINS[child.skin][0] })

/** Over the shoulder. */
const TOWEL = '#fff0d8'
const ARMBAND = '#f08a2c'
const HEAD_PX = 8

/** Only what is out of the water: the head, the shoulders and two armbands. */
export function paintSplash(child: Child, hasArmsUp: boolean): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const standing = paintChild(child, { body: hasArmsUp ? 'play' : 'stand', legs: 'stand', ms: 0 })
  const visible = HEAD_PX + 5
  const top = standing.data.findIndex((value, i) => i % 4 === 3 && value > 0) / 4 / PICTURE_PX | 0
  for (let row = 0; row < visible; row++) {
    const start = (top + row) * PICTURE_PX * 4
    picture.data.set(standing.data.subarray(start, start + PICTURE_PX * 4), (ANCHOR_Y - visible + 1 + row) * PICTURE_PX * 4)
  }
  const y = ANCHOR_Y - (hasArmsUp ? 3 : 1)
  for (const x of [ANCHOR_X - 5, ANCHOR_X + 4]) picture.rect(x, y, 3, 2, ARMBAND).rect(x, y, 3, 1, mix(ARMBAND, '#fff0d4', 0.4))
  return picture
}

/** Where the arm goes, from the shoulder: out of the water in front, in the water, along the body, then out behind. */
const STROKES = [[[-4, -5], [-10, -5]], [[-6, 0], [-12, 1]], [[-1, 3], [4, 4]], [[3, -5], [7, -3]]] as const

/** Front crawl, seen from the side: the anchor is on the surface, in the middle of the body. */
export function paintLaps(look: Look, step: number): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const [skin, skinShadow] = SKINS[look.skin]
  const [suitRim, suit, suitShadow] = cloth(look.top)
  const [capRim, cap, capShadow] = cloth(look.hat!.color)
  const [limb, limbShadow] = look.cut === 'trousers' ? [suit, suitShadow] : [skin, skinShadow]
  const [x, y] = [ANCHOR_X, ANCHOR_Y]
  const kick = step % 2
  picture.rect(x + 7, y + kick, 9, 2, limb).rect(x + 7, y + 2 + kick, 8, 1, limbShadow).rect(x + 8, y + 3 - kick, 8, 1, limbShadow)
  picture.rect(x - 7, y - 1, 15, 4, suit).rect(x - 7, y - 1, 15, 1, suitRim).rect(x - 6, y + 2, 14, 1, suitShadow)
  // Every other stroke they breathe, with the face out of the water.
  picture.rect(x - 14, y - 3, 6, 5, skin).rect(x - 13, y - 5, 7, 4, cap).rect(x - 12, y - 6, 5, 1, capRim).rect(x - 8, y - 2, 2, 3, capShadow).dot(x - 12, y - 1, skinShadow)
  const [[elbowX, elbowY], [handX, handY]] = STROKES[step]
  const shoulder = [x - 5, y] as const
  picture.line(...shoulder, shoulder[0] + elbowX, shoulder[1] + elbowY, limb, 2).line(shoulder[0] + elbowX, shoulder[1] + elbowY, shoulder[0] + handX, shoulder[1] + handY, limb, 2)
  const foam = '#fffdf0'
  picture.rect(x + 16, y - 2 + kick, 2, 1, foam).dot(x + 14 + kick, y - 3, foam).dot(x + 18, y - 1 - kick, foam)
  if (step === 1) picture.rect(x - 19, y, 3, 1, foam).dot(x - 18, y - 2, foam)
  return picture
}
