import { CLOCK } from '../../../src/render/atlas/parts.ts'
import { CROWNS, EAVES_PX, FACE_PX, type CrownName, type WallKind } from '../../../src/render/facades.ts'
import { CELL_PX, LEVEL_PX, ROOM_PX } from '../../../src/render/atlas/types.ts'
import { BRASS, GREEN, LEAF, OAK, STEEL, TERRACOTTA, WALNUT, mix, tones, type Color } from '../colors.ts'
import { Pixels, Surface, random } from '../engine.ts'

/*
 * Old fronts. Walls are painted in pale greys: the display multiplies them by the color of their building, fresh or faded.
 * What has its own color is in another picture, laid over. Everything is painted in daylight: the display makes the night, and only what shines then has a picture for it.
 */

/** The wall, before its color. */
export const PALE = { base: '#f0ebe4', light: '#ffffff', shade: '#d3c8c2', dark: '#a89a98', deep: '#6d5f62' } as const
const SHUTTER = tones('#3f7d5c')
const BRICK = tones('#a9583e')
const COPPER_GREEN = tones('#6fa58c')
const TILE = tones('#c8693f')
const TILE_COLORS = ['#c8693f', '#bb5c38', '#d47a4b', '#c06a48', '#b2553a', '#cf8254'] as const
const DARK = '#2b1f1c'
const GLASS = tones('#6f97a0')
const LAMP = '#ffd079'

export function arch(p: Pixels, x: number, y: number, width: number, height: number, color: Color): Pixels {
  const radius = width / 2
  p.rect(x, y + radius, width, height - radius, color)
  for (let row = 0; row < radius; row++) {
    const half = Math.round(Math.sqrt(radius * radius - (radius - row - 0.5) ** 2))
    p.rect(x + radius - half, y + row, half * 2, 1, color)
  }
  return p
}

function archHole(p: Pixels, x: number, y: number, width: number, height: number): Pixels {
  const radius = width / 2
  p.hole(x, y + Math.ceil(radius), width, height - Math.ceil(radius))
  for (let row = 0; row < radius; row++) {
    const half = Math.round(Math.sqrt(radius * radius - (radius - row - 0.5) ** 2))
    p.hole(Math.round(x + radius - half), y + row, half * 2, 1)
  }
  return p
}

/** Courses of bricks or of stones, only suggested. */
function courses(p: Pixels, kind: WallKind, x: number, y: number, width: number, height: number, seed = 5): void {
  const next = random(seed)
  if (kind === 'brick') {
    for (let row = 0; row * 4 < height; row++) {
      p.rect(x, y + row * 4 + 3, width, 1, PALE.shade)
      for (let column = (row % 2) * 4; column < width; column += 8) {
        if (next() < 0.55) p.rect(x + column, y + row * 4, Math.min(7, width - column), 3, next() < 0.5 ? '#e3d8d2' : '#fbf6f0')
        p.rect(x + column + 7 < x + width ? x + column + 7 : x + width - 1, y + row * 4, 1, 3, PALE.shade)
      }
    }
  } else if (kind === 'stone') {
    for (let row = 0; row * 10 < height; row++) {
      for (let column = row % 2 ? -9 : 0; column < width; column += 18) {
        const [from, to] = [Math.max(0, column), Math.min(width, column + 17)]
        if (next() < 0.5) p.rect(x + from, y + row * 10, to - from, 9, next() < 0.5 ? '#e4dcd2' : '#f8f4ec')
        if (to < width) p.rect(x + to, y + row * 10, 1, 9, PALE.shade)
      }
      p.rect(x, y + row * 10 + 9, width, 1, PALE.shade)
    }
  } else {
    for (let spot = 0; spot < (width * height) / 90; spot++) p.rect(x + next() * (width - 5), y + next() * height, 2 + next() * 5, 1, next() < 0.5 ? '#e6dfd8' : '#f9f5f0')
  }
}

/** A band of moulding at the foot of each floor: it carries on the slab of the rooms beside it. */
function moulding(p: Pixels, width: number): void {
  p.rect(0, ROOM_PX, width, LEVEL_PX - ROOM_PX, PALE.light).rect(0, ROOM_PX + 2, width, 2, PALE.base).rect(0, ROOM_PX + 4, width, 1, PALE.shade).rect(0, LEVEL_PX - 1, width, 1, PALE.dark)
}

/** One floor of a front, on the left of the rooms. In the street it has the arch of the arcade. */
export function paintFace(kind: WallKind, isGround: boolean): Pixels {
  const p = new Pixels(FACE_PX, LEVEL_PX)
  p.rect(0, 0, FACE_PX, LEVEL_PX, PALE.base)
  courses(p, isGround && kind === 'plaster' ? 'stone' : kind, 0, 0, FACE_PX, ROOM_PX)
  // Light comes from the left; the shadow of the moulding above, then the thickness of the wall against the rooms.
  p.rect(0, 0, FACE_PX, 2, PALE.dark).rect(0, 2, FACE_PX, 1, PALE.shade)
  p.rect(0, 0, 2, ROOM_PX, PALE.light).rect(FACE_PX - 3, 0, 3, ROOM_PX, PALE.dark).rect(FACE_PX - 1, 0, 1, ROOM_PX, PALE.deep)
  if (isGround) {
    arch(p, 5, 7, 28, 51, PALE.light)
    arch(p, 8, 10, 22, 48, PALE.deep)
    p.rect(17, 6, 5, 6, PALE.light).rect(21, 7, 1, 5, PALE.dark).rect(3, 26, 6, 3, PALE.light).rect(29, 26, 6, 3, PALE.light).rect(3, 28, 6, 1, PALE.dark).rect(29, 28, 6, 1, PALE.dark)
    p.rect(3, 53, 6, 5, PALE.light).rect(29, 53, 6, 5, PALE.light)
  } else if (kind !== 'plaster') {
    for (let y = 1; y < ROOM_PX - 6; y += 12) p.rect(2, y + 2, y % 24 === 1 ? 7 : 4, 6, PALE.light).rect(2, y + 7, y % 24 === 1 ? 7 : 4, 1, PALE.shade)
  }
  moulding(p, FACE_PX)
  return p
}

/** Below ground the walls are rough stone. */
export function paintFoundation(): Pixels {
  const p = new Pixels(FACE_PX, LEVEL_PX)
  const next = random(14)
  const stone = tones('#8a7c6a')
  p.rect(0, 0, FACE_PX, LEVEL_PX, stone.dark)
  for (let row = 0; row < 5; row++) {
    for (let x = row % 2 ? -8 : 0; x < FACE_PX; x += 18) {
      const [from, to] = [Math.max(0, x), Math.min(FACE_PX, x + 17)]
      const tone = [stone.base, mix(stone.base, stone.light, 0.6), mix(stone.base, stone.dark, 0.4)][Math.floor(next() * 3)]
      p.rect(from, row * 13, to - from, 12, tone).rect(from, row * 13, to - from, 1, stone.light).rect(from, row * 13 + 11, to - from, 1, mix(stone.base, stone.dark, 0.7))
    }
  }
  return p.rect(FACE_PX - 2, 0, 2, LEVEL_PX, stone.deep)
}

/** A wall that nobody has looked after: plaster fallen from the bricks, long cracks, damp. `isLight`: what is left of it once cleaned. */
export function paintCracks(variant: number, isLight: boolean): Pixels {
  const p = new Pixels(FACE_PX, LEVEL_PX)
  const next = random(31 + variant * 7)
  const patches = variant === 0 ? [[-4, 26, 22, 30], [26, 2, 14, 16]] : variant === 1 ? [[17, 34, 24, 24], [-3, 3, 14, 20]] : [[1, 40, 34, 18], [24, 5, 14, 12]]
  for (const [x, y, width, height] of isLight ? patches.slice(1).map(([x, y, w, h]) => [x, y, w * 0.8, h * 0.7]) : patches) {
    for (let row = 0; row < height; row++) {
      const inset = Math.round((Math.abs(row - height / 2) / (height / 2)) ** 2 * width * 0.3 + next() * 2)
      const [left, right] = [Math.round(x + inset), Math.round(x + width - inset * 0.7)]
      p.rect(left, y + row, right - left, 1, row % 4 === 3 ? BRICK.dark : row % 8 < 3 ? BRICK.base : BRICK.light)
      if (row % 4 !== 3) for (let brick = (row % 8 < 3 ? 0 : 4) + left - (left % 8); brick < right; brick += 8) if (brick > left) p.dot(brick, y + row, BRICK.dark)
      p.dot(left - 1, y + row, '#5a4a40')
    }
  }
  const crack = (x: number, y: number, length: number) => {
    for (let step = 0; step < length; step++) {
      p.dot(x, y + step, '#4a3d38')
      if (step % 5 === 0) x += next() < 0.5 ? -1 : 1
      if (step % 9 === 4) p.dot(x + 1, y + step, '#4a3d38').dot(x + 2, y + step + 1, '#4a3d38')
    }
  }
  crack(variant === 1 ? 14 : 35, 4, isLight ? 12 : 30)
  if (isLight) return p
  crack(8, 28, 16)
  for (let drip = 0; drip < 5; drip++) p.rect(3 + next() * 32, 3, 2, 8 + next() * 22, '#3a322c30')
  return p
}

const WINDOW = { x: 13, y: 15, width: 13, height: 29 }

/** The window of a floor, from a black hole to flowers. `Face` gives the steps. */
export function paintFaceWindow(face: number): Pixels {
  const p = new Pixels(FACE_PX, LEVEL_PX)
  const { x, y, width, height } = WINDOW
  p.rect(x - 2, y - 3, width + 4, 2, '#f6efe0').rect(x - 2, y - 1, width + 4, 1, '#8b7d70').rect(x - 2, y + height, width + 4, 2, '#f6efe0').rect(x - 2, y + height + 2, width + 4, 1, '#8b7d70')
  if (face === 0) {
    p.rect(x, y, width, height, '#17100f').rect(x, y, width, 3, '#0c0808').line(x + 2, y + height - 1, x + width - 2, y + 9, '#4b382a', 2).rect(x + width - 1, y + 4, 1, 14, '#6a5340')
    // One shutter is left, on one hinge.
    p.polygon([[5, y + 5], [11, y + 2], [15, y + 27], [9, y + 30]], '#54685a').line(6, y + 9, 11, y + 7, '#3b4a40').line(8, y + 17, 13, y + 15, '#3b4a40').line(9, y + 24, 14, y + 22, '#3b4a40')
    return p
  }
  p.rect(x, y, width, height, '#efe6d2').rect(x + 1, y + 1, width - 2, height - 1, GLASS.dark)
  p.rect(x + 1, y + 1, width - 2, 11, GLASS.base).polygon([[x + 1, y + 1], [x + 7, y + 1], [x + 1, y + 12]], GLASS.light)
  p.rect(x + 6, y, 1, height, '#efe6d2').rect(x, y + 12, width, 1, '#efe6d2').rect(x, y + 21, width, 1, '#efe6d2')
  if (face < 3) return p
  for (const left of [x - 8, x + width + 1]) {
    p.rect(left, y - 1, 7, height + 1, SHUTTER.base).rect(left, y - 1, 1, height + 1, SHUTTER.light).rect(left + 6, y - 1, 1, height + 1, SHUTTER.dark).rect(left, y - 1, 7, 1, SHUTTER.rim)
    for (let slat = y + 2; slat < y + height - 1; slat += 3) if (slat !== y + 14) p.rect(left + 1, slat, 5, 1, SHUTTER.dark)
  }
  if (face < 4) return p
  p.rect(x - 5, y + height + 1, width + 10, 5, TERRACOTTA.base).rect(x - 5, y + height + 1, width + 10, 1, TERRACOTTA.rim).rect(x - 5, y + height + 5, width + 10, 1, TERRACOTTA.dark)
  const next = random(9)
  for (let leaf = 0; leaf < 34; leaf++) p.rect(x - 6 + next() * (width + 11), y + height - 5 + next() * 8, 2, 2, [LEAF.dark, LEAF.base, LEAF.light][leaf % 3])
  for (let flower = 0; flower < 13; flower++) p.rect(x - 6 + next() * (width + 11), y + height - 6 + next() * 8, 2, 2, ['#e8433a', '#ff7a6b', '#f7b6c0', '#e8433a'][flower % 4])
  return p
}

/** Panes with a lamp behind, for the night. */
export function paintLitPanes(): Pixels {
  const p = new Pixels(FACE_PX, LEVEL_PX)
  const { x, y, width, height } = WINDOW
  for (const [top, bottom] of [[1, 12], [13, 21], [22, height]]) for (const left of [1, 7]) p.rect(x + left, y + top, left === 1 ? 5 : width - 8, bottom - top, top === 1 ? '#ffe3a0' : LAMP)
  return p
}

/** The arcade of the ground floor over the rooms, two cells wide: only the corners of its arches, so that nothing is hidden. */
export function paintArcade(): Pixels {
  const p = new Pixels(2 * CELL_PX, 16)
  for (let x = 0; x < p.width; x++) {
    const away = Math.min(x, p.width - 1 - x)
    const drop = 2 + Math.round(11 * Math.max(0, 1 - away / 19) ** 2.4)
    p.rect(x, 0, 1, drop, PALE.base).rect(x, drop, 1, 1, PALE.dark).dot(x, drop - 1, PALE.light)
  }
  return p.rect(0, 0, p.width, 1, PALE.dark).rect(0, 13, 3, 2, PALE.light).rect(p.width - 3, 13, 3, 2, PALE.light).rect(30, 0, 5, 4, PALE.light).rect(34, 1, 1, 3, PALE.dark)
}

/** The arch of the ground floor: boards while in ruin, then a green door and its lantern. */
export function paintDoor(face: number, isNight: boolean): Pixels {
  const p = new Pixels(FACE_PX, LEVEL_PX)
  if (face === 0) {
    arch(p, 8, 10, 22, 48, DARK)
    for (const [y, tilt] of [[20, 2], [31, -2], [42, 1]]) p.line(7, y, 30, y + tilt, '#7a5d42', 4).line(7, y, 30, y + tilt, '#a08059')
    return p
  }
  arch(p, 8, 10, 22, 48, WALNUT.dark)
  arch(p, 10, 13, 18, 45, face >= 3 ? GREEN.base : WALNUT.base)
  const door = face >= 3 ? GREEN : WALNUT
  p.rect(19, 14, 1, 44, door.deep).rect(10, 24, 18, 1, door.deep)
  for (const x of [12, 21]) p.rect(x, 28, 5, 11, door.dark).rect(x, 28, 5, 1, door.light).rect(x, 43, 5, 11, door.dark).rect(x, 43, 5, 1, door.light)
  p.rect(17, 40, 1, 3, BRASS.light).rect(20, 40, 1, 3, BRASS.light)
  if (face < 2) return p
  p.as(isNight ? Surface.Lit : Surface.Wall, () => p.rect(13, 17, 12, 6, isNight ? LAMP : GLASS.base).rect(1, 30, 4, 6, isNight ? '#ffe9b4' : '#d8c48e'))
  p.rect(0, 28, 6, 2, STEEL.base).rect(1, 36, 4, 1, STEEL.base).rect(2, 26, 2, 2, STEEL.base)
  if (face < 4) return p
  // Two pots by the door.
  for (const x of [2, 31]) {
    p.rect(x, 52, 6, 6, TERRACOTTA.base).rect(x, 52, 6, 1, TERRACOTTA.rim).ellipse(x + 3, 47, 4, 5, LEAF.base).ellipse(x + 2, 45, 2, 3, LEAF.light)
    p.dot(x + 1, 45, '#ff7a6b').dot(x + 4, 48, '#ff7a6b').dot(x + 4, 44, '#f7b6c0')
  }
  return p
}

/** Ivy on the outer walls. Thick in ruin, a few stems after. */
export function paintWallIvy(variant: number): Pixels {
  const p = new Pixels(FACE_PX + 6, LEVEL_PX)
  const next = random(63 + variant * 11)
  const stems = [[[8, 64, 3, 0], [22, 64, 30, 6]], [[4, 64, 12, 0], [12, 40, 24, 22]], [[30, 64, 34, 18], [6, 64, 6, 34]]][variant]
  for (const [fromX, fromY, toX, toY] of stems) {
    p.line(fromX, fromY, toX, toY, '#4a3b26')
    for (let step = 0; step <= 1; step += 0.045) {
      const [x, y] = [fromX + (toX - fromX) * step, fromY + (toY - fromY) * step]
      const spread = 3 + (1 - step) * 7
      for (let leaf = 0; leaf < 2; leaf++) ivyLeaf(p, x + (next() - 0.5) * spread * 2, y + (next() - 0.5) * 6, next())
    }
  }
  return p
}

const IVY = ['#2f5a34', '#3f7340', '#52894a', '#6a9c52'] as const
export function ivyLeaf(p: Pixels, x: number, y: number, luck: number): void {
  const color = IVY[Math.floor(luck * 4)]
  p.rect(x, y, 3, 2, color).rect(x + 1, y + 2, 1, 1, color).dot(x, y, mix(color, '#dff0a8', 0.25))
}

/** Clothes on a line across a street, their pegs at the top. */
export function paintLinen(variant: number): Pixels {
  const pieces: readonly [width: number, height: number, color: Color, second: Color][] = [
    [18, 23, '#f4efe2', '#c9c2b0'], [17, 19, '#d9533f', '#a83a2c'], [12, 25, '#5c86a8', '#426583'], [20, 15, '#f0d28a', '#c9a659'], [9, 12, '#efe6d6', '#c2b69f'], [18, 21, '#f2b6ae', '#c98a84'],
  ]
  const [width, height, color, second] = pieces[variant]
  const p = new Pixels(width, height + 1)
  p.rect(0, 1, width, height, color).rect(0, height, width, 1, second).rect(width - 2, 1, 2, height, second)
  if (variant === 1) p.hole(0, 8, 3, 12).hole(14, 8, 3, 12)
  if (variant === 2) p.hole(5, 8, 2, 18)
  if (variant === 0 || variant === 3) for (let x = 3; x < width - 2; x += 4) p.rect(x, 2, 1, height - 2, mix(color, second, 0.45))
  if (variant === 5) p.rect(0, 6, width, 3, '#fdf3ea').rect(0, 13, width, 3, '#fdf3ea')
  return p.dot(1, 0, '#8a6238').dot(width - 2, 0, '#8a6238')
}

/* ---------- roofs ---------- */

const TILES_PX = 42

/** Rows of round tiles on the slope, darker towards the eaves of each row. */
function tileRows(p: Pixels, x: number, y: number, width: number, height: number, seed: number): void {
  const next = random(seed)
  for (let row = 0; row * 7 < height; row++) {
    const top = y + row * 7
    const tall = Math.min(7, height - row * 7)
    for (let column = 0; column < width; column += 8) {
      const color = TILE_COLORS[Math.floor(next() * TILE_COLORS.length)]
      const tone = mix(color, '#3a1c18', 0.12 * (row % 2))
      p.rect(x + column, top, 8, tall, tone).rect(x + column + 1, top, 2, tall, mix(tone, '#ffe0b4', 0.22)).rect(x + column + 7, top, 1, tall, mix(tone, '#2a1214', 0.42))
      p.rect(x + column, top + tall - 1, 6, 1, mix(tone, '#2a1214', 0.3))
    }
  }
}

const EAVE = { gutter: '#7a5a48', shadow: '#4a332a' }

/** One cell of a tiled roof. `hole`: tiles have fallen, the beams show and grass has taken their place. */
export function paintTiles(variant: number, isBroken: boolean): Pixels {
  const p = new Pixels(CELL_PX, TILES_PX)
  tileRows(p, 0, 3, CELL_PX, TILES_PX - 8, 40 + variant)
  p.rect(0, 0, CELL_PX, 4, TILE.light).rect(0, 0, CELL_PX, 1, TILE.rim).rect(0, 4, CELL_PX, 1, TILE.deep)
  for (let x = 7; x < CELL_PX; x += 16) p.rect(x, 0, 1, 4, TILE.dark)
  if (isBroken) {
    const next = random(77 + variant)
    const [left, top] = variant ? [6, 10] : [14, 17]
    for (let row = 0; row < 14; row++) p.rect(left + Math.round(next() * 3), top + row, 13 + Math.round(next() * 3), 1, '#2a1a16')
    p.rect(left, top + 4, 17, 2, '#6e4c34').rect(left, top + 10, 17, 2, '#5d3f2c').rect(left + 7, top, 2, 14, '#7a563a')
    for (const x of [left + 2, left + 6, left + 13]) p.line(x, top + 15, x + (next() < 0.5 ? -2 : 2), top + 7, LEAF.base).dot(x, top + 9, LEAF.light)
  }
  return p.rect(0, TILES_PX - 5, CELL_PX, 1, EAVE.shadow).rect(0, TILES_PX - 4, CELL_PX, 2, '#f3e7cf').rect(0, TILES_PX - 2, CELL_PX, 1, '#c9b491').rect(0, TILES_PX - 1, CELL_PX, 1, EAVE.shadow)
}

/** Its left end comes down over the front and the street. */
export function paintTilesEnd(): Pixels {
  const width = FACE_PX + EAVES_PX
  const p = new Pixels(width, TILES_PX)
  const slope = new Pixels(width, TILES_PX)
  tileRows(slope, 0, 3, 48, TILES_PX - 8, 51)
  for (let y = 0; y < TILES_PX - 5; y++) {
    const from = Math.round(width * Math.max(0, 1 - (y + 3) / (TILES_PX - 4)) ** 1.15)
    for (let x = Math.max(0, from); x < width; x++) {
      const i = (y * width + x) * 4
      if (slope.data[i + 3]) p.dot(x, y, `#${[0, 1, 2].map((c) => slope.data[i + c].toString(16).padStart(2, '0')).join('')}`)
    }
    p.rect(from, y, 3, 1, TILE.light).dot(from, y, TILE.rim)
  }
  return p.rect(2, TILES_PX - 5, width - 2, 1, EAVE.shadow).rect(1, TILES_PX - 4, width - 1, 2, '#f3e7cf').rect(2, TILES_PX - 2, width - 2, 1, '#c9b491').rect(3, TILES_PX - 1, width - 3, 1, EAVE.shadow)
}

const BALUSTRADE_PX = 36

function cornice(p: Pixels, x: number, y: number, width: number): void {
  p.rect(x, y, width, 3, PALE.light).rect(x, y + 3, width, 2, PALE.base).rect(x, y + 5, width, 1, PALE.dark).rect(x, y + 6, width, 5, PALE.shade)
  for (let bracket = x + 1; bracket + 4 <= x + width; bracket += 8) p.rect(bracket, y + 6, 4, 5, PALE.base).rect(bracket, y + 6, 1, 5, PALE.light).rect(bracket + 3, y + 6, 1, 5, PALE.dark)
  p.rect(x, y + 11, width, 1, PALE.deep)
}

function balusters(p: Pixels, x: number, y: number, width: number, height = 20): void {
  p.rect(x, y, width, 3, PALE.light).rect(x, y + 3, width, 1, PALE.dark).rect(x, y + height - 3, width, 3, PALE.base).rect(x, y + height - 1, width, 1, PALE.dark)
  for (let post = x + 2; post + 4 <= x + width; post += 8) p.rect(post, y + 4, 3, height - 7, PALE.base).rect(post - 1, y + 8, 5, 4, PALE.base).rect(post - 1, y + 8, 1, 4, PALE.light).rect(post + 3, y + 8, 1, 4, PALE.dark).rect(post, y + 4, 1, height - 7, PALE.light)
}

/** One cell of a terrace roof behind its balusters, in the color of the walls. */
export function paintBalustrade(): Pixels {
  const p = new Pixels(CELL_PX, BALUSTRADE_PX)
  balusters(p, 0, 4, CELL_PX)
  cornice(p, 0, 24, CELL_PX)
  return p
}

export function paintBalustradeEnd(): Pixels {
  const width = FACE_PX + EAVES_PX
  const p = new Pixels(width, BALUSTRADE_PX + 22)
  balusters(p, 12, 26, width - 12)
  p.rect(6, 22, 12, 24, PALE.base).rect(6, 22, 2, 24, PALE.light).rect(15, 22, 3, 24, PALE.dark).rect(4, 20, 16, 3, PALE.light).rect(4, 22, 16, 1, PALE.dark)
  // An urn at the corner.
  p.rect(9, 17, 6, 3, PALE.base).ellipse(12, 12, 6, 5, PALE.base).rect(7, 9, 3, 6, PALE.light).rect(5, 6, 14, 2, PALE.light).rect(10, 2, 4, 4, PALE.base).rect(11, 0, 2, 2, PALE.light)
  cornice(p, 0, 46, width)
  return p
}

/** People of stone who look at the street from the terrace. */
export function paintStatue(variant: number): Pixels {
  const p = new Pixels(20, 58)
  p.rect(3, 46, 14, 12, PALE.base).rect(3, 46, 14, 2, PALE.light).rect(14, 48, 3, 10, PALE.dark)
  p.polygon([[7, 18], [13, 18], [16, 46], [4, 46]], PALE.base).polygon([[7, 18], [9, 18], [8, 46], [4, 46]], PALE.light).line(12, 24, 14, 45, PALE.dark).line(10, 26, 10, 45, PALE.shade)
  p.ellipse(10, 12, 3.4, 4.2, PALE.base).rect(7, 9, 2, 5, PALE.light)
  if (variant === 0) p.line(12, 20, 17, 8, PALE.base, 2).rect(15, 3, 4, 5, PALE.light).line(7, 21, 4, 31, PALE.shade, 2)
  else p.line(7, 20, 3, 27, PALE.light, 2).line(3, 27, 9, 31, PALE.base, 2).rect(1, 4, 1, 42, PALE.shade).rect(0, 2, 3, 3, PALE.light)
  return p
}

/* ---------- crowns ---------- */

export interface PaintedCrown {
  /** In pale greys, to be colored like the walls. */
  wall: Pixels
  /** Tiles, copper, bells: laid over it. */
  detail: Pixels
}

const paintCrownOf: Record<CrownName, (crown: PaintedCrown, width: number, height: number, isNight: boolean) => void> = {
  skylight: paintSkylightHall,
  altana: paintAltana,
  spire: paintSpire,
  clock: paintClockAttic,
  loggia: paintLoggia,
  belfry: paintBelfry,
}

export function paintCrown(name: CrownName, isNight: boolean): PaintedCrown {
  const { width, height } = CROWNS[name]
  const crown = { wall: new Pixels(width, height), detail: new Pixels(width, height) }
  paintCrownOf[name](crown, width, height, isNight)
  return crown
}

/** Only what shines. */
export function shining(pixels: Pixels): Pixels {
  const lit = new Pixels(pixels.width, pixels.height)
  for (let index = 0; index < pixels.surfaces.length; index++) if (pixels.surfaces[index] === Surface.Lit) lit.data.set(pixels.data.subarray(index * 4, index * 4 + 4), index * 4)
  return lit
}

const lamps = (p: Pixels, isNight: boolean, paint: (color: (day: Color, night: Color) => Color) => void) => p.as(isNight ? Surface.Lit : Surface.Wall, () => paint((day, night) => (isNight ? night : day)))

/** A tiled roof seen from the front, narrower at its ridge. */
export function smallRoof(p: Pixels, x: number, y: number, width: number, height: number, run: number, seed: number): void {
  const slope = new Pixels(width, height)
  tileRows(slope, 0, 2, width, height - 2, seed)
  for (let row = 0; row < height; row++) {
    const inset = Math.round(run * (1 - (row + 1) / height))
    for (let column = inset; column < width - inset; column++) {
      const i = (row * width + column) * 4
      if (slope.data[i + 3]) p.dot(x + column, y + row, `#${[0, 1, 2].map((c) => slope.data[i + c].toString(16).padStart(2, '0')).join('')}`)
    }
    p.rect(x + inset, y + row, 3, 1, TILE.rim).rect(x + width - inset - 3, y + row, 3, 1, TILE.dark)
  }
  p.rect(x + run, y - 1, width - run * 2, 3, TILE.light).rect(x + run, y - 1, width - run * 2, 1, TILE.rim)
  p.rect(x - 2, y + height, width + 4, 2, '#f3e7cf').rect(x - 2, y + height + 2, width + 4, 1, EAVE.shadow)
}

function paintSkylightHall({ wall, detail }: PaintedCrown, width: number, height: number, isNight: boolean): void {
  const foot = height - 36
  const hall = { x: 40, width: width - 80, top: foot - 54 }
  wall.rect(hall.x, hall.top, hall.width, 54 + 36, PALE.base)
  courses(wall, 'brick', hall.x, hall.top, hall.width, 54)
  smallRoof(detail, hall.x - 14, hall.top - 26, hall.width + 28, 24, 26, 91)
  for (let x = hall.x + 14; x + 40 <= hall.x + hall.width - 8; x += 50) {
    arch(wall, x - 3, hall.top + 5, 40, 46, PALE.light)
    // A few halls work at night.
    const isLit = isNight && [2, 3, 7, 11, 12].includes(Math.floor((x - hall.x) / 50))
    lamps(detail, isLit, (color) => arch(detail, x, hall.top + 8, 34, 40, color('#8fb4b8', '#f6bf62')))
    if (!isNight) detail.polygon([[x + 4, hall.top + 40], [x + 4, hall.top + 22], [x + 16, hall.top + 10], [x + 22, hall.top + 10]], '#b9d3d2')
    for (const bar of [8, 16, 25]) detail.rect(x + bar, hall.top + 8, 1, 40, STEEL.base)
    detail.rect(x, hall.top + 24, 34, 1, STEEL.base).rect(x, hall.top + 36, 34, 1, STEEL.base)
  }
  // The cupola in the middle, and its cock.
  const middle = width / 2
  const base = hall.top - 24
  wall.rect(middle - 44, base - 26, 88, 32, PALE.base).rect(middle - 44, base - 26, 4, 32, PALE.light).rect(middle + 36, base - 26, 8, 32, PALE.dark).rect(middle - 50, base - 30, 100, 5, PALE.light).rect(middle - 50, base - 26, 100, 1, PALE.dark)
  for (const x of [middle - 34, middle - 10, middle + 14]) lamps(detail, isNight, (color) => arch(detail, x, base - 21, 20, 24, color('#8fb4b8', '#ffd079')))
  dome(detail, middle, base - 30, 42, 30)
  detail.rect(middle - 1, base - 86, 2, 28, STEEL.base).rect(middle - 12, base - 76, 24, 1, STEEL.base)
  detail.ellipse(middle, base - 84, 5, 4, BRASS.base).polygon([[middle + 3, base - 84], [middle + 12, base - 92], [middle + 11, base - 82]], BRASS.light).rect(middle - 7, base - 91, 4, 6, BRASS.light).dot(middle - 8, base - 89, '#d8432f')
}

/** Copper turned green, lit from the left. */
function dome(p: Pixels, middle: number, foot: number, radius: number, height: number): void {
  for (let row = 0; row < height; row++) {
    const half = Math.round(Math.sqrt(1 - (row / height) ** 2) * radius)
    const y = foot - row - 1
    p.rect(middle - half, y, half * 2, 1, COPPER_GREEN.base).rect(middle - half, y, Math.round(half * 0.55), 1, COPPER_GREEN.light).rect(middle + Math.round(half * 0.5), y, half - Math.round(half * 0.5), 1, COPPER_GREEN.dark)
    for (const rib of [-0.6, -0.2, 0.2, 0.6]) p.dot(middle + half * rib, y, COPPER_GREEN.deep)
  }
  p.rect(middle - radius - 3, foot - 1, radius * 2 + 6, 2, COPPER_GREEN.rim)
}

function paintAltana({ wall, detail }: PaintedCrown, width: number, height: number, isNight: boolean): void {
  // Two chimneys of Venice, wider at the top.
  for (const x of [26, width - 60]) {
    const top = height - 150
    wall.rect(x + 6, top + 26, 22, 124, PALE.base).rect(x + 6, top + 26, 4, 124, PALE.light).rect(x + 22, top + 26, 6, 124, PALE.dark)
    wall.polygon([[x, top], [x + 34, top], [x + 28, top + 28], [x + 6, top + 28]], PALE.base).polygon([[x, top], [x + 7, top], [x + 11, top + 28], [x + 6, top + 28]], PALE.light).polygon([[x + 27, top], [x + 34, top], [x + 28, top + 28], [x + 23, top + 28]], PALE.dark)
    detail.rect(x - 1, top - 4, 36, 4, TILE.base).rect(x - 1, top - 4, 36, 1, TILE.rim).rect(x + 4, top + 32, 26, 3, TILE.dark)
  }
  const floor = height - 62
  const [left, right] = [92, width - 92]
  // It stands on a room of the attic, not in the air.
  const attic = { x: left + 10, width: right - left - 20, y: floor + 6 }
  wall.rect(attic.x, attic.y, attic.width, height - attic.y, PALE.base).rect(attic.x, attic.y, 4, height - attic.y, PALE.light).rect(attic.x + attic.width - 10, attic.y, 10, height - attic.y, PALE.dark).rect(attic.x, attic.y, attic.width, 3, PALE.dark)
  for (let index = 0; index < 4; index++) {
    const x = Math.round(attic.x + ((index + 0.5) * attic.width) / 4) - 11
    wall.rect(x - 3, attic.y + 11, 28, 34, PALE.light)
    lamps(detail, isNight && index % 3 === 0, (color) => detail.rect(x, attic.y + 14, 22, 28, color('#7fa3a8', '#ffd079')))
    detail.rect(x + 10, attic.y + 14, 2, 28, '#f3e7cf').rect(x, attic.y + 27, 22, 1, '#f3e7cf')
    for (const side of [x - 12, x + 25]) detail.rect(side, attic.y + 12, 9, 32, SHUTTER.base).rect(side, attic.y + 12, 1, 32, SHUTTER.light)
  }
  for (const x of [left - 2, right - 2]) detail.rect(x, floor, 4, 62, OAK.dark).rect(x, floor, 1, 62, OAK.base)
  detail.rect(left - 6, floor, right - left + 12, 5, OAK.light).rect(left - 6, floor, right - left + 12, 1, OAK.rim).rect(left - 6, floor + 5, right - left + 12, 1, OAK.deep)
  // Its rail, then the pergola and its vine.
  detail.rect(left - 4, floor - 22, right - left + 8, 2, OAK.light)
  for (let x = left - 4; x < right + 4; x += 8) detail.rect(x, floor - 20, 1, 20, OAK.base)
  const top = floor - 76
  for (const x of [left, left + 78, right - 82, right - 4]) detail.rect(x, top, 4, 76, OAK.base).rect(x, top, 1, 76, OAK.rim)
  detail.rect(left - 10, top - 4, right - left + 20, 4, OAK.light).rect(left - 10, top - 4, right - left + 20, 1, OAK.rim)
  for (let x = left - 6; x < right + 8; x += 12) detail.rect(x, top - 9, 3, 6, OAK.base)
  const next = random(12)
  for (let leaf = 0; leaf < 620; leaf++) {
    const x = left - 12 + next() * (right - left + 24)
    const hang = Math.max(4, 26 * Math.abs(Math.sin(x / 19)) + (x < left + 26 ? 26 : 0))
    detail.rect(x, top - 12 + next() * hang, 3, 2, ['#3f7340', '#52894a', '#6a9c52', '#83b45c'][Math.floor(next() * 4)])
  }
  for (let bunch = 0; bunch < 12; bunch++) detail.ellipse(left + 8 + bunch * 19, top + 8 + (bunch % 3) * 5, 3, 4, '#7a3c66')
  lamps(detail, isNight, (color) => {
    for (let x = left + 14; x < right - 6; x += 26) detail.rect(x, top + 24 + ((x >> 3) % 3), 4, 5, color('#efe2b8', '#ffe3a0'))
  })
  detail.line(left + 2, top + 20, right - 2, top + 20, '#4a3b30')
  for (const x of [left + 16, left + 34, right - 60, right - 34]) detail.rect(x, floor - 9, 12, 9, TERRACOTTA.base).rect(x, floor - 9, 12, 1, TERRACOTTA.rim).ellipse(x + 6, floor - 15, 8, 8, LEAF.base).ellipse(x + 4, floor - 17, 4, 4, LEAF.light)
  for (const x of [left + 18, left + 40, right - 56, right - 30]) detail.rect(x, floor - 17, 3, 3, '#e8433a').rect(x + 5, floor - 20, 3, 3, '#f7b6c0')
}

function paintSpire({ wall, detail }: PaintedCrown, width: number, height: number, isNight: boolean): void {
  const middle = width / 2
  cornice(wall, 0, height - 14, width)
  wall.rect(0, height - 2, width, 2, PALE.deep)
  // The bells ring behind three arches.
  const bells = { left: 26, width: width - 52, top: height - 134 }
  wall.rect(bells.left, bells.top, bells.width, 120, PALE.base)
  courses(wall, 'stone', bells.left, bells.top, bells.width, 120)
  wall.rect(bells.left, bells.top, 5, 120, PALE.light).rect(bells.left + bells.width - 12, bells.top, 12, 120, PALE.dark)
  for (const [index, x] of [bells.left + 30, middle - 50, bells.left + bells.width - 130].entries()) {
    arch(wall, x - 7, bells.top + 8, 114, 112, PALE.light)
    arch(wall, x - 1, bells.top + 14, 102, 106, PALE.dark)
    arch(detail, x + 2, bells.top + 17, 96, 103, '#3a2c2a')
    arch(detail, x + 14, bells.top + 30, 72, 60, '#574340')
    const size = index === 1 ? 1.25 : 1
    lamps(detail, isNight, (color) => arch(detail, x + 22, bells.top + 40, 56, 52, color('#6b534b', '#c98a3e')))
    bell(detail, x + 50, bells.top + 26, size)
    balusters(wall, x + 2, bells.top + 98, 96, 22)
    wall.rect(x + 2, bells.top + 97, 96, 1, PALE.deep)
    // Cut out of what is behind: the balusters stand in front.
    for (let y = bells.top + 98; y < bells.top + 120; y++) for (let column = x + 2; column < x + 98; column++) if (wall.data[(y * width + column) * 4 + 3] && wall.data[(y * width + column) * 4] > 0xb0) detail.hole(column, y, 1, 1)
  }
  cornice(wall, 12, bells.top - 12, width - 24)
  const attic = bells.top - 46
  wall.rect(60, attic, width - 120, 34, PALE.base).rect(60, attic, 5, 34, PALE.light).rect(width - 72, attic, 12, 34, PALE.dark)
  courses(wall, 'brick', 65, attic, width - 137, 34)
  for (let x = 77; x + 28 < width - 72; x += 46) wall.rect(x, attic + 7, 28, 20, PALE.light).rect(x + 2, attic + 9, 24, 16, PALE.shade)
  wall.rect(50, attic - 6, width - 100, 6, PALE.light).rect(50, attic - 1, width - 100, 1, PALE.deep)
  // Copper sheets, up to the golden angel.
  const [foot, tip] = [attic - 6, 34]
  for (let y = tip; y < foot; y++) {
    const half = ((y - tip) / (foot - tip)) * (width / 2 - 74) + 3
    detail.rect(middle - half, y, half * 2, 1, COPPER_GREEN.base).rect(middle - half, y, half * 0.62, 1, COPPER_GREEN.light).rect(middle + half * 0.42, y, half * 0.58, 1, COPPER_GREEN.dark)
    for (const rib of [-0.62, -0.2, 0.42]) detail.rect(middle + half * rib, y, 1, 1, rib < 0 ? COPPER_GREEN.rim : COPPER_GREEN.deep)
    if ((y - tip) % 17 === 16) detail.rect(middle - half, y, half * 2, 1, mix(COPPER_GREEN.base, COPPER_GREEN.deep, 0.5))
  }
  lamps(detail, isNight, (color) => detail.rect(middle - 7, foot - 26, 14, 16, color('#3a5548', '#ffd079')))
  detail.polygon([[middle - 11, foot - 26], [middle, foot - 38], [middle + 11, foot - 26]], COPPER_GREEN.rim).rect(middle, foot - 26, 1, 16, COPPER_GREEN.deep)
  detail.ellipse(middle, 32, 6, 6, BRASS.light).ellipse(middle - 2, 30, 2, 2, BRASS.rim).polygon([[middle - 5, 27], [middle, 12], [middle + 5, 27]], BRASS.light).ellipse(middle, 9, 3, 3, BRASS.rim)
  detail.polygon([[middle - 3, 14], [middle - 15, 6], [middle - 10, 20]], BRASS.rim).polygon([[middle + 3, 14], [middle + 15, 6], [middle + 10, 20]], BRASS.base)
}

function bell(p: Pixels, middle: number, top: number, size: number): void {
  p.rect(middle - 26, top - 4, 52, 5, WALNUT.base).rect(middle - 26, top - 4, 52, 1, WALNUT.rim).rect(middle - 2, top, 4, 6, STEEL.base)
  for (let row = 0; row < 34 * size; row++) {
    const share = row / (34 * size)
    const half = Math.round((7 + 6 * share + 10 * share ** 5) * size)
    p.rect(middle - half, top + 5 + row, half * 2, 1, BRASS.base).rect(middle - half, top + 5 + row, Math.round(half * 0.6), 1, BRASS.light).rect(middle + Math.round(half * 0.5), top + 5 + row, half - Math.round(half * 0.5), 1, BRASS.dark)
  }
  const foot = top + 5 + Math.round(34 * size)
  p.rect(middle - 24 * size, foot - 8, 47 * size, 1, BRASS.dark).ellipse(middle, foot + 2, 4, 4, BRASS.deep)
}

const DIAL_PX = 25

function paintClockAttic({ wall, detail }: PaintedCrown, width: number, height: number, isNight: boolean): void {
  const middle = width / 2
  const attic = { left: middle - 150, width: 300, top: height - 122 }
  wall.rect(attic.left, attic.top, attic.width, 122, PALE.base).rect(attic.left, attic.top, 4, 122, PALE.light).rect(attic.left + attic.width - 8, attic.top, 8, 122, PALE.dark)
  courses(wall, 'plaster', attic.left + 4, attic.top, attic.width - 12, 122)
  // Scrolls on both sides.
  for (let row = 0; row < 64; row++) {
    const out = Math.round(46 * (row / 64) ** 2.2)
    wall.rect(attic.left - out, height - 100 + row, out, 1, PALE.base).rect(attic.left - out, height - 100 + row, 3, 1, PALE.light).rect(attic.left + attic.width, height - 100 + row, out, 1, PALE.shade).rect(attic.left + attic.width + out - 3, height - 100 + row, 3, 1, PALE.dark)
  }
  wall.ellipse(attic.left - 34, height - 46, 11, 11, PALE.light).ellipse(attic.left - 34, height - 46, 6, 6, PALE.shade).ellipse(attic.left + attic.width + 34, height - 46, 11, 11, PALE.base).ellipse(attic.left + attic.width + 34, height - 46, 6, 6, PALE.dark)
  for (const x of [attic.left + 10, attic.left + 92, attic.left + 192, attic.left + 274]) wall.rect(x, attic.top + 6, 14, 116, PALE.light).rect(x + 11, attic.top + 6, 3, 116, PALE.shade).rect(x - 2, attic.top + 6, 18, 5, PALE.light).rect(x - 2, attic.top + 11, 18, 1, PALE.dark)
  for (const x of [attic.left + 40, attic.left + 222]) {
    arch(wall, x - 4, attic.top + 22, 46, 74, PALE.light)
    lamps(detail, isNight, (color) => arch(detail, x, attic.top + 26, 38, 66, color('#7d9da2', LAMP)))
    detail.rect(x + 18, attic.top + 26, 2, 66, '#efe6d2').rect(x, attic.top + 50, 38, 2, '#efe6d2')
    for (const left of [x - 14, x + 38]) {
      detail.rect(left, attic.top + 36, 14, 56, SHUTTER.base).rect(left, attic.top + 36, 2, 56, SHUTTER.light).rect(left + 12, attic.top + 36, 2, 56, SHUTTER.dark)
      for (let y = attic.top + 40; y < attic.top + 90; y += 4) detail.rect(left + 2, y, 10, 1, SHUTTER.dark)
    }
  }
  const [{ x, y }, radius] = [CLOCK, DIAL_PX]
  wall.ellipse(x, y, radius + 9, radius + 9, PALE.light).ellipse(x, y, radius + 6, radius + 6, PALE.shade)
  detail.ellipse(x, y, radius + 3, radius + 3, BRASS.base)
  lamps(detail, isNight, (color) => detail.ellipse(x, y, radius, radius, color('#fbf3df', '#fff0c4')))
  for (let hour = 0; hour < 12; hour++) {
    const angle = (hour / 12) * Math.PI * 2
    detail.rect(x + Math.sin(angle) * (radius - 4) - 1, y - Math.cos(angle) * (radius - 4) - 1, hour % 3 ? 1 : 3, hour % 3 ? 2 : 3, '#5a3a24')
  }
  // The pediment, the coat of arms, the flag.
  wall.rect(attic.left - 10, attic.top - 6, attic.width + 20, 6, PALE.light).rect(attic.left - 10, attic.top - 1, attic.width + 20, 1, PALE.deep)
  wall.polygon([[attic.left - 10, attic.top - 6], [middle, attic.top - 46], [attic.left + attic.width + 10, attic.top - 6]], PALE.light)
  wall.polygon([[attic.left + 14, attic.top - 9], [middle, attic.top - 39], [attic.left + attic.width - 14, attic.top - 9]], PALE.shade)
  detail.polygon([[middle - 10, attic.top - 30], [middle + 10, attic.top - 30], [middle + 8, attic.top - 16], [middle, attic.top - 10], [middle - 8, attic.top - 16]], BRASS.light).rect(middle - 6, attic.top - 27, 6, 12, '#b8392f').rect(middle, attic.top - 27, 6, 12, '#f3e7cd')
  detail.rect(middle - 1, 0, 2, attic.top - 44, '#efe6d2').ellipse(middle, 1, 2, 2, BRASS.rim)
}

function paintLoggia({ wall, detail }: PaintedCrown, width: number, height: number, isNight: boolean): void {
  const foot = height - 34
  const top = foot - 66
  const [left, right] = [18, width - 18]
  detail.rect(left, top, right - left, 66, '#5b463c').rect(left, top, right - left, 12, '#43322c')
  wall.rect(left, foot, right - left, 34, PALE.base)
  smallRoof(detail, 0, top - 32, width, 28, 30, 37)
  const bays = 11
  const bay = (right - left) / bays
  for (let index = 0; index < bays; index++) {
    const x = Math.round(left + index * bay)
    const span = Math.round(left + (index + 1) * bay) - x
    // Wall around an arch, cut in the gallery.
    const mask = new Pixels(span, 66)
    mask.rect(0, 0, span, 66, PALE.base).rect(0, 0, span, 3, PALE.light)
    arch(mask, 4, 7, span - 8, 60, PALE.light)
    archHole(mask, 7, 11, span - 14, 55)
    wall.draw(mask, x, top)
    for (let row = 0; row < 66; row++) for (let column = 0; column < span; column++) if (mask.data[(row * span + column) * 4 + 3]) detail.hole(x + column, top + row, 1, 1)
    lamps(detail, isNight, (color) => detail.ellipse(x + span / 2, top + 22, 3, 4, color('#e8d9ae', '#ffe3a0')))
    detail.rect(x + span / 2 - 1, top + 11, 1, 7, STEEL.base)
    if (index % 3 === 1) detail.rect(x + 14, top + 34, 13, 20, '#7a5f4e').rect(x + 14, top + 34, 13, 1, '#a58a70')
    if (index % 4 === 2) detail.rect(x + span - 30, top + 38, 12, 9, TERRACOTTA.base).ellipse(x + span - 24, top + 32, 8, 8, LEAF.base).ellipse(x + span - 26, top + 30, 4, 4, LEAF.light)
  }
  // The columns, and a parapet with its balusters.
  for (let index = 0; index <= bays; index++) {
    const x = Math.round(left + index * bay) - 4
    wall.rect(x, top + 26, 8, 40, PALE.light).rect(x + 6, top + 26, 2, 40, PALE.dark).rect(x - 2, top + 24, 12, 3, PALE.light).rect(x - 2, top + 27, 12, 1, PALE.dark)
  }
  balusters(wall, left, foot - 16, right - left, 18)
  for (let y = foot - 16; y < foot + 2; y++) for (let x = left; x < right; x++) if (wall.data[(y * width + x) * 4 + 3]) detail.hole(x, y, 1, 1)
}

function paintBelfry({ wall, detail }: PaintedCrown, width: number, height: number, isNight: boolean): void {
  const middle = width / 2
  const top = height - 146
  wall.rect(20, top, width - 40, 146, PALE.base).rect(20, top, 5, 146, PALE.light).rect(width - 32, top, 12, 146, PALE.dark)
  courses(wall, 'plaster', 25, top, width - 57, 146)
  wall.rect(12, top - 6, width - 24, 6, PALE.light).rect(12, top - 1, width - 24, 1, PALE.deep).rect(14, top + 78, width - 28, 5, PALE.light).rect(14, top + 83, width - 28, 1, PALE.dark)
  arch(wall, middle - 32, top + 6, 64, 70, PALE.light)
  arch(detail, middle - 26, top + 12, 52, 64, '#4a3835')
  lamps(detail, isNight, (color) => arch(detail, middle - 18, top + 26, 36, 50, color('#66504a', '#c98a3e')))
  bell(detail, middle, top + 22, 0.95)
  arch(wall, middle - 12, top + 92, 24, 30, PALE.light)
  lamps(detail, isNight, (color) => arch(detail, middle - 8, top + 96, 16, 24, color('#7d9da2', LAMP)))
  // A cap of tiles, a cross.
  const tip = top - 68
  smallRoof(detail, 8, tip, width - 16, 62, (width - 16) / 2 - 5, 23)
  detail.rect(middle - 1, tip - 20, 3, 20, STEEL.base).rect(middle - 7, tip - 15, 15, 3, STEEL.base).ellipse(middle, tip, 4, 4, BRASS.light)
}

/** The same picture for the far view, one pixel for a square of them. */
export function reduced(picture: Pixels, step: number): Pixels {
  const small = new Pixels(Math.ceil(picture.width / step), Math.ceil(picture.height / step))
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      const sum = [0, 0, 0, 0]
      for (let row = y * step; row < (y + 1) * step; row++) {
        for (let column = x * step; column < (x + 1) * step; column++) {
          if (row >= picture.height || column >= picture.width) continue
          const i = (row * picture.width + column) * 4
          const opacity = picture.data[i + 3] / 255
          for (let channel = 0; channel < 3; channel++) sum[channel] += picture.data[i + channel] * opacity
          sum[3] += opacity
        }
      }
      const share = sum[3] / (step * step)
      if (share < 0.3) continue
      const i = (y * small.width + x) * 4
      for (let channel = 0; channel < 3; channel++) small.data[i + channel] = sum[channel] / sum[3]
      small.data[i + 3] = share > 0.55 ? 255 : 150
    }
  }
  return small
}
