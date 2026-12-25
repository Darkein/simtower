import type { Color } from '../colors.ts'
import type { Pixels } from '../engine.ts'
import type { GestureFrame } from './gestures.ts'
import { ANCHOR_Y, TORSO_X, paintRows, type View } from './grid.ts'
import type { Item } from './look.ts'
import { mapNamed } from './maps.ts'
import { objectColors, type Palette } from './palette.ts'
import { OBJECTS } from './props.ts'

/** Small enough to be put in a pocket when both hands are busy. */
const POCKET_OBJECTS = ['notebook', 'closedBook', 'spanner', 'hammer']
const BROOM_PX = 31
/** Arms with nothing to do: that hand can keep what the person carries. */
const IDLE_ARMS: Record<View, { near: readonly string[]; far: readonly string[] }> = {
  quarter: { near: ['hang'], far: ['hang'] },
  side: { near: ['hang', 'forward', 'backward'], far: [] },
  front: { near: ['hang'], far: ['hang'] },
  back: { near: ['hang'], far: ['hang'] },
}

export function paintObject(picture: Pixels, shape: string, handX: number, handY: number, colors: Palette, slant = 0): void {
  if (shape === 'cane') return paintCane(picture, handX, handY, colors[7])
  if (shape === 'broom') return paintBroom(picture, handX, handY, slant)
  if (shape === 'suitcase') return paintSuitcase(picture, handX, handY, colors)
  if (shape === 'ball') return paintRows(picture, ['.WW.', 'WAWW', 'WWAW', '.WW.'], handX, handY, { W: '#fff6e6', A: '#2a2428' })
  const { rows, numbers, flag } = mapNamed(OBJECTS, shape)
  const top = flag === 'onFloor' ? ANCHOR_Y - rows.length + 1 : handY + numbers[1]
  paintRows(picture, rows, handX + numbers[0], top, colors)
}

function paintCane(picture: Pixels, handX: number, handY: number, color: Color): void {
  picture.rect(handX - 1, handY - 1, 3, 1, color).rect(handX, handY, 1, ANCHOR_Y - handY + 1, color)
}

function paintBroom(picture: Pixels, handX: number, handY: number, slant: number): void {
  const top = Math.min(handY - 4, ANCHOR_Y - BROOM_PX)
  const length = ANCHOR_Y - 2 - top
  for (let i = 0; i <= length; i++) picture.dot(handX + Math.round((slant * i) / length) + 1, top + i, '#8a5630')
  paintRows(picture, ['.CCC', 'CCCCC', 'ccccc'], handX + slant - 1, ANCHOR_Y - 2, objectColors())
}

function paintSuitcase(picture: Pixels, handX: number, handY: number, colors: Palette): void {
  const height = 13
  const top = ANCHOR_Y - height - 1
  const steel = objectColors()
  if (handY < top) {
    picture.rect(handX - 1, handY, 1, top - handY, steel.M).rect(handX + 2, handY, 1, top - handY, steel.m).rect(handX - 1, handY, 4, 1, steel.M)
  }
  const sides = Array<string>(height - 2).fill('977877878')
  paintRows(picture, ['999999999', ...sides, '888888888', '.KK...KK.'], handX - 4, top, colors)
}

interface Holding {
  frame: GestureFrame
  canHold: boolean
  isSeated: boolean
  isLeaning: boolean
  nearHand: () => [number, number]
  farHand: () => [number, number]
}

/** In a free hand, or else on the floor. */
export function paintHeldObject(picture: Pixels, { shape, colors }: Item, { frame, canHold, isSeated, isLeaning, nearHand, farHand }: Holding): void {
  const palette = objectColors(colors)
  const idle = IDLE_ARMS[frame.view]
  const nearPose = frame.near ?? frame.right ?? ''
  const farPose = frame.far ?? frame.left ?? ''
  if (canHold && idle.near.includes(nearPose)) return paintObject(picture, shape, ...nearHand(), palette)
  if (canHold && idle.far.includes(farPose) && shape !== 'suitcase') return paintObject(picture, shape, ...farHand(), palette)
  if (shape === 'cane' || shape === 'broom') return paintObject(picture, shape, TORSO_X + (isSeated ? 3 : 17), ANCHOR_Y - (isSeated ? 19 : 21), palette)
  if (POCKET_OBJECTS.includes(shape) || isLeaning) return
  const x = TORSO_X + (isSeated ? 17 : 18)
  if (shape === 'suitcase') return paintObject(picture, shape, x, ANCHOR_Y - 17, palette)
  const { rows, numbers } = mapNamed(OBJECTS, shape)
  paintObject(picture, shape, x, ANCHOR_Y - rows.length + 1 - numbers[1], palette)
}
