import {
  BRASS, CELADON, CHROME, FAIENCE, GREEN, IVORY, SAGE, STEEL, TERRACOTTA, tones, type Tones,
} from '../../colors.ts'
import { Surface } from '../../engine.ts'
import { standInFront, type Designs } from '../design.ts'
import { desk } from '../equipment.ts'
import { asFurniture, cabinet, deskChair, laptop, monitor, painting, plant, table } from '../furniture.ts'
import { glow, lightTube, tableLamp } from '../lamps.ts'
import type { Canvas, Scene } from '../scene.ts'
import { slabFloor } from '../surfaces.ts'
import { shopWindow } from '../windows.ts'

const MINT = tones('#a9cfb0')
const BONE = tones('#efe6cf')
const PALE_OAK = tones('#cfae7e')

/** White above pale green, a rail to lean on, a clean floor. */
function clinicWalls(s: Scene): void {
  const { pixels, width } = s
  pixels.rect(0, 0, width, 48, '#eff0e4').rect(0, 0, width, 3, '#c8cfbf').rect(0, 3, width, 1, '#aab39f')
  pixels.rect(0, 29, width, 17, MINT.base).rect(0, 28, width, 1, MINT.rim).rect(0, 33, width, 1, FAIENCE.rim).rect(0, 34, width, 1, MINT.dark).rect(0, 46, width, 2, '#6f8a72')
  slabFloor(s, '#c3c9b2', 30)
}

/** The green cross of those who take care of people, lit when they are there. */
function cross(s: Scene, x: number, y: number): void {
  const isOn = !s.isEmpty
  s.pixels.shade(x + 1, y + 1, 15, 15, 0.85).rect(x - 1, y - 1, 15, 15, FAIENCE.rim).outline(x - 1, y - 1, 15, 15, CHROME.dark)
  s.pixels.as(isOn ? Surface.Lit : Surface.Wall, (pixels) => pixels.rect(x + 4, y + 1, 5, 11, isOn ? '#2fae6a' : '#3d7d5a').rect(x + 1, y + 4, 11, 5, isOn ? '#2fae6a' : '#3d7d5a').rect(x + 5, y + 2, 3, 1, '#8fe0b0').rect(x + 2, y + 5, 2, 1, '#8fe0b0'))
  if (isOn) glow(s, x + 6, y + 6, 22, 22, { strength: 0.35, color: [0.62, 1.1, 0.8] })
}

/** Letters that shrink from one row to the next. */
function eyeChart({ pixels }: Canvas, x: number, y: number): void {
  const ink = '#2f2c28'
  pixels.shade(x + 2, y + 2, 15, 23, 0.82).rect(x, y, 15, 23, '#fbfaf0').outline(x, y, 15, 23, CHROME.base)
  pixels.map(x + 5, y + 2, ['#####', '#....', '####.', '#....', '#####'], { '#': ink })
  pixels.map(x + 3, y + 9, ['###.###', '#....#.', '#....#.', '###..#.'], { '#': ink })
  pixels.map(x + 3, y + 15, ['##.#.##', '#..#.#.'], { '#': ink })
  for (let i = 3; i < 12; i += 2) pixels.dot(x + i, y + 19, ink)
}

/** Hung from its stand, and in good spirits. */
function skeleton(s: Scene, x: number, y: number): void {
  asFurniture(s, (pixels) => {
    pixels.rect(x + 4, y - 41, 1, 40, STEEL.base).rect(x + 4, y - 41, 4, 1, STEEL.base).rect(x, y - 1, 9, 1, STEEL.dark)
    const bones = [
      '..#####..', '.#######.', '.#kk#kk#.', '.###k###.', '..#####..', '..k#k#k..', '....#....', '.#######.', '#..#k#..#', '#.#####.#', '#..#k#..#', '#.#####.#', '#..#k#..#', '#...#...#',
      '#.#####.#', '#.##k##.#', '..#...#..', '..#...#..', '..#...#..', '..#...#..', '..#...#..', '..o...o..', '..#...#..', '..#...#..', '..#...#..', '..#...#..', '..#...#..', '.##...##.',
    ]
    // Pale on a pale wall: a thin shadow around it.
    for (const [aside, down] of [[-1, 0], [1, 0], [0, 1]]) pixels.map(x + aside, y - 40 + down, bones, { '#': '#7f8a70', o: '#7f8a70' })
    pixels.map(x, y - 40, bones, { '#': BONE.light, k: STEEL.dark, o: BONE.dark })
  })
}

/** For the examinations: chrome legs, a green cushion under a sheet of paper, one end raised. */
function couch(s: Scene, x: number, y: number, width: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 2, y - 1, width, 2, 0.7)
    pixels.rect(x + 3, y - 10, 2, 10, CHROME.base).rect(x + width - 5, y - 10, 2, 10, CHROME.dark).rect(x + 5, y - 5, width - 10, 1, CHROME.dark)
    pixels.rect(x, y - 14, width, 4, SAGE.base).rect(x, y - 14, width, 1, SAGE.light).rect(x, y - 11, width, 1, SAGE.dark)
    pixels.polygon([[x + width - 14, y - 14], [x + width - 2, y - 23], [x + width, y - 20], [x + width - 8, y - 12]], SAGE.base).line(x + width - 14, y - 15, x + width - 3, y - 23, SAGE.rim)
    pixels.rect(x + 2, y - 16, width - 16, 2, FAIENCE.rim).rect(x + 2, y - 14, 7, 3, FAIENCE.light).line(x + width - 15, y - 16, x + width - 5, y - 24, FAIENCE.rim, 2)
  })
}

/** Chairs in a row, seen from the front. */
function waitingChairs(s: Scene, x: number, count: number, step = 15): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 1, 54, count * step - 2, 1, 0.7).rect(x + 2, 47, count * step - 5, 1, CHROME.dark)
    for (let i = 0; i < count; i++) {
      const left = x + i * step
      pixels.rect(left + 5, 41, 2, 2, CHROME.dark).rect(left, 33, 12, 7, SAGE.base).rect(left + 1, 32, 10, 1, SAGE.rim).rect(left + 1, 40, 10, 1, SAGE.dark).rect(left, 33, 1, 7, SAGE.light).rect(left + 11, 33, 1, 7, SAGE.dark)
      pixels.rect(left - 1, 43, 14, 3, SAGE.light).rect(left - 1, 43, 14, 1, SAGE.rim).rect(left - 1, 46, 14, 1, SAGE.deep)
      pixels.rect(left + 1, 47, 1, 8, CHROME.base).rect(left + 10, 47, 1, 8, CHROME.dark)
    }
  })
}

/** Things to read while waiting. */
function magazines(s: Scene, x: number, y: number): void {
  table(s, x, y, 16, { height: 8, top: PALE_OAK })
  s.pixels.rect(x + 3, y - 10, 6, 2, TERRACOTTA.base).rect(x + 3, y - 10, 6, 1, TERRACOTTA.rim).rect(x + 8, y - 9, 5, 1, IVORY.rim)
}

/** A satin glass partition: one may be seen, not recognised. */
function satinWall({ pixels }: Canvas, x: number): void {
  pixels.rect(x, 4, 3, 50, FAIENCE.base).rect(x, 4, 1, 50, FAIENCE.rim).rect(x + 2, 4, 1, 50, FAIENCE.dark)
}

/** Drawn on its rail beside the couch. */
function screenCurtain(s: Scene, x: number, width: number, tone: Tones = CELADON): void {
  const { pixels } = s
  pixels.rect(x - 2, 9, width + 4, 1, CHROME.light)
  for (let i = 0; i < width; i++) pixels.rect(x + i, 10, 1, 40 - (i % 4 === 1 ? 1 : 0), [tone.light, tone.base, tone.dark, tone.base][i % 4])
}

/** Bottles, dressings and gloves. */
function medicineShelf(s: Scene, x: number, y: number, width: number): void {
  const { pixels, random } = s
  pixels.rect(x, y - 12, width, 12, FAIENCE.light).outline(x, y - 12, width, 12, CHROME.dark).rect(x + 1, y - 6, width - 2, 1, CHROME.base)
  for (const shelf of [y - 6, y - 1]) {
    for (let i = 2; i + 3 < width; i += 4) {
      const tone = [GREEN, TERRACOTTA, FAIENCE, BRASS, CELADON][Math.floor(random() * 5)]
      pixels.rect(x + i, shelf - 3, 3, 3, tone.base).rect(x + i, shelf - 3, 1, 3, tone.rim)
    }
  }
}

const TUBE = 0.85

/** Waiting on the left, then the desk of the doctor, the couch and the skeleton. */
function doctorsOffice(s: Scene): void {
  clinicWalls(s)
  shopWindow(s, 7, 34, { bottom: 26, halfCurtain: 0, color: '#8fa67f' })
  cross(s, 49, 8)
  waitingChairs(s, 5, 4)
  satinWall(s, 69)
  lightTube(s, 12, 44, 5, TUBE)
  lightTube(s, 80, 34, 5, TUBE)
  lightTube(s, 122, 30, 5, TUBE)
  medicineShelf(s, 78, 24, 24)
  screenCurtain(s, 113, 7)
  painting(s, 126, 10, 16, 13, 6)
  deskChair(s, 79, 55, 1, SAGE)
  deskChair(s, 111, 55, -1, PALE_OAK)
  couch(s, 118, 55, 30)
  skeleton(s, 149, 54)
  standInFront(s)
  magazines(s, 26, 58)
  desk(s, 85, 57, 20, '#d8d6c2', PALE_OAK)
  laptop(s, 89, 35, 1)
  s.pixels.rect(99, 34, 5, 1, IVORY.rim)
}

/** The couch and the eye chart, the reception, then the waiting room. */
function receptionInTheMiddle(s: Scene): void {
  clinicWalls(s)
  screenCurtain(s, 2, 6)
  medicineShelf(s, 12, 22, 16)
  eyeChart(s, 34, 5)
  lightTube(s, 14, 40, 3, TUBE)
  lightTube(s, 66, 32, 5, TUBE)
  lightTube(s, 112, 40, 5, TUBE)
  couch(s, 10, 55, 34)
  satinWall(s, 57)
  cross(s, 74, 9)
  cabinet(s, 62, 53, 13, 24, PALE_OAK, 1)
  if (s.isBasement) painting(s, 112, 9, 26, 15, 5)
  else shopWindow(s, 110, 34, { bottom: 26, halfCurtain: 0, color: '#8fa67f' })
  waitingChairs(s, 111, 3, 15)
  plant(s, 104, 54, 34, 'palm', FAIENCE)
  standInFront(s)
  desk(s, 66, 57, 30, '#d8d6c2', PALE_OAK)
  monitor(s, 74, 35, -1)
  tableLamp(s, 88, 35, SAGE)
  magazines(s, 126, 58)
}

export const CLINIC: Designs = {
  clinic: { lampColor: [0.98, 1, 0.88], levels: 'both', plans: [doctorsOffice, receptionInTheMiddle] },
}
