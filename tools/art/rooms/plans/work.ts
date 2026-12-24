import {
  BRASS, CHROME, COGNAC, GREY, IVORY, MARBLE, OAK, OCHRE, PETROL, RED, SAGE, STEEL, TERRACOTTA, WALNUT, YELLOW, mix, tones, type Tones,
} from '../../colors.ts'
import { standInFront, type Designs } from '../design.ts'
import { desk, lectern, spotlight, theaterSeat } from '../equipment.ts'
import {
  armchair, asFurniture, bookcase, bottles, chair, coffeeMachine, cup, deskChair, laptop, monitor, painting, plant, sofa, stool, table,
} from '../furniture.ts'
import { domeLamp, floorLamp, glow, lightTube, shine, spotLamp, tableLamp } from '../lamps.ts'
import type { Scene, Side } from '../scene.ts'
import { boards, carpet, mouldedPanels, skirting, tiles, woodFloor } from '../surfaces.ts'
import { curtainWall, studioWindow } from '../windows.ts'

/** Off white, sage and pale oak. */
function officeWalls(s: Scene): void {
  s.pixels.rect(0, 0, s.width, 48, '#ded6c0').rect(0, 0, s.width, 3, '#f0ead8').rect(0, 3, s.width, 1, '#b9ae95')
  skirting(s, '#8fa67f')
  woodFloor(s, '#c49a62', 13)
}

/** Somebody who works at night lights the lamp of the desk. */
const eveningLamp = (s: Scene, x: number, y: number) => {
  if (s.isNight && !s.isEmpty) tableLamp(s, x, y)
}

/** Sketches and notes pinned on a white panel. */
function pinBoard({ pixels }: Scene, x: number, y: number): void {
  pixels.rect(x, y, 38, 24, '#f6f0df').outline(x, y, 38, 24, OAK.dark)
  const left = x + 3
  const top = y + 4
  pixels.rect(left, top, 12, 1, GREY.base).rect(left, top + 3, 8, 1, GREY.light)
  pixels.outline(left + 18, top - 1, 13, 16, PETROL.base).rect(left + 18, top + 4, 13, 1, PETROL.base).rect(left + 18, top + 9, 13, 1, PETROL.base).rect(left + 24, top - 1, 1, 16, PETROL.light)
  pixels.rect(left, top + 7, 10, 7, '#e9b45a').rect(left + 5, top + 10, 8, 5, '#d5573a')
}

/** A wide screen with a rising bar chart. */
function chartScreen(s: Scene, x: number, y: number, width: number, height: number): void {
  const { pixels } = s
  pixels.rect(x, y, width, height, STEEL.dark)
  const bars = Math.floor((width - 6) / 5)
  shine(s, () => {
    pixels.rect(x + 1, y + 1, width - 2, height - 2, s.isEmpty ? '#3b3833' : '#f4efdc')
    if (s.isEmpty) return
    pixels.rect(x + 3, y + 3, width * 0.32, 1, '#8f8778')
    for (let i = 0; i < bars; i++) {
      const tall = Math.round((height - 8) * (0.2 + (0.8 * (i + 1)) / bars) - (i % 3))
      pixels.rect(x + 3 + i * 5, y + height - 3 - tall, 4, tall, ['#2f7257', '#2f7257', '#c8402c', '#d99a26'][i % 4])
    }
  })
  if (s.isNight && !s.isEmpty) glow(s, x + width / 2, y + height / 2, width, height * 1.4, { strength: 0.3, color: [1, 0.97, 0.86] })
}

/* ---------- offices ---------- */

function longTable(s: Scene): void {
  officeWalls(s)
  curtainWall(s, 6, 70)
  pinBoard(s, 84, 9)
  lightTube(s, 18, 50, 7)
  spotLamp(s, 102, 5)
  plant(s, 121, 54)
  deskChair(s, 14, 55, 1, SAGE)
  deskChair(s, 72, 55, -1, SAGE)
  standInFront(s)
  table(s, 20, 57, 46)
  laptop(s, 24, 38, 1)
  laptop(s, 62, 38, -1)
  cup(s, 40, 38)
  s.pixels.rect(46, 36, 6, 2, RED.base)
  eveningLamp(s, 34, 38)
}

function meetingRoom(s: Scene): void {
  officeWalls(s)
  boards(s, 0, 3, 40, 43, '#c49a62', 5)
  curtainWall(s, 46, 50, { blinds: [9, 0, 0] })
  chartScreen(s, 6, 9, 28, 19)
  bookcase(s, 102, 51, 24, 38)
  domeLamp(s, 60, 9, SAGE)
  domeLamp(s, 84, 9, SAGE)
  chair(s, 52, 55, 1, STEEL, COGNAC)
  chair(s, 93, 55, -1, STEEL, COGNAC)
  standInFront(s)
  table(s, 57, 58, 31, { top: WALNUT })
  laptop(s, 85, 39, -1)
  cup(s, 62, 39)
  s.pixels.rect(70, 37, 7, 2, IVORY.light)
  eveningLamp(s, 72, 39)
}

function agency(s: Scene): void {
  officeWalls(s)
  bookcase(s, 4, 51, 28, 42)
  curtainWall(s, 38, 52)
  s.pixels.rect(94, 3, 34, 42, '#a9bd97')
  painting(s, 100, 10, 22, 15, s.seed)
  lightTube(s, 42, 44, 7)
  spotLamp(s, 110, 4)
  deskChair(s, 42, 55, 1, COGNAC)
  deskChair(s, 119, 55, -1, COGNAC)
  standInFront(s)
  table(s, 48, 57, 26)
  monitor(s, 64, 38, 1)
  cup(s, 70, 38)
  table(s, 94, 57, 20)
  laptop(s, 110, 38, -1)
  eveningLamp(s, 54, 38)
}

function workLounge(s: Scene): void {
  officeWalls(s)
  curtainWall(s, 6, 36, { blinds: [0, 9] })
  s.pixels.rect(48, 3, 42, 43, '#8fa67f')
  for (let x = 52; x < 90; x += 6) s.pixels.rect(x, 3, 1, 42, '#7f966f')
  painting(s, 58, 8, 22, 13, s.seed + 1)
  curtainWall(s, 96, 28, { bays: 2, blinds: [0] })
  domeLamp(s, 25, 9, TERRACOTTA)
  floorLamp(s, 93, 54)
  sofa(s, 48, 55, 42, TERRACOTTA)
  deskChair(s, 12, 55, 1, SAGE)
  armchair(s, 116, 56, -1, OCHRE)
  standInFront(s)
  table(s, 18, 57, 20)
  monitor(s, 32, 38, 1)
  eveningLamp(s, 24, 38)
  table(s, 92, 58, 12, { height: 9, legStyle: 'central' })
  cup(s, 96, 49)
}

/* ---------- headquarters ---------- */

/** A glass partition in a thin black frame, with a satin band at eye level. */
function glassWall({ pixels }: Scene, x: number, width: number): void {
  pixels.rect(x, 4, width, 44, '#eaf2e412').rect(x, 22, width, 5, '#f4f6ea20')
  pixels.rect(x, 4, width, 1, STEEL.base)
  for (const post of [x, x + width - 1]) pixels.rect(post, 4, 1, 50, STEEL.base)
}

/** The mark of the company, in brass on walnut. */
function emblem(s: Scene, x: number, y: number): void {
  s.pixels.shadeEllipse(x + 2, y + 2, 10, 10, 0.7).ellipse(x, y, 10, 10, BRASS.base).ellipse(x, y, 7.5, 7.5, WALNUT.dark)
  s.pixels.polygon([[x - 5, y + 5], [x, y - 7], [x + 5, y + 5]], BRASS.rim).polygon([[x - 2, y + 5], [x, y], [x + 2, y + 5]], WALNUT.dark)
  glow(s, x, y - 8, 30, 26, { strength: 0.6 })
}

/** Two people face to face, each behind a screen: 58 wide. The desk itself comes with `facingDeskFront`. */
function facingDesk(s: Scene, x: number, fabric: Tones): void {
  deskChair(s, x, 55, 1, fabric)
  deskChair(s, x + 49, 55, -1, fabric)
}

function facingDeskFront(s: Scene, x: number): void {
  table(s, x + 6, 57, 38)
  monitor(s, x + 21, 38, 1)
  monitor(s, x + 28, 38, -1)
  cup(s, x + 11, 38)
  s.pixels.rect(x + 35, 36, 6, 2, IVORY.light)
}

function headquartersReception(s: Scene, x: number, deskSide: Side): void {
  const width = 78
  const { pixels } = s
  mouldedPanels(s, x, 3, width, 43, '#744628', 20)
  pixels.rect(x, 46, width, 2, WALNUT.deep)
  emblem(s, deskSide > 0 ? x + 20 : x + 60, 16)
  const sofaX = deskSide > 0 ? x + 4 : x + 48
  sofa(s, sofaX, 55, 27, COGNAC)
  plant(s, deskSide > 0 ? x + 36 : x + 43, 54, 34, 'olive', BRASS)
}

function boardroomBack(s: Scene, x: number, width: number): void {
  const { pixels } = s
  pixels.rect(x, 3, width, 43, '#cfd6bd')
  boards(s, x, 3, 34, 43, '#b98c55', 4)
  chartScreen(s, x + 36, 9, 44, 22)
  pixels.rect(x + 86, 8, width - 92, 24, '#f6f0df').outline(x + 86, 8, width - 92, 24, OAK.dark)
  for (const [i, color] of ['#e9b45a', '#d5573a', '#8fb08a', '#e9b45a', '#d99a26', '#8fb08a'].entries()) {
    if (90 + (i % 3) * 7 < width - 10) pixels.rect(x + 89 + (i % 3) * 7, 11 + Math.floor(i / 3) * 9, 5, 5, color)
  }
  for (const lamp of [22, 50, 78]) domeLamp(s, x + lamp, 5, SAGE)
  for (const seat of [18, 44, 70]) chair(s, x + seat, 52, seat === 44 ? -1 : 1, STEEL, COGNAC)
  chair(s, x + 8, 55, 1, STEEL, COGNAC)
  chair(s, x + 100, 55, -1, STEEL, COGNAC)
}

function boardroomFront(s: Scene, x: number, width: number): void {
  table(s, x + 14, 57, 80, { top: WALNUT, height: 18 })
  for (const [offset, side] of [[24, 1], [58, -1], [84, -1]] as const) laptop(s, x + offset, 39, side)
  cup(s, x + 38, 39)
  cup(s, x + 70, 39)
  glassWall(s, x, width)
}

function openPlan(s: Scene, x: number, width: number, desks: readonly number[]): void {
  curtainWall(s, x + 4, width - 8)
  for (let tube = x + 10; tube + 44 < x + width; tube += 58) lightTube(s, tube, 44, 7)
  for (const [i, left] of desks.entries()) facingDesk(s, left, i % 2 ? SAGE : COGNAC)
}

function headquarters(s: Scene): void {
  officeWalls(s)
  headquartersReception(s, 0, 1)
  boardroomBack(s, 80, 114)
  openPlan(s, 196, 188, [207, 265, 323])
  plant(s, 378, 54, 34)
  standInFront(s)
  desk(s, 40, 56, 34, '#8a5630')
  tableLamp(s, 66, 34)
  boardroomFront(s, 80, 114)
  for (const left of [207, 265, 323]) facingDeskFront(s, left)
}

function headquartersMirrored(s: Scene): void {
  officeWalls(s)
  openPlan(s, 0, 130, [10, 68])
  boardroomBack(s, 132, 114)
  openPlan(s, 248, 58, [254])
  headquartersReception(s, 306, -1)
  standInFront(s)
  for (const left of [10, 68, 254]) facingDeskFront(s, left)
  boardroomFront(s, 132, 114)
  desk(s, 312, 56, 34, '#8a5630')
  tableLamp(s, 316, 34)
}

/* ---------- coworking ---------- */

const NOTES = ['#e9b45a', '#d5573a', '#8fb08a', '#e58f9a']

/** White bricks, plywood and black steel. */
function loftWalls(s: Scene): void {
  const { pixels, width } = s
  tiles(s, 0, 2, width, 46, '#d6cfc0', { tileWidth: 8, tileHeight: 4, joint: 0.26, variety: 0.22 })
  pixels.rect(0, 0, width, 3, '#3f3b36').rect(0, 45, width, 3, '#7d766a')
  for (let x = 6; x < width; x += 64) pixels.rect(x, 0, 3, 46, '#4a4540').rect(x, 0, 1, 46, '#6a635a')
  woodFloor(s, '#b98b57', 15)
}

/** A white board covered with arrows and sticky notes. */
function ideaBoard({ pixels, random }: Scene, x: number, y: number, width: number, height: number): void {
  pixels.shade(x + 2, y + 2, width, height, 0.75).rect(x, y, width, height, '#f7f4e8').outline(x, y, width, height, CHROME.dark)
  for (let i = 0; i < width / 4; i++) pixels.rect(x + 3 + random() * (width - 9), y + 3 + random() * (height - 9), 4, 4, NOTES[Math.floor(random() * 4)])
  pixels.line(x + 4, y + height - 4, x + width * 0.45, y + height - 8, '#3a5a52').line(x + width * 0.45, y + height - 8, x + width - 6, y + 5, '#3a5a52')
}

/** The bicycle of a member, hung on the wall. */
function hungBicycle({ pixels }: Scene, x: number, y: number, frame: Tones): void {
  for (const wheel of [x, x + 22]) pixels.ellipse(wheel, y, 7, 7, STEEL.base).ellipse(wheel, y, 5.6, 5.6, '#d0c9ba').rect(wheel - 1, y - 1, 2, 2, STEEL.dark)
  pixels.line(x, y, x + 7, y - 10, frame.base).line(x + 7, y - 10, x + 18, y - 10, frame.light).line(x + 18, y - 10, x + 22, y, frame.base)
  pixels.line(x, y, x + 10, y, frame.base).line(x + 10, y, x + 18, y - 10, frame.base).line(x + 7, y - 10, x + 10, y, frame.dark)
  pixels.rect(x + 4, y - 13, 6, 1, COGNAC.base).rect(x + 6, y - 12, 1, 2, STEEL.base).line(x + 18, y - 10, x + 19, y - 14, STEEL.base).rect(x + 19, y - 14, 4, 1, STEEL.dark)
  pixels.rect(x + 11, y - 20, 1, 10, STEEL.base)
}

/** Felt booth for one call, lit inside. */
function phoneBoothBack(s: Scene, x: number, felt: Tones): void {
  const { pixels } = s
  pixels.shade(x + 28, 8, 3, 46, 0.7).rect(x, 6, 28, 49, felt.dark).rect(x, 6, 28, 1, felt.rim).rect(x, 6, 1, 49, felt.light)
  pixels.rect(x + 2, 9, 24, 45, felt.base)
  for (let y = 12; y < 50; y += 6) for (let i = 3; i < 25; i += 6) pixels.dot(x + i + ((y / 6) % 2 ? 3 : 0), y, felt.dark)
  shine(s, () => pixels.rect(x + 8, 9, 12, 1, s.isEmpty ? '#b9ad94' : '#fff6da'))
  glow(s, x + 14, 14, 20, 40, { strength: 0.8, radiusUp: 8 })
}

function phoneBoothFront({ pixels }: Scene, x: number, felt: Tones): void {
  pixels.rect(x + 2, 9, 24, 45, '#e8f0e41a').line(x + 7, 40, x + 17, 14, '#ffffff38').rect(x, 6, 2, 49, felt.light).rect(x + 26, 6, 2, 49, felt.dark).rect(x, 54, 28, 2, felt.dark).rect(x + 23, 30, 1, 5, BRASS.light)
}

function beanBag(s: Scene, x: number, y: number, fabric: Tones): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x - 9, y - 1, 21, 2, 0.6).ellipse(x, y - 6, 10, 6.5, fabric.base).ellipse(x - 5, y - 12, 5, 7, fabric.base).ellipse(x - 6, y - 13, 3, 5, fabric.light).rect(x - 8, y - 2, 17, 2, fabric.dark).line(x + 1, y - 11, x + 5, y - 3, fabric.dark)
  })
}

/** Coffee, plants and a slate: the heart of the place. */
function coffeeBarBack(s: Scene, x: number): void {
  const { pixels } = s
  pixels.rect(x, 7, 40, 21, '#2f3a34').outline(x, 7, 40, 21, OAK.base)
  for (const [y, length] of [[11, 22], [15, 15], [19, 19], [23, 12]]) pixels.rect(x + 4, y, length, 1, '#d9dccb').rect(x + 31, y, 5, 1, '#e9b45a')
  pixels.rect(x, 31, 40, 1, OAK.rim)
  spotLamp(s, x + 8, 5)
  spotLamp(s, x + 32, 5)
}

const PLYWOOD = tones('#cda56c')

function coffeeBarFront(s: Scene, x: number): void {
  asFurniture(s, (pixels) => {
    pixels.shade(x + 42, 36, 3, 18, 0.7)
    boards(s, x, 36, 42, 20, '#c0965c', 6)
    pixels.rect(x - 1, 33, 44, 3, PLYWOOD.rim).rect(x - 1, 35, 44, 1, PLYWOOD.dark)
  })
  coffeeMachine(s, x + 3, 33)
  for (const i of [24, 29, 34]) cup(s, x + i, 33)
}

function coworkingLoft(s: Scene): void {
  loftWalls(s)
  studioWindow(s, 50, 72)
  coffeeBarBack(s, 4)
  hungBicycle(s, 138, 26, s.seed % 2 ? RED : PETROL)
  ideaBoard(s, 168, 8, 44, 26)
  for (const [x, tone] of [[66, YELLOW], [90, RED], [114, PETROL]] as const) domeLamp(s, x, 9, tone)
  lightTube(s, 134, 34, 4, 0.7)
  lightTube(s, 172, 40, 4, 0.7)
  phoneBoothBack(s, 222, OCHRE)
  for (const x of [56, 80, 104]) stool(s, x, 55, 13, PLYWOOD)
  beanBag(s, 152, 56, TERRACOTTA)
  beanBag(s, 190, 56, PETROL)
  stool(s, 128, 55, 13, PLYWOOD)
  standInFront(s)
  coffeeBarFront(s, 4)
  phoneBoothFront(s, 222, OCHRE)
  table(s, 60, 57, 64, { top: PLYWOOD, height: 19 })
  for (const [x, side] of [[66, 1], [92, -1], [108, 1], [120, -1]] as const) laptop(s, x, 38, side)
  cup(s, 79, 38)
  plant(s, 172, 57, 20, 'snake', IVORY)
}

function coworkingGarden(s: Scene): void {
  const { pixels } = s
  loftWalls(s)
  phoneBoothBack(s, 6, SAGE)
  phoneBoothBack(s, 36, TERRACOTTA)
  studioWindow(s, 74, 99)
  ideaBoard(s, 184, 8, 28, 26)
  coffeeBarBack(s, 212)
  pixels.rect(74, 3, 100, 1, OAK.dark)
  for (const x of [80, 104, 128, 152]) domeLamp(s, x, 10, [YELLOW, PETROL, RED, SAGE][(x / 24 + s.seed) % 4 | 0])
  lightTube(s, 186, 26, 4, 0.7)
  for (const [x, side] of [[80, 1], [124, -1], [136, 1], [180, -1]] as const) deskChair(s, x, 55, side, [TERRACOTTA, SAGE][x % 3 === 0 ? 1 : 0])
  standInFront(s)
  phoneBoothFront(s, 6, SAGE)
  phoneBoothFront(s, 36, TERRACOTTA)
  coffeeBarFront(s, 212)
  for (const x of [86, 142]) {
    table(s, x, 57, 32, { top: PLYWOOD })
    laptop(s, x + 5, 38, 1)
    laptop(s, x + 27, 38, -1)
  }
  asFurniture(s, () => {
    pixels.rect(98, 35, 8, 3, IVORY.light).rect(154, 35, 8, 3, IVORY.light)
  })
  bottles(s, 100, 35, 5)
}

/* ---------- conference centre ---------- */

const AUDIENCE_FIRST = 178
const AUDIENCE_STEP = 22

/** Oak slats, a petrol carpet, a stage on the left; every seat looks at the screen. */
function auditoriumBack(s: Scene): void {
  const { pixels, width } = s
  const stageWidth = 142
  pixels.rect(0, 0, width, 48, '#5b4632').rect(0, 0, width, 4, '#2f251c')
  for (let x = 0; x < width; x += 4) pixels.rect(x, 4, 2, 42, OAK.dark).rect(x, 4, 1, 42, mix(OAK.base, OAK.dark, 0.4))
  pixels.rect(0, 46, width, 2, '#2a1f16')
  carpet(s, '#24524e', '#3f7a70')
  // Stage and its wide screen.
  pixels.rect(0, 4, stageWidth, 44, '#26383a').rect(stageWidth, 3, 3, 47, BRASS.dark).rect(stageWidth, 3, 1, 47, BRASS.light)
  chartScreen(s, 34, 6, 92, 34)
  pixels.rect(0, 50, stageWidth + 6, 8, OAK.base).rect(0, 50, stageWidth + 6, 1, OAK.rim).rect(0, 55, stageWidth + 6, 1, OAK.dark).rect(stageWidth + 5, 50, 1, 8, OAK.deep)
  lectern(s, 16, 50)
  spotlight(s, 22, 6, 0, [1, 0.94, 0.78], 0.9)
  spotlight(s, 132, 6, -3, [1, 0.94, 0.78], 0.8)
}

/** Two staggered ranks of seats in profile. */
function audience(s: Scene, count: number): void {
  const seat = tones('#b8653a')
  for (let i = 0; i < count; i++) {
    const x = AUDIENCE_FIRST + i * AUDIENCE_STEP
    theaterSeat(s, x + 11, 52, -1, tones('#8f4a2c'))
  }
  for (let i = 0; i < count; i++) {
    const x = AUDIENCE_FIRST + i * AUDIENCE_STEP
    theaterSeat(s, x, 56, -1, seat)
  }
}

/** Interpreters behind their window, above the last rank. */
function interpreterBooth(s: Scene, x: number): void {
  const { pixels } = s
  pixels.rect(x, 4, 46, 52, '#3a2c20').rect(x, 4, 1, 52, BRASS.base).rect(x + 45, 4, 1, 52, BRASS.dark)
  shine(s, () => pixels.rect(x + 4, 9, 38, 24, s.isEmpty ? '#3a352c' : '#e9c98a'))
  pixels.outline(x + 3, 8, 40, 26, BRASS.dark)
  glow(s, x + 23, 20, 40, 30, { strength: 0.6 })
  pixels.rect(x + 6, 40, 34, 1, OAK.dark).rect(x + 6, 48, 34, 1, OAK.dark)
}

function interpreterFront(s: Scene, x: number): void {
  asFurniture(s, () => {
    mouldedPanels(s, x + 2, 33, 42, 23, '#6b4a2c', 14)
    s.pixels.rect(x + 1, 32, 44, 2, OAK.rim).rect(x + 12, 28, 1, 4, STEEL.base).rect(x + 33, 28, 1, 4, STEEL.base)
  })
}

function foyer(s: Scene, x: number, width: number): void {
  const { pixels } = s
  pixels.rect(x, 3, width, 43, '#d8ceb4').rect(x, 3, 1, 53, WALNUT.base)
  curtainWall(s, x + 6, width - 12, { blinds: [0] })
  for (let lamp = x + 18; lamp < x + width; lamp += 30) domeLamp(s, lamp, 8, BRASS)
}

function conferenceHall(s: Scene): void {
  auditoriumBack(s)
  audience(s, 9)
  interpreterBooth(s, 382)
  foyer(s, 430, 82)
  for (const x of [170, 226, 282, 338]) spotLamp(s, x, 6, BRASS)
  plant(s, 434, 54, 30, 'olive', BRASS)
  standInFront(s)
  interpreterFront(s, 382)
  desk(s, 470, 56, 32, '#8a5630')
  coffeeMachine(s, 472, 34)
  for (const x of [490, 495]) cup(s, x, 34)
}

/** A round table under the lamps, meeting rooms behind glass, coffee in the middle. */
function conferenceFloor(s: Scene): void {
  auditoriumBack(s)
  audience(s, 7)
  for (const x of [170, 226, 282]) spotLamp(s, x, 6, BRASS)
  chair(s, 74, 50, 1, STEEL, OCHRE)
  chair(s, 100, 50, -1, STEEL, OCHRE)
  foyer(s, 336, 62)
  const { pixels } = s
  pixels.rect(398, 3, 114, 43, '#cfd6bd')
  boardroomBack(s, 398, 114)
  standInFront(s)
  desk(s, 356, 56, 30, '#8a5630')
  coffeeMachine(s, 358, 34)
  for (const x of [376, 381]) cup(s, x, 34)
  boardroomFront(s, 398, 114)
  table(s, 80, 51, 14, { height: 10, top: MARBLE, legs: BRASS, legStyle: 'central' })
}

const WHITE = [1, 0.95, 0.8] as const

export const OFFICES: Designs = {
  office: { lampColor: WHITE, schemes: 2, levels: 'above', plans: [longTable, meetingRoom, agency, workLounge] },
  headquarters: { lampColor: WHITE, levels: 'above', plans: [headquarters, headquartersMirrored] },
  coworking: { lampColor: [1, 0.93, 0.78], schemes: 2, levels: 'above', plans: [coworkingLoft, coworkingGarden] },
  conference: { lampColor: [1, 0.86, 0.62], levels: 'above', plans: [conferenceHall, conferenceFloor] },
}
