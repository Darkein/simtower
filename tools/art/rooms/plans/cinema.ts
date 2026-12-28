import {
  BRASS, CHROME, EBONY, IVORY, OCHRE, PETROL, RED, STEEL, WALNUT, YELLOW, mix, seeThrough, tones, type Color, type Tones,
} from '../../colors.ts'
import { Surface, type Pixels } from '../../engine.ts'
import { SEAT_BACK_PX } from '../../people/audience.ts'
import { onStorey, standInFront, type Designs } from '../design.ts'
import { litBoard } from '../equipment.ts'
import { asFurniture, stool, table } from '../furniture.ts'
import { bulb, cone, glow, shine } from '../lamps.ts'
import { neonSign } from '../neon.ts'
import type { Scene, Side } from '../scene.ts'
import { checkerFloor, mouldedPanels } from '../surfaces.ts'
import { curtain } from '../windows.ts'
import { MODERN_AISLE_END, MODERN_BALCONY, MODERN_ROWS, PALACE_AISLE_END, PALACE_BALCONY, PALACE_ROWS, type Seat } from './cinemaSeats.ts'
import { UPPER_FLOOR_Y, storeyFloor } from './tall.ts'

/* One hall over two floors, 384 × 122, with its foyer below. The screen faces us, and we see the audience from behind. The lamps go down when the film starts: see `isShow`. */

interface Screen { x: number; y: number; width: number; height: number }
/** Lights down everywhere but in the foyer and in the projection booth. */
const SHOW_LIGHT = 0.36
const FILM_GLOW = [0.92, 1, 0.92] as const

/* ---------- films ---------- */

type Film = (pixels: Pixels, screen: Screen) => void

/** A red rocket on a planet with a ring in its sky. */
const rocketFilm: Film = (pixels, { x, y, width, height }) => {
  const ground = y + height
  for (const [i, color] of ['#2a1a3a', '#452349', '#74345a', '#b04a52', '#e08a4a'].entries()) pixels.rect(x, y + i * 12, width, height - i * 12, color)
  for (let i = 0; i < 34; i++) pixels.dot(x + ((i * 47) % width), y + ((i * 19) % 30), i % 4 ? '#f0dcae' : '#ffffff')
  pixels.ellipse(x + 118, y + 20, 13, 13, '#e8c27a').ellipse(x + 121, y + 23, 9, 9, '#cf9a54')
  for (let i = -24; i <= 24; i++) pixels.rect(x + 118 + i, y + 21 + Math.round(i * 0.2) + (Math.abs(i) < 12 ? 3 : 0), 1, 2, '#ffe9b8')
  pixels.polygon([[x, ground - 14], [x + 24, ground - 26], [x + 44, ground - 16], [x + 78, ground - 22], [x + 112, ground - 12], [x + 140, ground - 24], [x + width, ground - 12], [x + width, ground], [x, ground]], '#7a2f3a')
  pixels.rect(x, ground - 10, width, 10, '#4a1f30').ellipse(x + 30, ground - 5, 9, 2, '#331522').ellipse(x + 100, ground - 4, 12, 2, '#331522')
  const nose = x + 58
  pixels.polygon([[nose, y + 8], [nose + 7, y + 24], [nose + 7, y + 48], [nose - 7, y + 48], [nose - 7, y + 24]], '#f2e6cc').polygon([[nose, y + 8], [nose + 5, y + 20], [nose - 5, y + 20]], '#d8372c')
  pixels.rect(nose + 3, y + 22, 4, 26, '#c9b48e').ellipse(nose, y + 29, 3, 3, '#7fd0c0').ellipse(nose, y + 29, 1.6, 1.6, '#e6fff4')
  pixels.polygon([[nose - 7, y + 38], [nose - 14, y + 56], [nose - 7, y + 50]], '#d8372c').polygon([[nose + 7, y + 38], [nose + 14, y + 56], [nose + 7, y + 50]], '#9a2226').rect(nose - 4, y + 48, 8, 3, '#3a2a30')
  for (const [offset, color] of [[86, '#f2e6cc'], [96, '#ffd98a']] as const) pixels.rect(x + offset, ground - 28, 5, 9, color).ellipse(x + offset + 2.5, ground - 30, 3, 3, '#ffffff').rect(x + offset + 1, ground - 31, 3, 2, '#5a2a4a').rect(x + offset, ground - 20, 2, 3, color).rect(x + offset + 3, ground - 20, 2, 3, color)
}

/** A night train on a viaduct, under the moon. */
const trainFilm: Film = (pixels, { x, y, width, height }) => {
  const ground = y + height
  for (const [i, color] of ['#1d3a3c', '#28504c', '#3a6a5c', '#6a8f6a', '#c9b878'].entries()) pixels.rect(x, y + i * 10, width, height - i * 10, color)
  pixels.ellipse(x + 34, y + 17, 11, 11, '#fbf0c8').ellipse(x + 30, y + 14, 2.5, 2.5, '#e2d29c').ellipse(x + 38, y + 21, 2, 2, '#e2d29c')
  pixels.polygon([[x, ground], [x, y + 42], [x + 30, y + 34], [x + 62, y + 46], [x + 100, y + 32], [x + width, y + 44], [x + width, ground]], '#2c4a44')
  pixels.rect(x, y + 42, width, 4, '#d8b88a').rect(x, y + 42, width, 1, '#f6dcae').rect(x, y + 46, width, height - 46, '#a87a58')
  for (let i = 4; i + 15 < width; i += 22) pixels.rect(x + i, y + 54, 15, height - 54, '#2c4a44').ellipse(x + i + 7.5, y + 55, 7.5, 6, '#2c4a44').rect(x + i + 15, y + 46, 1, height - 46, '#7a523e')
  const wheel = (left: number) => pixels.ellipse(left, y + 40, 2.5, 2.5, '#1a1418').dot(left, y + 40, '#d8b88a')
  for (const [i, color] of ['#8a2836', '#8a2836', '#b8752e', '#8a2836'].entries()) {
    const left = x + 58 + i * 26
    pixels.rect(left, y + 26, 24, 12, color).rect(left, y + 25, 24, 1, '#f0dcae').rect(left + 24, y + 35, 2, 1, '#1a1418')
    for (let window = 3; window < 21; window += 5) pixels.rect(left + window, y + 28, 3, 4, '#ffe08a')
    wheel(left + 5)
    wheel(left + 18)
  }
  pixels.rect(x + 32, y + 28, 24, 10, '#2a2228').rect(x + 48, y + 21, 9, 17, '#3a2f36').rect(x + 50, y + 24, 5, 5, '#ffe08a').rect(x + 36, y + 22, 4, 6, '#2a2228').rect(x + 32, y + 28, 22, 1, '#6a5a58').rect(x + 30, y + 31, 3, 3, '#fff6cc')
  for (const left of [38, 45, 53]) wheel(x + left)
  pixels.polygon([[x + 30, y + 31], [x + 30, y + 34], [x, y + 41], [x, y + 26]], '#fff0b438')
  for (const [left, top, size] of [[39, 16, 4], [48, 11, 5], [60, 8, 6], [75, 6, 7], [92, 5, 6], [108, 6, 5]]) pixels.ellipse(x + left, y + top, size, size * 0.6, '#e6e0c8').ellipse(x + left - 1, y + top - 1, size * 0.6, size * 0.35, '#fffbe8')
}

/* ---------- hall ---------- */

/** White between two shows, lit by what is shown on it during one. */
function screenFrame({ pixels, isEmpty }: Scene, { x, y, width, height }: Screen): void {
  pixels.rect(x - 4, y - 4, width + 8, height + 8, '#17120f').rect(x - 5, y - 5, width + 10, 1, BRASS.base)
  // Its white is the same all over: the lamps would draw rings on it.
  pixels.as(isEmpty ? Surface.Wall : Surface.Lit, () => pixels.rect(x, y, width, height, isEmpty ? '#b8b2a2' : '#e4dbc4').rect(x, y, width, 1, '#cfc6b0').rect(x, y + height - 1, width, 1, '#cfc6b0'))
}

interface SeatStyle { velvet: Tones; frame: Tones; isRound: boolean }

/** A folding seat from behind: `y` is the floor under it. Whoever sits there is seen above its back only. */
function seatFromBehind({ pixels }: Scene, { x, y }: Seat, { velvet, frame, isRound }: SeatStyle): void {
  const top = y - SEAT_BACK_PX
  pixels.shade(x - 11, y - 1, 22, 2, 0.6)
  pixels.rect(x - 7, y - 3, 2, 3, STEEL.dark).rect(x + 5, y - 3, 2, 3, STEEL.dark)
  for (const side of [x - 11, x + 9]) pixels.rect(side, y - 11, 2, 10, frame.dark).rect(side, y - 11, 2, 1, frame.light)
  if (isRound) {
    pixels.rect(x - 9, top + 2, 18, 13, velvet.base).rect(x - 8, top + 1, 16, 1, velvet.base).rect(x - 6, top, 12, 1, frame.rim).rect(x - 8, top + 1, 2, 1, frame.light).rect(x + 6, top + 1, 2, 1, frame.base)
    pixels.rect(x - 9, top + 2, 1, 13, frame.light).rect(x + 8, top + 2, 1, 13, frame.dark).rect(x - 9, top + 14, 18, 1, frame.dark)
    pixels.rect(x - 8, top + 3, 16, 1, velvet.light).rect(x + 7, top + 3, 1, 11, velvet.dark).rect(x - 8, top + 13, 16, 1, velvet.dark)
    for (const [column, row] of [[-4, 6], [3, 6], [0, 9]]) pixels.dot(x + column, top + row, velvet.dark).dot(x + column, top + row + 1, velvet.light)
  } else {
    pixels.rect(x - 9, top, 18, 15, velvet.base).rect(x - 9, top, 18, 1, velvet.rim).rect(x - 9, top + 1, 18, 4, velvet.light).rect(x - 9, top + 5, 18, 1, velvet.dark)
    pixels.rect(x - 9, top + 12, 18, 3, frame.base).rect(x + 8, top + 1, 1, 14, velvet.dark).rect(x, top + 6, 1, 6, velvet.dark)
  }
}

const EDGE_LIGHT = '#8f8478'

/** In the dark, the screen draws the top of the seats. */
function lightSeats({ back }: Scene, rows: readonly (readonly Seat[])[]): void {
  for (const [row, seats] of rows.entries()) for (const { x, y } of seats) back.rect(x - 8, y - SEAT_BACK_PX, 16, 1, mix(EDGE_LIGHT, '#1a1416', row * 0.22))
}

/** On the flat, at the end of a row: a free place with its sign on the floor. */
function wheelchairPlace({ pixels }: Scene, { x, y }: Seat, color: Color): void {
  pixels.rect(x - 11, y - 7, 22, 1, color).rect(x - 11, y - 1, 22, 1, color).rect(x - 11, y - 7, 1, 7, color).rect(x + 10, y - 7, 1, 7, color)
  pixels.rect(x - 1, y - 6, 2, 1, color).rect(x - 1, y - 5, 1, 2, color).rect(x, y - 4, 3, 1, color).dot(x - 3, y - 4, color).dot(x - 3, y - 3, color).rect(x - 2, y - 2, 4, 1, color).dot(x + 2, y - 3, color)
}

const POPCORN = ['#fff0b8', '#f6d468', '#e8b440']

/** A glass box full of popcorn, on a counter. */
function popcornMachine(s: Scene, x: number, y: number, tone = RED): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x, y - 4, 18, 4, tone.dark).rect(x - 1, y - 24, 20, 4, tone.base).rect(x - 1, y - 24, 20, 1, tone.rim).rect(x + 3, y - 26, 12, 2, tone.light).rect(x, y - 20, 1, 16, BRASS.light).rect(x + 17, y - 20, 1, 16, BRASS.base)
  })
  s.pixels.as(s.isEmpty ? Surface.Furniture : Surface.Lit, (pixels) => {
    pixels.rect(x + 1, y - 20, 16, 16, s.isEmpty ? '#6a5a40' : '#8a4f22')
    pixels.rect(x + 6, y - 20, 6, 4, CHROME.base).rect(x + 6, y - 16, 6, 1, CHROME.dark)
    for (let i = 0; i < 16; i++) for (let j = 0; j < 7 + ((i * 5) % 3); j++) pixels.dot(x + 1 + i, y - 5 - j, s.isEmpty ? '#a8986a' : POPCORN[(i * 3 + j * 7 + ((i * j) % 5)) % 3])
  })
  glow(s, x + 9, y - 10, 26, 24, { strength: 0.5 })
}

/** Cones of popcorn, ready to be taken. */
const popcornCones = ({ pixels }: Scene, x: number, y: number, count: number): void => {
  for (let i = 0; i < count; i++) pixels.rect(x + i * 6, y - 5, 4, 5, i % 2 ? RED.base : IVORY.light).rect(x + 1 + i * 6, y - 5, 1, 5, i % 2 ? IVORY.light : RED.base).rect(x + i * 6, y - 7, 4, 2, POPCORN[1]).dot(x + 1 + i * 6, y - 8, POPCORN[0])
}

/** The hours and the titles, as lines of light: nothing to read. */
function programme(s: Scene, x: number, y: number, width: number): void {
  litBoard(s, x, y, width, 21, (pixels) => {
    const [title, hour] = s.isEmpty ? ['#6a6048', '#5a5244'] : ['#ffd98a', '#ff9a5a']
    for (const [row, length] of [0.62, 0.45, 0.56].entries()) {
      for (let i = 0; i < width * length; i += 2) if (i % 12 < 9) pixels.rect(x + 4 + i, y + 4 + row * 5, 1, 3, title)
      for (const at of [15, 12, 7, 4]) pixels.rect(x + width - at, y + 4 + row * 5, 2, 3, hour)
    }
  })
}

function poster(s: Scene, x: number, y: number, isRocket: boolean): void {
  const { pixels } = s
  pixels.shade(x + 2, y + 2, 20, 28, 0.7).rect(x, y, 20, 28, BRASS.base).rect(x, y, 20, 1, BRASS.rim).rect(x + 1, y + 1, 18, 26, isRocket ? '#74345a' : '#28504c')
  if (isRocket) pixels.ellipse(x + 14, y + 7, 3, 3, '#f0cf82').polygon([[x + 8, y + 5], [x + 11, y + 11], [x + 11, y + 18], [x + 5, y + 18], [x + 5, y + 11]], '#f2e6cc').polygon([[x + 5, y + 14], [x + 2, y + 20], [x + 5, y + 19]], '#d8372c').polygon([[x + 11, y + 14], [x + 14, y + 20], [x + 11, y + 19]], '#d8372c')
  else pixels.ellipse(x + 10, y + 9, 5, 5, '#fbf0c8').rect(x + 2, y + 15, 15, 3, '#2a2228').rect(x + 4, y + 13, 2, 2, '#2a2228').rect(x + 1, y + 18, 18, 2, '#d8b88a')
  pixels.rect(x + 4, y + 22, 12, 1, '#fff0cf').rect(x + 6, y + 24, 8, 1, '#fff0cf')
}

/** The room of the projectionist, 46 wide, on the upper floor. */
function booth(s: Scene, x: number, wall: Color): void {
  const { pixels } = s
  pixels.rect(x, 4, 46, 54, wall).rect(x, 4, 46, 1, tones(wall).light)
  shine(s, () => pixels.rect(x + 3, 9, 40, 27, s.isEmpty ? '#2c2620' : '#b98a50'))
  pixels.rect(x + 24, 12, 16, 1, WALNUT.base)
  for (const left of [25, 30, 35]) pixels.ellipse(x + left + 1, 10, 2, 2, STEEL.light).dot(x + left + 1, 10, STEEL.deep)
  if (!s.isEmpty) glow(s, x + 23, 20, 30, 22, { strength: 0.6 })
}

/** The projector and the wall under the window, in front of the projectionist. `lens`: where the film goes. */
function boothFront(s: Scene, x: number, wall: Color, lens: Side): void {
  const at = (offset: number, width: number) => (lens < 0 ? x + offset : x + 46 - offset - width)
  asFurniture(s, (pixels) => {
    mouldedPanels(s, x, 35, 46, 22, wall, 16)
    pixels.rect(x, 34, 46, 2, STEEL.rim).rect(x, 4, 3, 53, tones(wall).dark).rect(x + 43, 4, 3, 53, tones(wall).dark)
    pixels.rect(at(6, 15), 19, 15, 9, STEEL.light).rect(at(6, 15), 19, 15, 1, STEEL.rim).rect(at(10, 5), 28, 5, 6, STEEL.dark).rect(at(0, 6), 20, 6, 4, CHROME.base).rect(at(0, 6), 20, 6, 1, CHROME.rim)
    for (const [offset, y] of [[10, 14], [18, 15]]) {
      const center = at(offset, 1) + 0.5
      pixels.ellipse(center, y, 4.4, 4.4, CHROME.dark).ellipse(center, y, 3, 3, STEEL.base).dot(center, y, CHROME.rim)
    }
  })
}

/** Lights down, then what shines in the dark: the film, its beam, and small lamps on the floor. */
function runFilm(s: Scene, screen: Screen, film: Film, { lens, dark, rows, floorLamps }: { lens: Seat; dark: readonly (readonly [number, number, number, number])[]; rows: readonly (readonly Seat[])[]; floorLamps: readonly Seat[] }): void {
  const { x, y, width, height } = screen
  s.front.surface = s.back.surface = Surface.Wall
  for (const area of dark) s.front.shade(...area, SHOW_LIGHT)
  s.back.as(Surface.Lit, (pixels) => {
    film(pixels, screen)
    const [near, far] = lens.x > x ? [x + width, x] : [x, x + width]
    for (const [opacity, spread] of [[0.1, 1], [0.1, 0.62]]) {
      const margin = (height * (1 - spread)) / 2
      pixels.polygon([[lens.x, lens.y - 1], [near, y + margin], [near, y + height - margin], [lens.x, lens.y + 2]], seeThrough('#fff6da', opacity))
    }
    // It goes on along the screen, weaker.
    pixels.polygon([[near, y], [far, y], [near, y + height]], seeThrough('#fff6da', 0.05))
    for (const lamp of floorLamps) pixels.rect(lamp.x, lamp.y, 3, 1, bulb(s))
    lightSeats(s, rows)
  })
  s.lamps.push({ kind: 'glow', x: x + width / 2, y: y + height / 2, radiusX: width * 1.2, radiusY: height * 1.5, radiusUp: height, color: FILM_GLOW, strength: 0.62 })
}

/* ---------- first plan ---------- */

const PALACE_WALL = '#6f2029'
const PALACE_SCREEN: Screen = { x: 54, y: 11, width: 160, height: 64 }
const PALACE_FOYER_X = 270
const PALACE_BOOTH_X = 338
const PALACE_SEATS: SeatStyle = { velvet: tones('#b02c34'), frame: BRASS, isRound: true }

/** Gold and red velvet: an old picture palace. Its rows bend around the screen, and a balcony hangs over its foyer. */
function picturePalace(s: Scene): void {
  const { pixels, width, height } = s
  pixels.rect(0, 0, width, height, PALACE_WALL)
  for (let x = 0; x < width; x += 8) pixels.rect(x, 4, 1, height, '#7f2932').rect(x + 1, 4, 1, height, '#64191f')
  pixels.rect(0, 0, width, 4, '#2b0f13').rect(0, 4, width, 1, BRASS.base)
  // Golden fans on each side of the screen: the right one is over the entrance of the hall.
  for (const [x, y] of [[17, 0], [252, 42]]) {
    for (let i = -4; i <= 4; i++) pixels.line(x, y + 42, x + i * 3, y + 24 + Math.abs(i) * 2, i % 2 ? BRASS.dark : BRASS.light)
    pixels.rect(x - 8, y + 42, 17, 2, BRASS.light).rect(x - 5, y + 44, 11, 2, BRASS.base).rect(x - 3, y + 46, 5, 3, BRASS.dark)
    if (!s.isShow) {
      shine(s, () => pixels.rect(x - 4, y + 40, 9, 2, bulb(s)))
      glow(s, x, y + 38, 60, 46, { strength: 0.9, radiusUp: 34 })
    }
  }
  screenFrame(s, PALACE_SCREEN)
  curtain(s, 35, 8, 15, 74, '#a8323c')
  curtain(s, 218, 8, 15, 74, '#a8323c')
  for (let i = 0; i < 200; i++) pixels.rect(34 + i, 5, 1, 4 + Math.round(Math.abs(Math.sin((i / 200) * Math.PI * 7)) * 4), ['#a8323c', '#c84a4c', '#a8323c', '#7a1f28'][i % 4])
  // The stage, then a carpet that goes down to us.
  mouldedPanels(s, 0, 84, PALACE_FOYER_X, 12, '#5a2f22', 20)
  pixels.rect(0, 82, PALACE_FOYER_X, 2, BRASS.light).rect(0, 84, PALACE_FOYER_X, 1, BRASS.deep)
  pixels.rect(0, 96, PALACE_FOYER_X, 26, '#541a24').rect(0, 96, PALACE_FOYER_X, 1, '#2a0d12')
  for (let y = 100; y < 122; y += 6) for (let x = (y / 2) % 12; x < PALACE_FOYER_X; x += 12) pixels.rect(x, y, 2, 1, '#8a4a34').dot(x, y - 1, '#6c2b30').dot(x, y + 1, '#6c2b30')
  if (!s.isShow) for (const x of [70, 134, 198]) glow(s, x, 92, 80, 46, { strength: 0.6, radiusUp: 70 })
  wheelchairPlace(s, PALACE_AISLE_END, '#d8b46a')
  for (const row of PALACE_ROWS) for (const seat of row) seatFromBehind(s, seat, PALACE_SEATS)

  booth(s, PALACE_BOOTH_X, '#4a1a22')
  onStorey(s, 0, () => palaceFoyer(s))
  storeyFloor(s, 234, width, UPPER_FLOOR_Y, { floor: '#5a1b26', edge: BRASS, hasLamps: false })
  if (!s.isShow) {
    glow(s, 282, 8, 90, 60, { strength: 0.9 })
    glow(s, 270, 30, 70, 50, { strength: 0.6 })
    shine(s, () => {
      for (let x = 244; x < 334; x += 9) pixels.rect(x, 5, 4, 1, bulb(s))
    })
  }
  for (const seat of PALACE_BALCONY) seatFromBehind(s, seat, PALACE_SEATS)

  standInFront(s)
  boothFront(s, PALACE_BOOTH_X, '#4a1a22', -1)
  // The rail of the balcony, seen from its end.
  asFurniture(s, () => s.pixels.rect(233, 43, 6, 21, '#8a2f36').rect(233, 43, 6, 2, RED.rim).rect(232, 42, 8, 1, BRASS.rim).rect(233, 47, 1, 16, BRASS.light).rect(238, 47, 1, 16, BRASS.dark))
  onStorey(s, 0, () => palaceCounter(s))
  if (s.isShow) {
    const floorLamps = [10, 24, 256].flatMap((x) => [104, 113].map((y) => ({ x, y })))
    runFilm(s, PALACE_SCREEN, rocketFilm, { lens: { x: PALACE_BOOTH_X, y: 22 }, dark: [[0, 0, PALACE_BOOTH_X, UPPER_FLOOR_Y], [0, UPPER_FLOOR_Y, PALACE_FOYER_X, 64]], rows: [...PALACE_ROWS, PALACE_BALCONY], floorLamps })
  }
}

/** Behind the ticket desk: posters and the programme, under rows of bulbs. */
function palaceFoyer(s: Scene): void {
  const { pixels, width } = s
  const left = PALACE_FOYER_X
  const room = width - left
  pixels.rect(left, 0, room, 48, '#dcb868')
  for (let x = left + 6; x < width; x += 9) pixels.rect(x, 0, 1, 46, '#cba557')
  mouldedPanels(s, left, 34, room, 13, '#7a2a30', 18)
  s.pixels.rect(left, 48, room, 10, '#efe0be')
  for (let x = left; x < width; x += 12) pixels.polygon([[x, 53], [x + 6, 49], [x + 12, 53], [x + 6, 57]], '#a8323c')
  pixels.rect(left, 48, room, 1, '#5a3a2a').rect(left, 0, 5, 58, BRASS.base).rect(left, 0, 1, 58, BRASS.rim).rect(left + 4, 0, 1, 58, BRASS.dark)
  shine(s, () => {
    for (let x = left + 8; x < width - 2; x += 6) pixels.rect(x, 1, 3, 3, (x / 6) % 2 < 1 ? bulb(s) : s.isEmpty ? '#a89c80' : '#ffc861')
  })
  glow(s, left + room / 2, 6, 74, 56, { strength: 0.95 })
  poster(s, left + 12, 11, false)
  programme(s, left + 38, 9, 48)
  pixels.rect(left + 91, 9, 19, 22, WALNUT.dark)
  for (const y of [16, 23, 30]) {
    for (let i = 0; i < 4; i++) pixels.rect(left + 93 + i * 4, y - 5, 3, 5, [RED.base, OCHRE.base, PETROL.base, IVORY.base][(i + y) % 4]).rect(left + 93 + i * 4, y - 5, 3, 1, [RED.rim, OCHRE.rim, PETROL.rim, IVORY.rim][(i + y) % 4])
    pixels.rect(left + 91, y, 19, 1, BRASS.light)
  }
}

function palaceCounter(s: Scene): void {
  asFurniture(s, (pixels) => {
    const left = 314
    pixels.rect(left, 32, 70, 25, '#a8323c')
    mouldedPanels(s, left, 32, 70, 25, '#a8323c', 14)
    pixels.rect(left - 2, 29, 72, 3, IVORY.light).rect(left - 2, 29, 72, 1, IVORY.rim).rect(left - 2, 31, 72, 1, BRASS.base).rect(left, 54, 70, 1, BRASS.rim)
    pixels.rect(left + 3, 22, 10, 7, STEEL.light).rect(left + 3, 22, 10, 1, STEEL.rim).rect(left + 5, 20, 6, 2, IVORY.light).rect(left + 15, 28, 5, 1, OCHRE.light)
  })
  popcornMachine(s, 342, 29)
  popcornCones(s, 363, 29, 1)
}

/* ---------- second plan ---------- */

const MODERN_WALL = '#1f5350'
const MODERN_SCREEN: Screen = { x: 170, y: 8, width: 168, height: 64 }
const MODERN_FOYER_WIDTH = 116
const MODERN_SEATS: SeatStyle = { velvet: OCHRE, frame: tones('#2a3f3c'), isRound: false }
/** Between the two blocks of seats. */
const MODERN_AISLE = { x: 243, width: 22 }

/** Green and yellow, with straight rows on steps, on both sides of an aisle that goes down to the screen. */
function modernCinema(s: Scene): void {
  const { pixels, width, height } = s
  pixels.rect(0, 0, width, height, MODERN_WALL)
  // Padded squares on the walls, for the sound.
  for (let y = 5; y < 84; y += 14) for (let x = -7 * ((y / 14) & 1); x < width; x += 28) pixels.rect(x + 1, y + 1, 26, 12, (x + y) % 3 ? '#245c58' : '#286662').rect(x + 1, y + 1, 26, 1, '#357570').rect(x + 1, y + 12, 26, 1, '#163f3c')
  pixels.rect(0, 0, width, 5, '#12302e')
  if (!s.isShow) {
    shine(s, () => {
      for (let x = 60; x < width - 8; x += 14) pixels.rect(x, 4, 8, 1, bulb(s))
    })
    for (const x of [88, 145, 200, 254, 308, 362]) cone(s, x, 2, 124, { strength: 0.8, opening: 0.7, base: 12 })
  }
  screenFrame(s, MODERN_SCREEN)
  for (let x = MODERN_FOYER_WIDTH; x < width; x += 9) pixels.rect(x, 80, 1, 14, '#0f302e').rect(x + 1, 80, 8, 14, WALNUT.base).rect(x + 1, 80, 1, 14, WALNUT.light)
  pixels.rect(MODERN_FOYER_WIDTH, 79, width, 1, OCHRE.base)
  // One step for each row, with its light in the aisle.
  for (const [step, y] of [92, 102, 112].entries()) pixels.rect(MODERN_FOYER_WIDTH, y, width, 10, ['#223b38', '#294541', '#2f4e4a'][step]).rect(MODERN_FOYER_WIDTH, y, width, 1, '#4a726b').rect(MODERN_FOYER_WIDTH, y + 9, width, 1, '#142624')
  for (const y of [92, 102, 112]) pixels.rect(MODERN_AISLE.x, y + 1, MODERN_AISLE.width, 8, '#7a4a24').rect(MODERN_AISLE.x, y + 1, MODERN_AISLE.width, 1, OCHRE.dark)
  onStorey(s, 0, () => modernFoyer(s))
  storeyFloor(s, 0, MODERN_FOYER_WIDTH + 8, UPPER_FLOOR_Y, { floor: '#2c4a46', edge: OCHRE, hasLamps: false })
  booth(s, 0, '#163634')
  pixels.rect(MODERN_FOYER_WIDTH, 64, 8, 58, OCHRE.base).rect(MODERN_FOYER_WIDTH, 64, 1, 58, OCHRE.rim).rect(MODERN_FOYER_WIDTH + 7, 64, 1, 58, OCHRE.dark)
  wheelchairPlace(s, MODERN_AISLE_END, '#e8d8a8')
  for (const seat of [...MODERN_BALCONY, ...MODERN_ROWS.flat()]) seatFromBehind(s, seat, MODERN_SEATS)

  standInFront(s)
  boothFront(s, 0, '#163634', 1)
  onStorey(s, 0, () => modernCounter(s))
  if (s.isShow) {
    const floorLamps = [93, 103, 113].flatMap((y) => [MODERN_AISLE.x + 1, MODERN_AISLE.x + MODERN_AISLE.width - 4].map((x) => ({ x, y })))
    runFilm(s, MODERN_SCREEN, trainFilm, { lens: { x: 46, y: 22 }, dark: [[46, 0, width - 46, UPPER_FLOOR_Y], [MODERN_FOYER_WIDTH, UPPER_FLOOR_Y, width - MODERN_FOYER_WIDTH, 64], [0, UPPER_FLOOR_Y, MODERN_FOYER_WIDTH, 5]], rows: [...MODERN_ROWS, MODERN_BALCONY], floorLamps })
  }
}

function modernFoyer(s: Scene): void {
  const { pixels } = s
  const room = MODERN_FOYER_WIDTH
  pixels.rect(0, 0, room, 48, '#efdfbd').rect(0, 0, room, 3, '#c9b48e')
  pixels.polygon([[0, 48], [0, 22], [40, 48]], '#d8762e').polygon([[room - 34, 0], [room, 0], [room, 30]], '#2f7a72')
  pixels.rect(0, 45, room, 3, WALNUT.base)
  checkerFloor({ ...s, width: room }, '#e4d2ac', '#2f5f5a', 12)
  neonSign(s, 'CINÉ', 48, 5, '#ff5a3c')
  poster(s, 91, 9, true)
  shine(s, () => {
    for (const x of [30, 78]) pixels.rect(x - 9, 2, 18, 1, bulb(s))
  })
  for (const x of [30, 78]) cone(s, x, 0, 62, { strength: 0.9, opening: 0.9, base: 12 })
  stool(s, 102, 55, 15, RED)
}

function modernCounter(s: Scene): void {
  asFurniture(s, (pixels) => {
    pixels.rect(2, 32, 58, 25, '#e0a02e')
    for (let x = 5; x < 58; x += 6) pixels.rect(x, 34, 2, 21, '#c4861f')
    pixels.rect(1, 29, 61, 3, EBONY.light).rect(1, 29, 61, 1, CHROME.light).rect(2, 55, 58, 2, EBONY.base)
    pixels.rect(48, 22, 10, 7, STEEL.light).rect(48, 22, 10, 1, STEEL.rim).rect(50, 20, 6, 2, IVORY.light)
  })
  popcornMachine(s, 17, 29, tones('#2f7a72'))
  popcornCones(s, 4, 29, 2)
  table(s, 82, 57, 14, { height: 20, top: YELLOW, legStyle: 'central' })
  popcornCones(s, 84, 37, 1)
}

export const CINEMA: Designs = {
  cinema: { lampColor: [1, 0.84, 0.56], levels: 'above', isBlind: true, plans: [picturePalace, modernCinema] },
}
