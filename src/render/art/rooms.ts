import { ROOMS, type RoomType } from '../../data/catalog.ts'
import { heightOf } from '../../sim/building.ts'
import type { Color } from './palette.ts'
import { Pixels } from './pixels.ts'

export const CELL_PX = 16
export const LEVEL_PX = 32
const FLOOR_Y = 30
export const ROOM_LOOKS = ['vacant', 'calm', 'busy1', 'busy2', 'night'] as const
export type RoomLook = (typeof ROOM_LOOKS)[number]
export const ROOM_VARIANTS = 2

type Draw = (p: Pixels, frame: number, variant: number) => void

function shell(p: Pixels, wall: Color, stripe: Color, floor: Color): void {
  p.rect(0, 0, p.width, LEVEL_PX, wall)
  p.rect(0, 0, p.width, 2, 'steel').rect(0, 0, p.width, 1, 'slate')
  p.rect(0, 24, p.width, 6, stripe)
  p.rect(0, FLOOR_Y, p.width, 1, floor).rect(0, 31, p.width, 1, 'slate')
  p.rect(0, 1, 1, 30, 'slate').rect(p.width - 1, 1, 1, 30, 'slate')
}

/** The great projects fill three floors with a single scene. */
function tallShell(p: Pixels, wall: Color, stripe: Color, trim: Color): void {
  p.rect(0, 0, p.width, p.height, wall).rect(0, 0, p.width, 2, trim)
  for (let base = 0; base < p.height; base += LEVEL_PX) p.rect(0, base + 24, p.width, 6, stripe).rect(0, base + FLOOR_Y, p.width, 1, trim).rect(0, base + 31, p.width, 1, 'slate')
  p.rect(0, 1, 1, p.height - 2, trim).rect(p.width - 1, 1, 1, p.height - 2, trim)
}

function disc(p: Pixels, centerX: number, centerY: number, radius: number, color: Color): void {
  for (let y = -radius; y <= radius; y++) {
    const half = Math.round(Math.sqrt(radius * radius - y * y))
    p.rect(centerX - half, centerY + y, half * 2 + 1, 1, color)
  }
}

function windowAt(p: Pixels, x: number, y: number, width: number, height: number, frame: Color = 'white'): void {
  p.rect(x, y, width, height, 'ice').outline(x, y, width, height, frame)
  p.rect(x + 1, y + height - 4, width - 2, 3, 'sky')
  for (let bar = x + 7; bar < x + width - 3; bar += 7) p.rect(bar, y, 1, height, frame)
  p.dots('white', [x + 2, y + 3], [x + 3, y + 2])
}

function lamp(p: Pixels, x: number, width: number, color: Color = 'lemon'): void {
  p.rect(x, 2, width, 1, color).rect(x + 1, 3, width - 2, 1, 'white')
}

function pendant(p: Pixels, x: number, length: number, color: Color): void {
  p.rect(x, 2, 1, length, 'slate').rect(x - 2, 2 + length, 5, 2, color).rect(x - 1, 4 + length, 3, 1, 'lemon')
}

function plant(p: Pixels, x: number, height = 9): void {
  p.rect(x + 1, FLOOR_Y - 3, 4, 3, 'coral').rect(x + 1, FLOOR_Y - 3, 4, 1, 'peach')
  p.rect(x + 2, FLOOR_Y - height, 2, height - 3, 'green')
  p.dots('leaf', [x, FLOOR_Y - height + 2], [x + 1, FLOOR_Y - height + 1], [x + 4, FLOOR_Y - height], [x + 5, FLOOR_Y - height + 1])
  p.dots('lime', [x + 1, FLOOR_Y - height + 3], [x + 4, FLOOR_Y - height + 2], [x + 5, FLOOR_Y - height + 4], [x, FLOOR_Y - height + 5])
}

function picture(p: Pixels, x: number, y: number, width: number, height: number, sky: Color, ground: Color): void {
  p.rect(x, y, width, height, sky).rect(x, y + Math.ceil(height / 2), width, Math.floor(height / 2), ground)
  p.outline(x, y, width, height, 'wood')
}

function desk(p: Pixels, x: number, frame: number, screen: Color): void {
  p.rect(x, 21, 14, 2, 'tan').rect(x, 21, 14, 1, 'straw')
  p.rect(x + 1, 23, 1, 7, 'wood').rect(x + 12, 23, 1, 7, 'wood').rect(x + 8, 23, 4, 5, 'wood').rect(x + 9, 25, 2, 1, 'straw')
  p.rect(x + 2, 14, 8, 6, 'night').rect(x + 3, 15, 6, 4, screen).rect(x + 5, 20, 2, 1, 'night')
  p.rect(x + 4, 16 + (frame % 2), 3, 1, 'white').rect(x + 4, 17 + (frame % 2), 4, 1, 'cream')
  p.rect(x + 11, 19, 2, 2, 'coral').rect(x + 11, 18 - (frame % 2), 1, 1, 'pearl')
}

function chair(p: Pixels, x: number, color: Color): void {
  p.rect(x, 19, 2, 6, color).rect(x, 24, 6, 2, color).rect(x + 3, 26, 1, 3, 'slate').rect(x + 1, 29, 5, 1, 'slate')
}

const DRAW: Record<RoomType, Draw> = {
  hall(p, frame) {
    shell(p, 'sand', 'tan', 'cream')
    for (let x = 0; x < p.width; x += 8) p.rect(x, FLOOR_Y, 4, 1, 'wine')
    for (const x of [10, 78, 146]) {
      p.rect(x, 2, 5, 28, 'cream').rect(x + 4, 2, 1, 28, 'straw').rect(x - 1, 2, 7, 2, 'amber').rect(x - 1, 28, 7, 2, 'amber')
    }
    p.rect(22, 6, 50, 20, 'ice').outline(22, 6, 50, 24, 'wood').rect(23, 20, 48, 9, 'sky')
    p.rect(46, 6, 2, 24, 'wood').rect(44, 17, 1, 4, 'amber').rect(49, 17, 1, 4, 'amber')
    p.dots('white', [27, 12], [28, 11], [29, 10], [55, 13], [56, 12], [57, 11])
    p.rect(92, 20, 36, 10, 'wood').rect(90, 18, 40, 2, 'straw').rect(94, 22, 32, 1, 'tan').rect(94, 26, 32, 1, 'brown')
    p.rect(96, 14, 6, 4, 'night').rect(97, 15, 4, 2, frame % 2 ? 'sky' : 'ice')
    p.rect(120, 15, 2, 3, 'amber').dot(120, 14, 'lemon')
    p.rect(100, 5, 20, 7, 'wine').text(103, 6, 'HALL', 'amber')
    pendant(p, 50, 1, 'amber')
    lamp(p, 28, 10)
    lamp(p, 128, 12)
    plant(p, 136, 13)
    plant(p, 2, 12)
  },
  janitor(p, frame) {
    shell(p, 'pearl', 'silver', 'steel')
    p.rect(4, 6, 18, 24, 'steel').outline(4, 6, 18, 24, 'slate')
    for (const [index, y] of [11, 17, 23].entries()) {
      p.rect(5, y, 16, 1, 'silver')
      p.rect(6, y - 4, 3, 4, 'coral').rect(10, y - 3, 3, 3, 'sky').rect(14, y - 4, 2, 4, index % 2 ? 'leaf' : 'amber').rect(17, y - 3, 3, 3, 'cream')
    }
    p.rect(28, 20, 9, 10, 'amber').rect(28, 20, 9, 2, 'orange').rect(29, 23, 7, 1, 'lemon').dots('ink', [29, 29], [35, 29])
    p.rect(33, 7, 1, 14, 'wood').rect(31, 18 + (frame % 2), 5, 3, 'cream')
    p.rect(44, 5, 14, 9, 'cream').outline(44, 5, 14, 9, 'wood').rect(46, 7, 8, 1, 'steel').rect(46, 9, 10, 1, 'steel').rect(46, 11, 6, 1, 'steel')
    p.rect(43, 22, 16, 2, 'wood').rect(44, 24, 1, 6, 'brown').rect(57, 24, 1, 6, 'brown').rect(47, 19, 3, 3, 'red')
    lamp(p, 26, 10, 'white')
  },
  technical(p, frame) {
    shell(p, 'steel', 'slate', 'silver')
    p.dither(1, 24, p.width - 2, 6, 'steel')
    p.rect(4, 8, 16, 22, 'green').outline(4, 8, 16, 22, 'forest').rect(6, 10, 12, 6, 'night')
    p.dots(frame % 2 ? 'lime' : 'red', [7, 12], [13, 12]).dots(frame % 2 ? 'amber' : 'lime', [10, 14], [16, 14])
    p.rect(7, 20, 10, 1, 'forest').rect(7, 22, 10, 1, 'forest').rect(7, 24, 10, 1, 'forest')
    p.rect(20, 5, 40, 2, 'orange').rect(36, 5, 2, 14, 'orange').rect(35, 12, 4, 2, 'amber')
    p.rect(28, 17, 18, 13, 'silver').outline(28, 17, 18, 13, 'slate').rect(31, 20, 6, 6, 'ink').rect(33, 20 + (frame % 2) * 3, 2, 3, 'lemon')
    p.rect(39, 20, 5, 1, 'coral').rect(39, 23, 5, 1, 'slate').rect(39, 25, 5, 1, 'slate')
    p.rect(50, 14, 9, 16, 'blue').outline(50, 14, 9, 16, 'navy').rect(52, 17, 5, 3, 'ice').rect(54, 17 + (frame % 3), 1, 1, 'red')
  },
  security(p, frame) {
    shell(p, 'silver', 'navy', 'steel')
    p.rect(5, 5, 34, 13, 'night').outline(5, 5, 34, 13, 'ink')
    for (let screen = 0; screen < 6; screen++) {
      const x = 7 + (screen % 3) * 11
      const y = 7 + Math.floor(screen / 3) * 5
      p.rect(x, y, 9, 4, screen % 2 ? 'blue' : 'sky').rect(x + ((screen * 3 + frame * 2) % 7), y + 1, 2, 3, 'ink')
    }
    p.rect(4, 21, 36, 2, 'steel').rect(4, 21, 36, 1, 'pearl').rect(6, 23, 2, 7, 'slate').rect(36, 23, 2, 7, 'slate')
    p.rect(12, 20, 6, 1, 'ink').rect(24, 19, 3, 2, 'coral')
    chair(p, 20, 'navy')
    p.rect(45, 9, 14, 21, 'blue').outline(45, 9, 14, 21, 'navy').rect(52, 9, 1, 21, 'navy').dots('amber', [50, 19], [54, 19])
    p.rect(50, 4, 4, 3, frame % 2 ? 'coral' : 'red')
    lamp(p, 16, 12, 'white')
  },
  garden(p, frame, variant) {
    p.rect(0, 0, p.width, LEVEL_PX, 'ice').rect(0, 14, p.width, 16, 'lime')
    p.rect(0, 0, p.width, 2, 'silver').rect(0, 1, p.width, 1, 'white')
    for (let x = 0; x < p.width; x += 16) p.rect(x, 2, 1, 26, 'white')
    p.dither(1, 10, p.width - 2, 5, 'lime')
    p.rect(0, 26, p.width, 4, 'leaf').rect(0, 29, p.width, 2, 'brown').rect(0, 31, p.width, 1, 'slate')
    const tree = (x: number, top: number) => {
      p.rect(x + 5, top + 8, 2, 28 - top - 8, 'wood')
      p.rect(x + 1, top + 2, 10, 7, 'green').rect(x + 3, top, 6, 11, 'green').rect(x + 3, top + 1, 4, 3, 'leaf')
      p.dots('lime', [x + 3, top + 2], [x + 5, top + 1], [x + 2, top + 5]).dots('forest', [x + 8, top + 8], [x + 9, top + 6], [x + 6, top + 9])
    }
    tree(6, 6 + (frame % 2))
    tree(74 - variant * 12, 5)
    p.rect(30, 20, 22, 2, 'tan').rect(30, 16, 22, 1, 'tan').rect(30, 18, 22, 1, 'wood').rect(32, 22, 1, 6, 'brown').rect(49, 22, 1, 6, 'brown')
    for (let x = 20; x < 90; x += 7) p.rect(x, 24, 2, 2, (['pink', 'amber', 'white', 'coral'] as const)[x % 4]).dot(x, 26, 'green')
    p.dot(24 + frame * 3, 12 - (frame % 2), 'violet').dot(26 + frame * 3, 12 - (frame % 2), 'violet')
  },
  parking(p, frame, variant) {
    shell(p, 'steel', 'slate', 'asphalt')
    p.rect(1, 22, p.width - 2, 2, 'amber')
    for (let x = 2; x < p.width; x += 8) p.rect(x, 22, 4, 2, 'ink')
    p.rect(4, 5, 9, 9, 'blue').text(7, 7, 'P', 'white')
    p.rect(1, 29, p.width - 2, 2, 'asphalt')
    const body: Color = variant ? 'sky' : 'coral'
    p.rect(20, 22, 32, 6, body).rect(26, 17, 18, 5, body).rect(28, 18, 7, 4, 'ice').rect(37, 18, 6, 4, 'ice')
    p.rect(20, 24, 2, 2, 'lemon').rect(50, 24, 2, 2, 'red').rect(22, 26, 28, 1, 'slate')
    for (const x of [24, 42]) p.rect(x, 26, 6, 4, 'ink').rect(x + 2, 27, 2, 2, 'silver')
    lamp(p, 28, 12, frame ? 'lemon' : 'white')
  },
  office(p, frame, variant) {
    shell(p, variant ? 'pearl' : 'cream', variant ? 'silver' : 'straw', 'steel')
    windowAt(p, 5, 5, 15, 11)
    windowAt(p, 24, 5, 15, 11)
    desk(p, 5, frame, 'sky')
    desk(p, 25, frame + 1, 'ice')
    chair(p, 20, 'coral')
    chair(p, 40, 'blue')
    p.rect(48, 9, 13, 21, 'silver').outline(48, 9, 13, 21, 'steel')
    for (const y of [15, 22]) p.rect(49, y, 11, 1, 'steel').rect(53, y - 3, 3, 1, 'slate')
    p.rect(50, 5, 8, 4, variant ? 'amber' : 'leaf').rect(50, 5, 8, 1, 'white')
    lamp(p, 14, 12, 'white')
    lamp(p, 34, 12, 'white')
  },
  headquarters(p, frame) {
    shell(p, 'pearl', 'navy', 'amber')
    for (let x = 6; x < 120; x += 24) windowAt(p, x, 4, 20, 14, 'amber')
    for (const x of [8, 32, 56, 80]) desk(p, x, frame + x, 'sky')
    for (const x of [24, 48, 72]) chair(p, x, 'navy')
    p.rect(128, 5, 40, 12, 'navy').outline(128, 5, 40, 12, 'amber').rect(134, 8, 6, 6, 'amber').rect(144, 9, 18, 1, 'white').rect(144, 12, 12, 1, 'white')
    p.rect(126, 22, 44, 2, 'brown').rect(134, 24, 2, 6, 'umber').rect(160, 24, 2, 6, 'umber')
    plant(p, 176, 13)
    plant(p, 104, 12)
    for (const x of [20, 60, 100, 144]) lamp(p, x, 14, 'white')
  },
  apartment(p, frame, variant) {
    shell(p, variant ? 'peach' : 'sand', variant ? 'coral' : 'tan', 'wood')
    p.dither(1, 3, p.width - 2, 20, variant ? 'sand' : 'straw', 4)
    windowAt(p, 5, 6, 14, 12)
    p.rect(4, 5, 3, 15, variant ? 'violet' : 'red').rect(17, 5, 3, 15, variant ? 'violet' : 'red').rect(3, 4, 18, 1, 'brown')
    p.rect(4, 22, 20, 5, variant ? 'green' : 'blue').rect(4, 19, 20, 4, variant ? 'leaf' : 'sky').rect(3, 21, 3, 7, variant ? 'green' : 'blue').rect(22, 21, 3, 7, variant ? 'green' : 'blue')
    p.rect(8, 20, 4, 3, 'amber').dots('umber', [4, 28], [23, 28], [4, 29], [23, 29])
    p.rect(30, 24, 14, 6, 'brown').rect(30, 24, 14, 1, 'wood').rect(31, 14, 12, 9, 'ink').rect(32, 15, 10, 7, frame % 2 ? 'sky' : 'violet')
    p.rect(33 + (frame % 3) * 2, 17, 3, 4, 'cream')
    picture(p, 25, 7, 9, 7, 'ice', 'leaf')
    p.rect(48, 6, 13, 24, 'wood').outline(48, 6, 13, 24, 'brown')
    for (const y of [12, 18, 24]) {
      p.rect(49, y, 11, 1, 'brown')
      p.rect(50, y - 4, 2, 4, 'red').rect(52, y - 5, 1, 5, 'navy').rect(53, y - 4, 2, 4, 'leaf').rect(56, y - 3, 3, 3, 'amber')
    }
    pendant(p, 40, 2, 'coral')
  },
  hotelRoom(p, frame, variant) {
    shell(p, variant ? 'ice' : 'pink', variant ? 'sky' : 'violet', 'wine')
    p.dither(1, 3, p.width - 2, 21, 'cream', 4)
    windowAt(p, 28, 5, 14, 12, 'cream')
    p.rect(27, 4, 16, 1, 'amber').rect(27, 5, 2, 14, 'cream').rect(41, 5, 2, 14, 'cream')
    p.rect(3, 15, 2, 15, 'brown').rect(3, 24, 24, 4, 'white').rect(9, 22, 18, 4, variant ? 'coral' : 'blue').rect(9, 22, 18, 1, 'pearl')
    p.rect(5, 20, 6, 4, 'white').rect(5, 23, 5, 1, 'pearl').rect(25, 26, 2, 4, 'brown').rect(4, 28, 22, 1, 'brown')
    picture(p, 8, 8, 12, 7, 'peach', 'blue')
    p.rect(32, 23, 9, 7, 'wood').rect(32, 23, 9, 1, 'tan').rect(35, 26, 3, 1, 'amber')
    p.rect(35, 19, 3, 4, 'amber').rect(34, 17, 5, 3, frame % 2 ? 'white' : 'lemon')
    lamp(p, 10, 8)
  },
  cafe(p, frame) {
    shell(p, 'tan', 'brown', 'umber')
    for (let x = 1; x < p.width - 1; x += 6) p.rect(x, 2, 3, 3, 'red').rect(x + 3, 2, 3, 3, 'cream')
    p.rect(4, 5, 21, 7, 'umber').text(7, 6, 'CAFE', 'cream')
    p.rect(4, 20, 24, 10, 'wood').rect(3, 18, 26, 2, 'straw').rect(6, 22, 20, 1, 'tan').rect(6, 25, 20, 1, 'brown')
    p.rect(6, 13, 9, 5, 'silver').rect(7, 14, 7, 1, 'slate').rect(9, 16, 2, 2, 'white')
    p.dots('white', [27 + (frame % 2), 15], [26 + ((frame + 1) % 2), 13]).rect(18, 15, 6, 3, 'ice').rect(26, 17, 2, 1, 'cream').rect(19, 16, 2, 2, 'orange').rect(22, 16, 1, 2, 'pink')
    for (const x of [34, 49]) {
      p.rect(x, 21, 10, 1, 'cream').rect(x + 4, 22, 2, 7, 'slate').rect(x + 2, 29, 6, 1, 'slate')
      p.rect(x + 2, 19, 2, 2, 'white').rect(x + 6, 19, 2, 2, 'coral').dot(x + 2, 18 - (frame % 2), 'pearl')
    }
    chair(p, 44, 'red')
    pendant(p, 39, 4, 'red')
    pendant(p, 54, 4, 'red')
  },
  restaurant(p, frame, variant) {
    shell(p, variant ? 'navy' : 'wine', 'umber', 'amber')
    p.dither(1, 3, p.width - 2, 20, variant ? 'blue' : 'red', 4)
    p.rect(4, 5, 30, 9, 'umber').outline(4, 5, 30, 9, 'amber').text(9, 7, 'RESTO', 'lemon')
    for (const x of [8, 34, 60]) {
      p.rect(x, 21, 16, 7, 'white').rect(x, 21, 16, 1, 'cream').dither(x, 26, 16, 2, 'pearl').rect(x + 3, 28, 1, 2, 'umber').rect(x + 12, 28, 1, 2, 'umber')
      p.rect(x + 7, 16, 1, 5, 'pearl').dot(x + 7, 15 - (frame % 2), 'amber').dot(x + 7, 15, 'lemon')
      p.rect(x + 3, 19, 2, 2, 'red').rect(x + 10, 20, 4, 1, 'silver')
      pendant(p, x + 8, 3, 'amber')
    }
    p.rect(86, 4, 38, 14, 'silver').outline(86, 4, 38, 14, 'steel').rect(88, 12, 34, 1, 'slate')
    p.rect(90, 7, 4, 5, 'coral').rect(97, 8, 6, 4, 'slate').rect(106, 6, 3, 6, 'leaf').rect(112, 8, 7, 4, 'slate')
    p.rect(84, 20, 41, 10, 'steel').rect(84, 19, 41, 1, 'white').rect(98, 22, 10, 6, 'ink').rect(100, 25 - (frame % 2), 2, 3, 'orange').rect(104, 24 + (frame % 2), 2, 3, 'amber')
  },
  shop(p, frame, variant) {
    shell(p, variant ? 'ice' : 'pink', variant ? 'sky' : 'violet', 'white')
    p.rect(4, 4, 26, 8, 'plum').text(9, 6, 'MODE', frame % 2 ? 'lemon' : 'white')
    p.rect(6, 15, 24, 1, 'steel').rect(6, 15, 1, 15, 'steel').rect(29, 15, 1, 15, 'steel')
    ;(['coral', 'amber', 'leaf', 'blue', 'white'] as const).forEach((color, index) => p.rect(8 + index * 4, 16, 3, 9, color).rect(8 + index * 4, 16, 3, 1, 'steel'))
    p.rect(38, 8, 18, 22, 'cream').outline(38, 8, 18, 22, 'wood')
    for (const y of [14, 20, 26]) {
      p.rect(39, y, 16, 1, 'wood').rect(41, y - 3, 4, 3, y % 4 ? 'red' : 'navy').rect(46, y - 4, 3, 4, 'violet').rect(50, y - 2, 4, 2, 'orange')
    }
    p.rect(64, 13, 5, 5, 'sand').rect(63, 18, 7, 8, variant ? 'coral' : 'navy').rect(66, 26, 1, 4, 'steel').rect(63, 29, 7, 1, 'steel')
    p.rect(76, 20, 16, 10, 'white').rect(75, 18, 18, 2, 'pearl').rect(80, 14, 7, 4, 'slate').rect(81, 15, 5, 2, 'lime')
    lamp(p, 40, 12, 'white')
    lamp(p, 74, 14, 'white')
  },
  coworking(p, frame) {
    shell(p, 'cream', 'leaf', 'tan')
    windowAt(p, 5, 5, 29, 11)
    p.rect(40, 5, 30, 12, 'white').outline(40, 5, 30, 12, 'silver')
    p.rect(43, 8, 5, 4, 'lemon').rect(50, 7, 5, 4, 'pink').rect(57, 9, 5, 4, 'ice').rect(64, 7, 4, 4, 'lime').rect(44, 14, 18 + (frame % 2) * 3, 1, 'coral')
    p.rect(6, 21, 66, 2, 'tan').rect(6, 21, 66, 1, 'straw')
    for (const x of [8, 38, 69]) p.rect(x, 23, 1, 7, 'wood')
    for (const x of [12, 28, 46, 60]) p.rect(x, 17, 6, 4, 'slate').rect(x + 1, 18, 4, 2, (x + frame) % 2 ? 'ice' : 'sky').rect(x - 1, 20, 8, 1, 'silver')
    for (const x of [20, 40, 56]) chair(p, x, 'orange')
    p.rect(80, 14, 18, 16, 'coral').rect(82, 16, 14, 5, 'peach').rect(80, 24, 18, 3, 'red')
    p.rect(104, 9, 18, 21, 'wood').outline(104, 9, 18, 21, 'brown')
    for (const y of [15, 22]) p.rect(105, y, 16, 1, 'brown').rect(107, y - 4, 3, 4, 'green').rect(111, y - 3, 4, 3, 'amber').rect(117, y - 5, 2, 5, 'navy')
    plant(p, 73, 13)
    for (const x of [16, 52, 90]) pendant(p, x, 2, 'forest')
  },
  spa(p, frame) {
    shell(p, 'ice', 'sky', 'cream')
    for (let x = 1; x < p.width; x += 5) p.rect(x, 3, 1, 21, 'white')
    for (let y = 7; y < 24; y += 5) p.rect(1, y, p.width - 2, 1, 'white')
    p.rect(6, 5, 18, 9, 'forest').text(10, 7, 'SPA', 'cream')
    p.rect(34, 23, 54, 7, 'white').rect(36, 23, 50, 5, 'sky').rect(36, 23, 50, 1, 'ice')
    for (let x = 38; x < 84; x += 6) p.rect(x + (frame % 3), 24 + ((x + frame) % 2), 3, 1, 'white')
    for (const x of [42, 60, 76]) p.dots('white', [x, 19 - frame], [x + 1, 17 - frame], [x - 1, 15 - (frame % 2)])
    p.rect(6, 25, 20, 2, 'wood').rect(6, 22, 6, 3, 'white').rect(8, 27, 1, 3, 'brown').rect(23, 27, 1, 3, 'brown')
    p.rect(96, 8, 26, 22, 'tan').outline(96, 8, 26, 22, 'wood')
    for (let y = 11; y < 28; y += 3) p.rect(97, y, 24, 1, 'wood')
    p.rect(103, 13, 12, 8, 'umber').rect(104, 14, 10, 6, frame % 2 ? 'orange' : 'coral')
    plant(p, 27, 14)
    plant(p, 89, 13)
  },
  gallery(p, frame, variant) {
    shell(p, 'white', 'pearl', 'wood')
    const art = (x: number, width: number, ground: Color, shape: Color, accent: Color) => {
      p.rect(x, 7, width, 13, ground).outline(x, 7, width, 13, 'umber')
      p.rect(x + 3, 10, width - 8, 5, shape).rect(x + Math.floor(width / 2), 12, 3, 6, accent)
      p.rect(x + Math.floor(width / 2) - 2, 2, 5, 1, 'slate').dither(x + 1, 3, width - 2, 4, 'lemon', 3)
    }
    art(6, 20, 'navy', 'amber', 'coral')
    art(34, 14, variant ? 'lime' : 'coral', 'white', 'ink')
    art(72, 22, 'sand', 'violet', 'green')
    art(102, 18, 'ink', 'pink', 'neonCyan')
    p.rect(55, 22, 10, 8, 'pearl').rect(55, 22, 10, 1, 'cream')
    p.rect(58, 12, 4, 10, 'amber').rect(56, 14 + (frame % 2), 8, 2, 'orange').rect(59, 9, 2, 3, 'lemon')
    p.rect(28, 26, 16, 2, 'red').rect(30, 28, 1, 2, 'wine').rect(41, 28, 1, 2, 'wine')
  },
  studio(p, frame, variant) {
    shell(p, 'concrete', 'steel', 'wood')
    windowAt(p, 5, 4, 26, 13, 'slate')
    p.rect(39, 8, 14, 13, 'cream').outline(39, 8, 14, 13, 'wood').rect(41, 10, 6, 4, variant ? 'violet' : 'coral').rect(45, 13, 6, 5, variant ? 'lemon' : 'sky').rect(42, 16, 3 + frame, 2, 'leaf')
    p.rect(38, 21, 16, 1, 'brown').rect(40, 22, 1, 8, 'wood').rect(51, 22, 1, 8, 'wood').rect(45, 5, 1, 3, 'wood')
    p.rect(8, 20, 16, 2, 'tan').rect(9, 22, 1, 8, 'wood').rect(22, 22, 1, 8, 'wood')
    p.rect(10, 16, 2, 4, 'coral').rect(13, 17, 2, 3, 'amber').rect(16, 15, 1, 5, 'umber').rect(18, 16, 1, 4, 'wood').rect(20, 18, 3, 2, 'blue')
    if (variant) p.rect(28, 12, 6, 14, 'pearl').rect(29, 9, 4, 4, 'pearl').rect(27, 26, 8, 4, 'silver').dots('steel', [29, 17], [32, 20], [30, 23])
    else p.rect(27, 22, 8, 8, 'wine').rect(27, 20, 2, 5, 'red').rect(27, 22, 8, 1, 'red')
    p.dots('coral', [12, 29], [25, 29]).dots('sky', [37, 29], [18, 29]).dots('amber', [56, 29], [6, 29])
    pendant(p, 57, 5, 'slate')
  },
  suite(p, frame, variant) {
    shell(p, variant ? 'navy' : 'wine', 'umber', 'amber')
    p.dither(1, 3, p.width - 2, 20, variant ? 'blue' : 'red', 4)
    windowAt(p, 34, 4, 26, 15, 'amber')
    p.rect(32, 3, 4, 18, 'cream').rect(58, 3, 4, 18, 'cream').rect(31, 3, 32, 1, 'amber')
    p.rect(3, 9, 3, 21, 'amber').rect(4, 11, 1, 17, 'straw').rect(3, 23, 28, 5, 'white').rect(10, 21, 21, 4, variant ? 'violet' : 'coral').rect(10, 21, 21, 1, 'peach').rect(6, 19, 7, 4, 'white').rect(6, 22, 6, 1, 'pearl').rect(29, 25, 2, 5, 'amber').rect(5, 28, 25, 1, 'wood')
    p.rect(38, 23, 14, 5, 'forest').rect(38, 20, 14, 4, 'green').rect(37, 22, 3, 7, 'forest').rect(50, 22, 3, 7, 'forest').rect(42, 22, 4, 2, 'amber')
    p.rect(65, 21, 10, 1, 'straw').rect(69, 22, 2, 8, 'wood').rect(68, 16, 3, 5, 'silver').rect(69, 14 - (frame % 2), 1, 2, 'leaf').rect(73, 18, 1, 3, 'ice')
    p.rect(17, 2, 6, 3, 'amber').dots(frame ? 'white' : 'lemon', [16, 5], [19, 6], [23, 5])
  },
  conference(p, frame) {
    shell(p, 'silver', 'navy', 'blue')
    p.rect(8, 4, 58, 17, 'night').outline(8, 4, 58, 17, 'steel')
    for (const [index, height] of [4, 7, 6, 10, 12].entries()) p.rect(14 + index * 8, 18 - height + (index === 4 ? frame : 0), 5, height, (['sky', 'ice', 'leaf', 'amber', 'coral'] as const)[index])
    p.rect(54, 7, 9, 1, 'white').rect(54, 10, 7, 1, 'silver').rect(54, 13, 8, 1, 'silver')
    p.rect(8, 26, 70, 4, 'umber').rect(8, 26, 70, 1, 'wood').rect(70, 16, 8, 10, 'wood').rect(69, 15, 10, 2, 'tan').rect(73, 11, 1, 4, 'slate').dot(73, 10, 'ink')
    for (let row = 0; row < 7; row++) {
      const x = 90 + row * 17
      p.rect(x, 21, 9, 3, 'blue').rect(x, 17, 2, 7, 'navy').rect(x + 1, 24, 7, 1, 'navy').rect(x + 2, 25, 1, 5, 'slate').rect(x + 7, 25, 1, 5, 'slate').rect(x + 10, 20, 4, 1, 'tan').rect(x + 11, 21, 1, 9, 'wood')
    }
    p.rect(214, 6, 34, 9, 'navy').text(217, 8, 'CONGRES', 'lemon').rect(214, 20, 34, 10, 'tan').rect(212, 18, 38, 2, 'straw').rect(218, 15, 4, 3, 'white').rect(226, 15, 4, 3, 'white').rect(238, 13, 6, 5, 'silver')
    for (let x = 84; x < 206; x += 24) lamp(p, x, 14, frame ? 'white' : 'lemon')
    plant(p, 82, 13)
  },
  library(p, frame, variant) {
    shell(p, 'straw', 'wood', 'umber')
    const books: Color[] = ['red', 'navy', 'green', 'amber', 'plum', 'cream', 'blue', 'brown']
    const shelf = (x: number, width: number) => {
      p.rect(x, 4, width, 26, 'brown').outline(x, 4, width, 26, 'umber')
      for (const [row, y] of [11, 18, 25].entries()) {
        p.rect(x + 1, y, width - 2, 1, 'umber')
        for (let book = 0; book * 2 < width - 5; book++) p.rect(x + 2 + book * 2, y - 5 + ((book * 3 + row) % 3), 2, 5 - ((book * 3 + row) % 3), books[(book * 5 + row * 3 + variant) % books.length])
      }
    }
    shelf(4, 32)
    shelf(120, 36)
    windowAt(p, 42, 5, 22, 12, 'wood')
    p.rect(38, 21, 50, 2, 'wood').rect(38, 21, 50, 1, 'tan').rect(41, 23, 2, 7, 'brown').rect(83, 23, 2, 7, 'brown')
    for (const x of [46, 62, 78]) p.rect(x, 16, 5, 2, 'green').rect(x + 2, 18, 1, 3, 'amber').rect(x + 1, 18, 3, 1, frame ? 'white' : 'lemon')
    p.rect(54, 20, 6, 1, 'white').rect(70, 19, 5, 2, 'red')
    chair(p, 51, 'red')
    chair(p, 72, 'red')
    p.rect(96, 21, 16, 7, 'plum').rect(96, 17, 4, 11, 'violet').rect(108, 21, 4, 7, 'violet').rect(97, 28, 1, 2, 'umber').rect(110, 28, 1, 2, 'umber')
    p.rect(114, 12, 1, 18, 'slate').rect(111, 9, 7, 4, 'cream').rect(90, 5, 19, 8, 'umber').text(92, 7, 'LIRE', 'cream')
  },
  skyBar(p, frame) {
    shell(p, 'night', 'ink', 'violet')
    p.rect(3, 4, 96, 18, 'navy').outline(2, 3, 98, 20, 'steel')
    for (const [x, width, top] of [[6, 10, 14], [18, 8, 11], [28, 12, 16], [42, 7, 9], [51, 13, 15], [66, 9, 12], [77, 12, 17], [90, 8, 13]]) {
      p.rect(x, top, width, 22 - top, 'ink')
      for (let window = x + 1; window < x + width - 1; window += 3) p.dot(window, top + 2 + ((window + frame) % 3), 'amber')
    }
    p.dots('white', [12, 7], [35, 6], [60, 6], [84, 8], [73, 5])
    for (const x of [26, 50, 74]) p.rect(x, 4, 1, 18, 'steel')
    p.rect(106, 6, 48, 11, 'umber').outline(106, 6, 48, 11, 'violet')
    for (let bottle = 0; bottle < 11; bottle++) p.rect(109 + bottle * 4, 9 + (bottle % 2), 2, 6 - (bottle % 2), (['leaf', 'amber', 'coral', 'ice', 'pink'] as const)[bottle % 5])
    p.rect(104, 21, 52, 9, 'plum').rect(103, 19, 54, 2, 'pink').rect(106, 23, 48, 1, frame ? 'neonYellow' : 'lemon')
    for (const x of [94, 100]) p.rect(x, 22, 5, 2, 'coral').rect(x + 2, 24, 1, 6, 'steel')
    for (const x of [10, 38, 66]) {
      p.rect(x, 23, 12, 1, 'pearl').rect(x + 5, 24, 2, 6, 'steel').rect(x + 3, 20, 1, 3, 'ice').rect(x + 2, 18, 3, 2, 'pink').rect(x + 8, 20, 2, 3, 'orange')
      chair(p, x + 14, 'violet')
    }
    p.rect(112, 16, 2, 3, 'ice').rect(136, 16 - frame, 2, 3, 'silver')
  },
  theater(p, frame) {
    shell(p, 'wine', 'umber', 'umber')
    p.dither(1, 3, p.width - 2, 21, 'red', 5)
    p.rect(4, 3, 100, 27, 'ink').rect(8, 6, 92, 20, 'plum').dither(8, 6, 92, 8, 'violet', 3)
    p.rect(8, 25, 92, 5, 'wood').rect(8, 25, 92, 1, 'straw')
    for (const side of [4, 88]) {
      p.rect(side, 3, 16, 25, 'red')
      for (let fold = side + 2; fold < side + 16; fold += 4) p.rect(fold, 3, 1, 25, 'wine')
    }
    for (let x = 4; x < 104; x += 10) p.rect(x, 3, 10, 4, 'red').rect(x + 2, 7, 6, 1, 'amber')
    p.rect(34, 17, 9, 8, 'leaf').rect(37, 11, 3, 8, 'green').rect(68, 13, 11, 12, 'sand').rect(66, 11, 15, 3, 'coral').rect(72, 19, 3, 6, 'umber')
    p.rect(52 + frame, 15, 3, 3, 'sand').rect(51 + frame, 18, 5, 7, 'white').dot(56 + frame, 17 - frame, 'sand')
    p.dither(44, 6, 20, 19, 'lemon', 6)
    p.rect(110, 26, 30, 4, 'umber')
    for (const x of [114, 122, 130]) p.rect(x, 21, 2, 5, 'ink').rect(x + 2, 22 - (frame % 2), 3, 1, 'wood')
    for (let row = 0; row < 14; row++) {
      const x = 146 + row * 11
      const y = 26 - Math.floor(row / 3)
      p.rect(x - 1, y + 3, 12, 30 - y - 3, 'umber').rect(x, y, 6, 3, 'red').rect(x + 5, y - 5, 3, 8, 'coral').rect(x + 5, y - 5, 3, 1, 'amber')
    }
    p.rect(200, 4, 112, 3, 'amber').rect(200, 7, 112, 2, 'umber')
    p.rect(298, 11, 17, 7, 'umber').text(299, 12, 'EXIT', 'lime')
    for (const x of [116, 160, 184]) p.rect(x, 2, 8, 3, 'slate').rect(x + 1, 5, 6, 1, frame ? 'white' : 'lemon')
  },
  worldSeat(p, frame) {
    tallShell(p, 'pearl', 'navy', 'amber')
    p.rect(52, 6, 56, 84, 'ice').outline(52, 6, 56, 84, 'amber')
    for (let y = 18; y < 90; y += 12) p.rect(53, y, 54, 1, 'white')
    for (let x = 66; x < 108; x += 14) p.rect(x, 7, 1, 82, 'white')
    disc(p, 80, 40, 19, 'blue')
    p.rect(68, 32, 10, 8, 'leaf').rect(71, 40, 6, 8, 'green').rect(84, 28, 9, 10, 'leaf').rect(86, 40, 7, 6, 'green').rect(76 + frame * 2, 50, 6, 3, 'leaf').rect(70, 25, 6, 1, 'ice').dots('white', [72, 29], [73, 28], [74, 27])
    p.rect(79, 59, 3, 21, 'amber').rect(68, 80, 25, 4, 'wood').rect(66, 84, 29, 5, 'umber').rect(66, 84, 29, 1, 'amber')
    for (const base of [0, 32, 64]) {
      windowAt(p, 6, base + 5, 40, 13, 'steel')
      windowAt(p, 114, base + 5, 40, 13, 'steel')
      p.rect(8, base + 22, 34, 2, 'brown').rect(8, base + 22, 34, 1, 'wood').rect(12, base + 24, 1, 6, 'umber').rect(37, base + 24, 1, 6, 'umber')
      for (const x of [13, 22, 31]) p.rect(x, base + 18, 5, 4, 'night').rect(x + 1, base + 19, 3, 2, (x + frame) % 2 ? 'sky' : 'ice')
    }
    for (const [index, base] of [0, 32, 64].entries()) {
      const table = new Pixels(20, LEVEL_PX)
      desk(table, 2, frame + index, 'sky')
      p.draw(table, 114, base)
      p.rect(134, base + 21, 18, 9, 'silver').rect(134, base + 21, 18, 1, 'white').rect(140, base + 24, 6, 1, 'steel')
    }
    for (const [index, color] of (['red', 'amber', 'green', 'white', 'violet'] as const).entries()) p.rect(56 + index * 10, 8, 1, 9, 'steel').rect(57 + index * 10, 8 + ((index + frame) % 2), 6, 4, color)
  },
  palace(p, frame) {
    tallShell(p, 'cream', 'violet', 'amber')
    p.rect(1, 2, p.width - 2, 28, 'sky').dither(1, 16, p.width - 2, 8, 'ice')
    disc(p, 138, 11, 6, 'lemon')
    p.rect(44, 6, 14, 3, 'white').rect(48, 4, 7, 2, 'white').rect(112, 14, 12, 2, 'white')
    p.rect(0, 24, p.width, 1, 'amber')
    for (let x = 4; x < p.width; x += 8) p.rect(x, 24, 1, 6, 'amber')
    p.rect(14, 19, 26, 9, 'sky').rect(14, 19, 26, 1, 'ice').rect(16 + frame * 3, 21, 4, 1, 'white').rect(29 - frame * 2, 24, 4, 1, 'white').rect(12, 27, 30, 3, 'white')
    for (const x of [52, 74, 96]) p.rect(x + 5, 13, 1, 17, 'wood').rect(x, 12, 11, 2, 'coral').rect(x + 2, 10, 7, 2, 'peach').rect(x - 2, 25, 6, 2, 'white').rect(x + 8, 25, 6, 2, 'white')
    p.dither(1, 34, p.width - 2, 22, 'pink', 5)
    for (const x of [6, 116]) {
      p.rect(x, 50, 34, 8, 'white').rect(x + 10, 47, 24, 6, 'violet').rect(x + 2, 44, 8, 6, 'white').rect(x - 1, 36, 3, 24, 'amber').rect(x + 32, 52, 2, 8, 'amber').rect(x, 58, 34, 1, 'wood')
      p.rect(x - 1, 34, 36, 3, 'violet').rect(x + 31, 37, 4, 14, 'plum')
    }
    windowAt(p, 48, 35, 62, 20, 'amber')
    for (const x of [44, 108]) p.rect(x, 33, 5, 29, 'pink').rect(x + 2, 33, 1, 29, 'violet')
    p.rect(1, 64, p.width - 2, 24, 'straw').dither(1, 64, p.width - 2, 24, 'sand')
    for (const x of [8, 40, 114, 146]) p.rect(x, 64, 7, 30, 'white').rect(x + 5, 64, 2, 30, 'pearl').rect(x - 1, 64, 9, 3, 'amber').rect(x - 1, 91, 9, 3, 'amber')
    for (let step = 0; step < 6; step++) p.rect(58 + step * 3, 91 - step * 4, 46 - step * 6, 4, step % 2 ? 'red' : 'coral').rect(58 + step * 3, 91 - step * 4, 46 - step * 6, 1, 'amber')
    p.rect(80, 62, 1, 5, 'amber').rect(72, 67, 17, 2, 'amber')
    for (let candle = 72; candle < 90; candle += 4) p.dot(candle, 65, frame ? 'white' : 'lemon').rect(candle, 69, 1, 2 + (candle % 3), 'ice')
    p.rect(18, 80, 18, 2, 'straw').rect(17, 82, 20, 12, 'wood').rect(22, 76, 2, 4, 'amber').rect(120, 86, 22, 5, 'violet').rect(120, 82, 22, 5, 'plum').rect(118, 85, 4, 8, 'violet').rect(140, 85, 4, 8, 'violet')
  },
  opera(p, frame) {
    tallShell(p, 'wine', 'umber', 'amber')
    p.dither(1, 3, p.width - 2, 84, 'red', 5)
    p.rect(4, 10, 78, 80, 'ink').rect(8, 14, 70, 66, 'navy').dither(8, 14, 70, 26, 'blue', 3)
    disc(p, 58, 32, 9, 'cream')
    p.rect(8, 62, 70, 18, 'forest').rect(14, 50, 14, 14, 'green').rect(18, 42, 6, 24, 'green').rect(19, 64, 4, 12, 'wood').rect(50, 54, 22, 24, 'concrete').rect(48, 50, 6, 28, 'silver').rect(68, 50, 6, 28, 'silver').rect(58, 64, 7, 14, 'ink')
    p.rect(8, 78, 70, 12, 'wood').rect(8, 78, 70, 1, 'straw').rect(8, 84, 70, 1, 'brown')
    p.rect(38, 59, 5, 5, 'sand').rect(37, 57, 7, 3, 'umber').rect(36, 64, 9, 7, 'coral').rect(34, 71, 13, 8, 'red').rect(33, 62 - frame * 2, 3, 3, 'sand').rect(45, 62 - frame * 2, 3, 3, 'sand')
    p.dither(30, 14, 21, 64, 'lemon', 7)
    for (const side of [4, 68]) {
      p.rect(side, 10, 14, 70, 'red')
      for (let fold = side + 2; fold < side + 14; fold += 4) p.rect(fold, 10, 1, 70, 'wine')
      p.rect(side, 48, 14, 2, 'amber')
    }
    for (let x = 4; x < 82; x += 13) p.rect(x, 8, 13, 8, 'red').rect(x + 2, 16, 9, 2, 'red').rect(x + 3, 18, 7, 1, 'amber')
    p.rect(2, 4, 82, 4, 'amber').rect(2, 7, 82, 1, 'wood').rect(38, 2, 10, 4, 'lemon')
    p.rect(82, 4, 3, 90, 'amber').rect(84, 4, 1, 90, 'wood')
    for (const [index, y] of [28, 56].entries()) {
      p.rect(96, y, 63, 5, 'cream').rect(96, y, 63, 1, 'amber').rect(96, y + 4, 63, 1, 'tan')
      for (let x = 100; x < 156; x += 11) p.rect(x, y - 9, 7, 9, 'coral').rect(x + 1, y - 13, 4, 4, (['sand', 'wood', 'peach'] as const)[(x + index) % 3]).rect(x + 1, y - 14, 4, 2, 'umber').rect(x + 3, y + 2, 2, 2, frame ? 'lemon' : 'amber')
    }
    for (let row = 0; row < 6; row++) p.rect(90 + row * 12, 86 - row * 2, 12, 10 + row * 2, 'umber').rect(91 + row * 12, 82 - row * 2, 6, 4, 'red').rect(96 + row * 12, 76 - row * 2, 3, 10, 'coral').rect(92 + row * 12, 74 - row * 2, 4, 4, 'sand').rect(92 + row * 12, 73 - row * 2, 4, 2, 'umber')
    p.rect(122, 2, 1, 6, 'amber').rect(114, 8, 17, 2, 'amber')
    for (let candle = 114; candle < 132; candle += 4) p.dot(candle, 6, frame ? 'white' : 'lemon').rect(candle, 10, 1, 2 + (candle % 3), 'ice')
  },
}

/** An empty flat or office waiting for tenants. */
function drawVacant(p: Pixels): void {
  shell(p, 'concrete', 'silver', 'steel')
  windowAt(p, 5, 6, 14, 11, 'pearl')
  if (p.width >= 64) windowAt(p, p.width - 20, 6, 14, 11, 'pearl')
  const signX = Math.floor(p.width / 2) - 8
  p.rect(signX - 1, 9, 19, 9, 'amber').outline(signX - 1, 9, 19, 9, 'umber').text(signX + 1, 11, 'BAIL', 'umber')
  p.rect(8, 23, 8, 7, 'tan').rect(8, 23, 8, 1, 'straw').rect(11, 23, 2, 7, 'wood')
  p.rect(17, 25, 6, 5, 'tan').rect(17, 25, 6, 1, 'straw').rect(p.width - 12, 21, 1, 9, 'wood').rect(p.width - 8, 21, 1, 9, 'wood')
  for (const y of [22, 25, 28]) p.rect(p.width - 12, y, 5, 1, 'wood')
}

const RENTED_ROOMS: RoomType[] = ['office', 'apartment', 'studio', 'headquarters']

export function drawRoom(type: RoomType, look: RoomLook, variant: number): Pixels {
  const pixels = new Pixels(ROOMS[type].width * CELL_PX, heightOf(type) * LEVEL_PX)
  if (look === 'vacant' && RENTED_ROOMS.includes(type)) {
    drawVacant(pixels)
    return pixels
  }
  const frame = look === 'busy2' ? 1 : 0
  DRAW[type](pixels, frame, variant)
  if (look === 'vacant') pixels.shade()
  if (look === 'night') pixels.shade().shade()
  return pixels
}

/** The site of a great project: finished from the bottom up, with scaffolding above. */
export function drawSite(type: RoomType, progress: number): Pixels {
  const finished = drawRoom(type, 'calm', 0)
  const { width, height } = finished
  const doneFrom = Math.round(height * (1 - progress))
  const p = new Pixels(width, height).rect(0, 0, width, height, 'night').dither(0, 0, width, height, 'slate', 4)
  for (let y = doneFrom; y < height; y++) p.data.set(finished.data.subarray(y * width, (y + 1) * width), y * width)
  for (let x = 6; x < width; x += 24) p.rect(x, 0, 2, doneFrom, 'orange')
  for (let y = 12; y < doneFrom; y += 16) {
    p.rect(0, y, width, 2, 'wood').rect(0, y, width, 1, 'tan').rect(0, y - 6, width, 1, 'amber')
    for (let x = 7; x + 24 < width; x += 48) for (let step = 0; step < 14; step++) p.dot(x + Math.round(step * 1.7), y + 2 + step, 'orange')
  }
  if (doneFrom > 30) p.rect(width / 2 - 21, 14, 42, 11, 'amber').outline(width / 2 - 21, 14, 42, 11, 'umber').text(width / 2 - 17, 17, 'CHANTIER', 'umber')
  return p.outline(0, 0, width, height, 'steel')
}

/** Laid over a room that needs cleaning. */
export function drawDirt(width: number): Pixels {
  const pixels = new Pixels(width * CELL_PX, LEVEL_PX)
  for (let x = 4; x < pixels.width - 10; x += 17) {
    pixels.rect(x, 28, 6, 2, 'umber').rect(x + 1, 27, 3, 1, 'brown').dots('leaf', [x + 2, 26], [x + 5, 27])
    pixels.rect(x + 9, 28, 3, 2, 'cream').dot(x + 10, 27, 'pearl')
    pixels.dither(x + 2, 12 + (x % 5), 6, 5, 'brown', 3)
    pixels.dots('ink', [x + 4, 22], [x + 7, 20], [x + 1, 19])
  }
  return pixels
}
