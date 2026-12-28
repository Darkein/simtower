import { Pixels } from '../engine.ts'
import { CHILD } from './children.ts'
import { ANCHOR_X, ANCHOR_Y, PICTURE_PX, paintRows, replaceLetters } from './grid.ts'
import type { Child } from './look.ts'
import { mapNamed } from './maps.ts'
import { childPalettes } from './palette.ts'

export interface ChildFrame {
  body: 'stand' | 'walk' | 'play'
  legs: 'stand' | 'walk1' | 'walk2' | 'jump'
  isHeadTurned?: boolean
  ms: number
}

const CHILD_JUMP_PX = 3
/** A romper covers the legs down to the feet. */
const FIRST_FOOT_ROW = 5

export function paintChild(child: Child, { body, legs, isHeadTurned = false }: ChildFrame): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const palettes = childPalettes(child)
  const isRomper = child.body === 'romper'
  const fullLegs = mapNamed(CHILD, `legs.${isRomper ? 'stand' : legs}`).rows.filter((row) => row !== '')
  const bareLegs = child.body === 'shorts' ? fullLegs.map((row) => replaceLetters(row, { 5: 'S', 6: 's' })) : fullLegs
  const legRows = isRomper ? fullLegs.slice(FIRST_FOOT_ROW) : bareLegs
  const bodyRows = mapNamed(CHILD, `body.${child.body}.${body}`).rows
  const height = legs === 'jump' ? CHILD_JUMP_PX : legs === 'walk2' ? 1 : 0
  const top = ANCHOR_Y - height - legRows.length - bodyRows.length + 1
  const left = ANCHOR_X - 4
  paintRows(picture, legRows, left, top + bodyRows.length, palettes.body)
  paintRows(picture, bodyRows, left, top, palettes.body)
  paintRows(picture, mapNamed(CHILD, `head.${child.head}.${body === 'walk' || isHeadTurned ? 'side' : 'quarter'}`).rows, left + 1, top - 8, palettes.head)
  return picture
}

/** In a bed seen from its foot, as wide as a small bed: the head on the pillow, the anchor on the edge of the sheet. */
export function paintChildAsleep(child: Child, breath: 1 | 2): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const { head } = childPalettes(child)
  const rise = breath === 2 ? 1 : 0
  const look = child.head === 'cap' || child.head === 'hood' ? 'short' : child.head
  paintRows(picture, mapNamed(CHILD, `head.${look}.quarter`).rows, ANCHOR_X - 6, ANCHOR_Y - 7, { ...head, e: head.s, G: head.G ?? head.H })
  picture.rect(ANCHOR_X - 8, ANCHOR_Y - rise, 16, 1, '#fffdf4').rect(ANCHOR_X - 8, ANCHOR_Y + 1 - rise, 16, 2 + rise, child.top)
  return picture
}
