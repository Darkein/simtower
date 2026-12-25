import { Pixels } from '../engine.ts'
import { ARMS, TORSOS } from './bodies.ts'
import type { GestureFrame, Hand } from './gestures.ts'
import { ANCHOR_Y, PICTURE_PX, TORSO_X, mirror, paintRows, widen, type View } from './grid.ts'
import { paintHead } from './head.ts'
import { paintHeldObject, paintObject } from './held.ts'
import { legLayers } from './legs.ts'
import type { Item, Look } from './look.ts'
import { mapNamed, type PixelMap } from './maps.ts'
import { bareColors, cloth, objectColors, paletteOf, shawlColors, shawlHemColors, type Palette } from './palette.ts'
import { WHEELCHAIR, WORN } from './props.ts'

const NECK_COLUMN = 8
const TORSO_ROWS = 15
/** Seated, the waist is hidden. */
const SEATED_TORSO_ROWS = 11

/** A person who uses a wheelchair does everything seated, and turns towards us when others face us. */
function inWheelchair(frame: GestureFrame): GestureFrame {
  const isTurned = frame.view === 'front' || frame.view === 'back'
  return {
    ...frame, legs: 'sit', torsoY: 0, lean: 0,
    ...(isTurned && { view: 'quarter' as const, near: 'folded', far: 'pocket', left: undefined, right: undefined, head: { view: 'quarter' as const } }),
  }
}

/** Some things decide of the arm that carries them. */
function adaptFrame(look: Look, activity: string, frame: GestureFrame): GestureFrame {
  if (look.usesWheelchair && frame.legs) return inWheelchair(frame)
  if (activity !== 'walk') return frame
  if (look.holds?.shape === 'suitcase') return { ...frame, near: 'backward', far: undefined }
  if (look.holds?.shape === 'broom') return { ...frame, near: 'forward' }
  if (look.holds?.shape === 'cane' && frame.near === 'backward') return { ...frame, near: 'hang' }
  return frame
}

function armOf(frame: GestureFrame, side: 'near' | 'far'): PixelMap | undefined {
  const { view } = frame
  if (view === 'quarter' || view === 'side') {
    const pose = frame[side]
    return pose === undefined ? undefined : mapNamed(ARMS, `${view}.${side}.${pose}`)
  }
  const pose = side === 'near' ? frame.right : frame.left
  if (pose === undefined) return undefined
  const own = (hand: Hand, name: string) => (view === 'back' ? ARMS[`back.${hand}.${name}`] : undefined)
  if (side === 'far') return own('left', pose) ?? mapNamed(ARMS, `front.left.${pose}`)
  const left = own('left', pose) ?? ARMS[`front.left.${pose === 'hip' ? 'pocket' : pose}`]
  return own('right', pose) ?? mirror(left, { i: 'k', k: 'j', U: 'u' })
}

const isSeatedFrame = ({ legs = '' }: GestureFrame): boolean => /^(sit|slouch)/.test(legs)

export function paintAdult(look: Look, activity: string, plainFrame: GestureFrame): Pixels {
  const picture = new Pixels(PICTURE_PX, PICTURE_PX)
  const frame = adaptFrame(look, activity, plainFrame)
  const { view, legs, lean = 0, rowsAboveWater = 0 } = frame
  const extraWidth = look.extraWidth ?? 0
  const isSeated = isSeatedFrame(frame)
  const isLeaning = legs === 'lean'
  const isKneeling = legs === 'kneel'
  const isBare = rowsAboveWater > 0 || frame.hasTowel === true

  const ownPalette = paletteOf(look)
  const palette = isBare ? bareColors(look, ownPalette) : ownPalette
  const armPalette = look.gloves ? { ...palette, S: look.gloves, s: cloth(look.gloves)[2] } : palette

  const layers = legLayers(look, frame, ownPalette)
  const legRows = Math.max(0, ...layers.map(({ rows }) => rows.length))
  const torsoRows = isSeated || isKneeling ? SEATED_TORSO_ROWS : TORSO_ROWS
  const top = legs ? ANCHOR_Y - legRows - torsoRows + 1 + (frame.torsoY ?? 0) : ANCHOR_Y - rowsAboveWater + 1
  const lastRow = legs ? 99 : rowsAboveWater

  /** Shoulders go back, hips stay. */
  const leanAt = (row: number) => Math.round(((14 - Math.min(14, row)) * lean) / 14)
  /** On the grid of the torso, row by row, between two rows. */
  const paintOnTorso = (map: Pick<PixelMap, 'rows' | 'numbers'>, colors: Palette, { from = -99, to = lastRow, shiftX = 0 } = {}) => {
    const [column = 0, firstRow = 0] = map.numbers
    map.rows.forEach((text, i) => {
      const row = firstRow + i
      if (row >= from && row < to) paintRows(picture, [text], TORSO_X + column + shiftX + leanAt(row), top + row, colors)
    })
  }
  const paintCloth = (map: Pick<PixelMap, 'rows' | 'numbers'>, colors: Palette, { from = -99, to = lastRow, shiftX = 0 } = {}) => {
    if (!look.shawl || isBare) return paintOnTorso(map, colors, { from, to, shiftX })
    const { rows, color } = look.shawl
    const hand = { S: colors.S, s: colors.s }
    paintOnTorso(map, { ...shawlColors(palette, color), ...hand }, { from, to: Math.min(rows - 1, lastRow), shiftX })
    paintOnTorso(map, { ...shawlHemColors(palette, color), ...hand }, { from: rows - 1, to: Math.min(rows, lastRow) })
    paintOnTorso(map, colors, { from: Math.max(rows, from), to, shiftX })
  }

  const worn = isBare ? [] : wornItems(look, view, isSeated, isLeaning)
  for (const { map, item } of worn) if (map.flag === 'behind') paintOnTorso(map, wornColors(item, palette), { shiftX: extraWidth })

  const hasWheelchair = look.usesWheelchair === true && legs !== undefined
  if (hasWheelchair) paintRows(picture, WHEELCHAIR.back.rows, TORSO_X + 9, top + 3, { K: '#2a2428', M: '#8e8a90' })
  for (const { rows, column, colors } of layers) paintRows(picture, rows, TORSO_X + column, ANCHOR_Y - legRows + 1, { ...palette, ...colors })
  const metal = { K: '#2a2428', M: '#a09ca2', m: '#6a666e' }
  if (hasWheelchair) paintRows(picture, WHEELCHAIR.footrest.rows, TORSO_X - 2, ANCHOR_Y - 4, metal)

  const nearArm = armOf(frame, 'near')
  const farArm = armOf(frame, 'far')
  const isFarArmInFront = frame.far === 'support'
  if (farArm && !isFarArmInFront) paintOnTorso(farArm, armPalette)

  paintTorso(look, view, isBare, extraWidth, palette, ownPalette, Math.min(lastRow, torsoRows), paintOnTorso, paintCloth)

  for (const { map, item } of worn) {
    if (map.flag === 'behind') continue
    const hangsAtBelt = item.shape === 'keys' || item.shape === 'toolBelt'
    const below = !hangsAtBelt ? 0 : isSeated ? -99 : 9
    paintOnTorso(map, wornColors(item, palette), { shiftX: item.shape === 'backpack' && view !== 'front' ? extraWidth : 0, to: Math.min(lastRow, torsoRows + below) })
  }
  if (hasWheelchair) paintRows(picture, mapNamed(WHEELCHAIR, frame.wheel ? 'wheel1' : 'wheel2').rows, TORSO_X + 6, ANCHOR_Y - 12, metal)

  if (nearArm) paintCloth(nearArm, armPalette, { shiftX: extraWidth })
  if (farArm && isFarArmInFront) paintOnTorso(farArm, armPalette)

  const { view: headView, x: headX = 0, y: headY = 0 } = frame.head ?? { view }
  const headShift = view === 'side' ? 0 : extraWidth >> 1
  const bareHead = isBare && look.hat && look.hat.shape !== 'headscarf' ? { ...look, hat: undefined } : look
  const headPalette = frame.areEyesClosed ? { ...ownPalette, e: ownPalette.s } : ownPalette
  paintHead(picture, bareHead, headView, TORSO_X + NECK_COLUMN + headX + headShift + leanAt(0), top + headY, headPalette)

  if (nearArm && (nearArm.numbers[1] ?? 0) < 0) paintOnTorso(nearArm, armPalette, { to: 0, shiftX: extraWidth })
  if (farArm && !isFarArmInFront && (farArm.numbers[1] ?? 0) < 0 && view !== 'back') paintOnTorso(farArm, armPalette, { to: 0 })

  const backpack = look.worn?.find(({ shape }) => shape === 'backpack')
  if (isLeaning && backpack) paintBackpackOnFloor(picture, backpack)
  const handAt = (arm: PixelMap | undefined, shiftX: number): [number, number] => {
    if (!arm) throw new Error(`No hand to hold something in ${activity}`)
    return [TORSO_X + arm.numbers[2] + shiftX, top + arm.numbers[3]]
  }
  const nearHand = () => handAt(nearArm, extraWidth)
  const farHand = () => handAt(farArm, 0)
  for (const { shape, at, slant } of frame.objects ?? []) {
    const [x, y] = typeof at === 'object' ? [TORSO_X + at.x, top + at.y] : at === 'near' || at === 'right' ? nearHand() : farHand()
    paintObject(picture, shape, x, y, objectColors(shape === look.holds?.shape ? look.holds.colors : undefined), slant)
  }

  const isUsingIt = frame.objects?.some(({ shape }) => shape === look.holds?.shape)
  if (look.holds && !isBare && legs && !isUsingIt) {
    const canHold = !isSeated && !isKneeling
    paintHeldObject(picture, look.holds, { frame, canHold, isSeated, isLeaning, nearHand, farHand })
  }
  return picture
}

type PaintOnTorso = (map: Pick<PixelMap, 'rows' | 'numbers'>, colors: Palette, limits?: { from?: number; to?: number }) => void

function paintTorso(
  look: Look, view: View, isBare: boolean, extraWidth: number, palette: Palette, ownPalette: Palette, lastRow: number,
  paintOnTorso: PaintOnTorso, paintCloth: PaintOnTorso,
): void {
  const { rows } = mapNamed(TORSOS, look.isSlim ? `${view}.slim` : view)
  const column = view === 'quarter' ? 11 : view === 'side' ? 9 : 6
  const torso = { rows: extraWidth > 0 ? widen(rows, column, extraWidth) : rows, numbers: [0, 0] }

  const isOpen = look.open !== undefined && view !== 'back' && !isBare
  const buttonedFrom = isOpen ? look.open?.rows ?? (look.open?.tie ? 7 : 99) : 99
  paintCloth(torso, palette, { to: Math.min(lastRow, buttonedFrom) })
  if (buttonedFrom < 99) paintCloth(torso, { ...palette, p: palette[2], W: palette[2], T: palette[3], q: palette[2] }, { from: buttonedFrom, to: lastRow })

  if (look.bib && view !== 'back') {
    const neckline = torso.rows.map((row, i) => (i === 1 || i === 2 ? row.replace(/[^WT]/g, '.') : ''))
    paintOnTorso({ rows: neckline, numbers: [0, 0] }, { ...palette, W: ownPalette[2], T: ownPalette[2] })
  }
}

/** A child on the back or a backpack is put down when the back rests on something. */
function wornItems({ worn = [] }: Look, view: View, isSeated: boolean, isLeaning: boolean): { map: PixelMap; item: Item }[] {
  return worn.flatMap((item) => {
    const map = WORN[`${item.shape}.${view}`]
    const isPutDown = (item.shape === 'piggyback' && isSeated) || (item.shape === 'backpack' && isLeaning)
    return map && !isPutDown ? [{ map, item }] : []
  })
}

function wornColors({ shape, colors }: Item, palette: Palette): Palette {
  if (shape === 'belly') return palette
  const isChild = shape === 'baby' || shape === 'piggyback'
  return { ...palette, ...objectColors(colors), ...(isChild && colors) }
}

function paintBackpackOnFloor(picture: Pixels, { colors }: Item): void {
  const [, base, shadow] = cloth(objectColors(colors)[7])
  const rows = ['..77..', '.7..7.', '.77777.', '7777778', '7777778', '7888888', '7777778', '7777778', '.888888']
  paintRows(picture, rows, TORSO_X - 5, ANCHOR_Y - 8, { 7: base, 8: shadow })
}
