import { COVERS, LEGS } from './bodies.ts'
import type { GestureFrame } from './gestures.ts'
import { mirror, replaceLetters, stretch, widen } from './grid.ts'
import type { Look } from './look.ts'
import { mapNamed, type PixelMap } from './maps.ts'
import { cloth, type Palette } from './palette.ts'

export interface Layer {
  rows: readonly string[]
  column: number
  /** Colours of its own, over those of the person. */
  colors?: Palette
}

/** Same step with the other foot in front: legs exchange their colours, and the lit edge goes back to the near one. */
function otherFoot(rows: readonly string[]): string[] {
  return rows.map((row) => {
    const swapped = replaceLetters(row, { 4: 'f', 5: 'f', 6: 'F', O: 'o', N: 'o', f: '5', F: '6', o: 'O' })
    const start = swapped.indexOf('5')
    const isEdge = start === 0 || swapped[start - 1] === '.'
    return start >= 0 && isEdge ? `${swapped.slice(0, start)}4${swapped.slice(start + 1)}` : swapped
  })
}

const shinRow = (row: string, edge: string): string => replaceLetters(row, { 4: edge, 5: 'L', 6: 'l', f: 'l', F: 'l' })

/** Below a skirt only the shins show, without their lit edge. */
const shins = (rows: readonly string[], firstRow: number): string[] => rows.map((row, i) => (i < firstRow ? '' : shinRow(row, '.')))

const wideLegs = (rows: readonly string[]): string[] =>
  rows.map((row, i) => (i < 4 || /[OoN]/.test(row) ? row : row.replace(/(5+6?)(?=\.|$)/g, '5$1').replace(/(f+F?)(?=\.|$)/g, 'f$1')))

interface Stance {
  /** Name of the legs in bodies.ts. */
  legs: string
  /** Name of the covers that fit them. */
  fit: string
  isSeated: boolean
  hasOtherFootInFront: boolean
}

function stanceOf({ cut, isSlim }: Look, { view, legs = '' }: GestureFrame, isSkirt: boolean): Stance {
  const standing = { fit: view === 'back' ? 'front' : view, isSeated: false, hasOtherFootInFront: false }
  if (legs === 'sit' || legs === 'sit2') {
    if (view === 'side') return { ...standing, legs: legs.replace('sit', 'sitSide'), fit: 'sitSide', isSeated: true }
    const isCrossed = legs === 'sit' && isSlim && cut !== 'dress' && cut !== 'gown'
    return { ...standing, legs: isCrossed ? 'sitCrossed' : legs, fit: 'sit', isSeated: true }
  }
  if (legs === 'slouch') return { ...standing, legs: isSkirt || cut === 'coat' ? 'sit2' : legs, fit: 'sit', isSeated: true }
  if (legs === 'kneel') return { ...standing, legs, fit: 'sitSide', isSeated: true }
  if (legs === 'lean' && isSkirt) return { ...standing, legs: 'side' }
  if (legs.startsWith('walk')) {
    const step = Number(legs.at(-1))
    const name = `walk${((step - 1) % 3) + 1}`
    return { ...standing, legs: name, fit: name, hasOtherFootInFront: step > 3 }
  }
  return { ...standing, legs }
}

/** From behind, one foot leaves the floor, then the other. */
function legMap(name: string): PixelMap {
  if (name === 'backStepLeft') return mapNamed(LEGS, 'backStep')
  if (name !== 'backStepRight') return mapNamed(LEGS, name)
  return mirror(mapNamed(LEGS, 'backStep'), { 4: '6', 6: '4' })
}

function plainLegs(look: Look, stance: Stance): Layer {
  const { rows, numbers: [column = 0] } = legMap(stance.legs)
  return { rows: dressLegs(look, stance, stance.hasOtherFootInFront ? otherFoot(rows) : rows), column }
}

function dressLegs({ cut }: Look, { isSeated }: Stance, rows: readonly string[]): readonly string[] {
  if (cut === 'wide') return wideLegs(rows)
  if (cut === 'shorts') return rows.map((row, i) => (i < (isSeated ? 5 : 9) ? row : shinRow(row, 'L')))
  return rows
}

/** The legs, then what is worn over them, from back to front. */
export function legLayers(look: Look, frame: GestureFrame, palette: Palette): Layer[] {
  if (!frame.legs) return []
  const cut = frame.hasTowel ? 'skirt' : look.cut
  const isSkirt = cut === 'skirt' || cut === 'dress' || cut === 'gown'
  const stance = stanceOf({ ...look, cut }, frame, isSkirt)
  const { legs, fit, isSeated } = stance
  const layer = plainLegs({ ...look, cut }, stance)
  const layers = [layer]

  const coverName = isSkirt ? `${cut}.${fit}` : cut === 'coat' ? `coat.${frame.view === 'back' ? 'back' : fit}` : ''
  const cover = COVERS[coverName]
  if (cover && legs !== 'kneel' && !(legs === 'lean' && cut === 'coat')) {
    layer.rows = legsUnderCover(look, layer.rows, cover, isSkirt, isSeated)
    layers.push({ rows: cover.rows, column: cover.numbers[0] ?? 0, colors: coverColors(look, frame, cut === 'coat', palette) })
  }

  const apron = COVERS[`apron.${frame.view === 'back' ? 'back' : fit}`]
  if (look.apron && !frame.hasTowel && apron && legs !== 'kneel' && frame.legs !== 'lean') {
    const [rim, base, shadow] = cloth(look.apron)
    layers.push({ rows: apron.rows, column: apron.numbers[0] ?? 0, colors: { 9: rim, 7: base, 8: shadow } })
  }

  if (!isSeated) {
    for (const each of layers) {
      if (look.extraHeight) each.rows = stretch(each.rows, look.extraHeight)
      if (look.extraWidth) each.rows = widen(each.rows, 9, look.extraWidth)
    }
  }
  return layers
}

function legsUnderCover({ legs }: Look, rows: readonly string[], cover: PixelMap, isSkirt: boolean, isSeated: boolean): readonly string[] {
  const coverRows = cover.rows.length
  if (isSkirt) return shins(rows, isSeated && coverRows <= 4 ? 4 : coverRows - 1)
  const hasOwnLegs = legs !== undefined
  if (isSeated) return hasOwnLegs ? rows.map((row, i) => (i < 4 ? row : shinRow(row, '.'))) : rows
  return hasOwnLegs ? shins(rows, coverRows - 1) : rows.map((row, i) => (i < coverRows - 1 ? '' : row))
}

function coverColors({ open }: Look, { hasTowel }: GestureFrame, isCoat: boolean, palette: Palette): Palette | undefined {
  if (hasTowel) return { 4: '#fffdf4', 5: '#f0e6d2', 6: '#b9a98c' }
  const isButtoned = open && (open.rows !== undefined || open.tie !== undefined)
  return isCoat && isButtoned ? { W: palette[2], T: palette[3] } : undefined
}
