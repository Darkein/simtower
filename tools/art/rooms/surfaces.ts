import { BRASS, mix, tones, type Color } from '../colors.ts'
import { FLOOR_Y, type Canvas, type Scene } from './scene.ts'

/** Upright boards. */
export function boards({ pixels, random }: Scene, x: number, y: number, width: number, height: number, color: Color, boardWidth = 8): void {
  const tone = tones(color)
  pixels.rect(x, y, width, height, tone.base)
  for (let i = 0; i < width; i += boardWidth) {
    pixels.rect(x + i, y, Math.min(boardWidth, width - i), height, mix(tone.base, tone.dark, random() * 0.3))
    pixels.rect(x + i, y, 1, height, tone.dark).rect(x + i + 1, y, 1, height, mix(tone.base, tone.light, 0.45))
  }
  pixels.rect(x, y, width, 1, tone.light)
}

/** Panelling with moulded frames. */
export function mouldedPanels({ pixels }: Canvas, x: number, y: number, width: number, height: number, color: Color, panelWidth = 18): void {
  const tone = tones(color)
  const count = Math.max(1, Math.round(width / panelWidth))
  pixels.rect(x, y, width, height, tone.base).rect(x, y, width, 1, tone.rim).rect(x, y + 1, width, 1, tone.dark)
  for (let i = 0; i < count; i++) {
    const left = x + Math.round((i * width) / count) + 2
    const right = x + Math.round(((i + 1) * width) / count) - 2
    pixels.rect(left, y + 4, right - left, height - 7, mix(tone.base, tone.dark, 0.25))
    pixels.rect(left, y + 4, right - left, 1, tone.dark).rect(left, y + 4, 1, height - 7, tone.dark)
    pixels.rect(left, y + height - 4, right - left, 1, tone.light).rect(right - 1, y + 4, 1, height - 7, tone.light)
  }
}

interface TileStyle {
  tileWidth?: number
  tileHeight?: number
  /** How dark the joints are. */
  joint?: number
  /** How much the tiles differ from one another. */
  variety?: number
}

/** Staggered tiles or bricks. */
export function tiles(
  { pixels, random }: Scene, x: number, y: number, width: number, height: number, color: Color,
  { tileWidth = 5, tileHeight = 3, joint = 0.35, variety = 0 }: TileStyle = {},
): void {
  const tone = tones(color)
  const jointColor = mix(tone.base, tone.dark, joint)
  pixels.rect(x, y, width, height, tone.base)
  for (let j = 0; j < height; j += tileHeight) {
    const rowHeight = Math.min(tileHeight, height - j)
    for (let i = (j / tileHeight) % 2 ? -(tileWidth >> 1) : 0; i < width; i += tileWidth) {
      const change = random() * variety
      if (variety > 0) {
        const tile = mix(tone.base, change > variety / 2 ? tone.light : tone.dark, change)
        pixels.rect(Math.max(x, x + i), y + j, Math.min(tileWidth, width - i, tileWidth + i), rowHeight, tile)
      }
      if (i >= 0) pixels.rect(x + i, y + j, 1, rowHeight, jointColor)
    }
    pixels.rect(x, y + j, width, 1, jointColor)
  }
}

/** Every floor covering starts with the shadow of the wall and ends with a rim towards us. */
function bareGround({ pixels, width, height }: Scene, color: Color): void {
  const tone = tones(color)
  const y = height - 10
  pixels.rect(0, y, width, 10, tone.base).rect(0, y, width, 1, tone.deep).rect(0, y + 1, width, 1, tone.dark).rect(0, height - 1, width, 1, tone.light)
}

export function woodFloor(s: Scene, color: Color, boardLength = 11): void {
  const { pixels, width, random } = s
  const tone = tones(color)
  const top = s.height - 10
  bareGround(s, color)
  for (const [y, height] of [[2, 2], [4, 2], [6, 3]]) {
    for (let i = -Math.floor(random() * boardLength * 2); i < width; i += boardLength * 2) {
      pixels.rect(i, top + y, boardLength * 2, height, mix(tone.base, random() < 0.5 ? tone.dark : tone.light, random() * 0.3))
      pixels.rect(i, top + y, 1, height, mix(tone.base, tone.dark, 0.8))
    }
    pixels.rect(0, top + y, width, 1, mix(tone.base, tone.dark, 0.45))
  }
}

export function carpet(s: Scene, color: Color, line?: Color): void {
  bareGround(s, color)
  if (line) s.pixels.rect(0, s.height - 3, s.width, 1, line)
}

export function slabFloor(s: Scene, color: Color, slabWidth = 26): void {
  const { pixels, width } = s
  const tone = tones(color)
  const joint = mix(tone.base, tone.dark, 0.5)
  const top = s.height - 10
  bareGround(s, color)
  pixels.rect(0, top + 4, width, 1, joint)
  for (let i = 4; i < width; i += slabWidth) pixels.line(i, top + 1, i + (i - width / 2) * 0.1, top + 9, joint)
  pixels.rect(0, top + 1, width, 1, tone.dark).rect(0, top + 9, width, 1, tone.light)
}

/** Three rows of squares, wider towards us. */
export function checkerFloor(s: Scene, color: Color, other: Color, squareWidth: number): void {
  const { pixels, width } = s
  const second = tones(other)
  const top = s.height - 10
  bareGround(s, color)
  pixels.rect(0, top + 1, width, 1, tones(color).base)
  for (let j = 0; j < 9; j++) {
    const row = j < 2 ? 0 : j < 5 ? 1 : 2
    for (let i = 0; i < width; i++) {
      const column = Math.floor(((i - width / 2) / (1 + j * 0.03) + 4000) / squareWidth)
      if ((column + row) % 2) pixels.dot(i, top + 1 + j, second.base)
    }
  }
  pixels.rect(0, top + 1, width, 1, tones(color).dark).rect(0, top + 9, width, 1, tones(color).light)
}

export function skirting({ pixels, width }: Scene, color: Color): void {
  const tone = tones(color)
  pixels.rect(0, FLOOR_Y - 3, width, 1, tone.light).rect(0, FLOOR_Y - 2, width, 1, tone.base).rect(0, FLOOR_Y - 1, width, 1, tone.deep)
}

export function cornice({ pixels, width }: Scene, color: Color): void {
  pixels.rect(0, 0, width, 2, tones(color).base).rect(0, 2, width, 1, tones(color).dark)
}

export function paintWall({ pixels, width }: Scene, color: Color): void {
  pixels.rect(0, 0, width, FLOOR_Y, color)
}

export function brassLine({ pixels, width }: Scene, y: number, tone = BRASS.light): void {
  pixels.rect(0, y, width, 1, tone)
}
