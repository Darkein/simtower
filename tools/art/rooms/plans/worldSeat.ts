import { BRASS, COGNAC, GREEN, IVORY, MARBLE, OCHRE, PETROL, RED, SAGE, STEEL, TERRACOTTA, WALNUT, mix, tones, type Color } from '../../colors.ts'
import { Surface } from '../../engine.ts'
import { standInFront } from '../design.ts'
import { lectern } from '../equipment.ts'
import { armchair, asFurniture, chair, cup, deskChair, laptop, monitor, plant, sofa, table } from '../furniture.ts'
import { bulb, cone, domeLamp, glow, shine } from '../lamps.ts'
import type { Scene } from '../scene.ts'
import { boards, mouldedPanels, slabFloor } from '../surfaces.ts'
import { tallWindow } from '../windows.ts'
import { GALLERY_Y, ashlar, balcony, column } from './great.ts'

/* World seat: an atrium of three floors around a brass globe, between two wings of three levels. */

const LOWER_GALLERY_Y = 122
const GROUND_Y = 182
const LEFT_WING = { left: 0, right: 92 }
const RIGHT_WING = { left: 228, right: 320 }

/** The lands of the world, one letter for a lamp. */
const LANDS = [
  '....#######..####......#..#########...',
  '.##########..###..##..#############...',
  '.#########....#..###.#############.#..',
  '..########......#####.###########.#...',
  '...######.......####.############.....',
  '...#####........####..###########.#...',
  '....###..........###..##########.#....',
  '.....##.........#######.#######.......',
  '......##........########.##.###.......',
  '.......####......#######.#...#.#......',
  '.......######....######......#.##.....',
  '........#####.....####..........##....',
  '........####......####.#.......####...',
  '........###........##..#......#####...',
  '.......###.........#...........###.#..',
  '.......##.............................',
]

/** A wall of small lamps in the shape of the continents, with a few cities brighter than the others. */
function worldMap(s: Scene, x: number, y: number): void {
  const { pixels } = s
  pixels.rect(x - 4, y - 4, 84, 40, '#22302c').outline(x - 4, y - 4, 84, 40, BRASS.base).rect(x - 4, y - 4, 84, 1, BRASS.rim)
  shine(s, () => {
    LANDS.forEach((row, j) => [...row].forEach((letter, i) => {
      if (letter === '#') pixels.rect(x + i * 2, y + j * 2, 1, 1, s.isEmpty ? '#6d6a50' : (i * 7 + j * 5) % 11 === 0 ? '#ffd27a' : '#c9b878')
    }))
    if (s.isEmpty) return
    for (const [i, j] of [[8, 4], [18, 3], [27, 5], [31, 4], [11, 10], [33, 12], [21, 9]]) pixels.rect(x + i * 2 - 1, y + j * 2 - 1, 3, 3, '#fff2c8')
  })
  if (!s.isEmpty) glow(s, x + 38, y + 16, 60, 46, { strength: 0.4 })
}

const GLOBE = { x: 160, y: 62, radius: 37 }

/** Brass meridians hung in the void; the lands are plates, and a lamp burns in the middle. */
function hangingGlobe(s: Scene): void {
  const { pixels } = s
  const { x, y, radius } = GLOBE
  pixels.rect(x, 4, 1, y - radius - 4, STEEL.rim).rect(x - 3, y - radius - 2, 7, 3, BRASS.light)
  const plate = (left: number, top: number, rows: readonly string[]) => rows.forEach((row, j) => [...row].forEach((letter, i) => {
    if (letter === '.') return
    const u = left + i * 2
    const v = top + j * 2
    pixels.rect(u, v, 2, 2, u < x - 8 ? BRASS.rim : u < x + 14 ? BRASS.light : BRASS.base)
  }))
  plate(x - 27, y - 21, ['...######', '.########', '#########', '.#######.', '..#####..', '...###...', '....##...', '.....##..'])
  plate(x - 14, y - 2, ['.###....', '######..', '#######.', '.######.', '.#####..', '..###...', '..##....', '..#.....'])
  plate(x + 2, y - 25, ['..###...', '.#######', '#########', '.#######.', '..######', '...##...'])
  plate(x + 8, y - 8, ['.#####..', '########', '########', '.######.', '..#####.', '..####..', '...##...'])
  for (let angle = 0; angle < 360; angle += 1.2) {
    const cos = Math.cos((angle * Math.PI) / 180)
    const sin = Math.sin((angle * Math.PI) / 180)
    const tone = cos < -0.2 ? BRASS.rim : cos < 0.5 ? BRASS.light : BRASS.dark
    for (const share of [1, 0.66, 0.26]) pixels.dot(x + cos * radius * share, y + sin * radius, share === 1 ? tone : BRASS.base)
    pixels.dot(x + cos * (radius - 1), y + sin * (radius - 1), tone)
  }
  for (const latitude of [-0.62, -0.3, 0.3, 0.62]) {
    const half = Math.sqrt(1 - latitude * latitude) * radius
    for (let i = -half; i <= half; i++) pixels.dot(x + i, y + latitude * radius + Math.round((1 - (i / half) ** 2) * 2), BRASS.base)
  }
  // The ring of the equator, wider than the globe.
  for (let i = -radius - 9; i <= radius + 9; i++) {
    const dip = Math.round(Math.sqrt(Math.max(0, 1 - (i / (radius + 9)) ** 2)) * 6)
    pixels.rect(x + i, y + dip, 1, 2, i < 0 ? BRASS.rim : BRASS.light)
  }
  shine(s, () => pixels.ellipse(x + 0.5, y + 0.5, 4, 4, s.isEmpty ? '#a89c80' : '#fff3cf').ellipse(x - 0.5, y - 0.5, 1.6, 1.6, s.isEmpty ? '#c0b494' : '#ffffff'))
  glow(s, x, y, 96, 100, { strength: 1 })
}

/** Three stripes, a disc or a cross: invented flags, so that nobody is left out. */
const FLAGS: readonly (readonly [Color, Color, Color, 'bars' | 'bands' | 'disc' | 'cross'])[] = [
  ['#c8402c', '#efe6d0', '#2f6a5a', 'bars'], ['#d99a26', '#8a2836', '#d99a26', 'disc'], ['#2f6a5a', '#efe6d0', '#c8402c', 'bands'], ['#efe6d0', '#c8402c', '#efe6d0', 'cross'],
  ['#74345a', '#e6c670', '#74345a', 'bands'], ['#1f6a66', '#e6c670', '#1f6a66', 'disc'], ['#c8402c', '#e6c670', '#35322f', 'bars'], ['#8fa67f', '#efe6d0', '#8fa67f', 'cross'],
  ['#d9683a', '#efe6d0', '#2f6a5a', 'bands'], ['#efe6d0', '#2f6a5a', '#efe6d0', 'disc'], ['#35322f', '#c8402c', '#d99a26', 'bands'],
]

function flags(s: Scene, left: number, count: number, step: number): void {
  const { pixels } = s
  for (let k = 0; k < count; k++) {
    const x = left + k * step
    const [first, second, third, pattern] = FLAGS[k % FLAGS.length]
    pixels.rect(x, 126, 1, 52, BRASS.light).rect(x - 1, 125, 3, 2, BRASS.rim).rect(x - 2, 177, 5, 2, BRASS.dark)
    for (let i = 0; i < 9; i++) {
      const droop = Math.round(i * 0.35)
      const fold = i % 4 === 2 ? 0.24 : 0
      const cloth = (color: Color) => mix(color, '#201418', fold)
      for (let j = 0; j < 17; j++) {
        const row = j / 17
        let color = first
        if (pattern === 'bars') color = i < 3 ? first : i < 6 ? second : third
        if (pattern === 'bands') color = row < 0.34 ? first : row < 0.67 ? second : third
        if (pattern === 'disc' && Math.hypot(i - 4, j - 8) < 3.4) color = second
        if (pattern === 'cross' && (i === 3 || i === 4 || j === 7 || j === 8)) color = second
        pixels.dot(x + 1 + i, 128 + droop + j, cloth(color))
      }
    }
  }
}

/** Four dials: here, and three places far away. */
function worldClocks(s: Scene, x: number, y: number): void {
  const { pixels } = s
  for (const [i, [hourX, hourY]] of ([[2, -2], [-3, 1], [1, 3], [-2, -3]] as const).entries()) {
    const center = x + i * 19
    pixels.shadeEllipse(center + 1.5, y + 1.5, 7, 7, 0.7).ellipse(center, y, 7, 7, BRASS.base).ellipse(center, y, 5.8, 5.8, IVORY.light)
    pixels.line(center - 0.5, y - 0.5, center + hourX, y + hourY, STEEL.base).line(center - 0.5, y - 0.5, center - 0.5, y - 5, STEEL.base)
    pixels.rect(center - 5, y + 10, 10, 1, BRASS.light)
  }
}

/** Executive floor: two desks behind glass. */
function executiveFloor(s: Scene): void {
  const { left, right } = LEFT_WING
  boards(s, left, 8, right - left, 58, '#b98c55', 7)
  s.pixels.rect(left, 6, right - left, 2, WALNUT.base)
  tallWindow(s, 12, 66, { y: 16, height: 34, columns: 3 })
  for (const x of [26, 64]) domeLamp(s, x, 14, SAGE)
  deskChair(s, 12, GALLERY_Y, 1, COGNAC)
  deskChair(s, 80, GALLERY_Y, -1, COGNAC)
}

/** The council: a long table, the chair in the middle. */
function councilFloor(s: Scene): void {
  const { left, right } = LEFT_WING
  mouldedPanels(s, left, LOWER_GALLERY_Y - 48, right - left, 48, '#7d4b2c', 18)
  for (const x of [18, 46, 74]) cone(s, x, 76, 56, { strength: 0.7, opening: 0.7 })
  for (const [x, side] of [[14, 1], [78, -1]] as const) chair(s, x, LOWER_GALLERY_Y, side, STEEL, GREEN)
}

/** The watch: the world on the wall, two people at their screens. */
function watchFloor(s: Scene): void {
  const { left, right } = RIGHT_WING
  s.pixels.rect(left, 6, right - left, 60, '#33433d')
  worldMap(s, left + 8, 16)
  deskChair(s, 242, GALLERY_Y, 1, SAGE)
  deskChair(s, 306, GALLERY_Y, -1, SAGE)
}

/** A salon to talk in private. */
function salonFloor(s: Scene): void {
  const { left, right } = RIGHT_WING
  mouldedPanels(s, left, LOWER_GALLERY_Y - 48, right - left, 48, '#5f6a4c', 18)
  for (const x of [248, 298]) cone(s, x, 76, 56, { strength: 0.7, opening: 0.7 })
  sofa(s, 256, LOWER_GALLERY_Y - 1, 40, TERRACOTTA)
  armchair(s, 242, LOWER_GALLERY_Y, 1, OCHRE)
}

/** Glass parapet with a brass rail. */
function parapet({ pixels }: Scene, left: number, right: number, y: number): void {
  const width = right - left
  pixels.rect(left, y - 13, width, 13, '#e8f4e626').rect(left, y - 14, width, 1, BRASS.rim).rect(left, y - 13, width, 1, BRASS.base)
  for (let x = left; x < right; x += 23) pixels.rect(x, y - 13, 1, 13, BRASS.base).line(x + 5, y - 3, x + 13, y - 11, '#ffffff40')
}

export function worldSeat(s: Scene): void {
  const { pixels, width, height } = s
  ashlar(s, '#dccfae', '#c3b48f')
  pixels.rect(0, 0, width, 6, WALNUT.base).rect(0, 5, width, 1, BRASS.light)
  slabFloor(s, '#a8987a', 30)
  tallWindow(s, 104, 112, { y: 12, height: 104, columns: 6, bars: [34, 68] })
  // Under the window: a walnut wall for the flags.
  mouldedPanels(s, 96, LOWER_GALLERY_Y, 128, 54, '#5f3a24', 32)
  executiveFloor(s)
  councilFloor(s)
  watchFloor(s)
  salonFloor(s)
  pixels.rect(0, 130, 92, 46, '#d3c19a').rect(228, 130, 92, 46, '#d3c19a')
  for (const y of [GALLERY_Y, LOWER_GALLERY_Y]) {
    balcony(s, LEFT_WING.left, LEFT_WING.right, y)
    balcony(s, RIGHT_WING.left, RIGHT_WING.right, y)
  }
  for (const x of [97, 222]) column(s, x, 6, height - 10)
  hangingGlobe(s)
  flags(s, 107, 11, 10)

  worldClocks(s, 18, 146)
  sofa(s, 8, GROUND_Y - 1, 42, COGNAC)
  plant(s, 62, GROUND_Y - 1, 34, 'olive', BRASS)
  boards(s, 236, 132, 76, 44, '#7d4b2c', 5)
  pixels.ellipse(274, 146, 9, 9, BRASS.base).ellipse(274, 146, 7, 7, '#7d4b2c').rect(267, 146, 15, 1, BRASS.rim).rect(274, 139, 1, 15, BRASS.rim).ellipse(274, 146, 3, 7, BRASS.light).ellipse(274, 146, 2, 6, '#7d4b2c')
  glow(s, 274, 150, 44, 36, { strength: 0.8, color: [1, 0.95, 0.82] })
  pixels.rect(240, 176, 72, 8, RED.dark).rect(240, 176, 72, 1, RED.rim)
  lectern(s, 256, 177)

  standInFront(s)
  parapet(s, LEFT_WING.left, LEFT_WING.right, GALLERY_Y)
  parapet(s, RIGHT_WING.left, RIGHT_WING.right, GALLERY_Y)
  table(s, 20, GALLERY_Y, 52, { top: WALNUT })
  monitor(s, 32, GALLERY_Y - 19, 1)
  monitor(s, 60, GALLERY_Y - 19, -1)
  table(s, 250, GALLERY_Y, 48, { top: PETROL })
  monitor(s, 262, GALLERY_Y - 19, 1)
  monitor(s, 286, GALLERY_Y - 19, -1)
  table(s, 20, LOWER_GALLERY_Y, 52, { top: WALNUT })
  laptop(s, 26, LOWER_GALLERY_Y - 19, 1)
  laptop(s, 66, LOWER_GALLERY_Y - 19, -1)
  cup(s, 45, LOWER_GALLERY_Y - 19)
  parapet(s, LEFT_WING.left, LEFT_WING.right, LOWER_GALLERY_Y)
  parapet(s, RIGHT_WING.left, RIGHT_WING.right, LOWER_GALLERY_Y)
  roundDesk(s)
}

/** The reception, curved, in marble and brass, lit from below. */
function roundDesk(s: Scene): void {
  asFurniture(s, (pixels) => {
    pixels.shadeEllipse(162, 184, 38, 2, 0.6)
    for (let i = -34; i <= 34; i++) {
      const curve = Math.round(Math.sqrt(1 - (i / 36) ** 2) * 5)
      const tone = i < -18 ? MARBLE.rim : i < 14 ? MARBLE.light : i < 26 ? MARBLE.base : MARBLE.dark
      pixels.rect(160 + i, 158 + curve, 1, 20, tone).rect(160 + i, 156 + curve, 1, 3, i < 20 ? tones('#8a5630').light : tones('#8a5630').base).rect(160 + i, 178 + curve, 1, 1, BRASS.light)
      if (i % 9 === 0) pixels.rect(160 + i, 161 + curve, 1, 16, MARBLE.dark)
    }
  })
  s.pixels.as(s.isEmpty ? Surface.Furniture : Surface.Lit, (pixels) => pixels.rect(148, 170, 25, 1, bulb(s)))
  glow(s, 160, 172, 44, 18, { strength: 0.5 })
}
