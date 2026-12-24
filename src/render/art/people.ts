import { PUBLICS, type Public } from '../../data/catalog.ts'
import { FIGURES, type FigureName } from '../../data/figures.ts'
import type { Color } from './palette.ts'
import { Pixels } from './pixels.ts'

export const PERSON_WIDTH_PX = 8
/** 16 pixels for the person, 8 above for the patience sign. */
export const PERSON_HEIGHT_PX = 24
/** The publics, then the named figures. */
const KINDS = [...PUBLICS, ...FIGURES]
export const PERSON_KINDS = KINDS.length
export const PERSON_VARIANTS = 3
export const WALK_FRAMES = 4
export const IDLE_FRAME = WALK_FRAMES
const BODY_Y = 8

interface Clothes {
  hair: Color
  skin: Color
  top: Color
  accent: Color
  legs: Color
}

const CLOTHES: Record<Public, [Clothes, Clothes, Clothes]> = {
  executive: [
    { hair: 'umber', skin: 'peach', top: 'navy', accent: 'red', legs: 'night' },
    { hair: 'ink', skin: 'wood', top: 'slate', accent: 'amber', legs: 'ink' },
    { hair: 'orange', skin: 'sand', top: 'plum', accent: 'white', legs: 'night' },
  ],
  tourist: [
    { hair: 'amber', skin: 'sand', top: 'coral', accent: 'lemon', legs: 'sky' },
    { hair: 'ink', skin: 'tan', top: 'leaf', accent: 'white', legs: 'tan' },
    { hair: 'brown', skin: 'peach', top: 'sky', accent: 'coral', legs: 'cream' },
  ],
  retiree: [
    { hair: 'pearl', skin: 'sand', top: 'green', accent: 'cream', legs: 'brown' },
    { hair: 'white', skin: 'peach', top: 'violet', accent: 'pearl', legs: 'slate' },
    { hair: 'silver', skin: 'wood', top: 'wood', accent: 'straw', legs: 'umber' },
  ],
  student: [
    { hair: 'brown', skin: 'sand', top: 'lime', accent: 'violet', legs: 'blue' },
    { hair: 'ink', skin: 'brown', top: 'orange', accent: 'sky', legs: 'navy' },
    { hair: 'coral', skin: 'peach', top: 'ice', accent: 'red', legs: 'slate' },
  ],
  family: [
    { hair: 'umber', skin: 'sand', top: 'pink', accent: 'lemon', legs: 'blue' },
    { hair: 'ink', skin: 'wood', top: 'sky', accent: 'coral', legs: 'brown' },
    { hair: 'orange', skin: 'peach', top: 'straw', accent: 'leaf', legs: 'navy' },
  ],
  artist: [
    { hair: 'ink', skin: 'peach', top: 'white', accent: 'red', legs: 'ink' },
    { hair: 'wine', skin: 'sand', top: 'violet', accent: 'ink', legs: 'umber' },
    { hair: 'umber', skin: 'brown', top: 'ink', accent: 'amber', legs: 'slate' },
  ],
}

const FIGURE_CLOTHES: Record<FigureName, Clothes> = {
  odette: { hair: 'white', skin: 'sand', top: 'red', accent: 'amber', legs: 'wine' },
  malik: { hair: 'ink', skin: 'brown', top: 'amber', accent: 'navy', legs: 'navy' },
  ines: { hair: 'umber', skin: 'tan', top: 'violet', accent: 'lemon', legs: 'blue' },
  bruno: { hair: 'white', skin: 'peach', top: 'white', accent: 'coral', legs: 'slate' },
  tanaka: { hair: 'ink', skin: 'sand', top: 'pink', accent: 'white', legs: 'navy' },
  salome: { hair: 'coral', skin: 'sand', top: 'pearl', accent: 'wood', legs: 'brown' },
  lopes: { hair: 'umber', skin: 'tan', top: 'green', accent: 'lemon', legs: 'blue' },
  viktor: { hair: 'ink', skin: 'peach', top: 'ink', accent: 'wine', legs: 'ink' },
  colette: { hair: 'violet', skin: 'peach', top: 'plum', accent: 'lemon', legs: 'plum' },
  nour: { hair: 'ink', skin: 'wood', top: 'orange', accent: 'lemon', legs: 'orange' },
}

type Detail = (p: Pixels, y: number, clothes: Clothes, variant: number) => void

/** What makes each silhouette different; `y` is the top of the head. */
const DETAILS: Record<Public | FigureName, Detail> = {
  executive(p, y, { accent }) {
    p.rect(5, y + 5, 1, 1, 'white').rect(5, y + 6, 1, 3, accent)
    p.rect(0, y + 10, 3, 3, 'brown').dot(1, y + 9, 'umber')
  },
  tourist(p, y, { accent }) {
    p.rect(2, y - 1, 5, 1, accent).rect(2, y, 4, 1, accent)
    p.rect(0, y + 5, 2, 5, 'wood').rect(0, y + 6, 1, 3, 'tan').rect(5, y + 7, 2, 2, 'ink')
  },
  retiree(p, y, { accent }, variant) {
    p.rect(1, y + 5, 6, 1, accent).rect(7, y + 9, 1, 14 - (y - BODY_Y) - 8, 'wood').dot(6, y + 9, 'wood')
    if (variant === 2) p.rect(1, y, 5, 1, 'umber').rect(2, y - 1, 3, 1, 'umber')
  },
  student(p, y, { accent, hair }, variant) {
    p.rect(0, y + 5, 2, 6, accent).dot(0, y + 7, 'white').rect(5, y + 8, 3, 3, 'cream').rect(5, y + 8, 1, 3, 'red')
    if (variant === 0) p.rect(0, y, 1, 4, hair).dot(0, y - 1, hair)
    if (variant === 2) p.dots(hair, [2, y - 1], [4, y - 1])
  },
  family(p, y, { accent, hair }) {
    const childY = BODY_Y + 9
    p.rect(5, childY, 3, 2, hair).rect(5, childY + 2, 3, 2, 'sand').dot(7, childY + 2, 'ink')
    p.rect(5, childY + 4, 3, 2, accent).rect(5, childY + 6, 1, 1, 'ink').rect(7, childY + 6, 1, 1, 'ink').dot(5, y + 7, 'sand')
  },
  artist(p, y, { accent }, variant) {
    p.rect(1, y, 5, 1, accent).rect(2, y - 1, 4, 1, accent).dot(5, y - 2, accent)
    p.rect(1, y + 5, 6, 1, variant === 2 ? 'coral' : accent).rect(6, y + 6, 1, 3, variant === 2 ? 'coral' : accent)
    p.rect(0, y + 8, 2, 4, 'wood').dot(0, y + 8, 'sky').dot(1, y + 10, 'coral')
  },
  odette(p, y, { hair, accent }) {
    p.rect(2, y - 1, 3, 1, hair).rect(1, y + 5, 6, 1, accent).rect(5, y + 6, 1, 1, 'lemon').rect(2, y + 11, 5, 2, 'red')
    p.outline(4, y + 2, 3, 3, 'navy')
  },
  malik(p, y, { accent }) {
    p.rect(1, y, 1, 4, 'coral').rect(5, y + 5, 1, 5, accent).rect(5, y + 9, 3, 2, 'silver')
  },
  ines(p, y, { hair }) {
    p.rect(0, y + 1, 2, 6, hair).dot(0, y + 7, hair).rect(1, y, 1, 3, 'ice').dot(1, y + 3, 'ice')
    p.rect(4, y + 7, 4, 2, 'red').rect(4, y + 9, 4, 1, 'cream').rect(4, y + 10, 4, 2, 'blue')
  },
  bruno(p, y) {
    p.rect(1, y - 4, 6, 3, 'white').rect(2, y - 1, 4, 2, 'pearl').dots('silver', [3, y - 3], [5, y - 3])
    p.rect(4, y + 4, 3, 1, 'umber').rect(2, y + 11, 5, 3, 'white').rect(5, y + 5, 2, 1, 'coral').rect(7, y + 6, 1, 5, 'silver')
  },
  tanaka(p, y) {
    p.rect(1, y, 5, 2, 'white').rect(5, y + 1, 2, 1, 'white').rect(5, y + 6, 3, 3, 'ink').dot(7, y + 7, 'ice').rect(1, y + 6, 4, 1, 'ink')
    p.rect(0, y + 11, 3, 4, 'red').dot(1, y + 10, 'slate').rect(0, y + 13, 3, 1, 'wine')
  },
  salome(p, y, { hair, accent }) {
    p.rect(0, y, 2, 5, hair).rect(2, y - 1, 3, 1, hair).rect(2, y + 1, 4, 1, 'sky').rect(3, y + 6, 4, 7, accent)
    p.rect(6, y + 7, 2, 1, 'wood').rect(7, y + 5, 1, 2, 'steel').dots('white', [4, y + 8], [5, y + 11])
  },
  lopes(p, y) {
    p.rect(2, y - 5, 4, 2, 'umber').rect(2, y - 3, 4, 2, 'tan').dot(5, y - 3, 'ink').rect(1, y - 1, 6, 1, 'coral')
    p.rect(1, y, 1, 3, 'coral').rect(6, y, 1, 3, 'coral').rect(5, y + 9, 3, 4, 'lemon').rect(5, y + 7, 3, 2, 'tan')
  },
  viktor(p, y) {
    p.rect(0, y, 8, 1, 'night').rect(2, y - 3, 5, 3, 'night').rect(2, y - 1, 5, 1, 'red')
    p.rect(4, y + 4, 3, 1, 'ink').rect(1, y + 5, 2, 9, 'night').rect(6, y + 8, 2, 3, 'cream').dot(7, y + 7, 'amber')
  },
  colette(p, y, { hair, accent }) {
    p.rect(1, y - 2, 4, 3, hair).dot(4, y - 3, accent).rect(5, y - 2, 1, 2, 'coral')
    p.rect(1, y + 11, 6, 4, 'plum').rect(0, y + 14, 8, 1, 'violet').rect(0, y + 5, 1, 7, 'pink').rect(3, y + 5, 3, 1, accent)
  },
  nour(p, y, { accent }) {
    p.rect(1, y - 1, 6, 2, accent).rect(2, y - 2, 4, 1, accent).dot(6, y - 1, 'white')
    p.rect(1, y + 8, 6, 1, 'pearl').rect(6, y + 9, 1, 5, 'steel').rect(5, y + 13, 3, 1, 'steel').rect(1, y + 11, 6, 1, 'umber')
  },
}

const clothesOf = (kind: number, variant: number): Clothes =>
  kind < PUBLICS.length ? CLOTHES[PUBLICS[kind]][variant] : FIGURE_CLOTHES[FIGURES[kind - PUBLICS.length]]

function drawLegs(p: Pixels, color: Color, frame: number): void {
  const y = BODY_Y + 11
  const [left, right] = [[1, 5], [2, 4], [3, 3], [2, 4], [2, 4]][frame]
  p.rect(left, y, 2, 4, color).rect(right, y, 2, 4, color)
  p.rect(left, y + 4, 2, 1, 'ink').rect(right, y + 4, 2, 1, 'ink')
}

/** Faces right. */
export function drawPerson(kind: number, variant: number, patience: number, frame: number): Pixels {
  const p = new Pixels(PERSON_WIDTH_PX, PERSON_HEIGHT_PX)
  const clothes = clothesOf(kind, variant)
  const { hair, skin, top, accent, legs } = clothes
  const y = BODY_Y + (frame === 0 || frame === 2 ? 1 : 0)
  drawLegs(p, legs, frame)
  p.rect(2, y, 4, 2, hair).rect(1, y + 1, 1, 3, hair).rect(2, y + 2, 4, 3, skin).dot(5, y + 3, 'ink')
  p.rect(1, y + 5, 6, 6, top)
  const swing = [0, 1, 0, -1, 0][frame]
  p.rect(3 + swing, y + 6, 2, 4, accent === 'white' ? 'pearl' : top).dot(3 + swing, y + 10, skin)
  DETAILS[KINDS[kind]](p, y, clothes, variant)
  if (patience === 1) p.rect(3, 1, 2, 3, 'amber').rect(3, 5, 2, 1, 'amber')
  if (patience === 2) {
    p.dots('coral', [1, 1], [3, 0], [5, 0], [6, 2], [1, 4], [6, 4]).rect(2, 2, 4, 3, 'coral').dots('white', [3, 3], [4, 3])
  }
  return p
}
