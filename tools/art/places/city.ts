import { random } from '../engine.ts'
import type { InkPixels, NewPicture, Pictures } from './inkPixels.ts'
import { neonGlow, neonTubes, neonWidth, type NeonText } from './neon.ts'
import { paintHeavens } from './sky.ts'
import { beam, bus, crown, halos, scooter, sedan, van } from './street.ts'

type Next = () => number

/* ------------------------------ Skyline ------------------------------ */

interface Skyline {
  ink: 'far' | 'mid' | 'near'
  width: number
  height: number
  /** Lowest roof, in pixels from the ground. */
  lowest: number
  building: [narrowest: number, widest: number]
  /** Distance between two windows. */
  pitch: number
  litShare: number
  seed: number
}

const SKYLINES: Skyline[] = [
  { ink: 'far', width: 1400, height: 700, lowest: 300, building: [30, 66], pitch: 4, litShare: 0.19, seed: 5 },
  { ink: 'mid', width: 1520, height: 580, lowest: 170, building: [44, 92], pitch: 6, litShare: 0.22, seed: 17 },
  { ink: 'near', width: 1640, height: 400, lowest: 84, building: [60, 124], pitch: 9, litShare: 0.2, seed: 29 },
]
const LIT_HABITS = ['Early', 'Early', 'Middle', 'Middle', 'Middle', 'Late', 'Late', 'Owl']

function litWindow(next: Next): string {
  return LIT_HABITS[Math.floor(next() * LIT_HABITS.length)]
}

/** One building seen from a corner: a face in the light, a face in the shade. */
function tower(p: InkPixels, x: number, top: number, width: number, { ink, pitch, litShare }: Skyline, next: Next): void {
  const base = p.height
  const face = Math.round(width * (0.52 + next() * 0.2))
  const block = (left: number, y: number, blockWidth: number, blockHeight: number, faceWidth: number) => {
    p.rect(left, y, blockWidth, blockHeight, `${ink}Shade`).rect(left, y, faceWidth, blockHeight, `${ink}Face`)
    p.rect(left, y, faceWidth, 1, `${ink}Edge`).rect(left, y, 1, blockHeight, `${ink}Edge`)
  }
  const crownStyle = next()
  const center = x + face
  if (crownStyle < 0.2) {
    block(x + width * 0.16, top - pitch * 5, width * 0.66, pitch * 5 + 1, face * 0.62)
    block(x + width * 0.32, top - pitch * 8, width * 0.36, pitch * 3 + 1, face * 0.34)
  } else if (crownStyle < 0.34) {
    p.polygon([[x + 2, top], [center, top - pitch * 5], [center, top]], `${ink}Face`).polygon([[center, top - pitch * 5], [x + width - 2, top], [center, top]], `${ink}Shade`)
    p.rect(center, top - pitch * 9, 1, pitch * 4, `${ink}Edge`)
  } else if (crownStyle < 0.5) {
    block(x + width * 0.3, top - pitch * 2, width * 0.34, pitch * 2, width * 0.2)
    p.rect(x + width * 0.46, top - pitch * 8, pitch > 6 ? 2 : 1, pitch * 6, `${ink}Shade`).rect(x + width * 0.46, top - pitch * 8 - 2, 2, 2, 'beacon')
  } else if (crownStyle < 0.72) {
    p.rect(x + width * 0.18, top - pitch * 1.4, width * 0.24, pitch * 1.4, `${ink}Shade`).rect(x + width * 0.62, top - pitch, width * 0.2, pitch, `${ink}Shade`)
  }
  block(x, top, width, base - top, face)

  const facade = next()
  const paneWidth = Math.max(1, Math.round(pitch * 0.42))
  const paneHeight = Math.max(2, Math.round(pitch * 0.62))
  const step = paneWidth + (facade < 0.45 ? 1 : Math.round(pitch * 0.5))
  if (facade > 0.8) for (let column = x + 2; column < x + width; column += pitch * 2) p.rect(column, top + 1, 1, base - top, column < center ? `${ink}Edge` : `${ink}GlassShade`)
  for (let y = top + pitch; y < base; y += pitch * 1.5) {
    const isOffice = next() < 0.055
    if (facade > 0.7) {
      p.rect(x + 3, y, face - 5, paneHeight, `${ink}Glass`).rect(center + 2, y, width - face - 4, paneHeight, `${ink}GlassShade`)
    }
    for (let column = x + 3; column < x + width - paneWidth - 1; column += step) {
      if (Math.abs(column + paneWidth - center) < 2) continue
      const isInLight = column < center
      if (isOffice) p.rect(column, y, paneWidth, paneHeight, `${ink}Office`)
      else if (next() < litShare * (isInLight ? 1 : 0.65)) p.rect(column, y, paneWidth, paneHeight, `${ink}${litWindow(next)}`)
      else if (facade <= 0.7) p.rect(column, y, paneWidth, paneHeight, `${ink}${isInLight ? 'Glass' : 'GlassShade'}`)
    }
  }
  if (ink === 'near' && next() < 0.6) {
    p.rect(x + 8, top - 7, 14, 7, 'nearRoof').rect(x + 8, top - 7, 14, 1, 'nearEdge').rect(x + width * 0.6, top - 4, 18, 4, 'nearRoof')
  }
}

/** A row of buildings that repeats sideways without a seam. */
function skyline(picture: NewPicture, line: Skyline): InkPixels {
  const p = picture(line.width, line.height)
  const next = random(line.seed)
  const highest = line.height - line.pitch * 10
  for (let x = 0; x < line.width;) {
    const left = line.width - x
    const wanted = Math.round(line.building[0] + next() * (line.building[1] - line.building[0]))
    const width = left < line.building[0] * 1.8 ? left : Math.min(left, wanted)
    const height = line.lowest + next() ** 1.8 * (highest - line.lowest)
    tower(p, x, Math.round(line.height - height), width, line, next)
    x += width + (next() < 0.35 && left > 160 ? Math.round(next() * 22) : 0)
  }
  return p
}

/* ------------------------------ Neighbours ------------------------------ */

const STOREY = 48
const BODY_STOREYS = 4

/** A window with its frame and its sill. In the evening some light up, and somebody stands in a few of them. */
function pane(p: InkPixels, x: number, y: number, width: number, height: number, isInLight: boolean, trim: string, next: Next): void {
  const luck = next()
  const isLit = luck < (isInLight ? 0.5 : 0.36)
  if (!isLit) {
    p.rect(x, y, width, height, isInLight ? 'pane' : 'paneShade').rect(x, y, width, 4, 'paneTop')
  } else {
    const habit = luck < 0.14 ? 'paneEarly' : luck < 0.32 ? 'paneMiddle' : luck < 0.42 ? 'paneLate' : 'paneOwl'
    p.rect(x, y, width, height, habit)
    const scene = next()
    if (habit === 'paneMiddle' && scene < 0.3) {
      const person = x + 3 + Math.round(next() * (width - 9))
      p.rect(person, y + height - 11, 5, 11, 'paneFigure').rect(person + 1, y + height - 16, 3, 4, 'paneFigure')
    } else if (habit === 'paneMiddle' && scene < 0.75) {
      p.rect(x, y, 3, height, 'paneBlind').rect(x + width - 3, y, 3, height, 'paneBlind')
    }
    if (scene > 0.55) p.rect(x, y, width, 5, 'paneBlind')
  }
  p.rect(x + width / 2, y, 1, height, isInLight ? 'paneFrame' : 'paneShade').rect(x, y + height * 0.45, width, 1, isInLight ? 'paneFrame' : 'paneShade')
  p.rect(x - 1, y + height, width + 2, 2, trim)
}

interface Facade {
  width: number
  /** Width of the face in the light. */
  face: number
  wall: string
  shade: string
  trim: string
  groove: string
  paneWidth: number
  panePitch: number
}

const STONE: Facade = { width: 300, face: 188, wall: 'stone', shade: 'stoneShade', trim: 'stoneTrim', groove: 'stoneGroove', paneWidth: 14, panePitch: 26 }
const BRICK: Facade = { width: 236, face: 164, wall: 'brick', shade: 'brickShade', trim: 'brickTrim', groove: 'brickLine', paneWidth: 15, panePitch: 28 }

function walls(p: InkPixels, facade: Facade, top: number, height: number): void {
  const { width, face, wall, shade, trim } = facade
  p.rect(0, top, width, height, shade).rect(0, top, face, height, wall).rect(face - 3, top, 3, height, trim).rect(0, top, 1, height, trim)
}

function storeys(p: InkPixels, facade: Facade, top: number, count: number, seed: number): void {
  const { width, face, trim, groove, paneWidth, panePitch } = facade
  const next = random(seed)
  for (let storey = 0; storey < count; storey++) {
    const y = top + storey * STOREY
    if (facade.wall === 'brick') for (let row = 3; row < STOREY; row += 5) for (let x = (row % 2) * 6 + 2; x < face - 6; x += 13) if (next() < 0.4) p.rect(x, y + row, 6, 1, groove)
    if (facade.wall === 'stone') p.rect(0, y + STOREY - 1, face - 3, 1, groove)
    for (let x = 12; x + paneWidth < width - 6; x += panePitch) {
      if (x + paneWidth > face - 7 && x < face + 6) continue
      pane(p, x, y + 11, paneWidth, 25, x < face, trim, next)
    }
  }
}

function body(picture: NewPicture, facade: Facade, seed: number): InkPixels {
  const p = picture(facade.width, STOREY * BODY_STOREYS)
  walls(p, facade, 0, p.height)
  storeys(p, facade, 0, BODY_STOREYS, seed)
  return p
}

/** Fire escape of the brick building, over the shaded face. */
function fireEscape(p: InkPixels, x: number, top: number, count: number): void {
  for (let storey = 0; storey < count; storey++) {
    const y = top + storey * STOREY + 37
    p.rect(x, y, 44, 2, 'iron')
    for (let bar = 0; bar <= 44; bar += 4) p.rect(x + bar, y - 9, 1, 9, 'ironDark')
    p.rect(x, y - 10, 45, 1, 'ironLight').line(x + 6, y + 2, x + 34, y + STOREY - 2, 'iron', 2)
  }
}

function waterTank(p: InkPixels, x: number, floor: number): void {
  p.rect(x + 3, floor - 14, 2, 14, 'iron').rect(x + 31, floor - 14, 2, 14, 'iron').line(x + 4, floor - 2, x + 31, floor - 13, 'ironDark')
  p.rect(x, floor - 50, 36, 37, 'wood').rect(x, floor - 50, 9, 37, 'woodLight').rect(x + 27, floor - 50, 9, 37, 'woodDark')
  p.polygon([[x - 3, floor - 50], [x + 18, floor - 64], [x + 39, floor - 50]], 'woodDark').line(x - 2, floor - 51, x + 17, floor - 64, 'wood')
  for (const hoop of [-41, -28, -17]) p.rect(x, floor + hoop, 36, 1, 'ironDark')
}

function airUnit(p: InkPixels, x: number, floor: number): void {
  p.rect(x, floor - 13, 28, 13, 'zinc').rect(x, floor - 13, 28, 1, 'zincLight').rect(x, floor - 2, 28, 2, 'zincDark')
  p.ellipse(x + 8, floor - 6.5, 5, 5, 'zincDark').ellipse(x + 20, floor - 6.5, 5, 5, 'zincDark').rect(x + 7, floor - 11, 1, 9, 'zinc').rect(x + 16, floor - 7, 9, 1, 'zinc')
}

/** The terrace, seen slightly from above, shines after the rain. */
function wetTerrace(p: InkPixels, width: number, top: number, depth: number, seed: number): void {
  const next = random(seed)
  for (let row = 0; row < depth; row++) {
    const band = Math.min(3, Math.floor((row / depth) * 4 + (row % 2) * 0.35))
    const inset = Math.round((depth - row) * 0.35)
    p.rect(inset, top + row, width - inset * 2, 1, `roofWet${band}`)
  }
  for (let puddle = 0; puddle < 24; puddle++) {
    const row = 3 + Math.floor(next() * (depth - 6))
    p.rect(16 + next() * (width - 60), top + row, 8 + next() * 24, 1, `roofWet${Math.max(0, Math.floor((row / depth) * 4) - 1)}`)
  }
}

const TERRACE = 34
const BAR: NeonText = { text: 'BAR', x: 37, y: 0, isVertical: true, size: 1.7 }
const HOTEL: NeonText = { text: 'HÔTEL', x: 0, y: 0, isVertical: true, size: 1.3 }

function stoneTop(picture: NewPicture): Pictures {
  const above = 108
  const p = picture(STONE.width, above + TERRACE + 12 + STOREY)
  wetTerrace(p, STONE.width, above, TERRACE, 21)
  waterTank(p, 146, above + 16)
  airUnit(p, 96, above + 20)
  p.rect(232, above - 26, 44, 34, 'stoneShade').rect(232, above - 26, 28, 34, 'stone').rect(232, above - 27, 44, 2, 'stoneTrim').rect(240, above - 12, 12, 20, 'ironDark')
  const edge = above + TERRACE
  walls(p, STONE, edge, p.height - edge)
  p.rect(0, edge - 1, STONE.width, 6, 'stoneTrim').rect(0, edge + 5, STONE.width, 3, 'stoneGroove').rect(STONE.face, edge + 5, STONE.width, 3, 'stoneShade')
  storeys(p, STONE, edge + 12, 1, 31)
  const signTop = 4
  const signHeight = 96
  p.rect(32, signTop + signHeight, 2, 14, 'iron').rect(52, signTop + signHeight, 2, 14, 'iron').rect(26, signTop, 34, signHeight, 'neonRedDeep').outline(26, signTop, 34, signHeight, 'signRim')
  neonTubes(p, { ...BAR, y: signTop + 9 }, 'neonRed')
  const glow = picture(STONE.width, p.height)
  neonGlow(glow, { ...BAR, y: signTop + 9 }, 'neonRed')
  const wet = random(8)
  for (let row = 0; row < 24; row++) {
    const length = 30 - Math.abs(row - 6)
    glow.rect(28 + [0, 2, -1, 1, -2][row % 5], above + 10 + row, length * (0.6 + wet() * 0.4), 1, row % 3 === 2 ? 'neonRedHalo' : 'neonRedWet')
  }
  return { 'stone/top': p, 'stone/topGlow': glow }
}

function brickTop(picture: NewPicture): InkPixels {
  const above = 70
  const p = picture(BRICK.width, above + 26 + STOREY)
  waterTank(p, 34, above + 6)
  airUnit(p, 118, above + 6)
  p.rect(176, above - 30, 14, 36, 'brick').rect(184, above - 30, 6, 36, 'brickShade').rect(174, above - 32, 18, 3, 'brickTrim').rect(204, above - 18, 2, 24, 'iron').line(198, above - 14, 212, above - 18, 'iron').line(198, above - 9, 212, above - 13, 'iron')
  walls(p, BRICK, above + 6, p.height - above - 6)
  p.rect(-2, above + 4, BRICK.width + 4, 5, 'brickTrim').rect(0, above + 9, BRICK.width, 3, 'brickLine')
  for (let x = 4; x < BRICK.width; x += 11) p.rect(x, above + 12, 5, 5, x < BRICK.face ? 'brickTrim' : 'brickShade')
  p.rect(0, above + 17, BRICK.width, 2, 'brickLine')
  storeys(p, BRICK, above + 26, 1, 47)
  fireEscape(p, 180, above + 26, 1)
  return p
}

const GLASS_WIDTH = 264
const GLASS_FACE = 150

function curtainWall(p: InkPixels, top: number, height: number, seed: number): void {
  const next = random(seed)
  p.rect(0, top, GLASS_WIDTH, height, 'curtainShade').rect(0, top, GLASS_FACE, height, 'curtainWall')
  for (let y = top; y < top + height; y += STOREY / 2) {
    const isLitRow = next() < 0.2
    for (let x = 2; x < GLASS_WIDTH - 4; x += 16) {
      if (Math.abs(x + 8 - GLASS_FACE) < 9) continue
      const luck = next()
      if (isLitRow ? luck < 0.55 : luck < 0.1) p.rect(x + 1, y + 6, 14, 15, isLitRow && luck < 0.3 ? 'paneOwl' : 'paneLate').rect(x + 1, y + 6, 14, 3, 'paneBlind')
      else if (luck > 0.86) p.rect(x + 1, y + 2, 14, 19, x < GLASS_FACE ? 'pane' : 'paneShade')
    }
    p.rect(0, y, GLASS_FACE, 2, 'curtainGrid').rect(GLASS_FACE, y, GLASS_WIDTH - GLASS_FACE, 1, 'curtainWall')
  }
  for (let x = 2; x < GLASS_WIDTH; x += 16) p.rect(x - 1, top, 1, height, x < GLASS_FACE ? 'curtainGrid' : 'curtainWall')
  p.rect(GLASS_FACE - 2, top, 2, height, 'curtainGrid')
}

function glassTop(picture: NewPicture): InkPixels {
  const p = picture(GLASS_WIDTH, 100)
  p.rect(60, 18, 90, 30, 'curtainShade').rect(60, 18, 54, 30, 'curtainWall').rect(60, 17, 90, 2, 'curtainGrid')
  for (let y = 22; y < 46; y += 4) p.rect(62, y, 86, 1, 'curtainShade')
  p.rect(98, 0, 2, 18, 'iron').rect(97, 0, 4, 3, 'beacon').rect(180, 30, 40, 18, 'zinc').rect(180, 30, 40, 1, 'zincLight').rect(200, 31, 20, 17, 'zincDark')
  curtainWall(p, 52, 48, 61)
  p.rect(0, 46, GLASS_WIDTH, 6, 'curtainGrid').rect(0, 50, GLASS_WIDTH, 2, 'curtainShade')
  return p
}

function glassBody(picture: NewPicture): InkPixels {
  const p = picture(GLASS_WIDTH, STOREY * BODY_STOREYS)
  curtainWall(p, 0, p.height, 71)
  return p
}

/** Ground floors, 66 pixels high: a shop window, a door, an awning, a sign. */
const FOOT = 66

function shopWindow(p: InkPixels, x: number, width: number, seed: number): void {
  const next = random(seed)
  p.rect(x, 24, width, 36, 'signBox').rect(x + 2, 26, width - 4, 32, 'shopLight').rect(x + 2, 40, width - 4, 18, 'shopWarm')
  for (let item = x + 6; item < x + width - 10; item += 9 + next() * 9) {
    const height = 8 + next() * 14
    p.rect(item, 58 - height, 5 + next() * 4, height, 'shopDark')
  }
  p.rect(x + width / 2, 26, 1, 32, 'signBox').rect(x, 60, width, 6, 'signRim')
}

function door(p: InkPixels, x: number): void {
  p.rect(x, 22, 24, 44, 'signBox').rect(x + 3, 25, 18, 41, 'shopWarm').rect(x + 3, 25, 18, 8, 'shopLight').rect(x + 11, 25, 2, 41, 'signBox').rect(x + 15, 46, 1, 6, 'chrome')
}

function awning(p: InkPixels, x: number, width: number): void {
  for (let stripe = 0; stripe < width; stripe += 8) {
    const ink = (stripe / 8) % 2 ? 'ivory' : 'awning'
    p.polygon([[x + stripe, 14], [x + stripe + 8, 14], [x + stripe + 7, 27], [x + stripe - 1, 27]], ink).rect(x + stripe - 1, 27, 8, 3, `${ink}Dark`)
  }
  p.rect(x, 13, width, 1, 'awningLight')
}

function stoneFoot(picture: NewPicture): Pictures {
  const p = picture(STONE.width, FOOT)
  walls(p, STONE, 0, FOOT)
  p.rect(0, 0, STONE.width, 3, 'stoneTrim').rect(0, 3, STONE.face, 1, 'stoneGroove')
  shopWindow(p, 10, 76, 3)
  door(p, 92)
  shopWindow(p, 122, 56, 4)
  awning(p, 10, 80)
  awning(p, 122, 56)
  shopWindow(p, 204, 80, 6)
  p.rect(200, 6, 88, 15, 'neonRedDeep').outline(200, 6, 88, 15, 'signRim')
  const text: NeonText = { text: 'TABAC', x: 200 + Math.round((88 - neonWidth('TABAC', 0.8)) / 2), y: 9, size: 0.8 }
  neonTubes(p, text, 'neonRed')
  const glow = picture(STONE.width, FOOT)
  neonGlow(glow, text, 'neonRed')
  return { 'stone/foot': p, 'stone/footGlow': glow }
}

function brickFoot(picture: NewPicture): Pictures {
  const p = picture(BRICK.width, FOOT)
  walls(p, BRICK, 0, FOOT)
  p.rect(0, 0, BRICK.width, 4, 'brickTrim')
  shopWindow(p, 8, 62, 9)
  door(p, 76)
  shopWindow(p, 106, 52, 10)
  p.rect(8, 7, 150, 14, 'signBox').outline(8, 7, 150, 14, 'signRim')
  const text: NeonText = { text: 'BISTRO', x: 52, y: 9, size: 0.85 }
  neonTubes(p, text, 'neonAmber')
  p.rect(180, 28, 34, 38, 'brickLine').rect(183, 31, 28, 35, 'ironDark').rect(196, 31, 2, 35, 'iron')
  const glow = picture(BRICK.width, FOOT)
  neonGlow(glow, text, 'neonAmber')
  return { 'brick/foot': p, 'brick/footGlow': glow }
}

function glassFoot(picture: NewPicture): InkPixels {
  const p = picture(GLASS_WIDTH, FOOT)
  p.rect(0, 0, GLASS_WIDTH, FOOT, 'curtainShade').rect(0, 0, GLASS_WIDTH, 5, 'curtainGrid').rect(4, 8, GLASS_WIDTH - 8, 58, 'shopWarm').rect(4, 8, GLASS_WIDTH - 8, 10, 'shopLight')
  for (let x = 4; x < GLASS_WIDTH; x += 32) p.rect(x, 5, 3, 61, 'curtainGrid')
  p.rect(110, 40, 44, 26, 'shopDark').rect(108, 38, 48, 3, 'woodLight').rect(126, 28, 6, 10, 'paneFigure').rect(127, 23, 4, 5, 'paneFigure')
  p.rect(30, 34, 3, 32, 'shopDark').ellipse(31, 32, 9, 8, 'leafDark').ellipse(29, 30, 6, 5, 'leaf').rect(214, 36, 3, 30, 'shopDark').ellipse(215, 34, 9, 8, 'leafDark').ellipse(213, 32, 6, 5, 'leaf')
  return p
}

/** Small cinema between two buildings. */
function cinema(picture: NewPicture): Pictures {
  const width = 212
  const p = picture(width, 176)
  const roof = 26
  p.rect(0, roof, width, 150, 'brickShade').rect(0, roof, 150, 150, 'brick').rect(0, roof, width, 4, 'brickTrim')
  for (let x = 12; x < 136; x += 14) p.rect(x, roof + 12, 6, 44, 'brickLine').rect(x, roof + 12, 1, 44, 'brickTrim')
  p.rect(166, roof + 18, 26, 30, 'brickLine').rect(168, roof + 20, 22, 26, 'paneShade')
  p.rect(8, 88, 138, 26, 'signBox').outline(8, 88, 138, 26, 'signRim').rect(11, 91, 132, 20, 'shopLight')
  for (const [x, length] of [[20, 26], [50, 14], [68, 34], [106, 22]]) p.rect(x, 95, length, 4, 'shopDark').rect(x + 4, 102, length - 6, 4, 'shopDark')
  p.rect(12, 114, 130, 3, 'neonAmber')
  p.rect(14, 118, 126, 58, 'signBox').rect(18, 122, 34, 40, 'shopWarm').rect(22, 126, 26, 32, 'awning').rect(22, 126, 26, 10, 'awningLight').rect(102, 122, 34, 40, 'shopWarm').rect(106, 126, 26, 32, 'bottle').rect(106, 126, 26, 10, 'bottleLight')
  p.rect(58, 122, 38, 54, 'shopLight').rect(58, 140, 38, 36, 'shopWarm').rect(76, 122, 2, 54, 'signBox')
  p.rect(152, 4, 22, 110, 'signBox').outline(152, 4, 22, 110, 'signRim')
  const text: NeonText = { text: 'CINÉ', x: 157, y: 14, isVertical: true, size: 1.4 }
  neonTubes(p, text, 'neonGreen')
  const glow = picture(width, 176)
  neonGlow(glow, text, 'neonGreen')
  glow.rect(10, 113, 134, 5, 'neonAmberHalo')
  return { cinema: p, cinemaGlow: glow }
}

function hotelSign(picture: NewPicture): Pictures {
  const height = 110
  const p = picture(24, height).rect(0, 0, 24, height, 'signBox').outline(0, 0, 24, height, 'signRim')
  const glow = picture(24, height)
  const text = { ...HOTEL, x: 7, y: 10, size: 1 }
  neonTubes(p, text, 'neonAmber')
  neonGlow(glow, text, 'neonAmber')
  return { hotelSign: p, hotelSignGlow: glow }
}

/* ------------------------------ Street and underground ------------------------------ */

const STREET_TILE = 256

function pavement(picture: NewPicture): InkPixels {
  const p = picture(STREET_TILE, 7)
  p.rect(0, 0, STREET_TILE, 5, 'pavement').rect(0, 0, STREET_TILE, 1, 'pavementLight').rect(0, 5, STREET_TILE, 1, 'kerb').rect(0, 6, STREET_TILE, 1, 'kerbShade')
  for (let x = 0; x < STREET_TILE; x += 32) p.rect(x, 1, 1, 4, 'pavementJoint')
  return p
}

function road(picture: NewPicture): InkPixels {
  const p = picture(STREET_TILE, 13)
  const next = random(12)
  p.rect(0, 0, STREET_TILE, 13, 'road').rect(0, 11, STREET_TILE, 2, 'roadEdge')
  for (let patch = 0; patch < 26; patch++) p.rect(next() * STREET_TILE, 1 + next() * 9, 6 + next() * 26, 1, 'roadLight')
  for (let x = 6; x < STREET_TILE; x += 64) p.rect(x, 5, 30, 1, 'roadLine')
  return p
}

/** The wet road mirrors the lamps: three short waves of light. */
function wetRoad(picture: NewPicture): InkPixels {
  const p = picture(120, 10)
  const next = random(33)
  for (let row = 0; row < 10; row++) {
    const half = 16 + row * 3.4
    for (let dash = 0; dash < 4; dash++) {
      const length = 5 + next() * 16
      p.rect(60 - half + next() * (half * 2 - length), row, length, 1, `wet${Math.floor(next() * 3)}`)
    }
  }
  return p
}

const EARTH_TILE = 512

function stones(p: InkPixels, seed: number, count: number, inks: string[]): void {
  const next = random(seed)
  for (let stone = 0; stone < count; stone++) {
    const width = 3 + next() * 16
    const x = next() * (p.width - width)
    const y = next() * (p.height - 4)
    p.rect(x, y, width, 2, inks[Math.floor(next() * inks.length)])
    if (next() < 0.35) p.rect(x + 2, y - 1, width - 4, 1, inks[0])
  }
}

function earthTop(picture: NewPicture): InkPixels {
  const p = picture(EARTH_TILE, 320)
  p.rect(0, 0, EARTH_TILE, 320, 'earth')
  const next = random(9)
  let wave = 0
  for (let x = 0; x < EARTH_TILE; x += 4) {
    wave = Math.round(5 * Math.sin((x / EARTH_TILE) * Math.PI * 4) + 3 * Math.sin((x / EARTH_TILE) * Math.PI * 14))
    p.rect(x, 128 + wave, 4, 70 - wave, 'earthDark').rect(x, 252 - wave, 4, 70 + wave, 'earthDeep')
  }
  stones(p, 9, 240, ['earthLight', 'earthDark', 'earthStone', 'earthLight'])
  for (let x = 0; x < EARTH_TILE; x += 5) p.rect(x, 14 + next() * 6, 4, 2, next() < 0.5 ? 'earthStone' : 'earthDark')
  p.rect(0, 0, EARTH_TILE, 13, 'earthDark')
  p.rect(0, 52, EARTH_TILE, 6, 'pipe').rect(0, 52, EARTH_TILE, 1, 'pipeLight')
  for (let x = 20; x < EARTH_TILE; x += 96) p.rect(x, 50, 5, 10, 'pipe').rect(x, 50, 1, 10, 'pipeLight')
  p.rect(0, 70, EARTH_TILE, 2, 'pipe')
  return p
}

/** Brick sewer, here and there under the street. */
function vault(picture: NewPicture): InkPixels {
  const p = picture(94, 80)
  const [sewer, crownTop] = [47, 2]
  p.ellipse(sewer, crownTop + 34, 46, 36, 'vault').rect(sewer - 46, crownTop + 34, 92, 40, 'vault').ellipse(sewer, crownTop + 36, 34, 26, 'sewer').rect(sewer - 34, crownTop + 36, 68, 32, 'sewer')
  for (let row = 0; row < 40; row += 5) p.rect(sewer - 45, crownTop + 34 + row, 11, 1, 'vaultDark').rect(sewer + 34, crownTop + 34 + row, 11, 1, 'vaultDark')
  for (let angle = 0.2; angle < Math.PI; angle += 0.22) p.line(sewer - Math.cos(angle) * 34, crownTop + 35 - Math.sin(angle) * 26, sewer - Math.cos(angle) * 45, crownTop + 34 - Math.sin(angle) * 35, 'vaultDark')
  p.rect(sewer - 34, crownTop + 60, 68, 8, 'pipe').rect(sewer - 34, crownTop + 60, 68, 1, 'pipeLight').rect(sewer - 34, crownTop + 68, 68, 6, 'vaultDark')
  return p
}

function earthDeep(picture: NewPicture): InkPixels {
  const p = picture(EARTH_TILE, 192)
  p.rect(0, 0, EARTH_TILE, 192, 'earthDeep')
  stones(p, 14, 70, ['earthDark', 'earthDark', 'earth'])
  return p
}

function lamp(picture: NewPicture): InkPixels {
  const p = picture(30, 92)
  p.rect(5, 10, 3, 80, 'iron').rect(5, 10, 1, 80, 'ironLight').rect(3, 76, 7, 14, 'iron').rect(3, 76, 1, 14, 'ironLight').rect(2, 89, 9, 3, 'ironDark')
  p.line(6, 10, 10, 5, 'iron', 2).rect(10, 4, 16, 2, 'iron').rect(15, 6, 14, 2, 'ironDark').rect(16, 8, 12, 2, 'lampGlass').rect(17, 10, 10, 1, 'lampRim')
  return p
}

/** What a lamp throws on the pavement. */
function lampPool(picture: NewPicture): InkPixels {
  return picture(96, 7).ellipse(48, 3.5, 48, 3.5, 'halo2').ellipse(48, 3, 30, 2.5, 'pool')
}

function planeTree(picture: NewPicture): InkPixels {
  const p = picture(76, 118)
  p.rect(35, 58, 7, 58, 'trunk').rect(35, 58, 2, 58, 'trunkLight').rect(40, 58, 2, 58, 'trunkDark').line(38, 72, 24, 50, 'trunk', 3).line(39, 66, 52, 46, 'trunkDark', 3)
  for (const [x, y] of [[36, 74], [38, 88], [36, 101]]) p.rect(x, y, 3, 5, 'trunkLight')
  crown(p, 38, 38, 35, 'leaf', 6)
  p.rect(24, 114, 28, 4, 'ironDark').rect(24, 114, 28, 1, 'iron')
  return p
}

/** Wall at the back of the empty ground, before the tower covers it. */
function backWall(picture: NewPicture): InkPixels {
  const p = picture(STREET_TILE, 40)
  const next = random(18)
  p.rect(0, 5, STREET_TILE, 35, 'brickShade').rect(0, 3, STREET_TILE, 3, 'brickTrim').rect(0, 6, STREET_TILE, 1, 'brickLine')
  for (let row = 10; row < 38; row += 4) for (let x = (row % 8) + 1; x < STREET_TILE - 8; x += 12) if (next() < 0.5) p.rect(x, row, 9, 1, 'brickLine')
  for (let x = 0; x < STREET_TILE; x += 64) p.rect(x, 0, 9, 40, 'brick').rect(x, 0, 9, 3, 'brickTrim').rect(x + 8, 3, 1, 37, 'brickLine')
  for (const [x, radius, seed] of [[38, 13, 3], [110, 10, 4], [176, 15, 5], [226, 9, 8]]) crown(p, x, 40 - radius * 0.5, radius, 'leaf', seed)
  return p
}

export function paintCity(picture: NewPicture): Pictures {
  return {
    ...paintHeavens(picture),
    ...Object.fromEntries(SKYLINES.map((line) => [`skyline/${line.ink}`, skyline(picture, line)])),
    ...stoneTop(picture), 'stone/body': body(picture, STONE, 32), 'stone/bodyB': body(picture, STONE, 90), ...stoneFoot(picture),
    'brick/top': brickTop(picture), 'brick/body': (() => {
      const p = body(picture, BRICK, 48)
      fireEscape(p, 180, 0, BODY_STOREYS)
      return p
    })(), ...brickFoot(picture),
    'glass/top': glassTop(picture), 'glass/body': glassBody(picture), 'glass/foot': glassFoot(picture),
    ...cinema(picture), ...hotelSign(picture),
    pavement: pavement(picture), road: road(picture), wetRoad: wetRoad(picture),
    'earth/top': earthTop(picture), 'earth/deep': earthDeep(picture), vault: vault(picture), backWall: backWall(picture),
    lamp: lamp(picture), lampPool: lampPool(picture), ...halos(picture), tree: planeTree(picture), beam: beam(picture),
    'vehicle/0': sedan(picture, 'burgundy'), 'vehicle/1': sedan(picture, 'ivory', true), 'vehicle/2': van(picture, 'bottle'),
    'vehicle/3': sedan(picture, 'graphite'), 'vehicle/4': bus(picture, 'ivory', 'burgundy'), 'vehicle/5': scooter(picture, 'ochre', 'graphite'),
    'vehicle/6': van(picture, 'ivory'),
  }
}
