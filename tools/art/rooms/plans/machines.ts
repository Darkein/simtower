import { COOLING_FAN_PX, COOLING_FANS, COOLING_FAN_TURNS } from '../../../../src/render/atlas/parts.ts'
import { CHROME, COPPER, STEEL, TERRACOTTA, YELLOW, mix, seeThrough, tones, type Color, type Tones } from '../../colors.ts'
import { Pixels, Surface, random } from '../../engine.ts'
import type { Designs } from '../design.ts'
import { electricCabinet, pipe } from '../equipment.ts'
import { asFurniture } from '../furniture.ts'
import { glow, lightTube } from '../lamps.ts'
import type { Scene } from '../scene.ts'

/* The two machines of the desert, both on two floors below ground. */

/* ---------- cooling ---------- */

/** The only blue inside the tower: cold is what the player looks for here. */
const ICE: Tones = { deep: '#3d5a69', dark: '#8db2c2', base: '#cfe5ec', light: '#e6f4f8', rim: '#ffffff' }
const COLD: Tones = { deep: '#1d4a60', dark: '#2f7694', base: '#4f9fc0', light: '#86c8e0', rim: '#c4ecf8' }
const FROST = '#f6fdff'
const ALARM = '#ff4a30'

const SNOWFLAKE = ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....']
const WARNING = ['......#......', '.....###.....', '.....#.#.....', '....##.##....', '....##.##....', '...###.###...', '...###.###...', '..#########..', '..####.####..', '.###########.']

/** A fan behind its guard, turned by a share of the angle between two blades. The picture is as wide as the ring around it. */
export function paintFan(turn: number, isRunning: boolean): Pixels {
  const size = COOLING_FAN_PX
  const p = new Pixels(size, size)
  // It keeps its colours when it runs: the moving pictures laid over it get no light.
  p.surface = isRunning ? Surface.Lit : Surface.Furniture
  const middle = size / 2
  const radius = middle - 3
  const [hollow, blade, edge] = isRunning ? ['#17364a', '#7fb9cf', '#c9ecf6'] : ['#1a1f22', '#59666b', '#7b888c']
  p.ellipse(middle, middle, middle, middle, isRunning ? ICE.dark : '#5f6b70').ellipse(middle, middle, middle - 1, middle - 1, isRunning ? ICE.rim : '#8b979b').ellipse(middle, middle, radius, radius, hollow)
  const blades = 5
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [dx, dy] = [x + 0.5 - middle, y + 0.5 - middle]
      const away = Math.hypot(dx, dy)
      if (away > radius - 1 || away < 3) continue
      // Blades lean back from the hub to the ring.
      const angle = Math.atan2(dy, dx) / (Math.PI * 2) - away * 0.006 - turn / COOLING_FAN_TURNS / blades
      const share = (((angle * blades) % 1) + 1) % 1
      if (share < 0.46) p.dot(x, y, share > 0.37 ? edge : share < 0.1 ? mix(blade, hollow, 0.45) : blade)
    }
  }
  const guard = isRunning ? '#eaf8fc66' : '#a7b1b455'
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const away = Math.hypot(x + 0.5 - middle, y + 0.5 - middle)
      if (away < radius && away > 6 && Math.round(away) % 6 === 0) p.dot(x, y, guard)
    }
  }
  return p.rect(middle - radius, middle - 1, radius * 2, 1, guard).rect(middle - 1, middle - radius, 1, radius * 2, guard)
    .ellipse(middle, middle, 5, 5, isRunning ? ICE.base : '#7b888c').ellipse(middle, middle, 3, 3, isRunning ? COLD.base : '#4d585c').rect(middle - 2, middle - 3, 2, 1, isRunning ? ICE.rim : '#8b979b')
}

export const MIST_PX = { width: 150, height: 14 }

/** Cold air that crawls on the floor, in clear steps. The display makes it drift. */
export function paintMist(): Pixels {
  const p = new Pixels(MIST_PX.width, MIST_PX.height)
  for (const [x, y, radiusX, radiusY, opacity] of [[40, 10, 38, 3, 0.2], [96, 10, 44, 3.4, 0.2], [66, 7, 26, 3, 0.16], [112, 6, 18, 2.4, 0.16], [28, 11, 16, 2, 0.2], [80, 11, 22, 2, 0.22]]) {
    p.ellipse(x, y, radiusX, radiusY, seeThrough('#eefbff', opacity))
  }
  return p
}

/** White insulated panels, tiles at the foot, a grating as a floor half way up. */
function coldWalls(s: Scene): void {
  const { pixels, width, height } = s
  const floor = height - 10
  pixels.rect(0, 0, width, floor, '#a9bfc8').rect(0, 0, width, 4, '#6d828c').rect(0, 4, width, 1, '#54666f')
  for (let x = 0; x < width; x += 40) pixels.rect(x, 5, 1, floor - 5, '#8ba3ad').rect(x + 1, 5, 1, floor - 5, '#c3d6dd')
  for (const y of [32, 78]) pixels.rect(0, y, width, 1, '#8ba3ad').rect(0, y + 1, width, 1, '#c3d6dd')
  pixels.rect(0, floor - 3, width, 3, '#4c5d66')
  pixels.rect(0, floor, width, 10, '#8fa2aa').rect(0, floor, width, 1, '#46565e').rect(0, floor + 1, width, 1, '#73878f').rect(0, height - 1, width, 1, '#b9cbd2')
  for (let x = 6; x < width; x += 26) pixels.line(x, floor + 2, x + (x - width / 2) * 0.08, height - 2, '#7b9099')
  pixels.rect(0, floor + 5, width, 1, '#7b9099')
}

/** Icicles and a white crust under something cold. */
function frostUnder(s: Scene, x: number, y: number, width: number, longest = 6): void {
  if (s.isEmpty) return
  const next = random(x * 7 + y)
  s.pixels.rect(x, y - 1, width, 2, FROST)
  for (let i = 1; i < width - 1; i += 3 + Math.floor(next() * 3)) {
    const length = 1 + Math.floor(next() * longest)
    s.pixels.rect(x + i, y + 1, 1, length, FROST).rect(x + i + 1, y + 1, 1, length >> 1, '#cdeaf4')
  }
}

/** Snow heaped at the foot of a unit; once it stops, a puddle. */
function frostAtFoot(s: Scene, x: number, y: number, width: number): void {
  if (s.isEmpty) {
    s.pixels.ellipse(x + width / 2, y + 4, width * 0.52, 3, '#3f565fd0').ellipse(x + width * 0.42, y + 4, width * 0.34, 1.6, '#8fb0bcc0').ellipse(x + width * 0.75, y + 5, width * 0.12, 1, '#8fb0bcc0')
    return
  }
  const next = random(x + 5)
  s.pixels.as(Surface.Lit, (pixels) => {
    for (let i = 0; i < width; i += 5) pixels.ellipse(x + i + 2, y + 1, 5, 1.5 + next() * 3, i % 2 ? '#e2f3f8' : '#c9e3ec')
    pixels.rect(x - 2, y + 3, width + 4, 1, '#a9c9d5')
  })
}

/** A round dial. The needle says it from afar: up in the blue, or fallen in the red. */
function dial(s: Scene, x: number, y: number, radius: number): void {
  asFurniture(s, (pixels) => {
    pixels.ellipse(x, y, radius + 2, radius + 2, STEEL.base).ellipse(x, y, radius + 1, radius + 1, CHROME.light)
    pixels.ellipse(x, y, radius, radius, '#f7fbf8')
    for (let angle = 200; angle <= 340; angle += 10) {
      const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)]
      pixels.rect(x + cos * (radius - 2), y + sin * (radius - 2), 2, 2, angle < 270 ? COLD.base : '#d2452f')
    }
    const angle = ((s.isEmpty ? 335 : 215) * Math.PI) / 180
    pixels.line(x, y, x + Math.cos(angle) * (radius - 4), y + Math.sin(angle) * (radius - 4), '#1b1613', radius > 8 ? 2 : 1).ellipse(x, y, 1.5, 1.5, '#1b1613')
  })
}

/** The middle of the room falls on a fan: it is what a card of the catalogue shows. */
const UNITS = [6, 129]
const UNIT_PX = 118
const CONTROLS_X = 283

function coolingUnit(s: Scene, x: number): void {
  const [width, top, bottom] = [UNIT_PX, 34, s.height - 6]
  const casing: Tones = s.isEmpty ? { deep: '#33424a', dark: '#75878f', base: '#a9b9bf', light: '#bccacf', rim: '#d5e0e3' } : ICE
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, top + 6, 5, bottom - top - 6, 0.68).shade(x - 2, bottom, width + 6, 2, 0.5)
    for (const foot of [x + 5, x + width - 15]) pixels.rect(foot, bottom - 5, 10, 5, STEEL.dark)
    pixels.rect(x, top, width, bottom - top - 5, casing.base).rect(x, top, width, 2, casing.rim).rect(x, top, 2, bottom - top - 5, casing.rim)
    pixels.rect(x + width - 3, top + 2, 3, bottom - top - 7, casing.dark).rect(x, bottom - 6, width, 1, casing.deep).rect(x, top + 11, width, 1, casing.dark)
    pixels.rect(x + width / 2, top + 12, 1, bottom - top - 18, casing.dark).rect(x + width / 2 + 1, top + 12, 1, bottom - top - 18, casing.light)
    // Air slots under the fans.
    for (let y = bottom - 20; y < bottom - 8; y += 3) for (const slot of [x + 7, x + 64]) pixels.rect(slot, y, 46, 2, casing.deep).rect(slot, y + 2, 46, 1, casing.light)
    pixels.rect(x + 8, top + 3, 30, 6, COLD.dark).rect(x + 8, top + 3, 30, 1, COLD.light)
    for (const bolt of [x + 5, x + width - 8]) for (const y of [top + 15, bottom - 24]) pixels.rect(bolt, y, 2, 2, casing.dark)
  })
  s.pixels.as(Surface.Lit, (pixels) => {
    for (let i = 0; i < 3; i++) pixels.rect(x + width - 30 + i * 7, top + 4, 4, 4, s.isEmpty ? (i === 0 ? ALARM : '#4a2a26') : i === 0 ? '#7dffb0' : '#8fe6ff')
  })
}

/** The way of the cold: from the units up to the duct that climbs into the tower, warm water back in copper. */
function pipework(s: Scene): void {
  const { pixels, width } = s
  const cold = s.isEmpty ? tones('#6f8791') : COLD
  const duct = s.isEmpty ? tones('#8b979b') : ICE
  pipe(s, 0, 24, width, 4, COPPER)
  for (const x of UNITS.flatMap((unit) => [unit + 12, unit + 102])) pipe(s, x, 24, 4, 12, COPPER)
  for (const x of UNITS.flatMap((unit) => [unit + 28, unit + 84])) {
    pipe(s, x, 16, 6, 20, cold)
    pixels.rect(x - 1, 30, 8, 3, cold.deep).rect(x - 1, 30, 8, 1, cold.rim)
  }
  // The great duct.
  pixels.shade(0, 21, width, 3, 0.7)
  pixels.rect(0, 5, width, 16, duct.base).rect(0, 5, width, 2, duct.rim).rect(0, 18, width, 3, duct.dark)
  for (let x = 14; x < width; x += 32) pixels.rect(x, 4, 3, 18, duct.dark).rect(x, 4, 1, 18, duct.rim)
  for (const [x, length] of [[8, 26], [98, 40], [176, 22], [216, 26]]) frostUnder(s, x, 21, length)
}

/** Beside the units: the riser, the great dial and the board. */
function controls(s: Scene): void {
  const middle = CONTROLS_X
  const cold = s.isEmpty ? tones('#6f8791') : COLD
  const { pixels } = s
  pixels.rect(middle - 17, 21, 34, 14, '#5e7681')
  pipe(s, middle - 12, 18, 9, 88, cold)
  pipe(s, middle + 4, 18, 9, 88, COPPER)
  for (const y of [34, 72, 98]) pixels.rect(middle - 14, y, 13, 3, cold.deep).rect(middle - 14, y, 13, 1, cold.rim).rect(middle + 2, y, 13, 3, COPPER.deep).rect(middle + 2, y, 13, 1, COPPER.rim)
  if (!s.isEmpty) for (const [y, length] of [[37, 12], [58, 14], [80, 10]]) pixels.rect(middle - 13, y, 11, length, seeThrough(FROST, 0.75)).rect(middle - 14, y + 3, 2, length - 5, FROST)
  frostUnder(s, middle - 14, 101, 13, 4)
  dial(s, middle, 52, 14)
  electricCabinet(s, middle - 13, s.height - 6, 26, 34)
  asFurniture(s, () => pixels.rect(middle - 11, s.height - 38, 22, 15, '#12191d').outline(middle - 11, s.height - 38, 22, 15, CHROME.dark))
  pixels.as(Surface.Lit, () => {
    if (s.isEmpty) pixels.map(middle - 6, s.height - 36, WARNING, { '#': '#ffb52e' })
    else pixels.map(middle - 4, s.height - 35, SNOWFLAKE, { '#': '#a5f0ff' })
  })
}

/** A red lamp under a cage, lit only when nothing turns any more. */
function beacon(s: Scene, x: number, y: number): void {
  s.pixels.rect(x - 4, y + 5, 9, 2, STEEL.base)
  s.pixels.as(s.isEmpty ? Surface.Lit : Surface.Wall, (pixels) => pixels.rect(x - 3, y, 7, 5, s.isEmpty ? ALARM : '#7a2c22').rect(x - 2, y - 1, 5, 1, s.isEmpty ? ALARM : '#7a2c22').rect(x - 2, y, 2, 3, s.isEmpty ? '#ffd0c0' : '#a8503f'))
  if (s.isEmpty) s.lamps.push({ kind: 'glow', x, y: y + 2, radiusX: 96, radiusY: 86, radiusUp: 40, color: [1, 0.36, 0.24], strength: 0.62 })
}

/** Two great white units and their fans. Without its lamps, the picture is the one of a cooling that stopped: thawed, dark, red. */
function coolingPlant(s: Scene): void {
  coldWalls(s)
  pipework(s)
  for (const x of UNITS) {
    coolingUnit(s, x)
    frostUnder(s, x + 6, 46, 46, 5)
    frostUnder(s, x + 66, 46, 46, 4)
    frostAtFoot(s, x - 2, s.height - 7, UNIT_PX + 2)
  }
  for (const { x, y } of COOLING_FANS) s.pixels.draw(paintFan(0, !s.isEmpty), x, y)
  controls(s)
  for (const x of UNITS) beacon(s, x + UNIT_PX / 2, 27)
  for (const x of [45, 168, 263]) lightTube(s, x, 40, 2, 0.6)
  for (const x of [65, 188, CONTROLS_X]) glow(s, x, 70, 84, 62, { strength: 0.8, radiusUp: 62 })
}

/* ---------- foundation ---------- */

const CONCRETE = tones('#a89f90')
const OXIDE = tones('#a5482e')
const SAND = tones('#d9ae6c')
/** Piles follow one another at the same pace from one foundation to the next, with one in the middle for the catalogue. */
const PILE = { every: 96, first: -22, width: 44 }
const SAND_TOP = 82

function buriedWall(s: Scene): void {
  const { pixels, width, height } = s
  const next = random(41)
  const strata: [number, Color][] = [[0, '#8a6b4a'], [26, '#94734d'], [44, '#86643f'], [60, '#9b7748']]
  strata.forEach(([y, color], index) => pixels.rect(0, y, width, (strata[index + 1]?.[0] ?? height) - y, color))
  for (const [y] of strata.slice(1)) for (let x = 0; x < width; x += 8) pixels.rect(x, y + (Math.floor(x / 24) % 3) - 1, 8, 1, '#6d5033')
  for (let i = 0; i < 150; i++) pixels.rect(next() * width, 18 + next() * 62, 2 + next() * 4, 1, next() < 0.5 ? '#7a5b3b' : '#a98556')
}

/** Riveted beams painted in red lead, crossed between two piles. */
function braces({ pixels }: Scene, left: number, right: number): void {
  const [top, bottom] = [24, 78]
  for (const [y1, y2] of [[top, bottom], [bottom, top]]) {
    for (let i = 0; i < 7; i++) pixels.line(left, y1 + i - 3, right, y2 + i - 3, i === 0 ? OXIDE.rim : i < 3 ? OXIDE.light : i < 6 ? OXIDE.base : OXIDE.deep)
  }
  const [x, y] = [(left + right) / 2, (top + bottom) / 2]
  pixels.ellipse(x, y, 9, 9, OXIDE.dark).ellipse(x, y, 8, 8, OXIDE.base)
  for (const [dx, dy] of [[-5, -1], [4, -1], [-1, -5], [-1, 4]]) pixels.rect(x + dx, y + dy, 2, 2, OXIDE.rim)
}

function pile(s: Scene, x: number): void {
  const { width } = PILE
  asFurniture(s, (pixels) => {
    pixels.shade(x + width, 20, 7, s.height - 20, 0.62)
    // Round: from the lit side to the dark one, in clear steps.
    const steps: [number, Color][] = [[0, CONCRETE.base], [4, CONCRETE.rim], [12, CONCRETE.light], [22, CONCRETE.base], [32, mix(CONCRETE.base, CONCRETE.dark, 0.55)], [39, CONCRETE.dark]]
    steps.forEach(([from, color], index) => pixels.rect(x + from, 14, (steps[index + 1]?.[0] ?? width) - from, s.height - 14, color))
    for (const y of [36, 58, 80, 102]) pixels.rect(x, y, width, 1, seeThrough('#4d453a', 0.45)).rect(x, y + 1, width, 1, seeThrough('#fff4dc', 0.25))
    pixels.polygon([[x - 9, 14], [x + width + 9, 14], [x + width, 24], [x, 24]], CONCRETE.light).rect(x - 9, 14, width + 18, 2, CONCRETE.rim).line(x + width + 8, 15, x + width, 23, CONCRETE.dark, 2)
    for (const y of [27, 70]) {
      pixels.rect(x - 2, y, width + 4, 6, STEEL.light).rect(x - 2, y, width + 4, 1, CHROME.base).rect(x - 2, y + 5, width + 4, 1, STEEL.deep)
      for (let bolt = 3; bolt < width; bolt += 9) pixels.rect(x + bolt, y + 2, 2, 2, CHROME.light)
    }
  })
}

/** Cut in front of us: the piles still show through the first metres, then the sand hides them. */
function deepSand(s: Scene): void {
  const { pixels, width, height } = s
  const next = random(17)
  const isPile = (x: number) => (((x - PILE.first) % PILE.every) + PILE.every) % PILE.every < PILE.width
  asFurniture(s, () => {
    for (let x = 0; x < width; x++) {
      const fromPile = (((x - PILE.first - PILE.width / 2) % PILE.every) + PILE.every) % PILE.every
      // Heaped against the piles, hollow between them.
      const rise = Math.abs(fromPile - PILE.every / 2) / (PILE.every / 2)
      const top = Math.round(SAND_TOP + 6 - rise * 9)
      for (let y = top; y < height; y++) {
        const depth = (y - top) / (height - top)
        const color = y < top + 2 ? SAND.rim : mix(SAND.light, '#a97b42', depth)
        pixels.dot(x, y, isPile(x) && y >= top + 2 ? seeThrough(color, Math.min(1, 0.42 + depth * 0.75)) : color)
      }
    }
    for (let i = 0; i < 340; i++) {
      const y = SAND_TOP + 8 + next() * (height - SAND_TOP - 8)
      pixels.rect(next() * width, y, 1 + next() * 3, 1, next() < 0.5 ? '#f0d199a0' : '#8f6636a0')
    }
    for (const y of [98, 110]) for (let x = 0; x < width; x += 6) pixels.rect(x, y + Math.round(Math.sin((x / width) * Math.PI * 8) * 2), 6, 1, '#94693880')
  })
}

function workLamp(s: Scene, x: number, y: number): void {
  s.pixels.rect(x, 14, 1, y - 14, '#241e18').rect(x - 3, y, 7, 2, YELLOW.base)
  s.pixels.as(Surface.Lit, (pixels) => pixels.rect(x - 2, y + 2, 5, 4, '#fff2c6'))
  s.pixels.rect(x - 3, y + 6, 7, 1, YELLOW.dark)
  glow(s, x, y + 4, 74, 74, { strength: 0.95, radiusUp: 34 })
}

/** Concrete piles as wide as a corridor, braced with steel, that go down into the sand. */
function piles(s: Scene): void {
  const { pixels, width } = s
  buriedWall(s)
  for (let x = PILE.first - PILE.every; x < width; x += PILE.every) braces(s, x + PILE.width - 2, x + PILE.every + 2)
  // The beam that carries the tower.
  pixels.rect(0, 0, width, 14, CONCRETE.base).rect(0, 0, width, 2, CONCRETE.dark).rect(0, 2, width, 1, CONCRETE.rim).rect(0, 12, width, 2, CONCRETE.deep)
  for (let x = 10; x < width; x += 48) pixels.rect(x, 3, 1, 9, CONCRETE.dark).rect(x + 12, 7, 2, 2, CONCRETE.dark).rect(x + 34, 7, 2, 2, CONCRETE.dark)
  for (let x = PILE.first; x < width; x += PILE.every) pile(s, x)
  deepSand(s)
  for (const x of [48, 144, 240, 336]) workLamp(s, x, 34)
  // What the builders left: steel bars and a bucket.
  asFurniture(s, () => {
    for (let i = 0; i < 4; i++) pixels.rect(126 - i, 82 - i * 2, 40 - i * 3, 2, i % 2 ? OXIDE.light : OXIDE.dark)
    pixels.rect(228, 77, 9, 9, TERRACOTTA.base).rect(228, 77, 9, 1, TERRACOTTA.rim).rect(235, 78, 2, 8, TERRACOTTA.dark)
  })
}

export const MACHINES: Designs = {
  cooling: { lampColor: [0.84, 0.95, 1], levels: 'basement', isBlind: true, plans: [coolingPlant] },
  foundation: { lampColor: [1, 0.86, 0.6], levels: 'basement', plans: [piles] },
}
