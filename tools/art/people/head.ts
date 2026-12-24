import type { Pixels } from '../engine.ts'
import { paintRows, type View } from './grid.ts'
import { BEARDS, HAIR, HATS } from './heads.ts'
import type { Look } from './look.ts'
import { mapNamed, type PixelMap } from './maps.ts'
import { cloth, type Palette } from './palette.ts'

const HEAD_ROWS = 10
/** A view that is missing is borrowed from a similar hairstyle. */
const HAIR_LIKE: Record<string, string> = { receding: 'short', quiff: 'short', sleekBob: 'bob', looseTail: 'ponytail', tightCurls: 'short' }

/** `left` and `top`: the left of the neck, and the first row of the torso. */
export function paintHead(picture: Pixels, look: Look, view: View, left: number, top: number, palette: Palette): void {
  const x = left - 7
  const crown = top - HEAD_ROWS
  const { hair, beard, glasses, hat } = look

  if (hat?.shape !== 'headscarf') {
    const map = HAIR[`${hair}.${view}`] ?? HAIR[`${HAIR_LIKE[hair]}.${view}`] ?? mapNamed(HAIR, `${hair}.quarter`)
    const [neckRow = HEAD_ROWS - 1] = map.numbers
    paintRows(picture, map.rows, x, top - 1 - neckRow, palette)
  }
  const layOver = (map: PixelMap | undefined, colors: Palette) => map && paintRows(picture, map.rows, x, crown - (map.numbers[0] ?? 0), colors)
  if (beard) layOver(BEARDS[`${beard}.${view}`], palette)
  if (glasses) layOver(HATS[`glasses.${view}`], { ...palette, K: glasses })
  if (hat) {
    const [rim, base, shadow] = cloth(hat.color)
    layOver(HATS[`${hat.shape}.${view}`], {
      ...palette, 9: rim, 7: base, 8: shadow, W: base, w: shadow, K: hat.band ?? shadow, A: hat.band ?? '#f2c25a', M: '#fff0c0',
    })
  }
}
