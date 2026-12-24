import { IVORY, tones } from '../colors.ts'
import { Pixels } from '../engine.ts'
import { ANCHOR_X, ANCHOR_Y, PICTURE_PX, paintRows } from './grid.ts'
import { paintHead } from './head.ts'
import type { Look } from './look.ts'
import { mapNamed } from './maps.ts'
import { SKINS, cloth, paletteOf } from './palette.ts'
import { SLEEPERS } from './sleepers.ts'

const BLANKETS = ['#d9a23a', '#2f7a6a', '#b8453a', '#e6d8bc', '#7a4a8a', '#5a7aa8']
const TICKING = tones('#8f8069')
const SLEEPING_POSES = ['onBack', 'onSide', 'turnedAway', 'armUp']

/** Lying in a bed seen from the side, the head on the left. The anchor is on the mattress. `variant` chooses the pose and the blanket. */
export function paintSleeper(look: Look, breath: 1 | 2, variant: number): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const palette = paletteOf(look)
  const [rim, base, shadow] = cloth(BLANKETS[(variant * 5 + (variant >> 2)) % BLANKETS.length])
  Object.assign(palette, { W: '#fffdf4', u: SKINS[look.skin][0], 9: rim, 7: base, 8: shadow })
  if (look.hat?.shape === 'headscarf') [palette.G, palette.H, palette.h] = cloth(look.hat.color)
  else if (look.hair === 'bald') Object.assign(palette, { G: palette.S, H: palette.S, h: palette.s })
  const { rows } = mapNamed(SLEEPERS, `${SLEEPING_POSES[variant % SLEEPING_POSES.length]}.${breath}`)
  paintRows(picture, rows, 12, ANCHOR_Y - rows.length + 1, palette)
  return picture
}

/** On a spare mattress, laid down for the night. The anchor is on the floor. */
export function paintSleeperOnFloor(look: Look, breath: 1 | 2, variant: number): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  picture.rect(11, ANCHOR_Y - 3, 41, 4, TICKING.base).rect(11, ANCHOR_Y - 3, 41, 1, TICKING.rim).rect(11, ANCHOR_Y, 41, 1, TICKING.dark)
  picture.rect(11, ANCHOR_Y - 6, 12, 3, IVORY.base).rect(11, ANCHOR_Y - 6, 12, 1, IVORY.rim)
  picture.draw(paintSleeper(look, breath, variant), 0, -3)
  return picture
}

/** In a bed seen from its foot: the head on the pillow, the anchor on the edge of the sheet. */
export function paintSleeperFromFront(look: Look, breath: 1 | 2, variant: number): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const palette = paletteOf(look)
  const [rim, base, shadow] = cloth(BLANKETS[(variant * 5 + 1) % BLANKETS.length])
  const left = ANCHOR_X - 9
  const rise = breath === 2 ? 1 : 0
  const inBed = look.hat?.shape === 'headscarf' ? look : { ...look, hat: undefined, glasses: undefined }
  paintHead(picture, inBed, variant % 2 ? 'quarter' : 'front', left + 7, ANCHOR_Y + 2, { ...palette, e: palette.s })
  picture.rect(left + 1, ANCHOR_Y - rise, 16, 1, '#fffdf4')
  picture.rect(left - 1, ANCHOR_Y + 1 - rise, 20, 3 + rise, base)
  picture.rect(left - 1, ANCHOR_Y + 1 - rise, 20, 1, rim)
  picture.rect(left + 13, ANCHOR_Y + 2 - rise, 6, 2, shadow)
  return picture
}
