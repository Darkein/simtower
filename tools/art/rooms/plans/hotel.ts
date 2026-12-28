import {
  BRASS, BURGUNDY, COGNAC, GREEN, IVORY, MARBLE, OAK, OCHRE, OLIVE, PETROL, PLUM, SAGE, STONE, TERRACOTTA, WALNUT, mix, tones, type Tones,
} from '../../colors.ts'
import { standInFront, type Designs } from '../design.ts'
import {
  armchair, asFurniture, bathtub, bedFromFront, bedFromSide, bookcase, cabinet, chair, cushion, foldingScreen, nightstand, painting, rug, sofa, suitcase, table,
  television, wardrobe, wineGlass,
} from '../furniture.ts'
import { floorLamp, paperLantern, tableLamp, wallLamp } from '../lamps.ts'
import type { HotelScheme, Scene } from '../scene.ts'
import { brassLine, carpet, cornice, mouldedPanels, tiles } from '../surfaces.ts'
import { frenchWindow } from '../windows.ts'
import { bunkFromFront } from './hostel.ts'

export const HOTEL_SCHEMES: readonly HotelScheme[] = [
  { // walnut and burgundy
    wood: WALNUT, panel: '#8a5833', wainscot: '#744628', cornice: '#5a3420', fabric: '#7a2b37', stripe: '#8a3641', carpet: '#622634', carpetLine: '#b98a3e',
    curtain: '#ae343f', headboard: BURGUNDY, seat: GREEN, throws: [OCHRE, PETROL, IVORY],
  },
  { // walnut and deep green
    wood: WALNUT, panel: '#80502f', wainscot: '#6a4229', cornice: '#4a3020', fabric: '#285a47', stripe: '#34684f', carpet: '#234a3c', carpetLine: '#b99a50',
    curtain: '#2f7d5e', headboard: GREEN, seat: COGNAC, throws: [TERRACOTTA, OCHRE, IVORY],
  },
  { // pale oak and plum
    wood: OAK, panel: '#c39d6b', wainscot: '#b78e5b', cornice: '#a67f50', fabric: '#50305a', stripe: '#5f3d69', carpet: '#43294d', carpetLine: '#cdae68',
    curtain: '#7d4684', headboard: PLUM, seat: SAGE, throws: [PLUM, SAGE, OCHRE],
  },
  { // cane and saffron
    wood: tones('#9c6838'), panel: '#d8bb86', wainscot: '#a8713e', cornice: '#e3d2a8', fabric: '#dcc79a', stripe: '#cdb685', carpet: '#8c5a26', carpetLine: '#e0b862',
    curtain: '#df9a26', headboard: tones('#c98324'), seat: OLIVE, throws: [TERRACOTTA, OLIVE, PETROL], isCane: true,
  },
]

const throwOf = (s: Scene) => s.hotel.throws[s.seed % 3]

/** Striped fabric above a wainscot. */
function fabricWalls(s: Scene): void {
  const { pixels, width, hotel } = s
  pixels.rect(0, 0, width, 48, hotel.fabric)
  for (let i = 5; i < width; i += 8) pixels.rect(i, 3, 1, 28, hotel.stripe)
  finishWalls(s, hotel.wainscot)
}

/** Wood, or cane, up to the ceiling. */
function woodWalls(s: Scene): void {
  const { pixels, width, hotel } = s
  const tone = tones(hotel.panel)
  pixels.rect(0, 0, width, 48, tone.base)
  for (let x = 0; x < width; x += 16) {
    pixels.rect(x, 3, 1, 28, tone.dark).rect(x + 1, 3, 1, 28, mix(tone.base, tone.light, 0.7))
    if (hotel.isCane) {
      const weave = mix(tone.base, tone.dark, 0.35)
      for (let y = 12; y < 28; y++) for (let i = 3; i < 14; i++) pixels.dot(x + i, y, (y + i) % 4 === 0 || (y - i + 64) % 4 === 0 ? tone.light : weave)
    } else pixels.rect(x + 3, 12, 11, 16, mix(tone.base, tone.dark, 0.22))
    pixels.outline(x + 3, 12, 11, 16, mix(tone.base, tone.dark, 0.6)).rect(x + 3, 28, 11, 1, tone.light)
  }
  finishWalls(s, mix(hotel.wainscot, '#1a0c08', 0.12))
}

function finishWalls(s: Scene, wainscot: string): void {
  const { pixels, width, hotel } = s
  brassLine(s, 9, BRASS.base)
  mouldedPanels(s, 0, 30, width, 16, wainscot, 16)
  cornice(s, hotel.cornice)
  pixels.rect(0, 46, width, 2, tones(hotel.wainscot).deep)
  carpet(s, hotel.carpet, hotel.carpetLine)
}

const bedsideLamp = (s: Scene, x: number, y: number, width: number) => {
  nightstand(s, x, y, width)
  tableLamp(s, x + 3, y - 14)
}

const luggage = (s: Scene, x: number, y: number) => {
  if (!s.isEmpty) suitcase(s, x, y)
}

function readingInBed(s: Scene): void {
  fabricWalls(s)
  frenchWindow(s, 65, 22)
  painting(s, 24, 12, 19, 13, s.seed)
  bedsideLamp(s, 3, 53, 9)
  bedFromSide(s, 12, 55, 46, { head: 'left', frame: s.hotel.headboard, throwColor: throwOf(s) })
  standInFront(s)
  luggage(s, 82, 57)
}

function bedBetweenLamps(s: Scene): void {
  woodWalls(s)
  mouldedPanels(s, 0, 14, 60, 32, s.hotel.wainscot, 15)
  frenchWindow(s, 68, 18)
  bedsideLamp(s, 3, 52, 8)
  bedsideLamp(s, 51, 52, 8)
  bedFromFront(s, 12, 54, 38, s.hotel.headboard, throwOf(s))
  painting(s, 22, 6, 18, 12, s.seed + 3)
}

function armchairByTheWindow(s: Scene): void {
  woodWalls(s)
  frenchWindow(s, 10, 22)
  painting(s, 62, 12, 17, 13, s.seed + 1)
  floorLamp(s, 45, 54)
  bedsideLamp(s, 86, 53, 8)
  bedFromSide(s, 49, 55, 37, { head: 'right', frame: s.hotel.headboard, throwColor: throwOf(s) })
  armchair(s, 30, 56, -1, s.hotel.seat)
}

function televisionEvening(s: Scene): void {
  fabricWalls(s)
  frenchWindow(s, 34, 18)
  cabinet(s, 3, 53, 22, 17, s.hotel.wood, 2)
  television(s, 4, 36)
  painting(s, 68, 11, 15, 14, s.seed + 5)
  bedsideLamp(s, 86, 53, 8)
  bedFromSide(s, 46, 55, 40, { head: 'right', frame: s.hotel.seat, throwColor: throwOf(s) })
}

function writingDesk(s: Scene): void {
  woodWalls(s)
  mouldedPanels(s, 42, 14, 54, 32, s.hotel.wainscot, 14)
  frenchWindow(s, 12, 24)
  painting(s, 62, 5, 18, 12, s.seed + 6)
  wallLamp(s, 88, 22)
  nightstand(s, 86, 53, 8)
  bedFromSide(s, 46, 55, 40, { head: 'right', frame: s.hotel.headboard, throwColor: throwOf(s) })
  chair(s, 32, 56, -1, s.hotel.wood, s.hotel.seat)
  standInFront(s)
  table(s, 8, 57, 18, { top: s.hotel.wood })
  tableLamp(s, 12, 38)
}

function twinBeds(s: Scene): void {
  fabricWalls(s)
  frenchWindow(s, 72, 16)
  wallLamp(s, 6, 20)
  wallLamp(s, 61, 20)
  painting(s, 24, 12, 20, 13, s.seed + 2)
  bedFromFront(s, 6, 54, 21, s.hotel.headboard, throwOf(s))
  bedFromFront(s, 42, 54, 21, s.hotel.headboard, throwOf(s))
  bedsideLamp(s, 30, 52, 9)
}

function bedBetweenWindows(s: Scene): void {
  woodWalls(s)
  frenchWindow(s, 11, 14)
  frenchWindow(s, 71, 14)
  mouldedPanels(s, 34, 14, 28, 32, s.hotel.wainscot, 14)
  wallLamp(s, 31, 22)
  wallLamp(s, 63, 22)
  painting(s, 39, 5, 18, 11, s.seed + 4)
  bedFromFront(s, 33, 54, 30, s.hotel.headboard, throwOf(s))
  standInFront(s)
  luggage(s, 3, 57)
}

function wardrobeAndBed(s: Scene): void {
  fabricWalls(s)
  frenchWindow(s, 32, 20)
  wardrobe(s, 3, 53, 18)
  wallLamp(s, 63, 20)
  painting(s, 70, 12, 14, 13, s.seed + 1)
  bedsideLamp(s, 86, 53, 8)
  bedFromSide(s, 50, 55, 36, { head: 'right', frame: s.hotel.headboard, throwColor: throwOf(s) })
}

/* ---------- family rooms ---------- */

/** For a child, seen from the foot. */
export function smallBed(s: Scene, x: number, y: number, frame: Tones, blanket: Tones): void {
  const width = 20
  asFurniture(s, (pixels) => {
    pixels.shade(x + 1, y, width + 1, 2, 0.6)
    pixels.rect(x, y - 23, width, 22, frame.base).rect(x, y - 23, width, 1, frame.rim).rect(x + width - 1, y - 22, 1, 21, frame.dark).rect(x + 8, y - 21, 4, 2, frame.dark)
    pixels.rect(x + 3, y - 17, width - 6, 5, IVORY.light).rect(x + 3, y - 17, width - 6, 1, IVORY.rim)
    pixels.rect(x + 1, y - 12, width - 2, 11, IVORY.base).rect(x + 1, y - 12, width - 2, 1, IVORY.rim)
    pixels.rect(x + 1, y - 9, width - 2, 7, blanket.base).rect(x + 1, y - 9, width - 2, 1, blanket.rim).rect(x + width - 5, y - 8, 1, 6, blanket.dark)
    for (let i = 4; i < width - 6; i += 4) pixels.dot(x + i, y - 5, blanket.rim)
    pixels.rect(x, y - 2, width, 2, frame.dark)
  })
}

/** A bear and a ball, left out when somebody is there. */
export function toys(s: Scene, x: number, y: number): void {
  if (s.isEmpty) return
  asFurniture(s, (pixels) => {
    pixels.map(x, y - 8, ['c...c', 'ccccc', 'cecec', 'cclcc', '.ccc.', 'cclcc', 'cclcc', 'cc.cc'], { c: COGNAC.base, l: COGNAC.rim, e: COGNAC.deep })
    pixels.ellipse(x + 11, y - 2.5, 2.5, 2.5, OCHRE.base).rect(x + 9, y - 3, 5, 1, TERRACOTTA.base).dot(x + 10, y - 4, OCHRE.rim)
  })
}

function twoSmallBeds(s: Scene): void {
  const { hotel } = s
  fabricWalls(s)
  mouldedPanels(s, 0, 14, 60, 32, hotel.wainscot, 15)
  frenchWindow(s, 64, 16)
  painting(s, 21, 6, 18, 12, s.seed + 3)
  painting(s, 99, 11, 14, 11, s.seed + 6)
  bedsideLamp(s, 3, 52, 8)
  bedsideLamp(s, 51, 52, 7)
  bedFromFront(s, 12, 54, 36, hotel.headboard, throwOf(s))
  smallBed(s, 84, 54, hotel.wood, hotel.throws[(s.seed + 1) % 3])
  smallBed(s, 107, 54, hotel.wood, hotel.throws[(s.seed + 2) % 3])
  wallLamp(s, 105, 25)
  rug(s, 62, 22, tones(hotel.carpetLine))
  standInFront(s)
  toys(s, 71, 57)
}

/** The children sleep one above the other. */
function childrenBunk(s: Scene): void {
  const { hotel } = s
  woodWalls(s)
  frenchWindow(s, 36, 16)
  mouldedPanels(s, 72, 14, 56, 32, hotel.wainscot, 14)
  painting(s, 92, 6, 18, 12, s.seed + 1)
  bunkFromFront(s, 2, 0, hotel.wood)
  wallLamp(s, 29, 20)
  armchair(s, 63, 56, -1, hotel.seat)
  bedsideLamp(s, 75, 52, 7)
  bedsideLamp(s, 120, 52, 7)
  bedFromFront(s, 83, 54, 36, hotel.headboard, throwOf(s))
  rug(s, 28, 26, tones(hotel.carpetLine))
  standInFront(s)
  toys(s, 38, 57)
}

/* ---------- suites ---------- */

function stoneCorner({ pixels }: Scene, width: number): void {
  pixels.rect(0, 48, width, 10, STONE.base).rect(0, 48, width, 1, STONE.deep).rect(0, 52, width, 1, STONE.dark)
}

function openBathroom(s: Scene): void {
  const { pixels, hotel } = s
  woodWalls(s)
  tiles(s, 0, 3, 52, 45, '#9ec9ae', { tileWidth: 8, tileHeight: 6, joint: 0.3, variety: 0.2 })
  stoneCorner(s, 52)
  pixels.rect(18, 8, 22, 18, BRASS.base).rect(19, 9, 20, 16, '#cfe0d0').line(24, 22, 34, 12, '#eef6ea')
  wallLamp(s, 10, 14)
  wallLamp(s, 45, 14)
  pixels.rect(52, 3, 3, 51, hotel.wood.base).rect(52, 3, 1, 51, hotel.wood.rim)
  bathtub(s, 4, 55)
  frenchWindow(s, 66, 30)
  painting(s, 122, 11, 20, 13, s.seed)
  bedsideLamp(s, 149, 53, 9)
  bedFromSide(s, 102, 55, 47, { head: 'right', frame: hotel.headboard, throwColor: throwOf(s) })
  armchair(s, 68, 56, 1, hotel.seat)
  floorLamp(s, 60, 53)
}

function sofaBeforeTheCity(s: Scene): void {
  const { hotel } = s
  fabricWalls(s)
  mouldedPanels(s, 0, 14, 56, 32, hotel.wainscot, 14)
  painting(s, 20, 6, 20, 13, s.seed + 2)
  frenchWindow(s, 68, 46)
  bedsideLamp(s, 3, 53, 9)
  bedFromSide(s, 12, 55, 46, { head: 'left', frame: hotel.headboard, throwColor: throwOf(s) })
  rug(s, 66, 62, tones(hotel.carpetLine))
  sofa(s, 72, 55, 44, hotel.seat)
  cushion(s, 105, 43, OCHRE)
  floorLamp(s, 134, 54)
  wardrobe(s, 141, 53, 16)
  standInFront(s)
  table(s, 86, 58, 16, { height: 7, top: hotel.wood })
  if (!s.isEmpty) wineGlass(s, 94, 51)
}

function readingCorner(s: Scene): void {
  const { hotel } = s
  woodWalls(s)
  frenchWindow(s, 14, 44)
  paperLantern(s, 37, 8)
  armchair(s, 20, 55, 1, OCHRE)
  armchair(s, 56, 55, -1, hotel.seat)
  bookcase(s, 72, 51, 22, 40, hotel.wood)
  painting(s, 118, 11, 22, 14, s.seed + 4)
  bedsideLamp(s, 149, 53, 9)
  bedFromSide(s, 101, 55, 48, { head: 'right', frame: hotel.headboard, throwColor: throwOf(s) })
  standInFront(s)
  table(s, 32, 57, 12, { height: 10, top: hotel.wood, legStyle: 'central' })
  wineGlass(s, 38, 47)
}

function livingRoom(s: Scene): void {
  const { hotel } = s
  fabricWalls(s)
  mouldedPanels(s, 106, 14, 54, 32, hotel.wainscot, 14)
  frenchWindow(s, 56, 34)
  painting(s, 14, 9, 24, 14, s.seed + 7)
  rug(s, 4, 60, tones(hotel.carpetLine))
  sofa(s, 6, 55, 42, hotel.seat)
  floorLamp(s, 50, 54)
  bedsideLamp(s, 104, 52, 8)
  bedsideLamp(s, 150, 52, 8)
  bedFromFront(s, 113, 54, 36, hotel.headboard, throwOf(s))
}

function bathByTheWindow(s: Scene): void {
  const { hotel } = s
  woodWalls(s)
  stoneCorner(s, 58)
  frenchWindow(s, 11, 34)
  bathtub(s, 7, 56)
  foldingScreen(s, 53, 54, 14)
  mouldedPanels(s, 74, 14, 50, 32, hotel.wainscot, 13)
  painting(s, 90, 5, 20, 12, s.seed + 5)
  bedsideLamp(s, 73, 52, 8)
  bedsideLamp(s, 119, 52, 8)
  bedFromFront(s, 82, 54, 36, hotel.headboard, throwOf(s))
  armchair(s, 145, 56, -1, hotel.seat)
  wallLamp(s, 138, 20)
  painting(s, 145, 13, 11, 14, s.seed)
  standInFront(s)
  table(s, 126, 58, 11, { height: 9, top: MARBLE, legs: BRASS, legStyle: 'central' })
}

const AMBER = [1, 0.78, 0.5] as const

export const HOTEL: Designs = {
  hotelRoom: {
    lampColor: AMBER, schemes: 4, levels: 'above',
    plans: [
      readingInBed, bedBetweenLamps, armchairByTheWindow, televisionEvening, writingDesk, twinBeds, bedBetweenWindows, wardrobeAndBed,
    ],
  },
  familyRoom: { lampColor: AMBER, schemes: 2, levels: 'above', plans: [twoSmallBeds, childrenBunk] },
  suite: { lampColor: AMBER, schemes: 4, levels: 'above', plans: [openBathroom, sofaBeforeTheCity, readingCorner, livingRoom, bathByTheWindow] },
}
