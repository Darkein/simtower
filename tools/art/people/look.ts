import type { Public } from '../../../src/data/catalog.ts'
import type { PersonArt } from '../../../src/render/atlas/types.ts'
import type { Color } from '../colors.ts'

export type SkinTone = 1 | 2 | 3 | 4 | 5 | 6
export type HairColor = 'black' | 'brown' | 'chestnut' | 'blond' | 'honey' | 'red' | 'grey' | 'white' | 'silver' | 'plum'
export type Cut = 'trousers' | 'wide' | 'shorts' | 'skirt' | 'dress' | 'gown' | 'coat'

/** Letters of a map and their colours. A cloth is given as 7, its lit edge and its shadow follow. */
export type LetterColors = Readonly<Record<string, Color>>

/** Something worn or held: the name of its map, and the colours that are its own. */
export interface Item {
  shape: string
  colors?: LetterColors
}

/** An adult, in words and colours. Shapes are names of maps in heads.ts and props.ts. */
export interface Look {
  group: PersonArt['group']
  isChild?: boolean
  /** The staff of these rooms has clothes that suit no other. */
  room?: PersonArt['room']
  /** One of many: they only learn the gestures of the places where they are seen. */
  isExtra?: boolean

  hair: string
  hairColor: HairColor
  skin: SkinTone
  beard?: string
  glasses?: Color
  hat?: { shape: string; color: Color; band?: Color }
  jewel?: Color

  top: Color
  /** When they are not of the colour of the top. */
  sleeves?: Color
  hasShortSleeves?: boolean
  collar?: Color
  cuffs?: Color
  gloves?: Color
  belt?: Color
  /** An open jacket. `rows`: where it is buttoned, counted from the neck. */
  open?: { shirt: Color; tie?: Color; rows?: number }
  /** Upper part of an apron or of overalls. */
  bib?: Color
  apron?: Color
  shawl?: { rows: number; color: Color }

  cut: Cut
  bottom: Color
  /** Below a skirt or shorts. */
  legs?: 'bare' | Color
  shoes: Color
  soles?: Color

  isSlim?: boolean
  /** Columns added to the torso, rows added to the legs. */
  extraWidth?: number
  extraHeight?: number
  usesWheelchair?: boolean
  /** Dressed for the water: nothing to take off there. */
  isInSwimwear?: boolean

  worn?: readonly Item[]
  holds?: Item
}

/** A small child, with simpler clothes. */
export interface Child {
  group: Public
  head: string
  body: 'dress' | 'shorts' | 'raincoat' | 'romper'
  hairColor: HairColor
  skin: SkinTone
  hat?: Color
  top: Color
  collar?: Color
  bottom: Color
  shoes: Color
  backpack?: Color
  /** Hair ribbon or teddy bear. */
  accent?: Color
}
