import { mix } from '../colors.ts'
import { Pixels } from '../engine.ts'
import { CHILD } from './children.ts'
import type { GestureFrame } from './gestures.ts'
import { ANCHOR_X, ANCHOR_Y, PICTURE_PX, TORSO_X, paintRows } from './grid.ts'
import type { Child, Look } from './look.ts'
import { mapNamed } from './maps.ts'
import { paintAdult } from './painter.ts'
import { childPalettes, cloth } from './palette.ts'
import type { Activity } from './postures.ts'
import { WHEELCHAIR } from './props.ts'

/* The audience of a cinema, seen from behind. The back of a seat hides everything under the shoulders: it is not painted, so a room can paint its seats before anybody sits there. */

/** Height of the back of a seat over the floor: the rooms paint theirs to this size. */
export const SEAT_BACK_PX = 18

export interface AudienceFrame {
  /** Turned towards a neighbour, or towards a screen on the side. */
  isHeadTurned?: boolean
  headX?: number
  popcorn?: 'held' | 'eaten'
  ms: number
}

export const AUDIENCE_GESTURES: Partial<Record<Activity, readonly AudienceFrame[]>> = {
  watchFilm: [{ ms: 2600 }, { headX: -1, ms: 800 }, { ms: 1900 }, { headX: -1, isHeadTurned: true, ms: 1100 }],
  watchAside: [{ isHeadTurned: true, ms: 2400 }, { isHeadTurned: true, headX: -1, ms: 900 }, { isHeadTurned: true, ms: 1700 }, { ms: 700 }],
  eatPopcorn: [{ popcorn: 'held', ms: 1700 }, { popcorn: 'eaten', ms: 380 }, { popcorn: 'held', ms: 900 }, { popcorn: 'eaten', ms: 380 }],
  watchFromChair: [{ ms: 2600 }, { headX: -1, ms: 900 }, { ms: 1500 }, { headX: -1, isHeadTurned: true, ms: 900 }],
}

export function paintSpectator(look: Look, activity: Activity, { isHeadTurned, headX, popcorn, ms }: AudienceFrame): Pixels {
  const frame: GestureFrame = { view: 'back', left: 'hang', right: popcorn === 'eaten' ? 'snack' : 'hang', legs: 'sit', head: { view: isHeadTurned ? 'side' : 'back', x: headX }, ms }
  // Bags and canes are on the floor.
  const picture = paintAdult({ ...look, holds: undefined, worn: look.worn?.filter(({ shape }) => shape !== 'backpack'), usesWheelchair: false }, activity, frame)
  if (activity === 'watchFromChair') {
    paintChairFromBehind(picture, look)
    return picture
  }
  hideBehindSeat(picture)
  if (popcorn) paintPopcorn(picture)
  lightEdges(picture)
  return picture
}

/** On a booster seat. */
export function paintChildSpectator(child: Child, { isHeadTurned, headX = 0 }: AudienceFrame): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const { head, body } = childPalettes(child)
  const [rim, base, shadow] = cloth(child.top)
  const top = ANCHOR_Y - SEAT_BACK_PX - 3
  paintRows(picture, mapNamed(CHILD, 'shoulders').rows, ANCHOR_X - 5, top, { ...body, 1: rim, 2: base, 3: shadow })
  paintRows(picture, mapNamed(CHILD, `head.${child.head}.${isHeadTurned ? 'side' : 'back'}`).rows, ANCHOR_X - 4 + headX, top - 8, head)
  lightEdges(picture)
  return picture
}

function hideBehindSeat(picture: Pixels): void {
  picture.data.fill(0, (ANCHOR_Y - SEAT_BACK_PX) * PICTURE_PX * 4)
}

/** A cone held out on the side, or it would be hidden. */
function paintPopcorn(picture: Pixels): void {
  const [x, y] = [TORSO_X, ANCHOR_Y - SEAT_BACK_PX - 5]
  picture.rect(x, y, 5, 5, '#fff3de').rect(x + 1, y, 1, 5, '#c8322c').rect(x + 3, y, 1, 5, '#c8322c')
  picture.rect(x, y - 2, 5, 2, '#f6d468').rect(x + 1, y - 3, 3, 1, '#fff0b8').dot(x + 3, y - 2, '#e8b440')
}

/** The light of the screen, in front of them, catches the top of heads and shoulders. */
function lightEdges(picture: Pixels): void {
  const { width, height, data } = picture
  const isEmpty = (x: number, y: number) => data[(y * width + x) * 4 + 3] === 0
  const edges: [x: number, y: number, share: number][] = []
  for (let y = 1; y < height; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (isEmpty(x, y)) continue
      if (isEmpty(x, y - 1)) edges.push([x, y, 0.42])
      else if (isEmpty(x - 1, y) || isEmpty(x + 1, y)) edges.push([x, y, 0.2])
    }
  }
  for (const [x, y, share] of edges) {
    const [r, g, b] = data.subarray((y * width + x) * 4)
    const color = `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`
    picture.dot(x, y, mix(color, '#fff0d4', share))
  }
}

/** Its back hides the person up to the shoulders, and stands between two wheels seen edge on. */
function paintChairFromBehind(picture: Pixels, { bottom, shoes }: Look): void {
  const { rows } = mapNamed(WHEELCHAIR, 'behind')
  const top = ANCHOR_Y - rows.length + 1
  picture.data.fill(0, (top + 11) * PICTURE_PX * 4)
  const [, trousers, trousersShadow] = cloth(bottom)
  paintRows(picture, rows, TORSO_X, top, { K: '#2a2428', k: '#3d353a', M: '#a09ca2', m: '#6a666e', 5: trousers, 6: trousersShadow, O: shoes })
  lightEdges(picture)
}
