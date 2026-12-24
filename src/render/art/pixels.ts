import { COLOR_NAMES, SHADE, type Color } from './palette.ts'

const TRANSPARENT = 0

const GLYPHS: Record<string, string> = {
  A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###',
  F: '####..##.#..#..', G: '.###..#.##.#.##', H: '#.##.#####.##.#', I: '###.#..#..#.###', L: '#..#..#..#..###',
  M: '#.#####.##.##.#', N: '##.#.##.##.##.#', O: '.#.#.##.##.#.#.', P: '##.#.###.#..#..', R: '##.#.###.#.##.#',
  S: '.###...#...###.', T: '###.#..#..#..#.', U: '#.##.##.##.####', X: '#.##.#.#.#.##.#', K: '#.##.###.#.##.#',
  W: '#.##.##.#####.#', '+': '....#.###.#....', '0': '####.##.##.####', '1': '.#.##..#..#.###',
}

/** A small image made of palette colors only. An unknown color stops the drawing. */
export class Pixels {
  readonly width: number
  readonly height: number
  /** 0 is transparent, otherwise 1 + index of the color. */
  readonly data: Uint8Array

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    this.data = new Uint8Array(width * height)
  }

  rect(x: number, y: number, width: number, height: number, color: Color): this {
    const value = indexOf(color)
    for (let row = Math.max(0, y); row < Math.min(this.height, y + height); row++) {
      for (let column = Math.max(0, x); column < Math.min(this.width, x + width); column++) {
        this.data[row * this.width + column] = value
      }
    }
    return this
  }

  dot(x: number, y: number, color: Color): this {
    return this.rect(x, y, 1, 1, color)
  }

  dots(color: Color, ...positions: [number, number][]): this {
    for (const [x, y] of positions) this.dot(x, y, color)
    return this
  }

  outline(x: number, y: number, width: number, height: number, color: Color): this {
    return this.rect(x, y, width, 1, color).rect(x, y + height - 1, width, 1, color)
      .rect(x, y, 1, height, color).rect(x + width - 1, y, 1, height, color)
  }

  /** Checkerboard over what is already drawn. */
  dither(x: number, y: number, width: number, height: number, color: Color, step = 2): this {
    for (let row = y; row < y + height; row++) {
      for (let column = x; column < x + width; column++) if ((column + row) % step === 0) this.dot(column, row, color)
    }
    return this
  }

  /** Rows of characters, one color for each of them; spaces are transparent. */
  stamp(x: number, y: number, rows: readonly string[], colors: Record<string, Color>): this {
    rows.forEach((row, dy) => {
      ;[...row].forEach((character, dx) => {
        if (character !== ' ') this.dot(x + dx, y + dy, colors[character])
      })
    })
    return this
  }

  /** Letters of 3 by 5 pixels. */
  text(x: number, y: number, text: string, color: Color): this {
    ;[...text].forEach((letter, index) => {
      const glyph = GLYPHS[letter]
      if (!glyph) return
      for (let cell = 0; cell < 15; cell++) {
        if (glyph[cell] === '#') this.dot(x + index * 4 + (cell % 3), y + Math.floor(cell / 3), color)
      }
    })
    return this
  }

  shade(): this {
    for (let index = 0; index < this.data.length; index++) {
      if (this.data[index] === TRANSPARENT) continue
      const darker = SHADE[COLOR_NAMES[this.data[index] - 1]]
      if (darker) this.data[index] = indexOf(darker)
    }
    return this
  }

  draw(source: Pixels, x: number, y: number, isFlipped = false): this {
    for (let row = 0; row < source.height; row++) {
      for (let column = 0; column < source.width; column++) {
        const value = source.data[row * source.width + (isFlipped ? source.width - 1 - column : column)]
        const isInside = x + column >= 0 && x + column < this.width && y + row >= 0 && y + row < this.height
        if (value !== TRANSPARENT && isInside) this.data[(y + row) * this.width + x + column] = value
      }
    }
    return this
  }
}

function indexOf(color: Color): number {
  const index = COLOR_NAMES.indexOf(color)
  if (index === -1) throw new Error(`Color out of the palette: ${color}`)
  return index + 1
}
