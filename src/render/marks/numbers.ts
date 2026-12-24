import { Rectangle, Texture } from 'pixi.js'
import { colorFrom, type Layer } from '../layer.ts'

const GLYPH = { width: 6, height: 9, gap: 1 }
const PADDING = 3
const IVORY = colorFrom(0xfff0d6)
const INK = colorFrom(0x150c07, 0.92)

const GLYPHS: Record<string, string[]> = {
  0: ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  1: ['..##..', '.###..', '####..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'],
  2: ['.####.', '##..##', '....##', '....##', '...##.', '..##..', '.##...', '##....', '######'],
  3: ['.####.', '##..##', '....##', '....##', '..###.', '....##', '....##', '##..##', '.####.'],
  4: ['...##.', '..###.', '.####.', '##.##.', '##.##.', '######', '...##.', '...##.', '...##.'],
  5: ['######', '##....', '##....', '#####.', '....##', '....##', '....##', '##..##', '.####.'],
  6: ['..###.', '.##...', '##....', '#####.', '##..##', '##..##', '##..##', '##..##', '.####.'],
  7: ['######', '....##', '....##', '...##.', '...##.', '..##..', '..##..', '.##...', '.##...'],
  8: ['.####.', '##..##', '##..##', '##..##', '.####.', '##..##', '##..##', '##..##', '.####.'],
  9: ['.####.', '##..##', '##..##', '##..##', '##..##', '.#####', '....##', '...##.', '.###..'],
  '+': ['......', '......', '..##..', '..##..', '######', '######', '..##..', '..##..', '......'],
}

let textures: Map<string, Texture> | undefined

function glyphTextures(): Map<string, Texture> {
  const names = Object.keys(GLYPHS)
  const canvas = document.createElement('canvas')
  canvas.width = names.length * (GLYPH.width + 1)
  canvas.height = GLYPH.height
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  names.forEach((name, index) => GLYPHS[name].forEach((row, y) => [...row].forEach((dot, x) => {
    if (dot === '#') context.fillRect(index * (GLYPH.width + 1) + x, y, 1, 1)
  })))
  const { source } = Texture.from(canvas)
  source.scaleMode = 'nearest'
  return new Map(names.map((name, index) => [name, new Texture({ source, frame: new Rectangle(index * (GLYPH.width + 1), 0, GLYPH.width, GLYPH.height) })]))
}

const numberWidth = (text: string, scale = 1) => (text.length * (GLYPH.width + GLYPH.gap) - GLYPH.gap + PADDING * 2) * scale
export const NUMBER_HEIGHT = GLYPH.height + PADDING * 2

/** Writes digits and "+" in ivory on a dark plate whose corner is at x, y. */
export function addNumber(layer: Layer, text: string, x: number, y: number, scale = 1): void {
  textures ??= glyphTextures()
  layer.addRectangle(x, y, numberWidth(text, scale), NUMBER_HEIGHT * scale, INK)
  let left = x + PADDING * scale
  for (const glyph of text) {
    layer.add(textures.get(glyph)!, left, y + PADDING * scale, IVORY, scale, scale)
    left += (GLYPH.width + GLYPH.gap) * scale
  }
}
